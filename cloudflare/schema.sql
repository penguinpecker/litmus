-- CounterProof D1 / SQLite Schema
-- 100% compatible with both local SQLite (FastAPI) and Cloudflare D1 (Workers)

CREATE TABLE IF NOT EXISTS investigations (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    input_type TEXT NOT NULL,           -- 'text' | 'url' | 'image' | 'audio' | 'pdf'
    input_preview TEXT NOT NULL,
    source_url TEXT,
    overall_verdict TEXT NOT NULL,      -- 'VERIFIED' | 'MANGLED' | 'REFUTED' | 'SYNTHETIC' | 'UNVERIFIED'
    confidence REAL NOT NULL,
    summary TEXT NOT NULL,
    skeptic_note TEXT NOT NULL,
    dossier_sha256 TEXT NOT NULL,
    provider_used TEXT NOT NULL,
    payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_investigations_created_at ON investigations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_investigations_verdict ON investigations(overall_verdict);
CREATE INDEX IF NOT EXISTS idx_investigations_sha256 ON investigations(dossier_sha256);

CREATE TABLE IF NOT EXISTS claims (
    id TEXT PRIMARY KEY,
    investigation_id TEXT NOT NULL,
    claim_text TEXT NOT NULL,
    verdict TEXT NOT NULL,
    confidence REAL NOT NULL,
    numeric_check_status TEXT,
    evidence_count INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_claims_investigation_id ON claims(investigation_id);
