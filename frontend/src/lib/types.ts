export type Verdict = "VERIFIED" | "MANGLED" | "REFUTED" | "SYNTHETIC" | "UNVERIFIED";

export interface ProviderSettings {
  provider: "auto" | "deterministic" | "gemini" | "groq" | "openai" | "anthropic" | "cloudflare" | "ollama";
  apiKey: string;
  model: string;
  cfAccountId: string;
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
  source_type: "news" | "openalex" | "crossref" | "pubmed" | "arxiv" | "wikipedia" | "factcheck" | "domain" | "forensic";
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

export interface NumericCheck {
  status: "passed" | "mismatch" | "unverified" | "not_applicable";
  claimed_values: string[];
  matched_values: string[];
  mismatched_values: string[];
  detail: string;
}

export interface ClaimAnalysis {
  id: string;
  claim_text: string;
  start_char: number;
  end_char: number;
  verdict: Verdict;
  confidence: number;
  explanation: string;
  skeptic_challenge: string;
  numeric_check: NumericCheck;
  sources: EvidenceSource[];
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

export interface TextForensics {
  char_count: number;
  word_count: number;
  sentence_count: number;
  invisible_unicode_count: number;
  homoglyph_count: number;
  burstiness_score: number;
  clickbait_score: number;
  clickbait_triggers: string[];
  ai_slop_signals: string[];
  roberta_ai_score?: number | null;
  roberta_model?: string | null;
  citation_audits: CitationAuditItem[];
  disclaimer: string;
}

export interface DomainForensics {
  url: string;
  domain: string;
  scraped_title?: string | null;
  author?: string | null;
  published_date?: string | null;
  registrar?: string | null;
  created_date?: string | null;
  age_days?: number | null;
  has_spf?: boolean | null;
  has_dmarc?: boolean | null;
  wayback_archived?: boolean | null;
  wayback_first_seen?: string | null;
  wayback_url?: string | null;
  risk_level: "low" | "medium" | "high" | "unknown";
  flags: string[];
}

export interface ForensicSkillScore {
  id: string;
  name: string;
  domain: "media" | "provenance" | "claims" | "stylometry" | "consensus";
  score: number;
  risk_score: number;
  weight: number;
  status: "pass" | "warn" | "fail" | "info";
  metric: string;
  finding: string;
}

export interface ForensicScorecard {
  authenticity_index: number;
  synthetic_risk_index: number;
  decision_threshold: number;
  radar_axes: Array<{ label: string; score: number; risk: number; benchmark: number }>;
  signal_spectrum: number[];
  spectrum_label: string;
  skills: ForensicSkillScore[];
  conclusion_formula: string;
}

export interface MediaForensics {
  media_type: "image" | "audio";
  filename: string;
  sha256: string;
  file_size_bytes: number;
  summary_specs: string;
  c2pa_detected: boolean;
  c2pa_detail: string;
  exif_metadata: Record<string, string>;
  ai_generator_tags: string[];
  ela_mean_diff?: number | null;
  ela_peak_diff?: number | null;
  ela_heatmap_data_url?: string | null;
  original_preview_data_url?: string | null;
  fft_high_freq_ratio?: number | null;
  noise_uniformity?: number | null;
  entropy_bins?: number[] | null;
  vit_ai_score?: number | null;
  vit_model?: string | null;
  vision_verdict?: "AI_GENERATED" | "MANIPULATED" | "AUTHENTIC" | null;
  vision_summary?: string | null;
  spectrogram_data_url?: string | null;
  synthetic_likelihood: "low" | "moderate" | "elevated" | "confirmed_metadata";
  forensic_signals: string[];
}

export interface GraphNode {
  id: string;
  label: string;
  node_type: "input" | "claim" | "source" | "domain" | "media" | "skeptic";
  verdict?: string | null;
  meta: Record<string, unknown>;
}

export interface GraphEdge {
  source: string;
  target: string;
  relation: "extracts" | "supports" | "contradicts" | "mangled" | "flags" | "audits";
  label: string;
}

export interface CounterProofCards {
  whatsapp: string;
  x_post: string;
  reddit: string;
  markdown_dossier: string;
}

export interface InvestigationResult {
  id: string;
  created_at: string;
  input_type: "text" | "url" | "image" | "audio" | "pdf";
  input_preview: string;
  raw_text: string;
  source_url?: string | null;
  overall_verdict: Verdict;
  confidence: number;
  summary: string;
  skeptic_note: string;
  provider_used: string;
  dossier_sha256: string;
  claims: ClaimAnalysis[];
  text_forensics?: TextForensics | null;
  domain_forensics?: DomainForensics | null;
  media_forensics?: MediaForensics | null;
  agent_trace: AgentTraceStep[];
  forensic_scorecard?: ForensicScorecard | null;
  graph_nodes: GraphNode[];
  graph_edges: GraphEdge[];
  counter_proof: CounterProofCards;
}

export interface LedgerSummaryItem {
  id: string;
  created_at: string;
  input_type: string;
  input_preview: string;
  source_url?: string | null;
  overall_verdict: Verdict;
  confidence: number;
  summary: string;
  dossier_sha256: string;
  provider_used: string;
}

export interface SampleCase {
  id: string;
  label: string;
  category: string;
  input_type: "text" | "url";
  text?: string;
  url?: string;
  description: string;
}

export interface StreamAgentEvent {
  type: "agent_start" | "agent_done" | "complete" | "error";
  agent?: string;
  detail?: string;
  step?: AgentTraceStep;
  result?: InvestigationResult;
}
