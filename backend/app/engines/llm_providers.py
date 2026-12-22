from __future__ import annotations

import json
import re
from typing import Any, Optional

import httpx

from app.config import settings
from app.models import ProviderConfig


def resolve_provider(cfg: ProviderConfig | None) -> tuple[str, Optional[str], Optional[str], Optional[str]]:
    """Return (provider_name, api_key, model, cf_account_id). Falls back to 'deterministic'."""
    cfg = cfg or ProviderConfig()
    req_provider = cfg.provider

    if req_provider == "deterministic":
        return ("deterministic", None, None, None)

    if req_provider != "auto":
        key = cfg.api_key
        acct = cfg.cf_account_id
        if req_provider == "gemini":
            key = key or settings.gemini_api_key
            return ("gemini", key, cfg.model or "gemini-2.0-flash", None) if key else ("deterministic", None, None, None)
        if req_provider == "groq":
            key = key or settings.groq_api_key
            return ("groq", key, cfg.model or "llama-3.3-70b-versatile", None) if key else ("deterministic", None, None, None)
        if req_provider == "openai":
            key = key or settings.openai_api_key
            return ("openai", key, cfg.model or settings.openai_model, None) if key else ("deterministic", None, None, None)
        if req_provider == "anthropic":
            key = key or settings.anthropic_api_key
            return ("anthropic", key, cfg.model or "claude-3-5-haiku-latest", None) if key else ("deterministic", None, None, None)
        if req_provider == "cloudflare":
            key = key or settings.cloudflare_api_token
            acct = acct or settings.cloudflare_account_id
            return (
                ("cloudflare", key, cfg.model or "@cf/meta/llama-3.3-70b-instruct-fp8-fast", acct)
                if (key and acct)
                else ("deterministic", None, None, None)
            )
        if req_provider == "ollama":
            return ("ollama", None, cfg.model or "llama3.2", None)

    # Auto-detect from BYOK key or server env vars
    if cfg.api_key:
        if cfg.api_key.startswith("AIza"):
            return ("gemini", cfg.api_key, cfg.model or "gemini-2.0-flash", None)
        if cfg.api_key.startswith("gsk_"):
            return ("groq", cfg.api_key, cfg.model or "llama-3.3-70b-versatile", None)
        if cfg.api_key.startswith("sk-ant-"):
            return ("anthropic", cfg.api_key, cfg.model or "claude-3-5-haiku-latest", None)
        if cfg.api_key.startswith("sk-"):
            return ("openai", cfg.api_key, cfg.model or "gpt-4o-mini", None)

    if settings.gemini_api_key:
        return ("gemini", settings.gemini_api_key, "gemini-2.0-flash", None)
    if settings.groq_api_key:
        return ("groq", settings.groq_api_key, "llama-3.3-70b-versatile", None)
    if settings.openai_api_key:
        return ("openai", settings.openai_api_key, settings.openai_model, None)
    if settings.anthropic_api_key:
        return ("anthropic", settings.anthropic_api_key, "claude-3-5-haiku-latest", None)
    if settings.cloudflare_api_token and settings.cloudflare_account_id:
        return (
            "cloudflare",
            settings.cloudflare_api_token,
            "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            settings.cloudflare_account_id,
        )

    return ("deterministic", None, None, None)


def _extract_json(text: str) -> Optional[dict[str, Any]]:
    text = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.S)
    if fence:
        text = fence.group(1)
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(text[start : end + 1])
                return parsed if isinstance(parsed, dict) else None
            except Exception:
                return None
    return None


async def call_llm_json(
    system_prompt: str,
    user_prompt: str,
    cfg: ProviderConfig | None = None,
    timeout_s: float = 18.0,
) -> tuple[Optional[dict[str, Any]], str]:
    provider, api_key, model, cf_account_id = resolve_provider(cfg)
    fallback_label = (
        "opensource-ml (DeBERTa-v3 + ViT + RoBERTa)"
        if settings.enable_opensource_ml
        else "deterministic+open-apis"
    )
    if provider == "deterministic":
        return None, fallback_label

    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            if provider == "gemini" and api_key and model:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
                payload = {
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                    "generationConfig": {
                        "temperature": 0.1,
                        "responseMimeType": "application/json",
                    },
                }
                r = await client.post(url, json=payload)
                r.raise_for_status()
                raw = r.json()["candidates"][0]["content"]["parts"][0]["text"]
                return _extract_json(raw), f"gemini:{model}"

            if provider in ("groq", "openai") and api_key and model:
                base = (
                    "https://api.groq.com/openai/v1/chat/completions"
                    if provider == "groq"
                    else "https://api.openai.com/v1/chat/completions"
                )
                r = await client.post(
                    base,
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "model": model,
                        "temperature": 0.1,
                        "response_format": {"type": "json_object"},
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                    },
                )
                r.raise_for_status()
                raw = r.json()["choices"][0]["message"]["content"]
                return _extract_json(raw), f"{provider}:{model}"

            if provider == "anthropic" and api_key and model:
                r = await client.post(
                    "https://api.anthropic.com/v1/messages",
                    headers={
                        "x-api-key": api_key,
                        "anthropic-version": "2023-06-01",
                    },
                    json={
                        "model": model,
                        "max_tokens": 1200,
                        "temperature": 0.1,
                        "system": system_prompt,
                        "messages": [{"role": "user", "content": user_prompt}],
                    },
                )
                r.raise_for_status()
                raw = r.json()["content"][0]["text"]
                return _extract_json(raw), f"anthropic:{model}"

            if provider == "cloudflare" and api_key and cf_account_id and model:
                url = f"https://api.cloudflare.com/client/v4/accounts/{cf_account_id}/ai/run/{model}"
                r = await client.post(
                    url,
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ]
                    },
                )
                r.raise_for_status()
                raw = r.json().get("result", {}).get("response", "")
                return _extract_json(str(raw)), f"cloudflare-ai:{model}"

            if provider == "ollama" and model:
                r = await client.post(
                    f"{settings.ollama_base_url.rstrip('/')}/api/chat",
                    json={
                        "model": model,
                        "stream": False,
                        "format": "json",
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                    },
                )
                r.raise_for_status()
                raw = r.json().get("message", {}).get("content", "")
                return _extract_json(str(raw)), f"ollama:{model}"
    except Exception:
        return None, fallback_label

    return None, fallback_label
