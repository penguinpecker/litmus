from __future__ import annotations

import math
import re

from app.engines.opensource_models import score_ai_text
from app.models import CitationAuditItem, TextForensics

# Zero-width, bidi override, and invisible watermark codepoints
INVISIBLE_CHARS = {
    "\u200b",  # zero-width space
    "\u200c",  # zero-width non-joiner
    "\u200d",  # zero-width joiner
    "\u2060",  # word joiner
    "\ufeff",  # BOM / zero-width no-break space
    "\u202a",
    "\u202b",
    "\u202c",
    "\u202d",
    "\u202e",  # right-to-left override (spoofing)
    "\u00ad",  # soft hyphen
}

# Common Cyrillic/Greek lookalike homoglyphs inside Latin text
HOMOGLYPH_CHARS = set("аеорсухАВЕКМНОРСТХіјѕѵ")

CLICKBAIT_PATTERNS = [
    (r"\b(shocking|bombshell|exposed|mainstream media won'?t tell you|they don'?t want you to know)\b", "Conspiratorial / sensational framing"),
    (r"\b(share before (it'?s|they) delete|forward to everyone|urgent warning|wake up)\b", "Viral urgency / forwarding pressure"),
    (r"\b(100% proven|miracle cure|doctors hate|silenced by|big pharma|secretly)\b", "Absolutist / pseudoscientific trigger"),
    (r"!{2,}", "Excessive exclamation punctuation"),
    (r"\b[A-Z]{5,}\b(?:\s+\b[A-Z]{5,}\b){2,}", "Extended ALL-CAPS shouting"),
]

AI_SLOP_PHRASES = [
    "delve into",
    "in today's fast-paced world",
    "it is important to note that",
    "a testament to",
    "navigating the complexities",
    "underscores the importance",
    "in conclusion, it is clear",
    "game-changing breakthrough",
    "ever-evolving landscape",
    "tapestry of",
]

DOI_RE = re.compile(r"\b(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)\b")
ARXIV_RE = re.compile(r"\barXiv:(\d{4}\.\d{4,5}(?:v\d+)?)\b", re.I)
URL_RE = re.compile(r"https?://[^\s\)\]>\"']+")


def extract_citations(text: str) -> list[CitationAuditItem]:
    items: list[CitationAuditItem] = []
    seen: set[str] = set()

    for m in DOI_RE.finditer(text):
        raw = m.group(1).rstrip(".,;:")
        if raw not in seen:
            seen.add(raw)
            items.append(CitationAuditItem(raw=raw, kind="doi"))

    for m in ARXIV_RE.finditer(text):
        raw = m.group(1)
        if raw not in seen:
            seen.add(raw)
            items.append(CitationAuditItem(raw=raw, kind="arxiv"))

    for m in URL_RE.finditer(text):
        raw = m.group(0).rstrip(".,;:")
        if raw not in seen and "doi.org/" not in raw.lower():
            seen.add(raw)
            items.append(CitationAuditItem(raw=raw, kind="url"))

    return items[:12]


def analyze_text_forensics(text: str) -> TextForensics:
    clean = text.strip()
    words = re.findall(r"\b[\w'-]+\b", clean)
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", clean) if len(s.strip()) > 3]

    invisible_count = sum(1 for ch in text if ch in INVISIBLE_CHARS)
    # Count homoglyphs only when mixed with Latin letters
    has_latin = bool(re.search(r"[A-Za-z]", text))
    homoglyph_count = sum(1 for ch in text if has_latin and ch in HOMOGLYPH_CHARS)

    # Burstiness proxy: coefficient of variation of sentence lengths
    # Human prose tends to vary more widely; uniform template prose clusters tightly
    if len(sentences) >= 3:
        lengths = [len(re.findall(r"\b\w+\b", s)) for s in sentences]
        mean_len = sum(lengths) / len(lengths)
        variance = sum((l - mean_len) ** 2 for l in lengths) / len(lengths)
        std_dev = math.sqrt(variance)
        burstiness = round(min(std_dev / max(mean_len, 1.0), 1.5), 3)
    else:
        burstiness = 0.5

    clickbait_triggers: list[str] = []
    for pat, label in CLICKBAIT_PATTERNS:
        if re.search(pat, clean, re.I):
            clickbait_triggers.append(label)

    clickbait_score = round(min(len(clickbait_triggers) * 0.24, 1.0), 2)

    ai_signals: list[str] = []
    lower = clean.lower()
    matched_slop = [p for p in AI_SLOP_PHRASES if p in lower]
    if matched_slop:
        ai_signals.append(f"High-frequency LLM boilerplate phrases detected ({', '.join(matched_slop[:3])})")
    if invisible_count > 0:
        ai_signals.append(
            f"{invisible_count} invisible/zero-width Unicode characters found (possible watermark, spoofing, or hidden prompt text)"
        )
    if homoglyph_count > 0:
        ai_signals.append(
            f"{homoglyph_count} mixed-script homoglyph characters found (common in phishing/filter-evasion spoofing)"
        )
    if len(sentences) >= 4 and burstiness < 0.24:
        ai_signals.append(
            f"Unusually uniform sentence cadence (burstiness CV={burstiness:.2f}); mild probabilistic cue of templated or synthetic prose"
        )
    if len(words) >= 40:
        unique_ratio = len({w.lower() for w in words}) / len(words)
        if unique_ratio < 0.42:
            ai_signals.append(f"Low lexical diversity ({unique_ratio:.2f}) suggesting repetitive boilerplate generation")

    citations = extract_citations(text)
    roberta_score, roberta_model = score_ai_text(clean)
    if roberta_score is not None and roberta_score >= 0.65:
        ai_signals.append(
            f"Open-source RoBERTa detector ({roberta_model}) scored synthetic-prose probability at {int(roberta_score * 100)}% (probabilistic cue)."
        )

    return TextForensics(
        char_count=len(clean),
        word_count=len(words),
        sentence_count=len(sentences),
        invisible_unicode_count=invisible_count,
        homoglyph_count=homoglyph_count,
        burstiness_score=burstiness,
        clickbait_score=clickbait_score,
        clickbait_triggers=clickbait_triggers,
        ai_slop_signals=ai_signals,
        roberta_ai_score=roberta_score,
        roberta_model=roberta_model,
        citation_audits=citations,
    )
