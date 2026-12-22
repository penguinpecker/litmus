from __future__ import annotations

from enum import Enum
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class Verdict(str, Enum):
    VERIFIED = "VERIFIED"
    MANGLED = "MANGLED"
    REFUTED = "REFUTED"
    SYNTHETIC = "SYNTHETIC"
    UNVERIFIED = "UNVERIFIED"


class ProviderConfig(BaseModel):
    provider: Literal[
        "auto",
        "deterministic",
        "gemini",
        "groq",
        "openai",
        "anthropic",
        "cloudflare",
        "ollama",
    ] = "auto"
    api_key: Optional[str] = None
    model: Optional[str] = None
    cf_account_id: Optional[str] = None


class AgentTraceStep(BaseModel):
    agent: str
    role: str
    status: Literal["completed", "skipped", "warning", "error"] = "completed"
    duration_ms: int
    summary: str
    tools_used: list[str] = Field(default_factory=list)


class EvidenceSource(BaseModel):
    id: str
    title: str
    source_type: Literal[
        "news",
        "openalex",
        "crossref",
        "pubmed",
        "arxiv",
        "wikipedia",
        "factcheck",
        "domain",
        "forensic",
    ]
    url: Optional[str] = None
    doi: Optional[str] = None
    published_year: Optional[int] = None
    cited_by_count: Optional[int] = None
    is_retracted: bool = False
    verbatim_excerpt: str
    stance: Literal["supports", "contradicts", "mangled_context", "contextual", "unverified"] = "contextual"
    relevance_score: float = 0.0
    nli_entailment: Optional[float] = None
    nli_contradiction: Optional[float] = None
    nli_neutral: Optional[float] = None
    nli_model: Optional[str] = None


class NumericCheck(BaseModel):
    status: Literal["passed", "mismatch", "unverified", "not_applicable"] = "not_applicable"
    claimed_values: list[str] = Field(default_factory=list)
    matched_values: list[str] = Field(default_factory=list)
    mismatched_values: list[str] = Field(default_factory=list)
    detail: str = ""


class ClaimAnalysis(BaseModel):
    id: str
    claim_text: str
    start_char: int = 0
    end_char: int = 0
    verdict: Verdict
    confidence: float = Field(ge=0.0, le=1.0)
    explanation: str
    skeptic_challenge: str
    numeric_check: NumericCheck = Field(default_factory=NumericCheck)
    sources: list[EvidenceSource] = Field(default_factory=list)


class CitationAuditItem(BaseModel):
    raw: str
    kind: Literal["doi", "arxiv", "url"]
    exists: Optional[bool] = None
    is_retracted: bool = False
    resolved_title: Optional[str] = None
    resolved_url: Optional[str] = None
    note: str = ""


class TextForensics(BaseModel):
    char_count: int
    word_count: int
    sentence_count: int
    invisible_unicode_count: int = 0
    homoglyph_count: int = 0
    burstiness_score: float = 0.0
    clickbait_score: float = 0.0
    clickbait_triggers: list[str] = Field(default_factory=list)
    ai_slop_signals: list[str] = Field(default_factory=list)
    roberta_ai_score: Optional[float] = None
    roberta_model: Optional[str] = None
    citation_audits: list[CitationAuditItem] = Field(default_factory=list)
    disclaimer: str = (
        "Stylometric AI-text cues are probabilistic indicators, never standalone proof. "
        "Verdicts prioritize verifiable citations, metadata, and primary-source evidence."
    )


class DomainForensics(BaseModel):
    url: str
    domain: str
    scraped_title: Optional[str] = None
    author: Optional[str] = None
    published_date: Optional[str] = None
    registrar: Optional[str] = None
    created_date: Optional[str] = None
    age_days: Optional[int] = None
    has_spf: Optional[bool] = None
    has_dmarc: Optional[bool] = None
    wayback_archived: Optional[bool] = None
    wayback_first_seen: Optional[str] = None
    wayback_url: Optional[str] = None
    risk_level: Literal["low", "medium", "high", "unknown"] = "unknown"
    flags: list[str] = Field(default_factory=list)


class MediaForensics(BaseModel):
    media_type: Literal["image", "audio"]
    filename: str
    sha256: str
    file_size_bytes: int
    summary_specs: str
    c2pa_detected: bool = False
    c2pa_detail: str = "No C2PA Content Credentials manifest found."
    exif_metadata: dict[str, str] = Field(default_factory=dict)
    ai_generator_tags: list[str] = Field(default_factory=list)
    ela_mean_diff: Optional[float] = None
    ela_peak_diff: Optional[float] = None
    ela_heatmap_data_url: Optional[str] = None
    original_preview_data_url: Optional[str] = None
    fft_high_freq_ratio: Optional[float] = None
    vit_ai_score: Optional[float] = None
    vit_model: Optional[str] = None
    spectrogram_data_url: Optional[str] = None
    synthetic_likelihood: Literal["low", "moderate", "elevated", "confirmed_metadata"] = "low"
    forensic_signals: list[str] = Field(default_factory=list)


class GraphNode(BaseModel):
    id: str
    label: str
    node_type: Literal["input", "claim", "source", "domain", "media", "skeptic"]
    verdict: Optional[str] = None
    meta: dict[str, Any] = Field(default_factory=dict)


class GraphEdge(BaseModel):
    source: str
    target: str
    relation: Literal["extracts", "supports", "contradicts", "mangled", "flags", "audits"]
    label: str = ""


class CounterProofCards(BaseModel):
    whatsapp: str
    x_post: str
    reddit: str
    markdown_dossier: str


class InvestigationResult(BaseModel):
    id: str
    created_at: str
    input_type: Literal["text", "url", "image", "audio", "pdf"]
    input_preview: str
    raw_text: str = ""
    source_url: Optional[str] = None
    overall_verdict: Verdict
    confidence: float = Field(ge=0.0, le=1.0)
    summary: str
    skeptic_note: str
    provider_used: str
    dossier_sha256: str
    claims: list[ClaimAnalysis] = Field(default_factory=list)
    text_forensics: Optional[TextForensics] = None
    domain_forensics: Optional[DomainForensics] = None
    media_forensics: Optional[MediaForensics] = None
    agent_trace: list[AgentTraceStep] = Field(default_factory=list)
    graph_nodes: list[GraphNode] = Field(default_factory=list)
    graph_edges: list[GraphEdge] = Field(default_factory=list)
    counter_proof: CounterProofCards


class LedgerSummaryItem(BaseModel):
    id: str
    created_at: str
    input_type: str
    input_preview: str
    source_url: Optional[str] = None
    overall_verdict: str
    confidence: float
    summary: str
    dossier_sha256: str
    provider_used: str


class AnalyzeTextRequest(BaseModel):
    text: Optional[str] = None
    url: Optional[str] = None
    sample_id: Optional[str] = None
