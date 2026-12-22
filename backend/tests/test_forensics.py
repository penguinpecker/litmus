from __future__ import annotations

import io
import wave

import numpy as np
from fastapi.testclient import TestClient

from app.engines.claim_engine import decompose_claims_with_spans, verify_numbers_deterministic
from app.engines.media_engine import analyze_audio_bytes, analyze_image_bytes
from app.engines.text_forensics import analyze_text_forensics
from app.main import app
from app.models import EvidenceSource
from app.sample_cases import build_forensic_demo_image


def test_text_forensics_unicode_and_citations():
    sample = (
        "In today's fast-paced world,\u200b SHOCKING BOMBSHELL!! "
        "Study 10.1016/S0140-6736(97)11096-0 and arXiv:2303.08774 prove 100% miracle cure!"
    )
    res = analyze_text_forensics(sample)
    assert res.invisible_unicode_count == 1
    assert res.clickbait_score > 0.3
    assert any(c.kind == "doi" and "10.1016" in c.raw for c in res.citation_audits)
    assert any(c.kind == "arxiv" and c.raw == "2303.08774" for c in res.citation_audits)


def test_deterministic_numeric_guardrail():
    src = EvidenceSource(
        id="s1",
        title="Clinical Study 2023",
        source_type="openalex",
        published_year=2023,
        verbatim_excerpt="Randomized study of 450 adults found a 12% reduction in symptoms.",
    )
    mismatch = verify_numbers_deterministic("A 2023 study proved 95% cure rate across 450 patients.", [src])
    assert mismatch.status == "mismatch"
    assert "95%" in mismatch.mismatched_values
    assert "2023" in mismatch.matched_values

    passed = verify_numbers_deterministic("A 2023 study of 450 adults showed 12% reduction.", [src])
    assert passed.status == "passed"


def test_image_ela_and_synthetic_metadata():
    img_bytes, fname = build_forensic_demo_image()
    res = analyze_image_bytes(img_bytes, fname)
    assert res.media_type == "image"
    assert res.ela_heatmap_data_url is not None and res.ela_heatmap_data_url.startswith("data:image/png;base64,")
    assert res.synthetic_likelihood == "confirmed_metadata"
    assert len(res.ai_generator_tags) >= 1


def test_audio_spectrogram_forensics():
    # Generate a 1-second 22050 Hz sine-wave WAV with silent gaps (mimicking sterile synthetic audio)
    sr = 22050
    t = np.linspace(0, 1.0, sr, endpoint=False)
    sig = (0.3 * np.sin(2 * np.pi * 440 * t) * 32767).astype(np.int16)
    sig[:4000] = 0
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(sig.tobytes())
    res = analyze_audio_bytes(buf.getvalue(), "test_voice.wav")
    assert res.media_type == "audio"
    assert res.spectrogram_data_url is not None and res.spectrogram_data_url.startswith("data:image/png;base64,")
    assert res.synthetic_likelihood == "elevated"


def test_api_health_and_sample_image_endpoint():
    with TestClient(app) as client:
        h = client.get("/api/health")
        assert h.status_code == 200
        assert h.json()["status"] == "ok"

        s = client.post("/api/analyze/sample-image")
        assert s.status_code == 200
        body = s.json()
        assert body["overall_verdict"] == "SYNTHETIC"
        assert body["media_forensics"]["ela_heatmap_data_url"].startswith("data:image/png;base64,")
        assert len(body["dossier_sha256"]) == 64

        ledger = client.get(f"/api/ledger/{body['dossier_sha256']}")
        assert ledger.status_code == 200
        assert ledger.json()["id"] == body["id"]
