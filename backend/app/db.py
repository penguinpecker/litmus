from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Optional

from app.config import settings
from app.models import InvestigationResult, LedgerSummaryItem

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS investigations (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    input_type TEXT NOT NULL,
    input_preview TEXT NOT NULL,
    source_url TEXT,
    overall_verdict TEXT NOT NULL,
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
"""


def _connect() -> sqlite3.Connection:
    db_file = Path(settings.db_path)
    db_file.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_file))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.executescript(SCHEMA_SQL)
        conn.commit()


def save_investigation(result: InvestigationResult) -> None:
    payload = result.model_dump_json()
    with _connect() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO investigations (
                id, created_at, input_type, input_preview, source_url,
                overall_verdict, confidence, summary, skeptic_note,
                dossier_sha256, provider_used, payload_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                result.id,
                result.created_at,
                result.input_type,
                result.input_preview,
                result.source_url,
                result.overall_verdict.value,
                result.confidence,
                result.summary,
                result.skeptic_note,
                result.dossier_sha256,
                result.provider_used,
                payload,
            ),
        )
        conn.execute("DELETE FROM claims WHERE investigation_id = ?", (result.id,))
        for c in result.claims:
            conn.execute(
                """
                INSERT INTO claims (
                    id, investigation_id, claim_text, verdict, confidence,
                    numeric_check_status, evidence_count
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    f"{result.id}:{c.id}",
                    result.id,
                    c.claim_text,
                    c.verdict.value,
                    c.confidence,
                    c.numeric_check.status,
                    len(c.sources),
                ),
            )
        conn.commit()


def list_investigations(
    verdict: Optional[str] = None,
    query: Optional[str] = None,
    limit: int = 30,
) -> list[LedgerSummaryItem]:
    sql = (
        "SELECT id, created_at, input_type, input_preview, source_url, "
        "overall_verdict, confidence, summary, dossier_sha256, provider_used "
        "FROM investigations"
    )
    clauses: list[str] = []
    params: list[object] = []

    if verdict and verdict.upper() != "ALL":
        clauses.append("overall_verdict = ?")
        params.append(verdict.upper())
    if query:
        like = f"%{query.strip()}%"
        clauses.append("(input_preview LIKE ? OR summary LIKE ? OR dossier_sha256 LIKE ?)")
        params.extend([like, like, like])

    if clauses:
        sql += " WHERE " + " AND ".join(clauses)
    sql += " ORDER BY created_at DESC LIMIT ?"
    params.append(min(max(limit, 1), 100))

    with _connect() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [LedgerSummaryItem(**dict(r)) for r in rows]


def get_investigation(key: str) -> Optional[InvestigationResult]:
    with _connect() as conn:
        row = conn.execute(
            "SELECT payload_json FROM investigations WHERE id = ? OR dossier_sha256 = ? LIMIT 1",
            (key, key),
        ).fetchone()
    if not row:
        return None
    return InvestigationResult.model_validate(json.loads(row["payload_json"]))


def get_ledger_stats() -> dict[str, int]:
    with _connect() as conn:
        total = conn.execute("SELECT COUNT(*) FROM investigations").fetchone()[0]
        rows = conn.execute(
            "SELECT overall_verdict, COUNT(*) AS cnt FROM investigations GROUP BY overall_verdict"
        ).fetchall()
    counts = {r["overall_verdict"]: r["cnt"] for r in rows}
    return {"total": total, **counts}
