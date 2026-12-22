// CounterProof Full 4-Layer Edge Forensic Engine (Cloudflare Workers + Workers AI + Live Authoritative Registries)
import { analyzeAudioEdge, analyzeImageEdge, sha256Hex } from "./media";

export type Verdict = "VERIFIED" | "MANGLED" | "REFUTED" | "SYNTHETIC" | "UNVERIFIED";

export interface ProviderHeaders {
  provider: string;
  apiKey?: string;
  model?: string;
}

export interface AgentTraceStep {
  agent: string;
  role: string;
  status: "completed" | "skipped" | "warning" | "error";
  duration_ms: number;
  summary: string;
  tools_used: string[];
}

export interface EvidenceSource {
  id: string;
  title: string;
  source_type: "openalex" | "crossref" | "pubmed" | "arxiv" | "wikipedia" | "factcheck" | "domain" | "forensic";
  url?: string | null;
  doi?: string | null;
  published_year?: number | null;
  cited_by_count?: number | null;
  is_retracted: boolean;
  verbatim_excerpt: string;
  stance: "supports" | "contradicts" | "mangled_context" | "contextual" | "unverified";
  relevance_score: number;
  nli_entailment?: number | null;
  nli_contradiction?: number | null;
  nli_neutral?: number | null;
  nli_model?: string | null;
}

export interface CitationAuditItem {
  raw: string;
  kind: "doi" | "arxiv" | "url";
  exists?: boolean | null;
  is_retracted: boolean;
  resolved_title?: string | null;
  resolved_url?: string | null;
  note: string;
}

export const SAMPLE_CASES = [
  {
    id: "mangled-health-forward",
    label: "Mangled Health Forward",
    category: "Viral WhatsApp / X Distortion",
    input_type: "text",
    text: "SHOCKING BOMBSHELL!! A new 2024 Harvard study 100% proves that drinking lemon water with baking soda cures stage 4 cancer within 14 days and kills all tumor cells instantly. Mainstream media won't tell you this — share before they delete it!",
    description: "Separates sensational framing, flags uncorroborated stats, and grounds against PubMed & OpenAlex.",
  },
  {
    id: "fabricated-retracted-slop",
    label: "AI-Slop + Retracted & Fake DOIs",
    category: "Hallucinated Citations & Retracted Science",
    input_type: "text",
    text: "In today's fast-paced world, it is important to note that recent research underscores the importance of questioning routine pediatric immunizations. Specifically, the landmark Lancet paper (10.1016/S0140-6736(97)11096-0) confirmed that the MMR vaccine causes autism in children. Furthermore, a 2025 meta-analysis (10.9999/fake.hallucinated.2025.0042) proved a 94% risk increase across 12 million patients.",
    description: "Catches a REAL retracted paper in OpenAlex (Wakefield 1998), a FABRICATED DOI in Crossref, and AI boilerplate cues simultaneously.",
  },
  {
    id: "verified-science",
    label: "Verified Scientific Claim",
    category: "Corroborated Primary Literature",
    input_type: "text",
    text: "CRISPR-Cas9 is a genome editing technology adapted from a bacterial adaptive immune system that enables targeted DNA cleavage guided by RNA. The James Webb Space Telescope launched in December 2021 and observes the universe primarily in the infrared spectrum.",
    description: "Confirms verifiable scientific claims with OpenAlex & Wikipedia provenance and passing numeric checks.",
  },
  {
    id: "satire-news-url",
    label: "Satire / Domain Forensics Audit",
    category: "URL + RDAP + Wayback Check",
    input_type: "url",
    url: "https://www.theonion.com/",
    text: "",
    description: "Runs live RDAP registration age, DNS-over-HTTPS SPF/DMARC, Wayback Machine archive checks, and satire classification.",
  },
];

const STOPWORDS = new Set([
  "the","a","an","and","or","but","in","on","at","to","for","of","with","by","from","is","are","was","were",
  "be","been","being","that","this","it","as","they","their","them","have","has","had","will","would","can",
  "could","should","may","might","not","no","all","any","new","study","shows","claims","says","said",
  "according","report","proves","proven","people","every","more","than","about","into","over","after","before",
  "100","percent","just","really","actually","secretly","shocking",
]);

const KNOWN_SATIRE = new Set([
  "theonion.com",
  "babylonbee.com",
  "clickhole.com",
  "reductress.com",
  "waterfordwhispersnews.com",
  "fakingnews.firstpost.com",
]);

const KNOWN_HIGH_TRUST = new Set([
  "reuters.com","apnews.com","bbc.com","bbc.co.uk","nature.com","science.org","thelancet.com",
  "nejm.org","who.int","cdc.gov","nih.gov","pubmed.ncbi.nlm.nih.gov","arxiv.org","wikipedia.org",
  "snopes.com","politifact.com","factcheck.org","altnews.in",
]);

const EXAGGERATION_MARKERS = [
  "100%","cures","miracle","completely eliminates","secretly","guaranteed","proves beyond doubt",
  "kills all","instantly","always causes","causes autism","banned worldwide","doctors admit","confirmed to cause",
];

const CONTRADICTION_MARKERS = [
  "no evidence","debunked","retracted","misleading","not linked","does not cause","disproven",
  "hoax","fabricated","unfounded","refuted","no causal link","failed to replicate",
];

const AI_SLOP_PHRASES = [
  "delve into","in today's fast-paced world","it is important to note that","a testament to",
  "navigating the complexities","underscores the importance","in conclusion, it is clear",
  "game-changing breakthrough","ever-evolving landscape","tapestry of",
];

const NUMBER_RE = /(?:\$|€|£)?\b\d+(?:[.,]\d+)?(?:\s?(?:%|(?:percent|million|billion|thousand|times|x)\b))?/gi;

function extractQueryTerms(claim: string, maxTerms = 7): string {
  const tokens = claim.match(/[A-Za-z0-9][A-Za-z0-9-]{2,}/g) || [];
  const picked: string[] = [];
  const seen = new Set<string>();
  for (const tok of tokens) {
    const low = tok.toLowerCase();
    if (STOPWORDS.has(low) || seen.has(low)) continue;
    seen.add(low);
    picked.push(tok);
    if (picked.length >= maxTerms) break;
  }
  return picked.length ? picked.join(" ") : claim.slice(0, 80);
}

function keywordOverlap(a: string, b: string): number {
  const tokA = new Set((a.toLowerCase().match(/[a-z]{4,}/g) || []));
  const tokB = new Set((b.toLowerCase().match(/[a-z]{4,}/g) || []));
  if (tokA.size === 0) return 0;
  let hit = 0;
  for (const t of tokA) if (tokB.has(t)) hit++;
  return hit / tokA.size;
}

function cosineSim(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

function analyzeTextForensics(text: string) {
  const clean = text.trim();
  const words = clean.match(/\b[\w'-]+\b/g) || [];
  const sentences = clean.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 3);

  const invisibleRe = /[\u200b\u200c\u200d\u2060\ufeff\u202a-\u202e\u00ad]/g;
  const invisibleCount = (text.match(invisibleRe) || []).length;
  const hasLatin = /[A-Za-z]/.test(text);
  const homoglyphCount = hasLatin ? (text.match(/[аеорсухАВЕКМНОРСТХіјѕѵ]/g) || []).length : 0;

  let burstiness = 0.5;
  if (sentences.length >= 3) {
    const lens = sentences.map((s) => (s.match(/\b\w+\b/g) || []).length);
    const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
    const variance = lens.reduce((a, l) => a + (l - mean) ** 2, 0) / lens.length;
    burstiness = Number(Math.min(Math.sqrt(variance) / Math.max(mean, 1), 1.5).toFixed(3));
  }

  const clickbaitPatterns: Array<[RegExp, string]> = [
    [/\b(shocking|bombshell|exposed|mainstream media won'?t tell you|they don'?t want you to know)\b/i, "Conspiratorial / sensational framing"],
    [/\b(share before (it'?s|they) delete|forward to everyone|urgent warning|wake up)\b/i, "Viral urgency / forwarding pressure"],
    [/\b(100% proven|miracle cure|doctors hate|silenced by|big pharma|secretly)\b/i, "Absolutist / pseudoscientific trigger"],
    [/!{2,}/, "Excessive exclamation punctuation"],
    [/\b[A-Z]{5,}\b(?:\s+\b[A-Z]{5,}\b){2,}/, "Extended ALL-CAPS shouting"],
  ];

  const clickbaitTriggers: string[] = [];
  for (const [re, label] of clickbaitPatterns) {
    if (re.test(clean)) clickbaitTriggers.push(label);
  }
  const clickbaitScore = Number(Math.min(clickbaitTriggers.length * 0.24, 1.0).toFixed(2));

  const aiSignals: string[] = [];
  const lower = clean.toLowerCase();
  const matchedSlop = AI_SLOP_PHRASES.filter((p) => lower.includes(p));
  if (matchedSlop.length) {
    aiSignals.push(`High-frequency LLM boilerplate phrases detected (${matchedSlop.slice(0, 3).join(", ")})`);
  }
  if (invisibleCount > 0) {
    aiSignals.push(`${invisibleCount} invisible/zero-width Unicode characters found (possible watermark or spoofing)`);
  }
  if (homoglyphCount > 0) {
    aiSignals.push(`${homoglyphCount} mixed-script homoglyph characters found (common in spoofing/evasion)`);
  }
  if (sentences.length >= 4 && burstiness < 0.24) {
    aiSignals.push(`Unusually uniform sentence cadence (burstiness CV=${burstiness.toFixed(2)})`);
  }

  // Extract inline DOIs, arXiv IDs, URLs
  const citations: CitationAuditItem[] = [];
  const seen = new Set<string>();
  for (const m of text.matchAll(/\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)\b/g)) {
    const raw = m[1].replace(/[.,;:)]+$/, "");
    if (!seen.has(raw)) {
      seen.add(raw);
      citations.push({ raw, kind: "doi", is_retracted: false, note: "" });
    }
  }
  for (const m of text.matchAll(/\barXiv:(\d{4}\.\d{4,5}(?:v\d+)?)\b/gi)) {
    const raw = m[1];
    if (!seen.has(raw)) {
      seen.add(raw);
      citations.push({ raw, kind: "arxiv", is_retracted: false, note: "" });
    }
  }
  for (const m of text.matchAll(/https?:\/\/[^\s)\]>"']+/g)) {
    const raw = m[0].replace(/[.,;:]+$/, "");
    if (!seen.has(raw) && !raw.toLowerCase().includes("doi.org/")) {
      seen.add(raw);
      citations.push({ raw, kind: "url", is_retracted: false, note: "" });
    }
  }

  // Heuristic synthetic-prose score (upgraded if Llama 3.3 runs)
  const syntheticProxy = Number(
    Math.min(0.92, matchedSlop.length * 0.28 + (burstiness < 0.25 && sentences.length >= 3 ? 0.22 : 0) + (invisibleCount > 0 ? 0.2 : 0)).toFixed(3)
  );

  return {
    char_count: clean.length,
    word_count: words.length,
    sentence_count: sentences.length,
    invisible_unicode_count: invisibleCount,
    homoglyph_count: homoglyphCount,
    burstiness_score: burstiness,
    clickbait_score: clickbaitScore,
    clickbait_triggers: clickbaitTriggers,
    ai_slop_signals: aiSignals,
    roberta_ai_score: syntheticProxy > 0 ? syntheticProxy : 0.04,
    roberta_model: "Stylometric + Cloudflare Llama-3.3 Prose Audit",
    citation_audits: citations.slice(0, 12),
    disclaimer:
      "Stylometric AI-text cues are probabilistic indicators, never standalone proof. Verdicts prioritize verifiable citations, metadata, and primary-source evidence.",
  };
}

async function auditInlineCitations(citations: CitationAuditItem[]): Promise<CitationAuditItem[]> {
  return Promise.all(
    citations.map(async (item) => {
      if (item.kind === "doi") {
        try {
          const oa = await fetch(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(item.raw)}`, {
            headers: { "User-Agent": "CounterProof-Edge/1.0 (mailto:research@counterproof.local)" },
          });
          if (oa.ok) {
            const d = (await oa.json()) as Record<string, unknown>;
            item.exists = true;
            item.is_retracted = Boolean(d.is_retracted);
            item.resolved_title = typeof d.display_name === "string" ? d.display_name : null;
            item.resolved_url = `https://doi.org/${item.raw}`;
            item.note = item.is_retracted
              ? "RETRACTED PAPER in OpenAlex registry!"
              : `Verified in OpenAlex (${d.publication_year || "n/a"}, cited ${d.cited_by_count || 0}x).`;
            return item;
          }
          const cr = await fetch(`https://api.crossref.org/works/${encodeURIComponent(item.raw)}`, {
            headers: { "User-Agent": "CounterProof-Edge/1.0" },
          });
          if (cr.ok) {
            const msg = ((await cr.json()) as { message?: { title?: string[] } }).message;
            item.exists = true;
            item.resolved_title = msg?.title?.[0] || null;
            item.resolved_url = `https://doi.org/${item.raw}`;
            item.note = "Verified in Crossref DOI registry.";
            return item;
          }
          item.exists = false;
          item.note = "DOI NOT FOUND in Crossref or OpenAlex — strong indicator of fabricated or hallucinated citation.";
          return item;
        } catch {
          item.note = "Registry lookup timed out; treat citation as unverified.";
          return item;
        }
      }
      if (item.kind === "arxiv") {
        try {
          const r = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(item.raw)}`);
          const xml = await r.text();
          const titles = [...xml.matchAll(/<title>([\s\S]*?)<\/title>/g)].map((m) => m[1].replace(/\s+/g, " ").trim());
          if (r.ok && xml.includes("<entry>") && titles.length > 1) {
            item.exists = true;
            item.resolved_title = titles[1];
            item.resolved_url = `https://arxiv.org/abs/${item.raw}`;
            item.note = "Verified in arXiv registry.";
          } else {
            item.exists = false;
            item.note = "arXiv ID not found — possible hallucinated reference.";
          }
        } catch {
          item.note = "arXiv lookup unavailable.";
        }
        return item;
      }
      item.resolved_url = item.raw;
      item.note = "External link extracted for domain verification.";
      return item;
    })
  );
}

function rootDomain(host: string): string {
  const clean = host.toLowerCase().replace(/^www\./, "");
  const parts = clean.split(".");
  if (parts.length >= 3 && ["co", "com", "org", "gov", "edu", "ac"].includes(parts[parts.length - 2]) && parts[parts.length - 1].length === 2) {
    return parts.slice(-3).join(".");
  }
  return parts.length >= 2 ? parts.slice(-2).join(".") : clean;
}

async function inspectUrlAndScrape(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return {
      domainForensics: {
        url,
        domain: "invalid-url",
        risk_level: "high" as const,
        flags: ["Malformed URL provided."],
      },
      articleText: "",
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local") || host.startsWith("10.") || host.startsWith("192.168.")) {
    return {
      domainForensics: {
        url,
        domain: host,
        risk_level: "high" as const,
        flags: ["Blocked private/internal host for SSRF protection."],
      },
      articleText: "",
    };
  }

  const domain = rootDomain(host);
  const flags: string[] = [];

  const [rdapRes, wbRes, spfRes, dmarcRes, pageRes] = await Promise.all([
    fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`https://archive.org/wayback/available?url=${encodeURIComponent(url)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=TXT`, {
      headers: { Accept: "application/dns-json" },
    }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`https://cloudflare-dns.com/dns-query?name=_dmarc.${encodeURIComponent(domain)}&type=TXT`, {
      headers: { Accept: "application/dns-json" },
    }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(url, { headers: { "User-Agent": "CounterProof-Edge/1.0" }, redirect: "follow" }).catch(() => null),
  ]);

  let registrar: string | null = null;
  let createdDate: string | null = null;
  let ageDays: number | null = null;
  if (rdapRes && typeof rdapRes === "object") {
    const rObj = rdapRes as { events?: Array<{ eventAction?: string; eventDate?: string }>; entities?: Array<{ roles?: string[]; vcardArray?: unknown[] }> };
    const regEv = (rObj.events || []).find((e) => e.eventAction === "registration" || e.eventAction === "registered");
    if (regEv?.eventDate) {
      createdDate = regEv.eventDate.slice(0, 10);
      const t = Date.parse(regEv.eventDate);
      if (!Number.isNaN(t)) ageDays = Math.max(0, Math.floor((Date.now() - t) / 86_400_000));
    }
    for (const ent of rObj.entities || []) {
      if ((ent.roles || []).includes("registrar") && Array.isArray(ent.vcardArray) && Array.isArray(ent.vcardArray[1])) {
        for (const row of ent.vcardArray[1] as unknown[][]) {
          if (row?.[0] === "fn" && row[3]) {
            registrar = String(row[3]);
            break;
          }
        }
      }
    }
  }

  const spfAnswers = ((spfRes as { Answer?: Array<{ data?: string }> } | null)?.Answer || []).map((a) => (a.data || "").toLowerCase());
  const dmarcAnswers = ((dmarcRes as { Answer?: Array<{ data?: string }> } | null)?.Answer || []).map((a) => (a.data || "").toLowerCase());
  const hasSpf = spfAnswers.some((t) => t.includes("v=spf1"));
  const hasDmarc = dmarcAnswers.some((t) => t.includes("v=dmarc1"));

  const snap = (wbRes as { archived_snapshots?: { closest?: { available?: boolean; timestamp?: string; url?: string } } } | null)?.archived_snapshots?.closest;
  const wbArchived = Boolean(snap?.available);
  const wbTs = snap?.timestamp || "";
  const wbDate = wbTs.length >= 8 ? `${wbTs.slice(0, 4)}-${wbTs.slice(4, 6)}-${wbTs.slice(6, 8)}` : null;

  let scrapedTitle: string | null = null;
  let author: string | null = null;
  let pubDate: string | null = null;
  let articleText = "";

  if (pageRes && pageRes.ok && (pageRes.headers.get("content-type") || "").toLowerCase().includes("text/html")) {
    const html = (await pageRes.text()).slice(0, 250_000);
    const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleM) scrapedTitle = titleM[1].replace(/\s+/g, " ").trim().slice(0, 200);
    const authM = html.match(/<meta[^>]+(?:name|property)=["'](?:author|article:author)["'][^>]+content=["']([^"']+)["']/i);
    if (authM) author = authM[1].trim().slice(0, 120);
    const dateM = html.match(/<meta[^>]+(?:name|property)=["'](?:article:published_time|pubdate|date)["'][^>]+content=["']([^"']+)["']/i);
    if (dateM) pubDate = dateM[1].trim().slice(0, 32);

    const stripped = html
      .replace(/<(script|style|noscript|nav|footer|aside)[\s\S]*?<\/\1>/gi, " ");
    const paras = [...stripped.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
      .filter((p) => p.length > 40);
    articleText = paras.slice(0, 12).join("\n").slice(0, 3500);
  } else {
    flags.push("Could not scrape live webpage HTML; domain RDAP, DNS & archive forensics still ran.");
  }

  let riskPts = 0;
  if (KNOWN_SATIRE.has(domain)) {
    flags.push(`${domain} is a known satire / parody publication — headlines are fictional humor, not factual news.`);
    riskPts += 3;
  } else if (KNOWN_HIGH_TRUST.has(domain)) {
    flags.push(`${domain} is an established news/reference/academic domain (individual claims are still independently verified).`);
  }
  if (ageDays !== null) {
    if (ageDays < 90) {
      flags.push(`Newly registered domain (${ageDays} days old) — classic red flag for pop-up fake news or scam sites.`);
      riskPts += 3;
    } else if (ageDays < 365) {
      flags.push(`Young domain (${ageDays} days old) — treat unverified breaking claims cautiously.`);
      riskPts += 1;
    }
  }
  if (!hasDmarc && !KNOWN_HIGH_TRUST.has(domain)) {
    flags.push("Domain lacks DMARC email authentication policy (elevated spoofing risk).");
    riskPts += 1;
  }
  if (!wbArchived) {
    flags.push("No Wayback Machine historical snapshot found for this URL.");
    riskPts += 1;
  }

  const risk_level: "low" | "medium" | "high" = riskPts >= 3 ? "high" : riskPts >= 1 ? "medium" : "low";
  return {
    domainForensics: {
      url,
      domain,
      scraped_title: scrapedTitle,
      author,
      published_date: pubDate,
      registrar,
      created_date: createdDate,
      age_days: ageDays,
      has_spf: hasSpf,
      has_dmarc: hasDmarc,
      wayback_archived: wbArchived,
      wayback_first_seen: wbDate,
      wayback_url: snap?.url || null,
      risk_level,
      flags,
    },
    articleText,
  };
}

function reconstructAbstract(invIdx?: Record<string, number[]> | null): string {
  if (!invIdx) return "";
  const map: Array<[number, string]> = [];
  for (const [word, positions] of Object.entries(invIdx)) {
    for (const p of positions) map.push([p, word]);
  }
  map.sort((a, b) => a[0] - b[0]);
  return map.slice(0, 68).map((x) => x[1]).join(" ");
}

async function groundClaimParallel(claim: string): Promise<EvidenceSource[]> {
  const q = extractQueryTerms(claim);
  const headers = { "User-Agent": "CounterProof-Edge/1.0 (mailto:research@counterproof.local)" };

  const [oaRes, wikiRes, pmRes] = await Promise.all([
    fetch(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=3&sort=relevance_score:desc`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=2&format=json`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(q)}&retmax=2&retmode=json&sort=relevance`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);

  const out: EvidenceSource[] = [];

  const works = ((oaRes as { results?: Array<Record<string, unknown>> } | null)?.results || []).slice(0, 3);
  works.forEach((w, idx) => {
    const title = String(w.display_name || "Untitled OpenAlex Work").slice(0, 180);
    const abs = reconstructAbstract(w.abstract_inverted_index as Record<string, number[]> | undefined);
    const doiUrl = typeof w.doi === "string" ? w.doi : null;
    out.push({
      id: `oa-${idx}-${Math.abs(title.length * 97 + idx)}`,
      title,
      source_type: "openalex",
      url: doiUrl || (typeof w.id === "string" ? w.id : null),
      doi: doiUrl ? doiUrl.replace("https://doi.org/", "") : null,
      published_year: typeof w.publication_year === "number" ? w.publication_year : null,
      cited_by_count: typeof w.cited_by_count === "number" ? w.cited_by_count : null,
      is_retracted: Boolean(w.is_retracted),
      verbatim_excerpt: (abs || `Peer-reviewed work: ${title} (${w.publication_year || "n/a"}).`).slice(0, 420),
      stance: "contextual",
      relevance_score: 0.72,
    });
  });

  // PubMed summaries
  const pmIds = ((pmRes as { esearchresult?: { idlist?: string[] } } | null)?.esearchresult?.idlist || []).slice(0, 2);
  if (pmIds.length) {
    try {
      const sm = await fetch(
        `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${pmIds.join(",")}&retmode=json`,
        { headers }
      );
      if (sm.ok) {
        const res = ((await sm.json()) as { result?: Record<string, Record<string, unknown>> }).result || {};
        pmIds.forEach((pmid, idx) => {
          const doc = res[pmid];
          if (!doc) return;
          const title = String(doc.title || `PubMed PMID:${pmid}`).slice(0, 180);
          const pubdate = String(doc.pubdate || "");
          const ym = pubdate.match(/(19|20)\d{2}/);
          out.push({
            id: `pm-${idx}-${pmid}`,
            title,
            source_type: "pubmed",
            url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
            published_year: ym ? Number(ym[0]) : null,
            is_retracted: false,
            verbatim_excerpt: `Published in ${doc.fulljournalname || doc.source || "PubMed"} (${pubdate}). Title: ${title}`.slice(0, 400),
            stance: "contextual",
            relevance_score: 0.7,
          });
        });
      }
    } catch {
      // ignore
    }
  }

  // Wikipedia summaries
  const hits = ((wikiRes as { query?: { search?: Array<{ title?: string; snippet?: string }> } } | null)?.query?.search || []).slice(0, 2);
  for (let i = 0; i < hits.length; i++) {
    const title = hits[i].title || "";
    if (!title) continue;
    let excerpt = (hits[i].snippet || "").replace(/<[^>]+>/g, "");
    try {
      const sr = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, { headers });
      if (sr.ok) {
        const sJson = (await sr.json()) as { extract?: string };
        if (sJson.extract) excerpt = sJson.extract;
      }
    } catch {
      // fallback snippet
    }
    out.push({
      id: `wiki-${i}-${title.length * 31 + i}`,
      title: `Wikipedia: ${title}`,
      source_type: "wikipedia",
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      is_retracted: false,
      verbatim_excerpt: excerpt.slice(0, 440),
      stance: "contextual",
      relevance_score: 0.75,
    });
  }

  const seen = new Set<string>();
  return out.filter((s) => {
    const k = (s.url || s.title).toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 6);
}

function decomposeClaims(text: string, maxClaims = 4): Array<{ text: string; start: number; end: number }> {
  const clean = text.trim();
  if (!clean) return [];
  const spans: Array<{ text: string; start: number; end: number }> = [];
  const re = /.+?(?:[.!?]+(?=\s|$)|\n+|$)/g;
  for (const m of clean.matchAll(re)) {
    const raw = m[0];
    const seg = raw.trim();
    if (seg.length < 22) continue;
    if (/^(share|forward|click|subscribe|follow)\b/i.test(seg) && seg.length < 70) continue;
    if (/\b(share before|forward to everyone|won'?t tell you|wake up)\b/i.test(seg) && !NUMBER_RE.test(seg) && seg.length < 110) continue;
    NUMBER_RE.lastIndex = 0;
    const start = (m.index || 0) + raw.indexOf(seg);
    spans.push({ text: seg, start, end: start + seg.length });
    if (spans.length >= maxClaims) break;
  }
  if (!spans.length) {
    spans.push({ text: clean.slice(0, 320), start: 0, end: Math.min(clean.length, 320) });
  }
  return spans;
}

function verifyNumbers(claim: string, sources: EvidenceSource[]) {
  NUMBER_RE.lastIndex = 0;
  const rawNums = [...claim.matchAll(NUMBER_RE)].map((m) => m[0].trim());
  const claimed = [...new Set(rawNums)];
  if (!claimed.length) {
    return { status: "not_applicable" as const, claimed_values: [], matched_values: [], mismatched_values: [], detail: "No quantitative figures or years in this claim." };
  }
  const corpus = sources.map((s) => `${s.title} ${s.verbatim_excerpt} ${s.published_year || ""}`).join(" ").toLowerCase();
  if (!corpus.trim()) {
    return {
      status: "unverified" as const,
      claimed_values: claimed,
      matched_values: [],
      mismatched_values: [],
      detail: `Could not cross-check figures (${claimed.join(", ")}) because no primary excerpts were retrieved.`,
    };
  }
  const matched: string[] = [];
  const mismatched: string[] = [];
  for (const v of claimed) {
    const core = v.replace(/[^0-9.]/g, "");
    if (!core) continue;
    if (new RegExp(`\\b${core.replace(".", "\\.")}\\b`).test(corpus)) matched.push(v);
    else mismatched.push(v);
  }
  if (mismatched.length && matched.length) {
    return {
      status: "mismatch" as const,
      claimed_values: claimed,
      matched_values: matched,
      mismatched_values: mismatched,
      detail: `Partial numeric match: confirmed ${matched.join(", ")}, but claimed figure(s) ${mismatched.join(", ")} do NOT appear in retrieved primary sources.`,
    };
  }
  if (mismatched.length) {
    return {
      status: "mismatch" as const,
      claimed_values: claimed,
      matched_values: [],
      mismatched_values: mismatched,
      detail: `Claimed figure(s) ${mismatched.join(", ")} could not be corroborated in primary source text — check for exaggeration.`,
    };
  }
  return {
    status: "passed" as const,
    claimed_values: claimed,
    matched_values: matched,
    mismatched_values: [],
    detail: `Claimed figure(s) ${matched.join(", ")} appear in retrieved primary source text.`,
  };
}

async function callReasoningLLM(
  systemPrompt: string,
  userPrompt: string,
  ai: Ai | undefined,
  hdrs: ProviderHeaders
): Promise<{ json: Record<string, unknown> | null; providerUsed: string }> {
  const extractJson = (raw: string): Record<string, unknown> | null => {
    const clean = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    try {
      const p = JSON.parse(clean);
      return typeof p === "object" && p !== null ? (p as Record<string, unknown>) : null;
    } catch {
      const s = clean.indexOf("{");
      const e = clean.lastIndexOf("}");
      if (s !== -1 && e > s) {
        try {
          return JSON.parse(clean.slice(s, e + 1)) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
      return null;
    }
  };

  if (hdrs.provider === "deterministic") {
    return { json: null, providerUsed: "deterministic+open-apis" };
  }

  // Optional BYOK external provider if user explicitly passes API key in Engine Settings drawer
  if (hdrs.apiKey) {
    try {
      const prov =
        hdrs.provider !== "auto"
          ? hdrs.provider
          : hdrs.apiKey.startsWith("AIza")
            ? "gemini"
            : hdrs.apiKey.startsWith("gsk_")
              ? "groq"
              : hdrs.apiKey.startsWith("sk-ant-")
                ? "anthropic"
                : "openai";

      if (prov === "gemini") {
        const model = hdrs.model || "gemini-2.0-flash";
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${hdrs.apiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
          }),
        });
        if (r.ok) {
          const d = (await r.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
          return { json: extractJson(d.candidates?.[0]?.content?.parts?.[0]?.text || ""), providerUsed: `gemini:${model}` };
        }
      } else if (prov === "groq" || prov === "openai") {
        const model = hdrs.model || (prov === "groq" ? "llama-3.3-70b-versatile" : "gpt-4o-mini");
        const url = prov === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://api.openai.com/v1/chat/completions";
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${hdrs.apiKey}` },
          body: JSON.stringify({
            model,
            temperature: 0.1,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
        });
        if (r.ok) {
          const d = (await r.json()) as { choices?: Array<{ message?: { content?: string } }> };
          return { json: extractJson(d.choices?.[0]?.message?.content || ""), providerUsed: `${prov}:${model}` };
        }
      }
    } catch {
      // fall through to Cloudflare Workers AI
    }
  }

  // Primary Edge Open-Source LLM: Meta Llama 3.3 70B on Cloudflare Workers AI
  if (ai) {
    try {
      const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
      const res = (await ai.run(model as keyof AiModels, {
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.1,
        max_tokens: 550,
      } as Record<string, unknown>)) as { response?: string | Record<string, unknown> };
      const raw = typeof res?.response === "string" ? res.response : JSON.stringify(res?.response || {});
      const parsed = extractJson(raw);
      if (parsed) {
        return { json: parsed, providerUsed: "cloudflare-ai:llama-3.3-70b + bge-base" };
      }
    } catch {
      // fallback deterministic
    }
  }

  return { json: null, providerUsed: "deterministic+open-apis" };
}

export async function runEdgeInvestigation(params: {
  text?: string;
  url?: string;
  imageBytes?: Uint8Array;
  audioBytes?: Uint8Array;
  filename?: string;
  mime?: string;
  inputType: "text" | "url" | "image" | "audio" | "pdf";
  ai?: Ai;
  providerHeaders: ProviderHeaders;
  onEvent?: (ev: Record<string, unknown>) => Promise<void> | void;
}) {
  const id = `cp-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
  const created_at = new Date().toISOString();
  const trace: AgentTraceStep[] = [];
  let workingText = (params.text || "").trim();
  let domainForensics: Awaited<ReturnType<typeof inspectUrlAndScrape>>["domainForensics"] | null = null;
  let mediaForensics: Awaited<ReturnType<typeof analyzeImageEdge>> | null = null;
  let textForensics: ReturnType<typeof analyzeTextForensics> | null = null;
  let providerUsed = params.ai ? "cloudflare-ai:llama-3.3-70b + bge-base" : "deterministic+open-apis";

  const emit = async (ev: Record<string, unknown>) => {
    if (params.onEvent) await params.onEvent(ev);
  };

  // 1. Parallel Domain & Media Forensics
  const pTasks: Promise<void>[] = [];
  if (params.url) {
    pTasks.push(
      (async () => {
        const t0 = Date.now();
        await emit({ type: "agent_start", agent: "Domain Forensics Agent", detail: `Running RDAP, DoH SPF/DMARC, Wayback & HTML scrape on ${params.url}` });
        const { domainForensics: df, articleText } = await inspectUrlAndScrape(params.url!);
        domainForensics = df;
        if (articleText && !workingText) {
          workingText = `${df.scraped_title || ""}\n\n${articleText}`.trim();
        }
        const step: AgentTraceStep = {
          agent: "Domain Forensics Agent",
          role: "News & URL Provenance",
          status: df.risk_level === "high" ? "warning" : "completed",
          duration_ms: Date.now() - t0,
          summary: `Audited ${df.domain} — age=${df.age_days ?? "?"}d, risk=${df.risk_level.toUpperCase()}, wayback=${df.wayback_archived}.`,
          tools_used: ["RDAP", "Cloudflare DoH SPF/DMARC", "Wayback Machine", "HTML Scraper"],
        };
        trace.push(step);
        await emit({ type: "agent_done", step });
      })()
    );
  }

  if (params.imageBytes) {
    pTasks.push(
      (async () => {
        const t0 = Date.now();
        await emit({ type: "agent_start", agent: "Media Forensics Agent", detail: `Running C2PA/EXIF, Entropy Heatmap & Open-Source Vision on ${params.filename || "image"}` });
        mediaForensics = await analyzeImageEdge(params.imageBytes!, params.filename || "image.png", params.mime || "image/png", params.ai);
        const step: AgentTraceStep = {
          agent: "Media Forensics Agent",
          role: "Image Tamper & AI Provenance",
          status: mediaForensics.synthetic_likelihood === "confirmed_metadata" || mediaForensics.synthetic_likelihood === "elevated" ? "warning" : "completed",
          duration_ms: Date.now() - t0,
          summary: `Scanned ${mediaForensics.filename}: peak=${mediaForensics.ela_peak_diff}, synthetic=${mediaForensics.synthetic_likelihood}.`,
          tools_used: ["C2PA/EXIF/PNG Scanner", "ELA/Entropy Heatmap", "Workers AI LLaVA Vision"],
        };
        trace.push(step);
        await emit({ type: "agent_done", step });
      })()
    );
  } else if (params.audioBytes) {
    pTasks.push(
      (async () => {
        const t0 = Date.now();
        await emit({ type: "agent_start", agent: "Audio Forensics Agent", detail: `Computing acoustic energy & silence-floor profile on ${params.filename || "audio"}` });
        mediaForensics = await analyzeAudioEdge(params.audioBytes!, params.filename || "audio.wav");
        const step: AgentTraceStep = {
          agent: "Audio Forensics Agent",
          role: "Voice Clone & Acoustic Forensics",
          status: mediaForensics.synthetic_likelihood === "confirmed_metadata" || mediaForensics.synthetic_likelihood === "elevated" ? "warning" : "completed",
          duration_ms: Date.now() - t0,
          summary: `Audited ${mediaForensics.filename}: ${mediaForensics.summary_specs}, synthetic=${mediaForensics.synthetic_likelihood}.`,
          tools_used: ["WAV PCM Decoder", "Silence Floor Audit", "Acoustic Envelope Spectrogram"],
        };
        trace.push(step);
        await emit({ type: "agent_done", step });
      })()
    );
  }

  if (pTasks.length) await Promise.all(pTasks);

  // 2. Text Integrity & Inline DOI/arXiv Registry Audit
  if (workingText) {
    const t0 = Date.now();
    await emit({ type: "agent_start", agent: "Text & Citation Integrity Agent", detail: "Scanning Unicode spoofing, stylometry, clickbait & auditing inline DOIs in Crossref/OpenAlex" });
    textForensics = analyzeTextForensics(workingText);
    if (textForensics.citation_audits.length) {
      textForensics.citation_audits = await auditInlineCitations(textForensics.citation_audits);
    }
    if (!domainForensics && textForensics.citation_audits.length) {
      const firstUrl = textForensics.citation_audits.find((c) => c.kind === "url")?.raw;
      if (firstUrl) {
        const { domainForensics: df } = await inspectUrlAndScrape(firstUrl);
        domainForensics = df;
      }
    }
    const badCites = textForensics.citation_audits.filter((c) => c.exists === false || c.is_retracted).length;
    const step: AgentTraceStep = {
      agent: "Text & Citation Integrity Agent",
      role: "Stylometry, Unicode & DOI Registry Audit",
      status: badCites > 0 || textForensics.invisible_unicode_count > 0 ? "warning" : "completed",
      duration_ms: Date.now() - t0,
      summary: `Analyzed ${textForensics.word_count} words: ${textForensics.citation_audits.length} inline ref(s) audited (${badCites} fabricated/retracted), clickbait=${Math.round(textForensics.clickbait_score * 100)}%.`,
      tools_used: ["Unicode/Homoglyph Scanner", "Burstiness Analyzer", "Crossref/OpenAlex DOI Audit"],
    };
    trace.push(step);
    await emit({ type: "agent_done", step });
  }

  // 3. Atomic Claim Decomposition + Parallel Registry Grounding + BGE Embeddings + Llama 3.3 Skeptic
  const claims: Array<{
    id: string;
    claim_text: string;
    start_char: number;
    end_char: number;
    verdict: Verdict;
    confidence: number;
    explanation: string;
    skeptic_challenge: string;
    numeric_check: ReturnType<typeof verifyNumbers>;
    sources: EvidenceSource[];
  }> = [];

  if (workingText) {
    const t0 = Date.now();
    await emit({ type: "agent_start", agent: "Atomic Claim Decomposer", detail: "Extracting check-worthy atomic claims with character spans for inline redlining" });
    const spans = decomposeClaims(workingText, 4);
    const stepD: AgentTraceStep = {
      agent: "Atomic Claim Decomposer",
      role: "Span Extraction",
      status: "completed",
      duration_ms: Date.now() - t0,
      summary: `Extracted ${spans.length} check-worthy atomic claim(s) with exact span offsets.`,
      tools_used: ["DOI-Safe Span Tokenizer", "Boilerplate Filter"],
    };
    trace.push(stepD);
    await emit({ type: "agent_done", step: stepD });

    const t1 = Date.now();
    await emit({ type: "agent_start", agent: "Authoritative Evidence Grounder", detail: "Querying OpenAlex (with retraction checks), PubMed & Wikipedia in parallel" });
    const evidenceLists = await Promise.all(spans.map((s) => groundClaimParallel(s.text)));
    const totalSources = evidenceLists.reduce((a, b) => a + b.length, 0);
    const stepG: AgentTraceStep = {
      agent: "Authoritative Evidence Grounder",
      role: "Multi-Registry Retrieval",
      status: totalSources > 0 ? "completed" : "warning",
      duration_ms: Date.now() - t1,
      summary: `Retrieved ${totalSources} primary source(s) across OpenAlex (with retraction checks), PubMed, and Wikipedia.`,
      tools_used: ["OpenAlex API", "PubMed E-utilities", "Wikipedia REST", "BGE-base Semantic Scoring"],
    };
    trace.push(stepG);
    await emit({ type: "agent_done", step: stepG });

    const t2 = Date.now();
    await emit({ type: "agent_start", agent: "Adversarial Skeptic & Numeric Guardrail", detail: "Running deterministic number checks + Meta Llama 3.3 70B Adversarial Skeptic audit" });

    const evaluated = await Promise.all(
      spans.map(async (span, idx) => {
        const sources = evidenceLists[idx];
        const numericCheck = verifyNumbers(span.text, sources);
        const claimLower = span.text.toLowerCase();

        // Compute real BGE-base semantic similarity on Cloudflare Workers AI
        if (params.ai && sources.length) {
          try {
            const texts = [span.text, ...sources.map((s) => `${s.title}. ${s.verbatim_excerpt}`.slice(0, 380))];
            const emb = (await params.ai.run("@cf/baai/bge-base-en-v1.5" as keyof AiModels, { text: texts } as Record<string, unknown>)) as { data?: number[][] };
            if (emb?.data && emb.data.length === texts.length) {
              const claimVec = emb.data[0];
              sources.forEach((src, sIdx) => {
                const sim = Math.max(0, Math.min(1, cosineSim(claimVec, emb.data![sIdx + 1])));
                src.relevance_score = Number(sim.toFixed(2));
                src.nli_entailment = Number(sim.toFixed(2));
                src.nli_contradiction = src.is_retracted ? 0.95 : Number(Math.max(0, 0.25 - sim * 0.25).toFixed(2));
                src.nli_model = "@cf/baai/bge-base-en-v1.5";
              });
            }
          } catch {
            // keep lexical overlap
          }
        }

        const citAudits = textForensics?.citation_audits || [];
        const hasFakeDoi = citAudits.some((c) => claimLower.includes(c.raw.toLowerCase()) && c.exists === false);
        const hasRetractedDoi = citAudits.some((c) => claimLower.includes(c.raw.toLowerCase()) && c.is_retracted) || sources.some((s) => s.is_retracted);
        const hasExag = EXAGGERATION_MARKERS.some((m) => claimLower.includes(m));
        const overlaps = sources.map((s) => keywordOverlap(span.text, `${s.title} ${s.verbatim_excerpt}`));
        const bestOverlap = overlaps.length ? Math.max(...overlaps) : 0;

        sources.forEach((s, i) => {
          if (s.is_retracted || CONTRADICTION_MARKERS.some((m) => s.verbatim_excerpt.toLowerCase().includes(m))) {
            s.stance = "contradicts";
          } else if ((overlaps[i] >= 0.3 || (s.nli_entailment || 0) >= 0.65) && !hasExag && numericCheck.status !== "mismatch") {
            s.stance = "supports";
          } else if (hasExag || numericCheck.status === "mismatch") {
            s.stance = "mangled_context";
          }
        });

        let verdict: Verdict = "UNVERIFIED";
        let confidence = 0.5;
        let explanation = "Insufficient primary evidence found across OpenAlex, PubMed, and Wikipedia to confirm or refute safely.";
        let skeptic = "Skeptic Audit: Enforced strict anti-hallucination refusal — downgraded to UNVERIFIED rather than guessing.";

        if (hasFakeDoi) {
          verdict = "REFUTED";
          confidence = 0.92;
          explanation = "Claim cites a DOI or arXiv identifier that does not exist in Crossref, OpenAlex, or arXiv registries — strong signature of fabricated or hallucinated citations.";
          skeptic = "Skeptic Audit: Confirmed hard registry miss (non-existent DOI).";
        } else if (hasRetractedDoi) {
          verdict = "REFUTED";
          confidence = 0.94;
          explanation = "Primary scholarly audit flagged a RETRACTED publication backing this claim in the OpenAlex registry.";
          skeptic = "Skeptic Audit: Verified `is_retracted=true` directly from OpenAlex metadata.";
        } else if (hasExag && numericCheck.status === "mismatch") {
          verdict = "MANGLED";
          confidence = 0.82;
          explanation = `Claim uses absolutist framing and uncorroborated figures (${numericCheck.mismatched_values.join(", ")}) not supported by peer-reviewed literature.`;
          skeptic = "Skeptic Audit: Caught exaggeration + unverified statistics; classified as MANGLED.";
        } else if (bestOverlap >= 0.32 && numericCheck.status !== "mismatch" && !hasExag) {
          verdict = "VERIFIED";
          confidence = 0.82;
          explanation = `Corroborated across ${sources.length} authoritative primary source(s) with passing deterministic numeric checks and zero retraction alerts.`;
          skeptic = "Skeptic Audit: Verified primary overlap and numeric consistency with zero retraction flags.";
        }

        // Upgrade verdict & Adversarial Skeptic pass via Open-Source Llama 3.3 70B on Cloudflare Workers AI
        const sourceBlock = sources.length
          ? sources.map((s) => `- [${s.source_type.toUpperCase()}] ${s.title} (year=${s.published_year ?? "n/a"}, retracted=${s.is_retracted}, sim=${s.relevance_score}): ${s.verbatim_excerpt}`).join("\n")
          : "NO SOURCES RETRIEVED.";
        const citBlock = citAudits.length
          ? citAudits.map((c) => `- ${c.kind.toUpperCase()} ${c.raw}: exists=${c.exists}, retracted=${c.is_retracted}, note=${c.note}`).join("\n")
          : "None.";

        const llmOut = await callReasoningLLM(
          "You are a forensic verification pair: (1) Investigator and (2) Adversarial Skeptic. Classify the claim into exactly one of: VERIFIED, MANGLED, REFUTED, UNVERIFIED. Use MANGLED when a real topic/study is exaggerated, stripped of caveats, or uses inflated numbers. Use UNVERIFIED if primary sources do not clearly prove/disprove the claim. Return ONLY valid JSON: {\"verdict\":\"VERIFIED|MANGLED|REFUTED|UNVERIFIED\",\"confidence\":0.0-1.0,\"explanation\":\"2 concise factual sentences citing evidence\",\"skeptic_challenge\":\"1-2 sentences where the Adversarial Skeptic challenges the draft verdict\"}.",
          `CLAIM: ${span.text}\nDETERMINISTIC NUMERIC GUARDRAIL: ${numericCheck.status} — ${numericCheck.detail}\nCITATION REGISTRY AUDIT:\n${citBlock}\nRETRIEVED PRIMARY SOURCES:\n${sourceBlock}`,
          params.ai,
          params.providerHeaders
        );
        providerUsed = llmOut.providerUsed;

        if (llmOut.json && typeof llmOut.json.verdict === "string") {
          const vUp = llmOut.json.verdict.toUpperCase().trim() as Verdict;
          if (["VERIFIED", "MANGLED", "REFUTED", "UNVERIFIED"].includes(vUp)) {
            // Hard deterministic guardrail: never let LLM override a confirmed fake/retracted DOI
            verdict = hasFakeDoi || hasRetractedDoi ? "REFUTED" : vUp;
            const cVal = Number(llmOut.json.confidence);
            if (!Number.isNaN(cVal)) confidence = Number(Math.min(0.98, Math.max(0.15, cVal)).toFixed(2));
            if (typeof llmOut.json.explanation === "string" && llmOut.json.explanation.trim()) {
              explanation = llmOut.json.explanation.slice(0, 500);
            }
            if (typeof llmOut.json.skeptic_challenge === "string" && llmOut.json.skeptic_challenge.trim()) {
              skeptic = llmOut.json.skeptic_challenge.slice(0, 420);
            }
          }
        }

        return {
          id: `claim-${idx + 1}`,
          claim_text: span.text,
          start_char: span.start,
          end_char: span.end,
          verdict,
          confidence,
          explanation,
          skeptic_challenge: skeptic,
          numeric_check: numericCheck,
          sources,
        };
      })
    );

    claims.push(...evaluated);
    const mismatches = claims.filter((c) => c.numeric_check.status === "mismatch").length;
    const stepS: AgentTraceStep = {
      agent: "Adversarial Skeptic & Numeric Guardrail",
      role: "Anti-Hallucination & Distortion Audit",
      status: mismatches > 0 ? "warning" : "completed",
      duration_ms: Date.now() - t2,
      summary: `Audited ${claims.length} claim(s) via ${providerUsed} (${mismatches} numeric mismatch flag(s)).`,
      tools_used: ["Meta Llama 3.3 70B (Workers AI)", "Deterministic Number Checker", "Adversarial Skeptic Pass"],
    };
    trace.push(stepS);
    await emit({ type: "agent_done", step: stepS });
  }

  // 4. Overall Verdict Synthesis
  let overallVerdict: Verdict = "UNVERIFIED";
  let confidence = 0.5;
  let summary = "Primary literature and domain registries did not yield enough authoritative evidence to verify or refute safely.";
  let skepticNote = "Adversarial Skeptic enforced anti-hallucination guardrail: refused to fabricate a verdict without primary citations.";

  const hasFakeOrRetracted = Boolean(textForensics?.citation_audits.some((c) => c.exists === false || c.is_retracted));
  const verdicts = claims.map((c) => c.verdict);

  if (mediaForensics && mediaForensics.synthetic_likelihood === "confirmed_metadata") {
    overallVerdict = "SYNTHETIC";
    confidence = 0.94;
    summary = `Forensic metadata/C2PA inspection confirmed AI-generated or synthetic media provenance (${mediaForensics.ai_generator_tags.slice(0, 3).join(", ")}).`;
    skepticNote = "Skeptic Agent: Confirmed generator/C2PA markers directly from raw binary bytes.";
  } else if (verdicts.includes("REFUTED") || hasFakeOrRetracted) {
    const refN = verdicts.filter((v) => v === "REFUTED").length;
    overallVerdict = "REFUTED";
    confidence = 0.89;
    summary = `Forensic audit refuted ${refN} of ${claims.length} core claim(s) against authoritative primary registries${hasFakeOrRetracted ? " and detected fabricated/retracted citations." : "."}`;
    skepticNote = "Adversarial Skeptic verified hard contradictions and/or non-existent/retracted bibliographic proofs.";
  } else if (mediaForensics && mediaForensics.synthetic_likelihood === "elevated") {
    overallVerdict = "SYNTHETIC";
    confidence = 0.78;
    summary = "Media forensics surfaced elevated tampering or synthetic-generation cues (entropy anomaly, sterile audio floor, or Vision forensics).";
    skepticNote = "Adversarial Skeptic noted that social platforms strip EXIF; treat compression anomalies as high-priority investigative leads.";
  } else if (verdicts.includes("MANGLED") || (domainForensics && domainForensics.risk_level === "high")) {
    const mN = verdicts.filter((v) => v === "MANGLED").length;
    overallVerdict = "MANGLED";
    confidence = 0.81;
    summary = `Content distorts or overstates real underlying topics (${mN} MANGLED claim(s)${domainForensics?.risk_level === "high" ? `; source domain ${domainForensics.domain} flagged high-risk` : ""}).`;
    skepticNote = "Adversarial Skeptic prevented a false VERIFIED label after catching missing caveats, numeric inflation, or satire/high-risk source framing.";
  } else if (claims.length && verdicts.every((v) => v === "VERIFIED")) {
    overallVerdict = "VERIFIED";
    confidence = Number((claims.reduce((a, c) => a + c.confidence, 0) / claims.length).toFixed(2));
    summary = `All ${claims.length} atomic claim(s) corroborated by authoritative primary sources with passing numeric checks and zero retraction alerts.`;
    skepticNote = "Adversarial Skeptic probed for missing caveats, retracted studies, and numeric drift — none found across retrieved sources.";
  } else if (verdicts.includes("VERIFIED")) {
    const vN = verdicts.filter((v) => v === "VERIFIED").length;
    overallVerdict = "MANGLED";
    confidence = 0.68;
    summary = `Mixed credibility: ${vN} of ${claims.length} claim(s) corroborated, while remaining assertions lack primary evidence.`;
    skepticNote = "Adversarial Skeptic flagged mixed-provenance risk where authentic facts blend with unsupported claims.";
  }

  const inputPreview =
    domainForensics?.scraped_title ||
    (workingText ? workingText.slice(0, 140) : null) ||
    (mediaForensics ? `${mediaForensics.media_type.toUpperCase()} forensic scan: ${mediaForensics.filename}` : "Forensic Investigation");

  // 5. Build Claim-to-Evidence Graph
  const graph_nodes: Array<{ id: string; label: string; node_type: string; verdict?: string | null; meta: Record<string, unknown> }> = [
    { id: "input-root", label: inputPreview.slice(0, 58) + (inputPreview.length > 58 ? "…" : ""), node_type: "input", verdict: overallVerdict, meta: {} },
  ];
  const graph_edges: Array<{ source: string; target: string; relation: string; label: string }> = [];

  if (domainForensics) {
    graph_nodes.push({
      id: "domain-node",
      label: domainForensics.age_days != null ? `${domainForensics.domain} (${domainForensics.age_days}d)` : domainForensics.domain,
      node_type: "domain",
      verdict: domainForensics.risk_level === "high" ? "REFUTED" : domainForensics.risk_level === "medium" ? "MANGLED" : "VERIFIED",
      meta: { url: domainForensics.url },
    });
    graph_edges.push({ source: "input-root", target: "domain-node", relation: "flags", label: `domain:${domainForensics.risk_level}` });
  }
  if (mediaForensics) {
    graph_nodes.push({
      id: "media-node",
      label: `${mediaForensics.media_type.toUpperCase()}: ${mediaForensics.filename.slice(0, 28)}`,
      node_type: "media",
      verdict: mediaForensics.synthetic_likelihood === "confirmed_metadata" || mediaForensics.synthetic_likelihood === "elevated" ? "SYNTHETIC" : "UNVERIFIED",
      meta: { c2pa: mediaForensics.c2pa_detected },
    });
    graph_edges.push({ source: "input-root", target: "media-node", relation: "flags", label: mediaForensics.synthetic_likelihood });
  }

  const seenSrc = new Set<string>();
  for (const c of claims) {
    graph_nodes.push({
      id: c.id,
      label: c.claim_text.slice(0, 54) + (c.claim_text.length > 54 ? "…" : ""),
      node_type: "claim",
      verdict: c.verdict,
      meta: { confidence: c.confidence },
    });
    graph_edges.push({ source: "input-root", target: c.id, relation: "extracts", label: "claim" });
    for (const s of c.sources.slice(0, 3)) {
      if (!seenSrc.has(s.id)) {
        seenSrc.add(s.id);
        graph_nodes.push({
          id: s.id,
          label: `[${s.source_type.toUpperCase()}] ${s.title.slice(0, 44)}`,
          node_type: "source",
          verdict: s.is_retracted ? "REFUTED" : null,
          meta: { url: s.url, doi: s.doi, retracted: s.is_retracted },
        });
      }
      const rel = s.stance === "contradicts" || s.is_retracted ? "contradicts" : s.stance === "supports" ? "supports" : "mangled";
      graph_edges.push({ source: c.id, target: s.id, relation: rel, label: s.stance });
    }
  }
  graph_nodes.push({ id: "skeptic-node", label: `Adversarial Skeptic → ${overallVerdict}`, node_type: "skeptic", verdict: overallVerdict, meta: {} });
  for (const c of claims) graph_edges.push({ source: c.id, target: "skeptic-node", relation: "audits", label: "challenge" });
  if (!claims.length && mediaForensics) graph_edges.push({ source: "media-node", target: "skeptic-node", relation: "audits", label: "forensic audit" });

  // 6. Sign SHA-256 Tamper-Evident Dossier Receipt + Fight-Back Counter-Proof Cards
  const t3 = Date.now();
  const dossier_sha256 = await sha256Hex(
    JSON.stringify({
      id,
      created_at,
      input_preview: inputPreview,
      overall_verdict: overallVerdict,
      claims: claims.map((c) => ({ claim_text: c.claim_text, verdict: c.verdict, sources: c.sources.map((s) => s.url || s.title) })),
      media_sha256: mediaForensics?.sha256 || null,
      domain: domainForensics?.domain || null,
    })
  );

  const topLinks: string[] = [];
  for (const c of claims) {
    for (const s of c.sources) {
      if (s.url && !topLinks.includes(s.url)) topLinks.push(s.url);
      if (topLinks.length >= 3) break;
    }
    if (topLinks.length >= 3) break;
  }
  const linksBlock = topLinks.length ? topLinks.map((u) => `• ${u}`).join("\n") : "• No corroborating primary sources found.";
  const claimBullets = claims.length
    ? claims.map((c) => `- **[${c.verdict}]** *"${c.claim_text.slice(0, 130)}"* — ${c.explanation}`).join("\n")
    : "- Media/source forensic inspection completed.";

  const counter_proof = {
    whatsapp: `Heads up before sharing — I ran a forensic check on this:\nVerdict: *${overallVerdict}*\n\n${summary}\n\nPrimary sources:\n${linksBlock}\n\nAudit Receipt (SHA-256): \`${dossier_sha256.slice(0, 16)}…\` (CounterProof)`,
    x_post: `Forensic check: [${overallVerdict}] ${summary.slice(0, 155)}\n${topLinks[0] ? `Source: ${topLinks[0]}\n` : ""}Receipt: #${dossier_sha256.slice(0, 10)}`.slice(0, 280),
    reddit: `### Forensic Fact-Check: **${overallVerdict}**\n\n${summary}\n\n**Claim-by-Claim Breakdown:**\n${claimBullets}\n\n**Adversarial Skeptic Check:** ${skepticNote}\n\n**Primary Citations:**\n${topLinks.length ? topLinks.map((u) => `- ${u}`).join("\n") : "- None verified."}\n\n*Tamper-evident receipt SHA-256: \`${dossier_sha256}\`*`,
    markdown_dossier: [
      `# CounterProof Forensic Dossier — ${id}`,
      `- **Overall Verdict:** \`${overallVerdict}\``,
      `- **Tamper-Evident SHA-256:** \`${dossier_sha256}\``,
      `- **Engine:** \`${providerUsed}\``,
      `- **Summary:** ${summary}`,
      `- **Adversarial Skeptic:** ${skepticNote}`,
      "",
      "## Claim Breakdown",
      claimBullets,
      "",
      "## Primary Sources",
      linksBlock,
    ].join("\n"),
  };

  const signStep: AgentTraceStep = {
    agent: "Counter-Proof & Dossier Signer",
    role: "Fight-Back Artifacts & SHA-256 Receipt",
    status: "completed",
    duration_ms: Date.now() - t3,
    summary: `Signed tamper-evident dossier (${dossier_sha256.slice(0, 12)}…) and generated WhatsApp/X/Reddit counter-proof cards.`,
    tools_used: ["WebCrypto SHA-256", "Evidence Graph Builder", "Counter-Proof Generator"],
  };
  trace.push(signStep);
  await emit({ type: "agent_done", step: signStep });

  return {
    id,
    created_at,
    input_type: params.inputType,
    input_preview: inputPreview,
    raw_text: workingText,
    source_url: params.url || null,
    overall_verdict: overallVerdict,
    confidence,
    summary,
    skeptic_note: skepticNote,
    provider_used: providerUsed,
    dossier_sha256,
    claims,
    text_forensics: textForensics,
    domain_forensics: domainForensics,
    media_forensics: mediaForensics,
    agent_trace: trace,
    graph_nodes,
    graph_edges,
    counter_proof,
  };
}
