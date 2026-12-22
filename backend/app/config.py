from __future__ import annotations

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "CounterProof Forensics API"
    db_path: str = str(_BACKEND_DIR / "data" / "counterproof.db")
    cors_origins: str = "*"

    # Open-source local Hugging Face ML forensics toggle & model IDs
    enable_opensource_ml: bool = True
    nli_model_id: str = "MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli"
    image_detector_model_id: str = "umm-maybe/AI-image-detector"
    text_detector_model_id: str = "Hello-SimpleAI/chatgpt-detector-roberta"

    # Optional server-side LLM provider keys (loaded from backend/.env or environment; BYOK headers override)
    openai_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"
    gemini_api_key: str | None = None
    groq_api_key: str | None = None
    anthropic_api_key: str | None = None
    cloudflare_api_token: str | None = None
    cloudflare_account_id: str | None = None
    ollama_base_url: str = "http://localhost:11434"
    google_factcheck_api_key: str | None = None

    # Optional Cloudflare Worker D1 edge sync URL
    cloudflare_edge_url: str | None = None


settings = Settings()
