from __future__ import annotations

import asyncio
import io
import json
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pypdf import PdfReader

from app.config import settings
from app.db import get_investigation, get_ledger_stats, init_db, list_investigations
from app.engines.opensource_models import get_opensource_status
from app.engines.orchestrator import run_investigation
from app.models import AnalyzeTextRequest, InvestigationResult, LedgerSummaryItem, ProviderConfig
from app.sample_cases import SAMPLE_CASES, build_forensic_demo_image


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()] or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _provider_from_headers(
    x_llm_provider: Optional[str] = None,
    x_llm_api_key: Optional[str] = None,
    x_llm_model: Optional[str] = None,
    x_cf_account_id: Optional[str] = None,
) -> ProviderConfig:
    valid = {"auto", "deterministic", "gemini", "groq", "openai", "anthropic", "cloudflare", "ollama"}
    prov = (x_llm_provider or "auto").lower().strip()
    if prov not in valid:
        prov = "auto"
    return ProviderConfig(
        provider=prov,  # type: ignore[arg-type]
        api_key=x_llm_api_key.strip() if x_llm_api_key else None,
        model=x_llm_model.strip() if x_llm_model else None,
        cf_account_id=x_cf_account_id.strip() if x_cf_account_id else None,
    )


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "service": "CounterProof Forensics API",
        "llm_configured": bool(
            settings.openai_api_key
            or settings.gemini_api_key
            or settings.groq_api_key
            or settings.anthropic_api_key
        ),
        "opensource_ml": get_opensource_status(),
        "engines": [
            "text-integrity-and-doi-audit",
            "roberta-ai-text-detector",
            "domain-rdap-dns-wayback",
            "image-ela-c2pa-fft-vit-detector",
            "audio-stft-spectrogram",
            "openalex-pubmed-crossref-wikipedia",
            "deberta-v3-fever-nli",
            "adversarial-skeptic",
        ],
    }


@app.get("/api/models/status")
async def models_status():
    return {
        "opensource_ml": get_opensource_status(),
        "default_llm": f"openai:{settings.openai_model}" if settings.openai_api_key else "deterministic+open-apis",
    }


@app.get("/api/samples")
async def get_samples():
    return {"samples": SAMPLE_CASES}


@app.post("/api/analyze/text", response_model=InvestigationResult)
async def analyze_text(
    req: AnalyzeTextRequest,
    x_llm_provider: Optional[str] = Header(default=None),
    x_llm_api_key: Optional[str] = Header(default=None),
    x_llm_model: Optional[str] = Header(default=None),
    x_cf_account_id: Optional[str] = Header(default=None),
):
    text = req.text
    url = req.url
    if req.sample_id:
        sample = next((s for s in SAMPLE_CASES if s["id"] == req.sample_id), None)
        if not sample:
            raise HTTPException(status_code=404, detail="Sample case not found")
        text = sample.get("text")
        url = sample.get("url")

    if not (text and text.strip()) and not (url and url.strip()):
        raise HTTPException(status_code=400, detail="Provide text, a news URL, or a sample_id.")

    cfg = _provider_from_headers(x_llm_provider, x_llm_api_key, x_llm_model, x_cf_account_id)
    in_type = "url" if (url and not (text and text.strip())) else "text"
    return await run_investigation(text=text, url=url, input_type=in_type, provider_cfg=cfg)


@app.post("/api/analyze/stream")
async def analyze_stream(
    req: AnalyzeTextRequest,
    x_llm_provider: Optional[str] = Header(default=None),
    x_llm_api_key: Optional[str] = Header(default=None),
    x_llm_model: Optional[str] = Header(default=None),
    x_cf_account_id: Optional[str] = Header(default=None),
):
    text = req.text
    url = req.url
    if req.sample_id:
        sample = next((s for s in SAMPLE_CASES if s["id"] == req.sample_id), None)
        if not sample:
            raise HTTPException(status_code=404, detail="Sample case not found")
        text = sample.get("text")
        url = sample.get("url")

    if not (text and text.strip()) and not (url and url.strip()):
        raise HTTPException(status_code=400, detail="Provide text, a news URL, or a sample_id.")

    cfg = _provider_from_headers(x_llm_provider, x_llm_api_key, x_llm_model, x_cf_account_id)
    in_type = "url" if (url and not (text and text.strip())) else "text"

    queue: asyncio.Queue[Optional[str]] = asyncio.Queue()

    async def on_event(ev: dict) -> None:
        await queue.put(f"data: {json.dumps(ev)}\n\n")

    async def runner() -> None:
        try:
            result = await run_investigation(
                text=text, url=url, input_type=in_type, provider_cfg=cfg, on_event=on_event
            )
            await queue.put(f"data: {json.dumps({'type': 'complete', 'result': result.model_dump()})}\n\n")
        except Exception as exc:
            await queue.put(f"data: {json.dumps({'type': 'error', 'detail': str(exc)})}\n\n")
        finally:
            await queue.put(None)

    asyncio.create_task(runner())

    async def event_gen():
        while True:
            item = await queue.get()
            if item is None:
                break
            yield item

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@app.post("/api/analyze/media", response_model=InvestigationResult)
async def analyze_media(
    file: UploadFile = File(...),
    caption: Optional[str] = Form(default=None),
    source_url: Optional[str] = Form(default=None),
    x_llm_provider: Optional[str] = Header(default=None),
    x_llm_api_key: Optional[str] = Header(default=None),
    x_llm_model: Optional[str] = Header(default=None),
    x_cf_account_id: Optional[str] = Header(default=None),
):
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > 15 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 15 MB limit.")

    fname = file.filename or "upload"
    ctype = (file.content_type or "").lower()
    cfg = _provider_from_headers(x_llm_provider, x_llm_api_key, x_llm_model, x_cf_account_id)

    # PDF document intake
    if ctype == "application/pdf" or fname.lower().endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(raw))
            extracted = "\n".join((p.extract_text() or "") for p in reader.pages[:8]).strip()
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Could not parse PDF: {e}") from e
        combined_text = "\n\n".join(x for x in [caption, extracted[:5000]] if x)
        return await run_investigation(
            text=combined_text,
            url=source_url,
            filename=fname,
            input_type="pdf",
            provider_cfg=cfg,
        )

    # Image forensics intake
    if ctype.startswith("image/") or fname.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
        return await run_investigation(
            text=caption,
            url=source_url,
            image_bytes=raw,
            filename=fname,
            input_type="image",
            provider_cfg=cfg,
        )

    # Audio forensics intake
    if ctype.startswith("audio/") or fname.lower().endswith((".wav", ".mp3", ".m4a", ".ogg")):
        return await run_investigation(
            text=caption,
            url=source_url,
            audio_bytes=raw,
            filename=fname,
            input_type="audio",
            provider_cfg=cfg,
        )

    raise HTTPException(
        status_code=400,
        detail="Unsupported file type. Upload PNG/JPG/WEBP image, WAV/MP3 audio, or PDF document.",
    )


@app.post("/api/analyze/sample-image", response_model=InvestigationResult)
async def analyze_sample_image(
    x_llm_provider: Optional[str] = Header(default=None),
    x_llm_api_key: Optional[str] = Header(default=None),
    x_llm_model: Optional[str] = Header(default=None),
    x_cf_account_id: Optional[str] = Header(default=None),
):
    """Run live ELA tamper heatmap + synthetic metadata forensics on a freshly generated spliced sample image."""
    img_bytes, fname = build_forensic_demo_image()
    cfg = _provider_from_headers(x_llm_provider, x_llm_api_key, x_llm_model, x_cf_account_id)
    return await run_investigation(
        text="Viral screenshot claims breaking emergency alert — verifying image splicing and synthetic metadata provenance.",
        image_bytes=img_bytes,
        filename=fname,
        input_type="image",
        provider_cfg=cfg,
    )


@app.get("/api/ledger")
async def get_ledger(verdict: Optional[str] = None, q: Optional[str] = None, limit: int = 30):
    items: list[LedgerSummaryItem] = list_investigations(verdict=verdict, query=q, limit=limit)
    stats = get_ledger_stats()
    return {"items": [i.model_dump() for i in items], "stats": stats}


@app.get("/api/ledger/{key}", response_model=InvestigationResult)
async def get_ledger_item(key: str):
    item = get_investigation(key)
    if not item:
        raise HTTPException(status_code=404, detail="Investigation dossier not found.")
    return item
