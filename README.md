<p align="center">
  <img src="./assets/litmus-logo.png" alt="Litmus Logo" width="112" height="112" style="border-radius: 22px;" />
</p>

<h1 align="center">Litmus</h1>

<p align="center">
  <strong>Multi-Agent Truth, Claim &amp; Media Forensics Workbench</strong><br/>
  Drop any viral claim, link, image, audio clip, or PDF—watch Litmus react with primary citations, tamper heatmaps, and shareable counter-proof.
</p>

<p align="center">
  <a href="https://litmus.penguinpecker1.workers.dev"><strong>Live App (Cloudflare Edge)</strong></a>
  &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a>
  &nbsp;·&nbsp;
  <a href="#5-way-verdict-taxonomy">Verdict Taxonomy</a>
  &nbsp;·&nbsp;
  <a href="#open-source-ai--forensic-stack">Open-Source ML Stack</a>
  &nbsp;·&nbsp;
  <a href="#quickstart">Quickstart</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Live-Cloudflare%20Workers%20%2B%20D1-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Workers + D1" />
  <img src="https://img.shields.io/badge/Workers%20AI-Llama%203.3%2070B%20%2B%20BGE-1D4ED8?style=flat-square" alt="Workers AI" />
  <img src="https://img.shields.io/badge/Local%20ML-DeBERTa--v3%20%2B%20ViT%20%2B%20RoBERTa-065F46?style=flat-square" alt="Local PyTorch ML" />
  <img src="https://img.shields.io/badge/Frontend-Next.js%2015%20%2B%20Tailwind%20v4-0F172A?style=flat-square" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT License" />
</p>

---

## Why Litmus?

Modern disinformation is rarely just one thing. A single viral post routinely combines **an AI-generated or spliced screenshot**, **a newly registered or satire domain**, **a real scientific study twisted out of context**, and **AI-slop prose with fabricated or retracted DOIs**.

Existing tools fail in three predictable ways:
1. **Single-prompt LLM fact-checkers hallucinate their own fact-checks.**
2. **Naive AI detectors output opaque percentages (`87% AI`) with zero forensic proof.**
3. **Passive checkers stop at "False"—giving ordinary people no way to fight back in group chats or threads.**

**Litmus** fuses **deterministic forensics**, **live authoritative registries & breaking news**, **open-source multimodal AI (Llama 4 Scout Vision + Llama 3.3 70B + BGE)**, and an **Adversarial Skeptic Agent** into one unified defense portal—outputting a **240° Forensic Score Gauge**, **6-Axis Forensic Radar**, **32-Band Spectral Residual Analyzer**, **Weighted Forensic Skills Matrix**, interactive **Blueprint Provenance Graph**, inline redlined text, tamper heatmaps, a **SHA-256 tamper-evident dossier**, and **1-click shareable counter-proof** for WhatsApp, X, and Reddit.

---

## Live Demo

- **Production Web App & Edge API:** [https://litmus.penguinpecker1.workers.dev](https://litmus.penguinpecker1.workers.dev)
- **Live Edge Health Check:** [https://litmus.penguinpecker1.workers.dev/api/health](https://litmus.penguinpecker1.workers.dev/api/health)
- **Public Cloudflare D1 Verification Ledger:** [https://litmus.penguinpecker1.workers.dev/api/ledger](https://litmus.penguinpecker1.workers.dev/api/ledger)

Click any of the **4 built-in real-world test cases** or **"Test Live ELA Tamper Image"** right from the Workbench to watch the live multi-agent pipeline run end-to-end.

---

## Architecture

```mermaid
flowchart LR
    A["Multi-Modal Intake\n(Text / Forward / URL / Image / Audio / PDF)"] --> B1["Layer 1: Media & Text Forensics\n(C2PA/EXIF/PNG Chunks, ELA Heatmap, 2D FFT, Audio Spectrogram, Unicode/DOI Audit)"]
    A --> B2["Layer 2: Fake News & Domain Forensics\n(RDAP Domain Age, DNS/DoH SPF & DMARC, Wayback Machine, SSRF-Safe Scraper)"]
    A --> B3["Layer 3: Authoritative Claim Grounding\n(OpenAlex + Retraction Flags, Crossref DOIs, PubMed, arXiv, Wikipedia, Fact-Check API)"]
    B1 --> C["Deterministic Guardrails\n(Numeric/Year Cross-Check, Retracted/Fake DOI Gate, Temporal Filter)"]
    B2 --> C
    B3 --> C
    C --> D["Layer 4: Adversarial Skeptic Agent\n(Llama 3.3 70B + BGE / DeBERTa-v3 FEVER NLI)"]
    D --> E["Fight-Back Output & Public Ledger\n(Inline Redline, Evidence Graph, WhatsApp/X/Reddit Counter-Proof, SHA-256 Dossier in D1/SQLite)"]
```

---

## 5-Way Verdict Taxonomy

Binary `True / False` labels miss how viral misinformation actually works. CounterProof enforces five calibrated forensic verdicts:

| Verdict | Meaning |
|---|---|
| **`VERIFIED`** | Corroborated by authoritative primary sources with passing numeric checks and zero retraction alerts. |
| **`MANGLED`** | Real underlying study, quote, or event exists—but is exaggerated, stripped of caveats, or framed deceptively. |
| **`REFUTED`** | Directly contradicted by primary literature/fact-checks, or backed by a **fabricated** or **retracted** DOI/citation. |
| **`SYNTHETIC`** | Forensic inspection detected AI-generator/C2PA metadata, localized ELA compression splicing, sterile synthetic audio floors, or elevated vision-model tampering signals. |
| **`UNVERIFIED`** | Insufficient corroborating primary evidence—strict anti-hallucination refusal to guess. |

---

## Open-Source AI & Forensic Stack

CounterProof ships **two interchangeable full-stack runtimes** sharing the exact same API contract and SQLite/D1 schema:

### 1. Cloudflare Edge Runtime (`cloudflare/` — Deployed Live)
- **Cloudflare Workers + Static Assets (`env.ASSETS`)**: Serves the Next.js 15 UI and `/api/*` edge endpoints from a single global HTTPS origin.
- **Cloudflare D1 (`env.DB`)**: Persistent serverless SQLite ledger indexing every investigation, claim breakdown, and SHA-256 dossier receipt.
- **Cloudflare Workers AI (`env.AI`)**:
  - `@cf/meta/llama-3.3-70b-instruct-fp8-fast` — Investigator + Adversarial Skeptic reasoning
  - `@cf/baai/bge-base-en-v1.5` — Semantic claim-to-source similarity scoring
  - `@cf/llava-hf/llava-1.5-7b-hf` — Open-source vision forensics for uploaded images
- **Zero-Key Live Registries:** OpenAlex (`is_retracted`), Crossref, PubMed E-utilities, arXiv, Wikipedia REST, RDAP, Cloudflare DoH (`SPF`/`DMARC`), and Wayback Machine.

### 2. Local Python FastAPI + PyTorch Forensics Engine (`backend/`)
- **`MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli`** — FEVER-trained NLI model computing local entailment/contradiction probabilities per `(source, claim)` pair.
- **`umm-maybe/AI-image-detector`** — Vision Transformer synthetic image classifier paired with Pillow/NumPy **Error Level Analysis (ELA) tamper heatmaps** and **2D FFT spectral ratios**.
- **`Hello-SimpleAI/chatgpt-detector-roberta`** — RoBERTa synthetic-prose signal classifier paired with Unicode/homoglyph spoofing checks and burstiness CV.
- **Audio STFT Spectrograms** — NumPy/Pillow acoustic forensics inspecting high-frequency vocoder roll-off (>7.5 kHz) and sterile digital silence floors.
- **BYOK Support:** Optional session-only headers (`X-LLM-Provider`, `X-LLM-Api-Key`) for OpenAI, Gemini, Groq, Anthropic, Cloudflare Workers AI, or local Ollama.

---

## Core Features

- **Real-Time Multi-Agent Streaming (`/api/analyze/stream`)**: Watch every forensic agent execute live with millisecond timings and exact tool badges.
- **Inline Claim Redline ("Grammarly for Truth")**: Click any highlighted span inside the submitted text to inspect the deterministic numeric check, Adversarial Skeptic challenge, and verbatim primary excerpts with DOI/retraction badges.
- **Interactive Claim-to-Evidence Graph**: Visual directed provenance graph linking Input -> Atomic Claims / Domain / Media Signals -> Primary Sources -> Adversarial Skeptic Verdict.
- **Side-by-Side Media Forensics**: Original image vs. ELA compression anomaly heatmap, C2PA/EXIF/PNG chunk dump, ViT/Vision synthetic score, and WAV acoustic spectrograms.
- **Fight-Back Counter-Proof Generator**: 1-click copyable **WhatsApp**, **X**, and **Reddit** counter-replies backed by real DOIs + downloadable **SHA-256 signed `.md` & `.json` forensic dossiers**.
- **Public Verification Ledger**: Filter past audits by verdict or verify any dossier by its exact SHA-256 receipt hash.

---

## Repository Structure

```text
counterproof/
├── assets/                   # Brand logo & visual assets
├── cloudflare/               # Production Cloudflare Worker + D1 + Workers AI full-stack runtime
│   ├── wrangler.toml         # Workers Assets + D1 + Workers AI bindings
│   ├── schema.sql            # Cloudflare D1 / SQLite schema
│   └── src/
│       ├── index.ts          # API router, SSE stream, D1 ledger & static asset handler
│       ├── forensics.ts      # 4-layer edge forensics + Llama 3.3 / BGE Skeptic orchestrator
│       └── media.ts          # C2PA/EXIF/PNG scanner, ELA/entropy heatmap & WAV spectrogram
├── backend/                  # Local Python FastAPI + PyTorch open-source ML forensics engine
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py           # FastAPI REST + SSE streaming endpoints
│   │   ├── db.py             # SQLite persistence (D1-compatible schema)
│   │   └── engines/          # DeBERTa-v3 NLI, ViT, RoBERTa, ELA/FFT, STFT, RDAP, OpenAlex
│   └── tests/                # Automated pytest suite
└── frontend/                 # Next.js 15 (App Router) + Tailwind v4 + Phosphor Icons UI
    └── src/
        ├── app/              # Workbench page & global forensic newsroom design system
        ├── components/       # Intake, AgentSwarmStream, InlineRedline, EvidenceGraph, Media, CounterProof, Ledger
        └── lib/              # Typed API + SSE client
```

---

## Quickstart

### Option A: Deploy Full Stack to Cloudflare (Workers + D1 + Workers AI)

```bash
# 1. Build static frontend
cd frontend
npm install
NEXT_EXPORT=true npm run build

# 2. Copy static assets & initialize D1 database
rm -rf ../cloudflare/public && cp -R out ../cloudflare/public
cd ../cloudflare
npx wrangler d1 create counterproof-db
# Update database_id in wrangler.toml, then apply schema:
npx wrangler d1 execute counterproof-db --file=./schema.sql --remote --yes

# 3. Deploy Worker + UI + D1 + Workers AI to a single HTTPS URL
npx wrangler deploy --config ./wrangler.toml
```

### Option B: Run Locally (Next.js + Python FastAPI + Local PyTorch Models)

```bash
# Terminal 1 — Python Forensics API (:8000)
cd backend
uv venv .venv
uv pip install --python .venv/bin/python -e .
cp .env.example .env   # Optional: add API keys; works 100% locally with zero keys
.venv/bin/uvicorn app.main:app --reload --port 8000

# Terminal 2 — Next.js Workbench (:3000)
cd frontend
npm install
npm run dev
```

### Run Tests

```bash
cd backend
.venv/bin/pytest -v
```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Runtime status, D1 & AI bindings, active forensic engines |
| `GET` | `/api/samples` | Built-in real-world forensic test cases |
| `POST` | `/api/analyze/text` | Synchronous claim / news URL investigation (`{ text, url, sample_id }`) |
| `POST` | `/api/analyze/stream` | Real-time SSE streaming multi-agent investigation |
| `POST` | `/api/analyze/media` | Multipart upload for images (PNG/JPG/WEBP), audio (WAV/MP3), or PDF |
| `POST` | `/api/analyze/sample-image` | Generates and audits a spliced/AI-tagged sample image live |
| `GET` | `/api/ledger` | Query persisted investigations (`?verdict=...&q=...`) + stats |
| `GET` | `/api/ledger/{id_or_sha256}` | Retrieve full tamper-evident forensic dossier by ID or SHA-256 receipt |

---

## License

MIT © 2026 CounterProof Contributors. See [LICENSE](./LICENSE).
