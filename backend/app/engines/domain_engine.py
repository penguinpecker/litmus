from __future__ import annotations

import asyncio
import datetime as dt
import ipaddress
import re
import socket
from urllib.parse import quote, urlparse
import html as html_lib

import dns.resolver
import httpx
from bs4 import BeautifulSoup

from app.models import DomainForensics

SCRAPER_WALL_RE = re.compile(
    r"(javascript is not available|enable javascript|javascript is disabled|verify you are a human|just a moment\.\.\.|checking your browser|access denied|attention required|please turn javascript on|captcha|cloudflare ray id)",
    re.I,
)


def _is_scraper_wall(text: str) -> bool:
    clean = (text or "").strip()
    if not clean:
        return True
    if SCRAPER_WALL_RE.search(clean) and len(clean) < 1200:
        return True
    hits = re.findall(r"javascript|enable cookies|supported browser|help center|terms of service|privacy policy", clean, re.I)
    return len(hits) >= 4 and len(clean) < 800

KNOWN_SATIRE_DOMAINS = {
    "theonion.com",
    "babylonbee.com",
    "clickhole.com",
    "reductress.com",
    "waterfordwhispersnews.com",
    "fakingnews.firstpost.com",
}

KNOWN_HIGH_TRUST_DOMAINS = {
    "reuters.com",
    "apnews.com",
    "bbc.com",
    "bbc.co.uk",
    "nature.com",
    "science.org",
    "thelancet.com",
    "nejm.org",
    "who.int",
    "cdc.gov",
    "nih.gov",
    "pubmed.ncbi.nlm.nih.gov",
    "arxiv.org",
    "wikipedia.org",
    "snopes.com",
    "politifact.com",
    "factcheck.org",
    "altnews.in",
}


def _is_safe_public_host(hostname: str) -> bool:
    if not hostname or hostname in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        return False
    if hostname.endswith(".local") or hostname.endswith(".internal"):
        return False
    try:
        ip = ipaddress.ip_address(hostname)
        return not (ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved)
    except ValueError:
        pass
    try:
        resolved = socket.gethostbyname(hostname)
        ip = ipaddress.ip_address(resolved)
        return not (ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved)
    except Exception:
        return True  # Let httpx handle resolution failure cleanly


def _root_domain(host: str) -> str:
    host = host.lower().strip().lstrip("www.")
    parts = host.split(".")
    if len(parts) >= 2:
        # Handle co.uk / ac.in / org.in style 2-part TLDs
        if len(parts) >= 3 and parts[-2] in ("co", "com", "org", "gov", "edu", "ac") and len(parts[-1]) == 2:
            return ".".join(parts[-3:])
        return ".".join(parts[-2:])
    return host


def _check_dns_records(domain: str) -> tuple[bool | None, bool | None]:
    has_spf: bool | None = None
    has_dmarc: bool | None = None
    resolver = dns.resolver.Resolver()
    resolver.lifetime = 3.0
    resolver.timeout = 2.5
    try:
        answers = resolver.resolve(domain, "TXT")
        txts = [b"".join(r.strings).decode("utf-8", errors="ignore").lower() for r in answers]
        has_spf = any("v=spf1" in t for t in txts)
    except Exception:
        has_spf = False
    try:
        answers = resolver.resolve(f"_dmarc.{domain}", "TXT")
        txts = [b"".join(r.strings).decode("utf-8", errors="ignore").lower() for r in answers]
        has_dmarc = any("v=dmarc1" in t for t in txts)
    except Exception:
        has_dmarc = False
    return has_spf, has_dmarc


async def _fetch_rdap(client: httpx.AsyncClient, domain: str) -> tuple[str | None, str | None, int | None]:
    try:
        r = await client.get(f"https://rdap.org/domain/{domain}", timeout=6.0)
        if r.status_code != 200:
            return None, None, None
        data = r.json()
        created_str: str | None = None
        for ev in data.get("events", []):
            if ev.get("eventAction") in ("registration", "registered"):
                created_str = ev.get("eventDate")
                break
        registrar: str | None = None
        for ent in data.get("entities", []):
            if "registrar" in (ent.get("roles") or []):
                vcard = ent.get("vcardArray", [])
                if len(vcard) == 2 and isinstance(vcard[1], list):
                    for row in vcard[1]:
                        if row and row[0] == "fn" and len(row) >= 4:
                            registrar = str(row[3])
                            break
        age_days: int | None = None
        if created_str:
            clean_iso = created_str.replace("Z", "+00:00")
            try:
                created_dt = dt.datetime.fromisoformat(clean_iso)
                now = dt.datetime.now(dt.timezone.utc)
                if created_dt.tzinfo is None:
                    created_dt = created_dt.replace(tzinfo=dt.timezone.utc)
                age_days = max((now - created_dt).days, 0)
            except Exception:
                pass
        return registrar, created_str[:10] if created_str else None, age_days
    except Exception:
        return None, None, None


async def _fetch_wayback(client: httpx.AsyncClient, url: str) -> tuple[bool | None, str | None, str | None]:
    try:
        r = await client.get(
            "https://archive.org/wayback/available",
            params={"url": url},
            timeout=5.5,
        )
        if r.status_code != 200:
            return None, None, None
        snap = r.json().get("archived_snapshots", {}).get("closest")
        if snap and snap.get("available"):
            ts = str(snap.get("timestamp", ""))
            formatted = f"{ts[:4]}-{ts[4:6]}-{ts[6:8]}" if len(ts) >= 8 else ts
            return True, formatted, snap.get("url")
        return False, None, None
    except Exception:
        return None, None, None


async def inspect_url_and_scrape(url: str) -> tuple[DomainForensics, str]:
    parsed = urlparse(url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return (
            DomainForensics(
                url=url,
                domain="invalid-url",
                risk_level="high",
                flags=["Malformed URL provided."],
            ),
            "",
        )

    domain = _root_domain(parsed.hostname or parsed.netloc)
    flags: list[str] = []

    if not _is_safe_public_host(parsed.hostname or ""):
        return (
            DomainForensics(
                url=url,
                domain=domain,
                risk_level="high",
                flags=["Blocked private/internal host for SSRF protection."],
            ),
            "",
        )

    scraped_title: str | None = None
    author: str | None = None
    pub_date: str | None = None
    article_text = ""

    async with httpx.AsyncClient(
        follow_redirects=True,
        headers={"User-Agent": "CounterProof-Forensics/1.0 (+https://counterproof.local)"},
    ) as client:
        rdap_task = asyncio.create_task(_fetch_rdap(client, domain))
        wayback_task = asyncio.create_task(_fetch_wayback(client, url))
        dns_task = asyncio.to_thread(_check_dns_records, domain)

        x_match = re.match(r"^https?://(?:www\.|mobile\.)?(?:x|twitter)\.com/([^/?#]+)/status/(\d+)", url.strip(), re.I)
        if x_match:
            handle, tweet_id = x_match.group(1), x_match.group(2)
            extracted = False
            try:
                fx = await client.get(f"https://api.fxtwitter.com/{handle}/status/{tweet_id}", timeout=7.0)
                if fx.status_code == 200:
                    tw = (fx.json() or {}).get("tweet") or {}
                    if tw.get("text"):
                        auth = tw.get("author") or {}
                        author = f"{auth.get('name', '')} (@{auth.get('screen_name', handle)})".strip()
                        scraped_title = f"Post by {author} on X"
                        pub_date = tw.get("created_at")
                        quote_tw = tw.get("quote") or {}
                        q_part = f"\n\nQuoted (@{(quote_tw.get('author') or {}).get('screen_name', 'user')}): {quote_tw.get('text')}" if quote_tw.get("text") else ""
                        article_text = f"{tw['text']}{q_part}".strip()
                        flags.append("Extracted via FxTwitter API.")
                        extracted = True
            except Exception:
                pass
            if not extracted:
                try:
                    vx = await client.get(f"https://api.vxtwitter.com/{handle}/status/{tweet_id}", timeout=7.0)
                    if vx.status_code == 200:
                        tw = vx.json() or {}
                        if tw.get("text"):
                            author = f"{tw.get('user_name', '')} (@{tw.get('user_screen_name', handle)})".strip()
                            scraped_title = f"Post by {author} on X"
                            pub_date = tw.get("date")
                            article_text = tw["text"].strip()
                            flags.append("Extracted via VxTwitter API.")
                            extracted = True
                except Exception:
                    pass
            if not extracted:
                flags.append("Could not retrieve post text from X (private, deleted, or rate-limited).")
        elif domain == "reddit.com" and "/comments/" in url.lower():
            try:
                rj = await client.get(f"{url.split('?')[0].rstrip('/')}.json", timeout=7.0)
                if rj.status_code == 200:
                    post = rj.json()[0]["data"]["children"][0]["data"]
                    scraped_title = post.get("title")
                    author = f"u/{post.get('author')}" if post.get("author") else None
                    article_text = "\n\n".join(x for x in [post.get("title"), post.get("selftext")] if x)[:3500]
                    flags.append("Extracted via Reddit JSON API.")
            except Exception:
                pass
        elif domain in ("youtube.com", "youtu.be"):
            try:
                yt = await client.get(f"https://www.youtube.com/oembed?url={quote(url, safe='')}&format=json", timeout=7.0)
                if yt.status_code == 200:
                    d = yt.json()
                    scraped_title = d.get("title")
                    author = d.get("author_name")
                    article_text = f"YouTube video by {author or 'creator'}: {scraped_title}"
                    flags.append("Extracted via YouTube oEmbed.")
            except Exception:
                pass
        else:
            try:
                page_res = await client.get(url, timeout=8.0)
                if page_res.status_code == 200 and "text/html" in page_res.headers.get("content-type", "").lower():
                    soup = BeautifulSoup(page_res.text, "html.parser")
                    if soup.title and soup.title.string:
                        cand_title = soup.title.string.strip()[:220]
                        if not _is_scraper_wall(cand_title):
                            scraped_title = cand_title
                    for meta_name in ("author", "article:author", "parsely-author"):
                        tag = soup.find("meta", attrs={"name": meta_name}) or soup.find("meta", attrs={"property": meta_name})
                        if tag and tag.get("content"):
                            author = str(tag["content"]).strip()[:120]
                            break
                    for date_name in ("article:published_time", "pubdate", "date"):
                        tag = soup.find("meta", attrs={"property": date_name}) or soup.find("meta", attrs={"name": date_name})
                        if tag and tag.get("content"):
                            pub_date = str(tag["content"]).strip()[:32]
                            break
                    for bad in soup(["script", "style", "noscript", "nav", "footer", "aside"]):
                        bad.decompose()
                    paragraphs = [p.get_text(" ", strip=True) for p in soup.find_all("p")]
                    cand_text = "\n".join(p for p in paragraphs if len(p) > 35 and not _is_scraper_wall(p))[:4500]
                    if cand_text and not _is_scraper_wall(cand_text):
                        article_text = cand_text
            except Exception as e:
                flags.append(f"Could not fetch live webpage HTML ({type(e).__name__}); trying headless reader.")

            if not article_text:
                try:
                    jr = await client.get(f"https://r.jina.ai/{url}", headers={"Accept": "text/plain"}, timeout=8.0)
                    if jr.status_code == 200:
                        body = re.sub(r"^(?:Title|URL Source|Published Time|Markdown Content):.*\n?", "", jr.text[:4000], flags=re.M).strip()
                        if len(body) > 60 and not _is_scraper_wall(body):
                            article_text = html_lib.unescape(body)[:3500]
                            flags.append("Extracted via Jina JS Reader.")
                except Exception:
                    pass

        (registrar, created_date, age_days), (wb_archived, wb_date, wb_url), (has_spf, has_dmarc) = (
            await asyncio.gather(rdap_task, wayback_task, dns_task)
        )

    # Evaluate forensic risk signals
    risk_points = 0
    if domain in KNOWN_SATIRE_DOMAINS:
        flags.append(f"{domain} is a known satire / parody publication — headlines are fictional humor, not factual news.")
        risk_points += 3
    elif domain in KNOWN_HIGH_TRUST_DOMAINS:
        flags.append(f"{domain} is an established reference/news/academic domain (individual claims are still independently verified).")

    if age_days is not None:
        if age_days < 90:
            flags.append(f"Newly registered domain ({age_days} days old) — classic red flag for pop-up fake news or scam sites.")
            risk_points += 3
        elif age_days < 365:
            flags.append(f"Young domain ({age_days} days old) — treat unverified breaking claims with caution.")
            risk_points += 1
    if has_dmarc is False and domain not in KNOWN_HIGH_TRUST_DOMAINS:
        flags.append("Domain lacks DMARC email authentication policy (elevated spoofing/impersonation risk).")
        risk_points += 1
    if wb_archived is False:
        flags.append("No Wayback Machine historical snapshot found for this URL.")
        risk_points += 1
    if not author and scraped_title and domain not in KNOWN_HIGH_TRUST_DOMAINS:
        flags.append("No identifiable author byline found in page metadata.")

    if risk_points >= 3:
        risk_level = "high"
    elif risk_points >= 1:
        risk_level = "medium"
    else:
        risk_level = "low"

    return (
        DomainForensics(
            url=url,
            domain=domain,
            scraped_title=scraped_title,
            author=author,
            published_date=pub_date,
            registrar=registrar,
            created_date=created_date,
            age_days=age_days,
            has_spf=has_spf,
            has_dmarc=has_dmarc,
            wayback_archived=wb_archived,
            wayback_first_seen=wb_date,
            wayback_url=wb_url,
            risk_level=risk_level,
            flags=flags,
        ),
        article_text,
    )
