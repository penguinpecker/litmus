"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Article,
  GitFork,
  GlobeHemisphereWest,
  Image as ImageIcon,
  ShareNetwork,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  analyzeMediaUpload,
  analyzeSampleImage,
  fetchDossierByKey,
  fetchLedger,
  fetchSamples,
  streamTextAnalysis,
} from "@/lib/api";
import type {
  AgentTraceStep,
  InvestigationResult,
  LedgerSummaryItem,
  ProviderSettings,
  SampleCase,
} from "@/lib/types";
import { TopBar } from "@/components/TopBar";
import { IntakeComposer } from "@/components/IntakeComposer";
import { AgentSwarmStream } from "@/components/AgentSwarmStream";
import { VerdictBanner } from "@/components/VerdictBanner";
import { InlineRedlineView } from "@/components/InlineRedlineView";
import { EvidenceGraph } from "@/components/EvidenceGraph";
import { MediaForensicsPanel } from "@/components/MediaForensicsPanel";
import { DomainForensicsPanel } from "@/components/DomainForensicsPanel";
import { CounterProofPanel } from "@/components/CounterProofPanel";
import { PublicLedger } from "@/components/PublicLedger";
import { ProviderDrawer } from "@/components/ProviderDrawer";

type ResultTab = "claims" | "graph" | "media" | "domain" | "counterproof";

export default function HomePage() {
  const [activeView, setActiveView] = useState<"workbench" | "ledger">("workbench");
  const [samples, setSamples] = useState<SampleCase[]>([]);
  const [ledgerItems, setLedgerItems] = useState<LedgerSummaryItem[]>([]);
  const [ledgerStats, setLedgerStats] = useState<Record<string, number>>({ total: 0 });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [providerSettings, setProviderSettings] = useState<ProviderSettings>({
    provider: "auto",
    apiKey: "",
    model: "",
    cfAccountId: "",
  });

  const [isRunning, setIsRunning] = useState(false);
  const [activeAgent, setActiveAgent] = useState<{ agent: string; detail: string } | null>(null);
  const [liveSteps, setLiveSteps] = useState<AgentTraceStep[]>([]);
  const [result, setResult] = useState<InvestigationResult | null>(null);
  const [resultTab, setResultTab] = useState<ResultTab>("claims");
  const [error, setError] = useState<string | null>(null);

  const refreshLedger = useCallback(async (verdict = "ALL", q = "") => {
    try {
      const data = await fetchLedger(verdict, q);
      setLedgerItems(data.items);
      setLedgerStats(data.stats);
    } catch {
      // Backend might still be starting
    }
  }, []);

  useEffect(() => {
    fetchSamples().then(setSamples).catch(() => {});
    refreshLedger();
  }, [refreshLedger]);

  const chooseDefaultTab = (res: InvestigationResult): ResultTab => {
    if (res.media_forensics && res.claims.length === 0) return "media";
    if (res.media_forensics) return "media";
    if (res.claims.length > 0) return "claims";
    if (res.domain_forensics) return "domain";
    return "counterproof";
  };

  const handleRunText = async (payload: { text?: string; url?: string; sample_id?: string }) => {
    setError(null);
    setIsRunning(true);
    setLiveSteps([]);
    setActiveAgent({ agent: "Forensic Orchestrator", detail: "Dispatching parallel verification swarm…" });
    setResult(null);

    try {
      const finalRes = await streamTextAnalysis(payload, providerSettings, (ev) => {
        if (ev.type === "agent_start" && ev.agent) {
          setActiveAgent({ agent: ev.agent, detail: ev.detail || "Running…" });
        } else if (ev.type === "agent_done" && ev.step) {
          setLiveSteps((prev) => [...prev, ev.step!]);
        }
      });
      setResult(finalRes);
      setResultTab(chooseDefaultTab(finalRes));
      setLiveSteps(finalRes.agent_trace);
      refreshLedger();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to complete forensic investigation.");
    } finally {
      setIsRunning(false);
      setActiveAgent(null);
    }
  };

  const handleRunMedia = async (file: File, caption: string, sourceUrl: string) => {
    setError(null);
    setIsRunning(true);
    setLiveSteps([]);
    setActiveAgent({
      agent: "Media & Claim Forensics Swarm",
      detail: `Inspecting ${file.name} (ELA heatmap / C2PA / EXIF / Spectral + Claims)…`,
    });
    setResult(null);

    try {
      const finalRes = await analyzeMediaUpload(file, caption, sourceUrl, providerSettings);
      setResult(finalRes);
      setResultTab(chooseDefaultTab(finalRes));
      setLiveSteps(finalRes.agent_trace);
      refreshLedger();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Media analysis failed.");
    } finally {
      setIsRunning(false);
      setActiveAgent(null);
    }
  };

  const handleRunSampleImage = async () => {
    setError(null);
    setIsRunning(true);
    setLiveSteps([]);
    setActiveAgent({
      agent: "Media Forensics Agent",
      detail: "Generating spliced forensic sample image and computing live ELA heatmap + metadata scan…",
    });
    setResult(null);

    try {
      const finalRes = await analyzeSampleImage(providerSettings);
      setResult(finalRes);
      setResultTab("media");
      setLiveSteps(finalRes.agent_trace);
      refreshLedger();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sample image analysis failed.");
    } finally {
      setIsRunning(false);
      setActiveAgent(null);
    }
  };

  const handleLoadDossier = async (id: string) => {
    setError(null);
    try {
      const doc = await fetchDossierByKey(id);
      setResult(doc);
      setLiveSteps(doc.agent_trace);
      setResultTab(chooseDefaultTab(doc));
      setActiveView("workbench");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load dossier.");
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA]">
      <TopBar
        activeView={activeView}
        onChangeView={(v) => {
          setActiveView(v);
          if (v === "ledger") refreshLedger();
        }}
        ledgerCount={ledgerStats.total || 0}
        providerSettings={providerSettings}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
        {activeView === "workbench" ? (
          <div className="space-y-6">
            {/* Compact Investigative Header */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">
                  Verify claims, expose fake news, and inspect synthetic media
                </h1>
                <p className="mt-1.5 max-w-[68ch] text-sm text-[#475569]">
                  CounterProof combines deterministic media &amp; domain forensics, live scholarly registries, and an Adversarial Skeptic pass to generate shareable, cited counter-proof.
                </p>
              </div>
            </div>

            <IntakeComposer
              samples={samples}
              isRunning={isRunning}
              onRunText={handleRunText}
              onRunMedia={handleRunMedia}
              onRunSampleImage={handleRunSampleImage}
            />

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
              >
                <WarningCircle size={18} weight="bold" className="mt-0.5 shrink-0" />
                <div>
                  <span className="font-semibold">Investigation error: </span>
                  {error}
                </div>
              </div>
            )}

            <AgentSwarmStream activeAgent={activeAgent} steps={liveSteps} isRunning={isRunning} />

            {result && (
              <div className="space-y-5">
                <VerdictBanner result={result} />

                {/* Inspector Tabs */}
                <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-3">
                  <button
                    type="button"
                    onClick={() => setResultTab("claims")}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                      resultTab === "claims"
                        ? "bg-[#0F172A] text-white"
                        : "bg-white text-[#334155] border border-[#E2E8F0] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <Article size={16} weight="bold" />
                    <span>Claims &amp; Inline Redline ({result.claims.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setResultTab("graph")}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                      resultTab === "graph"
                        ? "bg-[#0F172A] text-white"
                        : "bg-white text-[#334155] border border-[#E2E8F0] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <GitFork size={16} weight="bold" />
                    <span>Evidence Graph ({result.graph_nodes.length})</span>
                  </button>

                  {result.media_forensics && (
                    <button
                      type="button"
                      onClick={() => setResultTab("media")}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                        resultTab === "media"
                          ? "bg-[#0F172A] text-white"
                          : "bg-white text-[#334155] border border-[#E2E8F0] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <ImageIcon size={16} weight="bold" />
                      <span>Media &amp; ELA Forensics</span>
                    </button>
                  )}

                  {result.domain_forensics && (
                    <button
                      type="button"
                      onClick={() => setResultTab("domain")}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                        resultTab === "domain"
                          ? "bg-[#0F172A] text-white"
                          : "bg-white text-[#334155] border border-[#E2E8F0] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <GlobeHemisphereWest size={16} weight="bold" />
                      <span>Domain &amp; News Source</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setResultTab("counterproof")}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                      resultTab === "counterproof"
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-white text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#EFF6FF]"
                    }`}
                  >
                    <ShareNetwork size={16} weight="bold" />
                    <span>Fight-Back Counter-Proof</span>
                  </button>
                </div>

                {resultTab === "claims" && (
                  <InlineRedlineView
                    rawText={result.raw_text}
                    claims={result.claims}
                    textForensics={result.text_forensics}
                  />
                )}
                {resultTab === "graph" && (
                  <EvidenceGraph nodes={result.graph_nodes} edges={result.graph_edges} />
                )}
                {resultTab === "media" && result.media_forensics && (
                  <MediaForensicsPanel media={result.media_forensics} />
                )}
                {resultTab === "domain" && result.domain_forensics && (
                  <DomainForensicsPanel domain={result.domain_forensics} />
                )}
                {resultTab === "counterproof" && <CounterProofPanel result={result} />}
              </div>
            )}
          </div>
        ) : (
          <PublicLedger
            items={ledgerItems}
            stats={ledgerStats}
            onFilter={(v, q) => refreshLedger(v, q)}
            onSelectDossier={handleLoadDossier}
          />
        )}
      </main>

      <ProviderDrawer
        open={settingsOpen}
        settings={providerSettings}
        onChange={setProviderSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
