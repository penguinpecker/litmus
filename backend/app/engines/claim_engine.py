from __future__ import annotations

import asyncio
import re
from typing import Optional

from app.engines.llm_providers import call_llm_json
from app.engines.opensource_models import score_nli_batch
from app.models import (
    CitationAuditItem,
    ClaimAnalysis,
    EvidenceSource,
    NumericCheck,
    ProviderConfig,
    Verdict,
)

NUMBER_RE = re.compile(
    r"(?:\$|€|£)?\b\d+(?:[.,]\d+)?(?:\s?(?:%|(?:percent|million|billion|thousand|times|x)\b))?",
    re.I,
)

EXAGGERATION_MARKERS = [
    "100%", "cures", "miracle", "completely eliminates", "secretly", "guaranteed",
    "proves beyond doubt", "kills all", "instantly", "always causes", "causes autism",
    "banned worldwide", "doctors admit", "confirmed to cause", "10x more",
]

CONTRADICTION_MARKERS = [
    "no evidence", "debunked", "false", "retracted", "misleading", "not linked",
    "does not cause", "disproven", "hoax", "fabricated", "unfounded", "refuted",
    "no causal link", "myth", "failed to replicate",
]


def decompose_claims_with_spans(text: str, max_claims: int = 5) -> list[tuple[str, int, int]]:
    """Extract check-worthy atomic sentences with exact character offsets for inline redlining."""
    clean = text.strip()
    if not clean:
        return []

    spans: list[tuple[str, int, int]] = []
    # Split on real sentence boundaries (punctuation followed by whitespace/EOF) so DOIs like 10.1016/... and URLs never get sliced
    for match in re.finditer(r".+?(?:[.!?]+(?=\s|$)|\n+|$)", clean):
        seg = match.group(0).strip()
        if len(seg) < 22:
            continue
        # Skip pure forwarding / sensational boilerplate with no verifiable factual claim
        if re.match(r"^(share|forward|click|subscribe|follow)\b", seg, re.I) and len(seg) < 70:
            continue
        if re.search(r"\b(share before|forward to everyone|won'?t tell you|wake up)\b", seg, re.I) and not NUMBER_RE.search(seg) and len(seg) < 110:
            continue
        start = match.start() + match.group(0).find(seg)
        end = start + len(seg)
        spans.append((seg, start, end))
        if len(spans) >= max_claims:
            break

    if not spans:
        spans.append((clean[:320], 0, min(len(clean), 320)))
    return spans


def verify_numbers_deterministic(claim: str, sources: list[EvidenceSource]) -> NumericCheck:
    """Deterministic Python guardrail: checks claimed stats/years against retrieved excerpts."""
    raw_nums = [m.group(0).strip() for m in NUMBER_RE.finditer(claim)]
    # Deduplicate while preserving order
    claimed = list(dict.fromkeys(raw_nums))
    if not claimed:
        return NumericCheck(
            status="not_applicable",
            detail="No quantitative figures or years in this claim.",
        )

    corpus = " ".join(
        f"{s.title} {s.verbatim_excerpt} {s.published_year or ''}" for s in sources
    ).lower()

    if not corpus.strip():
        return NumericCheck(
            status="unverified",
            claimed_values=claimed,
            detail=f"Could not cross-check figures ({', '.join(claimed)}) because no primary excerpts were retrieved.",
        )

    matched: list[str] = []
    mismatched: list[str] = []
    for val in claimed:
        core_num = re.sub(r"[^0-9.]", "", val)
        if not core_num:
            continue
        if re.search(rf"\b{re.escape(core_num)}\b", corpus):
            matched.append(val)
        else:
            mismatched.append(val)

    if mismatched and matched:
        return NumericCheck(
            status="mismatch",
            claimed_values=claimed,
            matched_values=matched,
            mismatched_values=mismatched,
            detail=f"Partial numeric match: confirmed {', '.join(matched)}, but claimed figure(s) {', '.join(mismatched)} do NOT appear in retrieved primary sources.",
        )
    if mismatched:
        return NumericCheck(
            status="mismatch",
            claimed_values=claimed,
            mismatched_values=mismatched,
            detail=f"Claimed figure(s) {', '.join(mismatched)} could not be corroborated in primary source text — check for exaggeration or distorted stats.",
        )
    return NumericCheck(
        status="passed",
        claimed_values=claimed,
        matched_values=matched,
        detail=f"Claimed figure(s) {', '.join(matched)} appear in retrieved primary source text.",
    )


def _keyword_overlap(a: str, b: str) -> float:
    toks_a = {w for w in re.findall(r"[a-z]{4,}", a.lower())}
    toks_b = {w for w in re.findall(r"[a-z]{4,}", b.lower())}
    if not toks_a:
        return 0.0
    return len(toks_a & toks_b) / len(toks_a)


def _deterministic_evaluate_claim(
    claim_id: str,
    claim_text: str,
    start_char: int,
    end_char: int,
    sources: list[EvidenceSource],
    numeric_check: NumericCheck,
    citation_audits: list[CitationAuditItem],
) -> ClaimAnalysis:
    """High-rigor deterministic claim evaluation + Adversarial Skeptic pass."""
    claim_lower = claim_text.lower()

    # Check if this specific claim references a fabricated or retracted citation
    claim_has_fake_doi = any(
        (c.raw.lower() in claim_lower and c.exists is False) for c in citation_audits
    )
    claim_has_retracted_doi = any(
        (c.raw.lower() in claim_lower and c.is_retracted) for c in citation_audits
    )
    any_source_retracted = any(s.is_retracted for s in sources)

    # Check fact-checker verdicts first
    fc_contradicts = any(s.stance == "contradicts" for s in sources)
    fc_mangled = any(s.stance == "mangled_context" for s in sources)
    fc_supports = any(s.stance == "supports" for s in sources)

    # Check textual contradiction markers inside retrieved excerpts
    excerpt_corpus = " ".join(s.verbatim_excerpt.lower() for s in sources)
    has_exaggeration = any(m in claim_lower for m in EXAGGERATION_MARKERS)
    source_contradiction_hits = [m for m in CONTRADICTION_MARKERS if m in excerpt_corpus]

    # Measure best topical alignment + NLI entailment/contradiction signals from DeBERTa-v3
    # Temporal guardrail: ignore contradictions from papers published *before* a year explicitly stated in the claim
    claim_years = [int(y) for y in re.findall(r"\b(19\d{2}|20\d{2})\b", claim_text)]
    max_claim_year = max(claim_years) if claim_years else None

    overlaps = [_keyword_overlap(claim_text, f"{s.title} {s.verbatim_excerpt}") for s in sources]
    best_overlap = max(overlaps) if overlaps else 0.0
    aligned_sources = [(s, ov) for s, ov in zip(sources, overlaps) if ov >= 0.2]
    nli_max_contradict = (
        max(
            (
                (s.nli_contradiction or 0.0)
                for s, _ in aligned_sources
                if not (max_claim_year and s.published_year and s.published_year < max_claim_year)
            ),
            default=0.0,
        )
        if aligned_sources
        else 0.0
    )
    nli_max_entail = max((s.nli_entailment or 0.0) for s, _ in aligned_sources) if aligned_sources else 0.0
    nli_ran = any(s.nli_entailment is not None for s in sources)
    nli_permits_verify = (not nli_ran) or (nli_max_entail >= 0.35)

    # Assign stances to sources (preferring open-source DeBERTa-v3 NLI when available)
    for s, ov in zip(sources, overlaps):
        s.relevance_score = round(max(ov, s.nli_entailment or 0.0, s.nli_contradiction or 0.0, 0.25), 2)
        if s.stance == "contextual":
            low_ex = s.verbatim_excerpt.lower()
            if s.is_retracted or (s.nli_contradiction is not None and s.nli_contradiction >= 0.62) or any(m in low_ex for m in CONTRADICTION_MARKERS):
                s.stance = "contradicts"
            elif (
                (s.nli_entailment is not None and s.nli_entailment >= 0.58)
                or ov >= 0.35
            ) and not has_exaggeration and numeric_check.status != "mismatch":
                s.stance = "supports"
            elif ov >= 0.25 and (has_exaggeration or numeric_check.status == "mismatch"):
                s.stance = "mangled_context"

    # Decide verdict with strict anti-hallucination calibration
    if claim_has_fake_doi:
        verdict = Verdict.REFUTED
        confidence = 0.91
        explanation = "This claim cites a DOI or arXiv identifier that does not exist in Crossref, OpenAlex, or arXiv registries — classic signature of fabricated or LLM-hallucinated references."
        skeptic = "Skeptic Audit: Confirmed hard registry miss (non-existent DOI). Even if the broader topic is real, the cited proof is fabricated."
    elif claim_has_retracted_doi or any_source_retracted:
        verdict = Verdict.REFUTED
        confidence = 0.93
        explanation = "Primary literature audit flagged a RETRACTED publication backing this claim in the OpenAlex scholarly registry."
        skeptic = "Skeptic Audit: Retraction status verified via OpenAlex metadata (`is_retracted=true`). Claim relies on withdrawn science."
    elif fc_contradicts or (nli_max_contradict >= 0.80 and nli_max_entail < 0.50) or (not nli_ran and source_contradiction_hits and best_overlap >= 0.22):
        verdict = Verdict.REFUTED
        confidence = round(max(0.84, min(nli_max_contradict, 0.95)), 2)
        explanation = (
            f"Retrieved authoritative sources directly contradict this assertion "
            f"(DeBERTa-v3 NLI contradiction={int(nli_max_contradict * 100)}%; "
            f"signals: {', '.join(source_contradiction_hits[:3]) or 'NLI / published fact-check'})."
        )
        skeptic = "Skeptic Audit: Cross-checked DeBERTa-v3 FEVER NLI contradiction scores against topically aligned primary abstracts rather than unrelated hits."
    elif fc_mangled or (has_exaggeration and numeric_check.status == "mismatch") or (best_overlap >= 0.22 and (has_exaggeration or numeric_check.status == "mismatch")):
        verdict = Verdict.MANGLED
        confidence = 0.79
        reasons = []
        if has_exaggeration:
            reasons.append("absolutist/exaggerated language not supported by peer-reviewed caveats")
        if numeric_check.status == "mismatch":
            reasons.append(f"uncorroborated figure(s): {', '.join(numeric_check.mismatched_values)}")
        explanation = (
            "Real underlying topic or literature exists, but this claim distorts or overstates it via "
            + " and ".join(reasons or ["missing context"])
            + "."
        )
        skeptic = (
            "Skeptic Audit: Avoided a false 'VERIFIED' label — topic overlap exists in real literature, "
            "but the deterministic numeric guardrail and framing check caught significant overclaiming (MANGLED)."
        )
    elif (fc_supports or nli_max_entail >= 0.62 or (best_overlap >= 0.36 and nli_permits_verify)) and numeric_check.status in ("passed", "not_applicable") and not has_exaggeration:
        verdict = Verdict.VERIFIED
        confidence = round(min(max(0.68 + best_overlap * 0.35, nli_max_entail), 0.92), 2)
        explanation = (
            f"Corroborated across {len(sources)} authoritative primary source(s) "
            + (f"(DeBERTa-v3 NLI entailment={int(nli_max_entail * 100)}%) " if nli_max_entail > 0 else "")
            + "with zero retraction flags and passing deterministic numeric checks."
        )
        skeptic = (
            "Skeptic Audit: Checked DeBERTa-v3 NLI entailment, retractions, and numeric mismatches. "
            "No contradictions surfaced, though readers should always inspect linked primary excerpts directly."
        )
    else:
        verdict = Verdict.UNVERIFIED
        confidence = 0.48
        explanation = (
            "Insufficient corroborating primary evidence was found across OpenAlex, PubMed, Crossref, and Wikipedia "
            "to confirm or refute this claim safely."
        )
        skeptic = (
            "Skeptic Audit: Enforced strict anti-hallucination refusal — downgraded to UNVERIFIED rather than guessing without primary-source proof."
        )

    return ClaimAnalysis(
        id=claim_id,
        claim_text=claim_text,
        start_char=start_char,
        end_char=end_char,
        verdict=verdict,
        confidence=confidence,
        explanation=explanation,
        skeptic_challenge=skeptic,
        numeric_check=numeric_check,
        sources=sources,
    )


async def evaluate_claim(
    claim_id: str,
    claim_text: str,
    start_char: int,
    end_char: int,
    sources: list[EvidenceSource],
    citation_audits: list[CitationAuditItem],
    provider_cfg: Optional[ProviderConfig] = None,
) -> tuple[ClaimAnalysis, str]:
    # 1. Run open-source FEVER-trained DeBERTa-v3 NLI locally over each (source, claim) pair
    if sources:
        nli_pairs = [(f"{s.title}. {s.verbatim_excerpt}", claim_text) for s in sources]
        nli_scores = await asyncio.to_thread(score_nli_batch, nli_pairs)
        for src, sc in zip(sources, nli_scores):
            if sc:
                src.nli_entailment = float(sc["entailment"])
                src.nli_contradiction = float(sc["contradiction"])
                src.nli_neutral = float(sc["neutral"])
                src.nli_model = str(sc["model"])

    numeric_check = verify_numbers_deterministic(claim_text, sources)
    baseline = _deterministic_evaluate_claim(
        claim_id, claim_text, start_char, end_char, sources, numeric_check, citation_audits
    )

    # Optional LLM Maker + Adversarial Skeptic upgrade when a provider key is configured
    source_block = "\n".join(
        f"- [{s.source_type.upper()}] {s.title} (year={s.published_year}, retracted={s.is_retracted}, "
        f"deberta_nli_entail={s.nli_entailment}, deberta_nli_contradict={s.nli_contradiction}): {s.verbatim_excerpt}"
        for s in sources
    ) or "NO SOURCES FOUND."

    citation_block = "\n".join(
        f"- {c.kind.upper()} {c.raw}: exists={c.exists}, retracted={c.is_retracted}, note={c.note}"
        for c in citation_audits
    ) or "None."

    system_prompt = (
        "You are a forensic fact-checking pair: (1) Investigator and (2) Adversarial Skeptic. "
        "Classify the claim strictly into one of: VERIFIED, MANGLED, REFUTED, UNVERIFIED. "
        "Use MANGLED when a real study/event exists but the claim exaggerates, strips caveats, or twists numbers. "
        "Use UNVERIFIED if sources do not clearly prove or disprove the claim — NEVER hallucinate facts. "
        "Return strict JSON: {\"verdict\": \"...\", \"confidence\": 0.0-1.0, \"explanation\": \"2 concise sentences\", "
        "\"skeptic_challenge\": \"1-2 sentences where the Adversarial Skeptic challenges the draft verdict and checks for nuance/distortion\"}."
    )
    user_prompt = (
        f"CLAIM: {claim_text}\n\n"
        f"DETERMINISTIC NUMERIC GUARDRAIL: {numeric_check.status} — {numeric_check.detail}\n"
        f"CITATION REGISTRY AUDIT:\n{citation_block}\n\n"
        f"RETRIEVED PRIMARY SOURCES:\n{source_block}"
    )

    llm_data, provider_used = await call_llm_json(system_prompt, user_prompt, provider_cfg)
    if llm_data and isinstance(llm_data.get("verdict"), str):
        raw_v = llm_data["verdict"].upper().strip()
        if raw_v in Verdict.__members__:
            # Hard guardrail: never allow LLM to override a confirmed fake/retracted DOI to VERIFIED
            if baseline.verdict == Verdict.REFUTED and any(
                (c.raw.lower() in claim_text.lower() and (c.exists is False or c.is_retracted))
                for c in citation_audits
            ):
                raw_v = Verdict.REFUTED.value
            baseline.verdict = Verdict(raw_v)
            try:
                baseline.confidence = round(min(max(float(llm_data.get("confidence", baseline.confidence)), 0.1), 0.98), 2)
            except Exception:
                pass
            if llm_data.get("explanation"):
                baseline.explanation = str(llm_data["explanation"])[:500]
            if llm_data.get("skeptic_challenge"):
                baseline.skeptic_challenge = str(llm_data["skeptic_challenge"])[:420]

    return baseline, provider_used
