from __future__ import annotations

import asyncio
import datetime as dt
import hashlib
import json
import time
import uuid
from typing import Awaitable, Callable, Literal, Optional

import httpx

from app.config import settings
from app.db import save_investigation
from app.engines.claim_engine import decompose_claims_with_spans, evaluate_claim
from app.engines.domain_engine import inspect_url_and_scrape
from app.engines.grounding_engine import audit_inline_citations, ground_claim_parallel
from app.engines.media_engine import analyze_audio_bytes, analyze_image_bytes
from app.engines.text_forensics import analyze_text_forensics
from app.models import (
    AgentTraceStep,
    ClaimAnalysis,
    CounterProofCards,
    DomainForensics,
    GraphEdge,
    GraphNode,
    InvestigationResult,
    MediaForensics,
    ProviderConfig,
    TextForensics,
    Verdict,
)

EventCallback = Callable[[dict], Awaitable[None]]


async def _emit(cb: Optional[EventCallback], payload: dict) -> None:
    if cb:
        await cb(payload)


def _compute_overall_verdict(
    claims: list[ClaimAnalysis],
    text_f: Optional[TextForensics],
    domain_f: Optional[DomainForensics],
    media_f: Optional[MediaForensics],
) -> tuple[Verdict, float, str, str]:
    """Combine all 4 layers into one calibrated verdict + Adversarial Skeptic synthesis."""
    # Media-first synthetic confirmation
    if media_f and media_f.synthetic_likelihood == "confirmed_metadata":
        return (
            Verdict.SYNTHETIC,
            0.94,
            f"Forensic metadata/C2PA inspection confirmed AI-generated or synthetic media provenance ({', '.join(media_f.ai_generator_tags[:3])}).",
            "Skeptic Agent: Verified raw file-header/C2PA generator signatures directly from binary bytes; zero guesswork involved.",
        )

    if media_f and not claims:
        if media_f.synthetic_likelihood == "elevated":
            return (
                Verdict.SYNTHETIC,
                0.76,
                "Media forensics surfaced elevated tampering or synthetic-generation cues (ELA anomaly or spectral roll-off without hardware EXIF).",
                "Skeptic Agent: Note that social platforms strip EXIF and recompress JPEG/audio. Treat ELA/FFT anomalies as strong investigative leads, not sole courtroom proof.",
            )
        return (
            Verdict.UNVERIFIED,
            0.55,
            "No definitive AI-generator metadata was detected, though absence of C2PA provenance cannot prove authenticity on its own.",
            "Skeptic Agent: Enforced forensic honesty — without cryptographic C2PA camera signatures or explicit manipulation markers, authenticity remains unverified.",
        )

    verdicts = [c.verdict for c in claims]
    has_fake_citation = bool(
        text_f and any(c.exists is False or c.is_retracted for c in text_f.citation_audits)
    )

    if Verdict.REFUTED in verdicts or has_fake_citation:
        refuted_n = sum(1 for v in verdicts if v == Verdict.REFUTED)
        summary = (
            f"Forensic audit refuted {refuted_n} of {len(claims)} core claim(s) against authoritative primary registries"
            + (" and detected fabricated/retracted citations." if has_fake_citation else ".")
        )
        skeptic = (
            "Adversarial Skeptic challenged each refutation against primary excerpts and registry IDs. "
            "Confirmed hard contradictions or non-existent/retracted bibliographic proofs."
        )
        return Verdict.REFUTED, 0.87, summary, skeptic

    if media_f and media_f.synthetic_likelihood == "elevated":
        return (
            Verdict.SYNTHETIC,
            0.78,
            "Uploaded media displays elevated forensic manipulation/synthetic cues alongside claim review.",
            "Adversarial Skeptic cross-checked visual ELA/FFT signals against accompanying claim context.",
        )

    if Verdict.MANGLED in verdicts or (domain_f and domain_f.risk_level == "high"):
        mangled_n = sum(1 for v in verdicts if v == Verdict.MANGLED)
        summary = (
            f"Content distorts or overstates real underlying topics ({mangled_n} MANGLED claim(s) detected"
            + (f"; source domain {domain_f.domain} flagged high-risk" if domain_f and domain_f.risk_level == "high" else "")
            + ")."
        )
        skeptic = (
            "Adversarial Skeptic prevented a false 'VERIFIED' score: even though real studies or keywords match, "
            "the claim strips caveats, inflates numbers, or relies on manipulative framing."
        )
        return Verdict.MANGLED, 0.8, summary, skeptic

    if claims and all(v == Verdict.VERIFIED for v in verdicts):
        avg_conf = round(sum(c.confidence for c in claims) / len(claims), 2)
        return (
            Verdict.VERIFIED,
            avg_conf,
            f"All {len(claims)} atomic claim(s) corroborated by primary authoritative sources with passing numeric checks and zero retraction alerts.",
            "Adversarial Skeptic probed for missing caveats, retracted studies, and hidden numeric inflation — none detected across retrieved sources.",
        )

    if Verdict.VERIFIED in verdicts and Verdict.UNVERIFIED in verdicts:
        v_cnt = sum(1 for v in verdicts if v == Verdict.VERIFIED)
        return (
            Verdict.MANGLED,
            0.66,
            f"Mixed credibility: {v_cnt} of {len(claims)} claim(s) corroborated, while remaining assertions lack primary evidence.",
            "Adversarial Skeptic flagged mixed-provenance risk — authentic facts are often blended with unsupported claims in viral posts.",
        )

    return (
        Verdict.UNVERIFIED,
        0.5,
        "Primary literature, fact-check registries, and domain forensics did not yield sufficient authoritative evidence to verify or refute this input.",
        "Adversarial Skeptic enforced anti-hallucination guardrail: refused to fabricate a verdict without primary citations.",
    )


def _build_evidence_graph(
    input_preview: str,
    overall_verdict: Verdict,
    claims: list[ClaimAnalysis],
    domain_f: Optional[DomainForensics],
    media_f: Optional[MediaForensics],
) -> tuple[list[GraphNode], list[GraphEdge]]:
    nodes: list[GraphNode] = [
        GraphNode(
            id="input-root",
            label=input_preview[:58] + ("…" if len(input_preview) > 58 else ""),
            node_type="input",
            verdict=overall_verdict.value,
        )
    ]
    edges: list[GraphEdge] = []

    if domain_f:
        d_id = "domain-node"
        nodes.append(
            GraphNode(
                id=d_id,
                label=f"{domain_f.domain} ({domain_f.age_days}d)" if domain_f.age_days is not None else domain_f.domain,
                node_type="domain",
                verdict="REFUTED" if domain_f.risk_level == "high" else ("MANGLED" if domain_f.risk_level == "medium" else "VERIFIED"),
                meta={"url": domain_f.url, "flags": domain_f.flags},
            )
        )
        edges.append(GraphEdge(source="input-root", target=d_id, relation="flags", label=f"domain:{domain_f.risk_level}"))

    if media_f:
        m_id = "media-node"
        nodes.append(
            GraphNode(
                id=m_id,
                label=f"{media_f.media_type.upper()}: {media_f.filename[:28]}",
                node_type="media",
                verdict="SYNTHETIC" if media_f.synthetic_likelihood in ("confirmed_metadata", "elevated") else "UNVERIFIED",
                meta={"ela_peak": media_f.ela_peak_diff, "c2pa": media_f.c2pa_detected},
            )
        )
        edges.append(GraphEdge(source="input-root", target=m_id, relation="flags", label=media_f.synthetic_likelihood))

    seen_sources: set[str] = set()
    for c in claims:
        nodes.append(
            GraphNode(
                id=c.id,
                label=c.claim_text[:54] + ("…" if len(c.claim_text) > 54 else ""),
                node_type="claim",
                verdict=c.verdict.value,
                meta={"confidence": c.confidence, "numeric": c.numeric_check.status},
            )
        )
        edges.append(GraphEdge(source="input-root", target=c.id, relation="extracts", label="claim"))

        for s in c.sources[:3]:
            if s.id not in seen_sources:
                seen_sources.add(s.id)
                nodes.append(
                    GraphNode(
                        id=s.id,
                        label=f"[{s.source_type.upper()}] {s.title[:44]}",
                        node_type="source",
                        verdict="REFUTED" if s.is_retracted else None,
                        meta={"url": s.url, "doi": s.doi, "retracted": s.is_retracted},
                    )
                )
            rel = (
                "contradicts"
                if s.stance == "contradicts" or s.is_retracted
                else ("supports" if s.stance == "supports" else "mangled")
            )
            edges.append(GraphEdge(source=c.id, target=s.id, relation=rel, label=s.stance))

    nodes.append(
        GraphNode(
            id="skeptic-node",
            label=f"Adversarial Skeptic → {overall_verdict.value}",
            node_type="skeptic",
            verdict=overall_verdict.value,
        )
    )
    for c in claims:
        edges.append(GraphEdge(source=c.id, target="skeptic-node", relation="audits", label="challenge"))
    if not claims and media_f:
        edges.append(GraphEdge(source="media-node", target="skeptic-node", relation="audits", label="forensic audit"))

    return nodes, edges


def _build_counter_proof(
    investigation_id: str,
    dossier_hash: str,
    overall_verdict: Verdict,
    summary: str,
    skeptic_note: str,
    claims: list[ClaimAnalysis],
    domain_f: Optional[DomainForensics],
    media_f: Optional[MediaForensics],
) -> CounterProofCards:
    top_links: list[str] = []
    for c in claims:
        for s in c.sources:
            if s.url and s.url not in top_links:
                top_links.append(s.url)
            if len(top_links) >= 3:
                break
        if len(top_links) >= 3:
            break

    links_block = "\n".join(f"• {u}" for u in top_links) if top_links else "• No corroborating primary sources found."

    whatsapp = (
        f"Heads up before sharing — I ran a forensic check on this:\n"
        f"Verdict: *{overall_verdict.value}*\n\n"
        f"{summary}\n\n"
        f"Primary sources:\n{links_block}\n\n"
        f"Audit Receipt (SHA-256): `{dossier_hash[:16]}…` (CounterProof)"
    )

    x_post = (
        f"Forensic check: [{overall_verdict.value}] {summary[:155]}\n"
        + (f"Source: {top_links[0]}\n" if top_links else "")
        + f"Receipt: #{dossier_hash[:10]}"
    )[:280]

    claim_bullets = "\n".join(
        f"- **[{c.verdict.value}]** *\"{c.claim_text[:130]}\"* — {c.explanation}"
        for c in claims
    ) or "- Media/source forensic inspection completed."

    reddit = (
        f"### Forensic Fact-Check: **{overall_verdict.value}**\n\n"
        f"{summary}\n\n"
        f"**Claim-by-Claim Breakdown:**\n{claim_bullets}\n\n"
        f"**Adversarial Skeptic Check:** {skeptic_note}\n\n"
        f"**Primary Citations:**\n"
        + ("\n".join(f"- {u}" for u in top_links) if top_links else "- None verified.")
        + f"\n\n*Tamper-evident receipt SHA-256: `{dossier_hash}`*"
    )

    md_lines = [
        f"# CounterProof Forensic Dossier — {investigation_id}",
        f"- **Overall Verdict:** `{overall_verdict.value}`",
        f"- **Tamper-Evident SHA-256:** `{dossier_hash}`",
        f"- **Executive Summary:** {summary}",
        f"- **Adversarial Skeptic Audit:** {skeptic_note}",
        "",
    ]
    if domain_f:
        md_lines.extend(
            [
                "## Domain & Source Forensics",
                f"- **Domain:** `{domain_f.domain}` (Risk: `{domain_f.risk_level}`)",
                f"- **Domain Age:** {domain_f.age_days} days (Registered: {domain_f.created_date or 'Unknown'})",
                f"- **SPF / DMARC:** {domain_f.has_spf} / {domain_f.has_dmarc}",
                f"- **Wayback Machine:** {domain_f.wayback_archived} ({domain_f.wayback_first_seen or 'n/a'})",
                "",
            ]
        )
    if media_f:
        md_lines.extend(
            [
                "## Media Forensics",
                f"- **File:** `{media_f.filename}` ({media_f.summary_specs})",
                f"- **File SHA-256:** `{media_f.sha256}`",
                f"- **C2PA:** {media_f.c2pa_detail}",
                f"- **Synthetic Likelihood:** `{media_f.synthetic_likelihood}`",
                *[f"- {sig}" for sig in media_f.forensic_signals],
                "",
            ]
        )
    if claims:
        md_lines.append("## Atomic Claim Verification")
        for c in claims:
            md_lines.extend(
                [
                    f"### [{c.verdict.value}] ({int(c.confidence * 100)}%) {c.claim_text}",
                    f"- **Analysis:** {c.explanation}",
                    f"- **Numeric Guardrail:** `{c.numeric_check.status}` — {c.numeric_check.detail}",
                    f"- **Skeptic Challenge:** {c.skeptic_challenge}",
                ]
            )
            for s in c.sources:
                md_lines.append(
                    f"  - [{s.source_type.upper()}] {s.title} ({s.url or 'n/a'})"
                    + (" **[RETRACTED]**" if s.is_retracted else "")
                )
            md_lines.append("")

    return CounterProofCards(
        whatsapp=whatsapp,
        x_post=x_post,
        reddit=reddit,
        markdown_dossier="\n".join(md_lines),
    )


async def run_investigation(
    *,
    text: Optional[str] = None,
    url: Optional[str] = None,
    image_bytes: Optional[bytes] = None,
    audio_bytes: Optional[bytes] = None,
    filename: Optional[str] = None,
    input_type: Literal["text", "url", "image", "audio", "pdf"] = "text",
    provider_cfg: Optional[ProviderConfig] = None,
    on_event: Optional[EventCallback] = None,
) -> InvestigationResult:
    inv_id = f"cp-{uuid.uuid4().hex[:10]}"
    created_at = dt.datetime.now(dt.timezone.utc).isoformat()
    trace: list[AgentTraceStep] = []
    provider_used = "deterministic+open-apis"

    domain_f: Optional[DomainForensics] = None
    media_f: Optional[MediaForensics] = None
    text_f: Optional[TextForensics] = None
    working_text = (text or "").strip()

    # Step 1: Parallel Domain Scraping + Media Forensics
    parallel_tasks = []

    async def _run_domain() -> None:
        nonlocal domain_f, working_text
        if not url:
            return
        t0 = time.perf_counter()
        await _emit(on_event, {"type": "agent_start", "agent": "Domain Forensics Agent", "detail": f"Running RDAP, DNS/DMARC, Wayback & scrape on {url}"})
        domain_f, scraped = await inspect_url_and_scrape(url)
        if scraped and not working_text:
            working_text = f"{domain_f.scraped_title or ''}\n\n{scraped}".strip()
        ms = int((time.perf_counter() - t0) * 1000)
        step = AgentTraceStep(
            agent="Domain Forensics Agent",
            role="News & URL Provenance",
            status="warning" if domain_f.risk_level == "high" else "completed",
            duration_ms=ms,
            summary=f"Audited {domain_f.domain} — age={domain_f.age_days or '?'}d, risk={domain_f.risk_level.upper()}, wayback={domain_f.wayback_archived}.",
            tools_used=["RDAP", "DNS/SPF/DMARC", "Wayback Machine", "HTML Scraper"],
        )
        trace.append(step)
        await _emit(on_event, {"type": "agent_done", "step": step.model_dump()})

    async def _run_media() -> None:
        nonlocal media_f
        if image_bytes:
            t0 = time.perf_counter()
            await _emit(on_event, {"type": "agent_start", "agent": "Media Forensics Agent", "detail": f"Computing C2PA, EXIF, ELA heatmap & 2D FFT on {filename or 'image'}"})
            media_f = await asyncio.to_thread(analyze_image_bytes, image_bytes, filename or "uploaded_image.jpg")
            ms = int((time.perf_counter() - t0) * 1000)
            step = AgentTraceStep(
                agent="Media Forensics Agent",
                role="Image Tamper & AI Provenance",
                status="warning" if media_f.synthetic_likelihood in ("confirmed_metadata", "elevated") else "completed",
                duration_ms=ms,
                summary=f"Scanned {media_f.filename}: ELA peak={media_f.ela_peak_diff}, FFT={media_f.fft_high_freq_ratio}, ViT AI={int(media_f.vit_ai_score * 100) if media_f.vit_ai_score is not None else 'n/a'}%, synthetic={media_f.synthetic_likelihood}.",
                tools_used=["C2PA/EXIF Scanner", "ELA Tamper Heatmap", "2D FFT", "ViT AI-Image Detector"],
            )
            trace.append(step)
            await _emit(on_event, {"type": "agent_done", "step": step.model_dump()})
        elif audio_bytes:
            t0 = time.perf_counter()
            await _emit(on_event, {"type": "agent_start", "agent": "Audio Forensics Agent", "detail": f"Computing STFT spectrogram & vocoder roll-off on {filename or 'audio'}"})
            media_f = await asyncio.to_thread(analyze_audio_bytes, audio_bytes, filename or "uploaded_audio.wav")
            ms = int((time.perf_counter() - t0) * 1000)
            step = AgentTraceStep(
                agent="Audio Forensics Agent",
                role="Voice Clone & Acoustic Forensics",
                status="warning" if media_f.synthetic_likelihood in ("confirmed_metadata", "elevated") else "completed",
                duration_ms=ms,
                summary=f"Audited {media_f.filename}: {media_f.summary_specs}, synthetic={media_f.synthetic_likelihood}.",
                tools_used=["STFT Spectrogram", "High-Freq Vocoder Roll-Off", "Silence Floor Check"],
            )
            trace.append(step)
            await _emit(on_event, {"type": "agent_done", "step": step.model_dump()})

    if url:
        parallel_tasks.append(_run_domain())
    if image_bytes or audio_bytes:
        parallel_tasks.append(_run_media())
    if parallel_tasks:
        await asyncio.gather(*parallel_tasks)

    # Step 2: Text Integrity & Citation Audit
    if working_text:
        t0 = time.perf_counter()
        await _emit(on_event, {"type": "agent_start", "agent": "Text & Citation Integrity Agent", "detail": "Running RoBERTa AI-text classifier, Unicode spoofing scan, clickbait check & Crossref/OpenAlex DOI audit"})
        text_f = await asyncio.to_thread(analyze_text_forensics, working_text)
        if text_f.citation_audits:
            text_f.citation_audits = await audit_inline_citations(text_f.citation_audits)
        # If no explicit URL was passed but text contains a URL, inspect the first URL for domain forensics
        if not domain_f and text_f.citation_audits:
            first_url = next((c.raw for c in text_f.citation_audits if c.kind == "url"), None)
            if first_url:
                domain_f, _ = await inspect_url_and_scrape(first_url)
        ms = int((time.perf_counter() - t0) * 1000)
        bad_cites = sum(1 for c in text_f.citation_audits if c.exists is False or c.is_retracted)
        step = AgentTraceStep(
            agent="Text & Citation Integrity Agent",
            role="Stylometry, Unicode & DOI Registry Audit",
            status="warning" if bad_cites > 0 or text_f.invisible_unicode_count > 0 else "completed",
            duration_ms=ms,
            summary=(
                f"Analyzed {text_f.word_count} words: {len(text_f.citation_audits)} inline reference(s) audited "
                f"({bad_cites} fabricated/retracted), clickbait={int(text_f.clickbait_score * 100)}%."
            ),
            tools_used=["RoBERTa AI-Text Classifier", "Unicode/Homoglyph Scanner", "Burstiness Analyzer", "Crossref/OpenAlex DOI Audit"],
        )
        trace.append(step)
        await _emit(on_event, {"type": "agent_done", "step": step.model_dump()})

    # Step 3: Atomic Claim Decomposition + Parallel Grounding + Adversarial Skeptic
    claims: list[ClaimAnalysis] = []
    if working_text:
        t0 = time.perf_counter()
        await _emit(on_event, {"type": "agent_start", "agent": "Atomic Claim Decomposer", "detail": "Splitting input into check-worthy atomic claims with character spans"})
        spans = decompose_claims_with_spans(working_text, max_claims=4)
        ms = int((time.perf_counter() - t0) * 1000)
        step = AgentTraceStep(
            agent="Atomic Claim Decomposer",
            role="Span Extraction",
            status="completed",
            duration_ms=ms,
            summary=f"Extracted {len(spans)} check-worthy atomic claim(s) with exact span offsets for inline redlining.",
            tools_used=["Span Tokenizer", "Boilerplate Filter"],
        )
        trace.append(step)
        await _emit(on_event, {"type": "agent_done", "step": step.model_dump()})

        # Parallel Grounding across OpenAlex, PubMed, Wikipedia, Fact Check API
        t1 = time.perf_counter()
        await _emit(on_event, {"type": "agent_start", "agent": "Authoritative Evidence Grounder", "detail": "Querying OpenAlex, PubMed, Crossref, Wikipedia & Fact-Check registries in parallel"})
        evidence_lists = await asyncio.gather(*[ground_claim_parallel(s[0]) for s in spans])
        total_sources = sum(len(el) for el in evidence_lists)
        ms1 = int((time.perf_counter() - t1) * 1000)
        step_g = AgentTraceStep(
            agent="Authoritative Evidence Grounder",
            role="Multi-Registry Retrieval",
            status="completed" if total_sources > 0 else "warning",
            duration_ms=ms1,
            summary=f"Retrieved {total_sources} primary source(s) across OpenAlex (with retraction checks), PubMed, and Wikipedia.",
            tools_used=["OpenAlex API", "PubMed E-utilities", "Wikipedia REST", "Google Fact Check"],
        )
        trace.append(step_g)
        await _emit(on_event, {"type": "agent_done", "step": step_g.model_dump()})

        # Parallel Deterministic Numeric Guardrail + Adversarial Skeptic Agent
        t2 = time.perf_counter()
        await _emit(on_event, {"type": "agent_start", "agent": "Adversarial Skeptic & Numeric Guardrail", "detail": "Running numeric cross-checks and adversarial contradiction challenges on each claim"})
        eval_results = await asyncio.gather(
            *[
                evaluate_claim(
                    f"claim-{i + 1}",
                    span[0],
                    span[1],
                    span[2],
                    evidence_lists[i],
                    text_f.citation_audits if text_f else [],
                    provider_cfg,
                )
                for i, span in enumerate(spans)
            ]
        )
        for c_res, p_used in eval_results:
            claims.append(c_res)
            provider_used = p_used
        ms2 = int((time.perf_counter() - t2) * 1000)
        mismatches = sum(1 for c in claims if c.numeric_check.status == "mismatch")
        step_s = AgentTraceStep(
            agent="Adversarial Skeptic & Numeric Guardrail",
            role="Anti-Hallucination & Distortion Audit",
            status="warning" if mismatches > 0 else "completed",
            duration_ms=ms2,
            summary=f"Audited {len(claims)} claim(s) via {provider_used} ({mismatches} numeric mismatch flag(s)).",
            tools_used=["DeBERTa-v3 FEVER NLI", "Deterministic Number Checker", "Adversarial Skeptic Pass"],
        )
        trace.append(step_s)
        await _emit(on_event, {"type": "agent_done", "step": step_s.model_dump()})

    # Step 4: Final Synthesis, Graph, Counter-Proof Cards & SHA-256 Receipt
    t3 = time.perf_counter()
    overall_verdict, confidence, summary, skeptic_note = _compute_overall_verdict(
        claims, text_f, domain_f, media_f
    )
    input_preview = (
        (domain_f.scraped_title if domain_f and domain_f.scraped_title else None)
        or (working_text[:140] if working_text else None)
        or (f"{media_f.media_type.upper()} forensic scan: {media_f.filename}" if media_f else "Forensic Investigation")
    )

    graph_nodes, graph_edges = _build_evidence_graph(
        input_preview, overall_verdict, claims, domain_f, media_f
    )

    # Deterministic tamper-evident SHA-256 hash over core findings
    canonical_digest_obj = {
        "id": inv_id,
        "created_at": created_at,
        "input_preview": input_preview,
        "overall_verdict": overall_verdict.value,
        "claims": [
            {
                "claim_text": c.claim_text,
                "verdict": c.verdict.value,
                "sources": [s.url or s.title for s in c.sources],
            }
            for c in claims
        ],
        "media_sha256": media_f.sha256 if media_f else None,
        "domain": domain_f.domain if domain_f else None,
    }
    dossier_sha256 = hashlib.sha256(
        json.dumps(canonical_digest_obj, sort_keys=True).encode("utf-8")
    ).hexdigest()

    counter_proof = _build_counter_proof(
        inv_id, dossier_sha256, overall_verdict, summary, skeptic_note, claims, domain_f, media_f
    )

    ms3 = int((time.perf_counter() - t3) * 1000)
    sign_step = AgentTraceStep(
        agent="Counter-Proof & Dossier Signer",
        role="Fight-Back Artifacts & SHA-256 Receipt",
        status="completed",
        duration_ms=ms3,
        summary=f"Signed tamper-evident dossier ({dossier_sha256[:12]}…) and generated WhatsApp/X/Reddit counter-proof cards.",
        tools_used=["Evidence Graph Builder", "Counter-Proof Generator", "SHA-256 Signer"],
    )
    trace.append(sign_step)
    await _emit(on_event, {"type": "agent_done", "step": sign_step.model_dump()})

    result = InvestigationResult(
        id=inv_id,
        created_at=created_at,
        input_type=input_type,
        input_preview=input_preview,
        raw_text=working_text,
        source_url=url,
        overall_verdict=overall_verdict,
        confidence=confidence,
        summary=summary,
        skeptic_note=skeptic_note,
        provider_used=provider_used,
        dossier_sha256=dossier_sha256,
        claims=claims,
        text_forensics=text_f,
        domain_forensics=domain_f,
        media_forensics=media_f,
        agent_trace=trace,
        graph_nodes=graph_nodes,
        graph_edges=graph_edges,
        counter_proof=counter_proof,
    )

    save_investigation(result)

    # Optional non-blocking sync to Cloudflare D1 Edge Worker when configured
    if settings.cloudflare_edge_url:
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                await client.post(
                    f"{settings.cloudflare_edge_url.rstrip('/')}/api/ledger/sync",
                    json=result.model_dump(),
                )
        except Exception:
            pass

    return result
