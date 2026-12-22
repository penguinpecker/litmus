import type {
  InvestigationResult,
  LedgerSummaryItem,
  ProviderSettings,
  SampleCase,
  StreamAgentEvent,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

function buildProviderHeaders(settings?: ProviderSettings): Record<string, string> {
  const headers: Record<string, string> = {};
  if (!settings) return headers;
  if (settings.provider) headers["X-LLM-Provider"] = settings.provider;
  if (settings.apiKey.trim()) headers["X-LLM-Api-Key"] = settings.apiKey.trim();
  if (settings.model.trim()) headers["X-LLM-Model"] = settings.model.trim();
  if (settings.cfAccountId.trim()) headers["X-CF-Account-Id"] = settings.cfAccountId.trim();
  return headers;
}

export async function fetchSamples(): Promise<SampleCase[]> {
  const res = await fetch(`${API_BASE}/api/samples`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.samples || [];
}

export async function streamTextAnalysis(
  payload: { text?: string; url?: string; sample_id?: string },
  providerSettings: ProviderSettings,
  onEvent: (ev: StreamAgentEvent) => void
): Promise<InvestigationResult> {
  const res = await fetch(`${API_BASE}/api/analyze/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...buildProviderHeaders(providerSettings),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok || !res.body) {
    const errText = await res.text();
    throw new Error(errText || `Server error (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalResult: InvestigationResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";

    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const ev = JSON.parse(jsonStr) as StreamAgentEvent;
      onEvent(ev);
      if (ev.type === "complete" && ev.result) {
        finalResult = ev.result;
      } else if (ev.type === "error") {
        throw new Error(ev.detail || "Forensic pipeline error");
      }
    }
  }

  if (!finalResult) {
    throw new Error("Stream ended before final dossier was returned.");
  }
  return finalResult;
}

export async function analyzeMediaUpload(
  file: File,
  caption: string,
  sourceUrl: string,
  providerSettings: ProviderSettings
): Promise<InvestigationResult> {
  const form = new FormData();
  form.append("file", file);
  if (caption.trim()) form.append("caption", caption.trim());
  if (sourceUrl.trim()) form.append("source_url", sourceUrl.trim());

  const res = await fetch(`${API_BASE}/api/analyze/media`, {
    method: "POST",
    headers: buildProviderHeaders(providerSettings),
    body: form,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Upload analysis failed (${res.status})`);
  }
  return res.json();
}

export async function analyzeSampleImage(
  providerSettings: ProviderSettings
): Promise<InvestigationResult> {
  const res = await fetch(`${API_BASE}/api/analyze/sample-image`, {
    method: "POST",
    headers: buildProviderHeaders(providerSettings),
  });
  if (!res.ok) {
    throw new Error(`Sample image forensic scan failed (${res.status})`);
  }
  return res.json();
}

export async function fetchLedger(
  verdict = "ALL",
  q = ""
): Promise<{ items: LedgerSummaryItem[]; stats: Record<string, number> }> {
  const params = new URLSearchParams();
  if (verdict && verdict !== "ALL") params.set("verdict", verdict);
  if (q.trim()) params.set("q", q.trim());
  const res = await fetch(`${API_BASE}/api/ledger?${params.toString()}`);
  if (!res.ok) return { items: [], stats: { total: 0 } };
  return res.json();
}

export async function fetchDossierByKey(key: string): Promise<InvestigationResult> {
  const res = await fetch(`${API_BASE}/api/ledger/${encodeURIComponent(key)}`);
  if (!res.ok) {
    throw new Error("Dossier not found in ledger.");
  }
  return res.json();
}
