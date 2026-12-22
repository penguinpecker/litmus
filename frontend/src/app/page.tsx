"use client";

import { useCallback, useEffect, useState } from "react";
import { WarningCircle } from "@phosphor-icons/react";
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
      // ignore initial startup race
    }
  }, []);

  useEffect(() => {
    fetchSamples().then(setSamples).catch(() => {});
    refreshLedger();
  }, [refreshLedger]);

  const chooseDefaultTab = (res: InvestigationResult): ResultTab => {
    if (res.media_forensics) return "media";
    if (res.claims.length > 0) return "claims";
    if (res.domain_forensics) return "domain";
    return "counterproof";
  };

  const handleRunText = async (payload: { text?: string; url?: string; sample_id?: string }) => {
    setError(null);
    setIsRunning(true);
    setLiveSteps([]);
    setActiveAgent({ agent: "Running checks", detail: "" });
    setResult(null);

    try {
      const finalRes = await streamTextAnalysis(payload, providerSettings, (ev) => {
        if (ev.type === "agent_start" && ev.agent) {
          setActiveAgent({ agent: ev.agent, detail: ev.detail || "" });
        } else if (ev.type === "agent_done" && ev.step) {
          setLiveSteps((prev) => [...prev, ev.step!]);
        }
      });
      setResult(finalRes);
      setResultTab(chooseDefaultTab(finalRes));
      setLiveSteps(finalRes.agent_trace);
      refreshLedger();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setIsRunning(false);
      setActiveAgent(null);
    }
  };

  const handleRunMedia = async (file: File, caption: string, sourceUrl: string) => {
    setError(null);
    setIsRunning(true);
    setLiveSteps([]);
    setActiveAgent({ agent: `Inspecting ${file.name}`, detail: "" });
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
    setActiveAgent({ agent: "Running media forensics", detail: "" });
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

  const isEmptyHero = !result && !isRunning && liveSteps.length === 0;

  return (
    <div className="min-h-[100dvh] bg-[#FBFBF9]">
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

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {activeView === "workbench" ? (
          <div className={isEmptyHero ? "pt-12 sm:pt-20 space-y-8" : "space-y-5"}>
            {isEmptyHero && (
              <h1 className="mx-auto max-w-xl text-center text-3xl font-semibold tracking-[-0.03em] text-[#111111] sm:text-4xl">
                Test any claim, link, or file.
              </h1>
            )}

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
                className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-[#F8C4CC] bg-[#FDEBEC] px-4 py-3 text-xs font-medium text-[#9F1239]"
              >
                <WarningCircle size={16} weight="bold" className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="mx-auto max-w-4xl space-y-4">
              <AgentSwarmStream activeAgent={activeAgent} steps={liveSteps} isRunning={isRunning} />

              {result && (
                <div className="space-y-4">
                  <VerdictBanner result={result} />

                  {/* Clean 1-Word Segmented Tab Bar */}
                  <div className="flex items-center gap-1 border-b border-[#E7E5E0] pb-2.5">
                    {(
                      [
                        { id: "claims", label: "Claims", show: true },
                        { id: "graph", label: "Graph", show: true },
                        { id: "media", label: "Media", show: Boolean(result.media_forensics) },
                        { id: "domain", label: "Source", show: Boolean(result.domain_forensics) },
                        { id: "counterproof", label: "Share", show: true },
                      ] as Array<{ id: ResultTab; label: string; show: boolean }>
                    )
                      .filter((t) => t.show)
                      .map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setResultTab(t.id)}
                          className={`pressable rounded-lg px-3 py-1.5 text-xs font-medium ${
                            resultTab === t.id
                              ? "bg-[#111111] text-white"
                              : "text-[#5C5A54] hover:bg-[#F1F0EC] hover:text-[#111111]"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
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
