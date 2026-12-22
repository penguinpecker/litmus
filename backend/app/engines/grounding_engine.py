from __future__ import annotations

import asyncio
import re
from typing import Optional

import httpx

from app.config import settings
from app.models import CitationAuditItem, EvidenceSource

STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with",
    "by", "from", "is", "are", "was", "were", "be", "been", "being", "that", "this",
    "it", "as", "they", "their", "them", "have", "has", "had", "will", "would", "can",
    "could", "should", "may", "might", "not", "no", "all", "any", "new", "study",
    "shows", "claims", "says", "said", "according", "report", "proves", "proven",
    "people", "every", "more", "than", "about", "into", "over", "after", "before",
    "100", "percent", "just", "really", "actually", "secretly", "shocking",
}


def _extract_query_terms(claim: str, max_terms: int = 7) -> str:
    tokens = re.findall(r"[A-Za-z0-9][A-Za-z0-9\-]{2,}", claim)
    picked: list[str] = []
    seen: set[str] = set()
    for tok in tokens:
        low = tok.lower()
        if low in STOPWORDS or low in seen:
            continue
        seen.add(low)
        picked.append(tok)
        if len(picked) >= max_terms:
            break
    return " ".join(picked) if picked else claim[:80]


def _reconstruct_openalex_abstract(inv_idx: Optional[dict[str, list[int]]]) -> str:
    if not inv_idx:
        return ""
    pos_map: dict[int, str] = {}
    for word, positions in inv_idx.items():
        for p in positions:
            pos_map[p] = word
    words = [pos_map[i] for i in sorted(pos_map.keys())[:70]]
    return " ".join(words)


async def audit_inline_citations(citations: list[CitationAuditItem]) -> list[CitationAuditItem]:
    """Verify inline DOIs and arXiv IDs against Crossref & OpenAlex (catches fabricated & retracted citations)."""
    if not citations:
        return []

    async with httpx.AsyncClient(
        timeout=7.0,
        headers={"User-Agent": "CounterProof-Forensics/1.0 (mailto:research@counterproof.local)"},
    ) as client:

        async def _check_one(item: CitationAuditItem) -> CitationAuditItem:
            if item.kind == "doi":
                try:
                    # Check OpenAlex first (gives retraction status!)
                    oa = await client.get(f"https://api.openalex.org/works/https://doi.org/{item.raw}")
                    if oa.status_code == 200:
                        d = oa.json()
                        item.exists = True
                        item.is_retracted = bool(d.get("is_retracted", False))
                        item.resolved_title = d.get("display_name")
                        item.resolved_url = f"https://doi.org/{item.raw}"
                        item.note = (
                            "RETRACTED PAPER in OpenAlex registry!"
                            if item.is_retracted
                            else f"Verified in OpenAlex ({d.get('publication_year', 'n/a')}, cited {d.get('cited_by_count', 0)}x)."
                        )
                        return item
                    # Fallback Crossref check
                    cr = await client.get(f"https://api.crossref.org/works/{item.raw}")
                    if cr.status_code == 200:
                        msg = cr.json().get("message", {})
                        titles = msg.get("title") or []
                        item.exists = True
                        item.resolved_title = titles[0] if titles else None
                        item.resolved_url = f"https://doi.org/{item.raw}"
                        item.note = "Verified in Crossref DOI registry."
                        return item
                    item.exists = False
                    item.note = "DOI NOT FOUND in Crossref or OpenAlex — strong indicator of fabricated or hallucinated citation."
                    return item
                except Exception:
                    item.note = "Registry lookup timed out; treat citation as unverified."
                    return item

            if item.kind == "arxiv":
                try:
                    r = await client.get(
                        "https://export.arxiv.org/api/query",
                        params={"id_list": item.raw},
                    )
                    if r.status_code == 200 and "<entry>" in r.text and "<title>" in r.text:
                        titles = re.findall(r"<title>(.*?)</title>", r.text, re.S)
                        paper_title = re.sub(r"\s+", " ", titles[1]).strip() if len(titles) > 1 else None
                        item.exists = bool(paper_title)
                        item.resolved_title = paper_title
                        item.resolved_url = f"https://arxiv.org/abs/{item.raw}"
                        item.note = "Verified in arXiv registry." if item.exists else "arXiv ID not found."
                    else:
                        item.exists = False
                        item.note = "arXiv ID not found — possible hallucinated reference."
                except Exception:
                    item.note = "arXiv lookup unavailable."
                return item

            item.note = "External link extracted for domain verification."
            item.resolved_url = item.raw
            return item

        return list(await asyncio.gather(*[_check_one(c) for c in citations]))


async def _search_openalex(client: httpx.AsyncClient, query: str) -> list[EvidenceSource]:
    out: list[EvidenceSource] = []
    try:
        r = await client.get(
            "https://api.openalex.org/works",
            params={"search": query, "per-page": 3, "sort": "relevance_score:desc"},
        )
        if r.status_code != 200:
            return []
        for idx, w in enumerate(r.json().get("results", [])[:3]):
            abstract = _reconstruct_openalex_abstract(w.get("abstract_inverted_index"))
            title = w.get("display_name") or "Untitled OpenAlex Work"
            doi_url = w.get("doi")
            doi_clean = doi_url.replace("https://doi.org/", "") if isinstance(doi_url, str) else None
            excerpt = abstract if abstract else f"Peer-reviewed work: {title} ({w.get('publication_year', 'n/a')})."
            out.append(
                EvidenceSource(
                    id=f"oa-{idx}-{abs(hash(title)) % 99999}",
                    title=title[:180],
                    source_type="openalex",
                    url=doi_url or w.get("id"),
                    doi=doi_clean,
                    published_year=w.get("publication_year"),
                    cited_by_count=w.get("cited_by_count"),
                    is_retracted=bool(w.get("is_retracted", False)),
                    verbatim_excerpt=excerpt[:420],
                    stance="contextual",
                    relevance_score=0.78,
                )
            )
    except Exception:
        pass
    return out


async def _search_wikipedia(client: httpx.AsyncClient, query: str) -> list[EvidenceSource]:
    out: list[EvidenceSource] = []
    try:
        r = await client.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "list": "search",
                "srsearch": query,
                "srlimit": 2,
                "format": "json",
            },
        )
        if r.status_code != 200:
            return []
        for idx, hit in enumerate(r.json().get("query", {}).get("search", [])[:2]):
            title = hit.get("title", "")
            snippet = re.sub(r"<[^>]+>", "", hit.get("snippet", ""))
            # Pull clean summary extract for stronger grounding
            summary_text = snippet
            try:
                sr = await client.get(
                    f"https://en.wikipedia.org/api/rest_v1/page/summary/{title.replace(' ', '_')}",
                    timeout=4.0,
                )
                if sr.status_code == 200:
                    summary_text = sr.json().get("extract") or snippet
            except Exception:
                pass
            out.append(
                EvidenceSource(
                    id=f"wiki-{idx}-{abs(hash(title)) % 99999}",
                    title=f"Wikipedia: {title}",
                    source_type="wikipedia",
                    url=f"https://en.wikipedia.org/wiki/{title.replace(' ', '_')}",
                    verbatim_excerpt=summary_text[:440],
                    stance="contextual",
                    relevance_score=0.72,
                )
            )
    except Exception:
        pass
    return out


async def _search_pubmed(client: httpx.AsyncClient, query: str) -> list[EvidenceSource]:
    out: list[EvidenceSource] = []
    try:
        es = await client.get(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
            params={"db": "pubmed", "term": query, "retmax": 2, "retmode": "json", "sort": "relevance"},
        )
        if es.status_code != 200:
            return []
        ids = es.json().get("esearchresult", {}).get("idlist", [])
        if not ids:
            return []
        sm = await client.get(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi",
            params={"db": "pubmed", "id": ",".join(ids), "retmode": "json"},
        )
        if sm.status_code != 200:
            return []
        res = sm.json().get("result", {})
        for idx, pmid in enumerate(ids[:2]):
            doc = res.get(pmid) or {}
            title = doc.get("title") or f"PubMed PMID:{pmid}"
            pubdate = str(doc.get("pubdate", ""))
            year_m = re.search(r"(19|20)\d{2}", pubdate)
            year = int(year_m.group(0)) if year_m else None
            journal = doc.get("fulljournalname") or doc.get("source") or "PubMed"
            out.append(
                EvidenceSource(
                    id=f"pm-{idx}-{pmid}",
                    title=title[:180],
                    source_type="pubmed",
                    url=f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                    published_year=year,
                    verbatim_excerpt=f"Published in {journal} ({pubdate}). Title: {title}",
                    stance="contextual",
                    relevance_score=0.75,
                )
            )
    except Exception:
        pass
    return out


async def _search_google_factcheck(client: httpx.AsyncClient, query: str) -> list[EvidenceSource]:
    key = settings.google_factcheck_api_key or settings.gemini_api_key
    if not key:
        return []
    out: list[EvidenceSource] = []
    try:
        r = await client.get(
            "https://factchecktools.googleapis.com/v1alpha1/claims:search",
            params={"query": query, "key": key, "pageSize": 2},
        )
        if r.status_code != 200:
            return []
        for idx, item in enumerate(r.json().get("claims", [])[:2]):
            review = (item.get("claimReview") or [{}])[0]
            rating = review.get("textualRating", "Reviewed")
            publisher = (review.get("publisher") or {}).get("name", "Fact-Checker")
            stance = "contextual"
            low = rating.lower()
            if any(k in low for k in ("false", "fake", "pants on fire", "misleading", "incorrect", "debunk")):
                stance = "contradicts"
            elif any(k in low for k in ("partly", "half", "context", "altered", "exaggerat")):
                stance = "mangled_context"
            elif any(k in low for k in ("true", "accurate", "correct")):
                stance = "supports"
            out.append(
                EvidenceSource(
                    id=f"fc-{idx}-{abs(hash(item.get('text', ''))) % 99999}",
                    title=f"{publisher}: {review.get('title') or item.get('text', '')[:120]}",
                    source_type="factcheck",
                    url=review.get("url"),
                    verbatim_excerpt=f"Fact-Check Rating: [{rating}] — Claim reviewed: {item.get('text', '')[:260]}",
                    stance=stance,
                    relevance_score=0.92,
                )
            )
    except Exception:
        pass
    return out


async def _search_google_news_rss(client: httpx.AsyncClient, query: str) -> list[EvidenceSource]:
    out: list[EvidenceSource] = []
    try:
        r = await client.get(
            "https://news.google.com/rss/search",
            params={"q": query, "hl": "en-US", "gl": "US", "ceid": "US:en"},
            headers={"User-Agent": "Mozilla/5.0 (compatible; LitmusForensics/1.0)"},
        )
        if r.status_code != 200:
            return []
        import html as html_lib
        for idx, block in enumerate(re.findall(r"<item>([\s\S]*?)</item>", r.text, re.I)[:4]):
            title_m = re.search(r"<title>([\s\S]*?)</title>", block, re.I)
            link_m = re.search(r"<link>([\s\S]*?)</link>", block, re.I)
            date_m = re.search(r"<pubDate>([\s\S]*?)</pubDate>", block, re.I)
            src_m = re.search(r"<source[^>]*>([\s\S]*?)</source>", block, re.I)
            title = html_lib.unescape(re.sub(r"<!\[CDATA\[|\]\]>", "", title_m.group(1)).strip()) if title_m else ""
            src_name = html_lib.unescape(re.sub(r"<!\[CDATA\[|\]\]>", "", src_m.group(1)).strip()) if src_m else "News"
            pub_date = date_m.group(1).strip() if date_m else ""
            ym = re.search(r"(19|20)\d{2}", pub_date)
            if not title:
                continue
            out.append(
                EvidenceSource(
                    id=f"news-{idx}-{abs(hash(title)) % 99999}",
                    title=title[:180],
                    source_type="news",
                    url=link_m.group(1).strip() if link_m else None,
                    published_year=int(ym.group(0)) if ym else None,
                    verbatim_excerpt=f"[{src_name} · {pub_date[:16]}] {title}",
                    stance="contextual",
                    relevance_score=0.84,
                )
            )
    except Exception:
        pass
    return out


async def ground_claim_parallel(claim_text: str) -> list[EvidenceSource]:
    """Query Google News RSS, OpenAlex, PubMed, Wikipedia, and ClaimReview Fact Check API in parallel."""
    query = _extract_query_terms(claim_text)
    news_query = _extract_query_terms(re.sub(r"^(?:BREAKING|URGENT|JUST IN|UPDATE)\s*[:\-–—]\s*", "", claim_text, flags=re.I), 5)
    async with httpx.AsyncClient(
        timeout=7.5,
        headers={"User-Agent": "Litmus-Forensics/1.0 (mailto:research@litmus.local)"},
    ) as client:
        news_res, oa_res, wiki_res, pm_res, fc_res = await asyncio.gather(
            _search_google_news_rss(client, news_query),
            _search_openalex(client, query),
            _search_wikipedia(client, query),
            _search_pubmed(client, query),
            _search_google_factcheck(client, query),
        )

    combined = fc_res + news_res + oa_res + pm_res + wiki_res
    # Deduplicate by title/url
    seen: set[str] = set()
    unique: list[EvidenceSource] = []
    for src in combined:
        key = (src.url or src.title).lower()
        if key not in seen:
            seen.add(key)
            unique.append(src)
    return unique[:6]
