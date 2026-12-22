"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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
  Verdict,
} from "@/lib/types";
import { PortalBackdrop } from "@/components/PortalBackdrop";
import { TopBar } from "@/components/TopBar";
import { IntakeComposer } from "@/components/IntakeComposer";
import { HeroShowcase } from "@/components/HeroShowcase";
import { AgentSwarmStream } from "@/components/AgentSwarmStream";
import { VerdictBanner } from "@/components/VerdictBanner";
import { InlineRedlineView } from "@/components/InlineRedlineView";
import { EvidenceGraph } from "@/components/EvidenceGraph";
import { MediaForensicsPanel } from "@/components/MediaForensicsPanel";
import { ForensicTelemetryPanel } from "@/components/ForensicTelemetryPanel";
import { DomainForensicsPanel } from "@/components/DomainForensicsPanel";
import { CounterProofPanel } from "@/components/CounterProofPanel";
import { PublicLedger } from "@/components/PublicLedger";
import { ProviderDrawer } from "@/components/ProviderDrawer";

type ResultTab = "claims" | "forensics" | "graph" | "media" | "domain" | "counterproof";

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
  const [heroWordIdx, setHeroWordIdx] = useState(0);

  const HERO_TARGETS = [
    { word: "AI fakes", color: "#D8B4FE" },
    { word: "fake news", color: "#FDA4AF" },
    { word: "mangled claims", color: "#FCD34D" },
    { word: "fake citations", color: "#7DD3FC" },
  ];

  useEffect(() => {
    const id = setInterval(() => {
      setHeroWordIdx((i) => (i + 1) % 4);
    }, 2600);
    return () => clearInterval(id);
  }, []);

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
    if ((res.input_type === "image" || res.input_type === "audio") && res.media_forensics) {
      return "media";
    }
    if (res.claims.length > 0) return "claims";
    if (res.media_forensics) return "media";
    if (res.domain_forensics) return "domain";
    return "counterproof";
  };

  const handleRunText = async (payload: { text?: string; url?: string; sample_id?: string }) => {
    setError(null);
    setIsRunning(true);
    setLiveSteps([]);
    setActiveAgent({ agent: "Initializing portal scan", detail: "" });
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
    setActiveAgent({ agent: `Scanning ${file.name}`, detail: "" });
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
    setActiveAgent({ agent: "Running optical media scan", detail: "" });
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
  const portalMode: "idle" | "scanning" | Verdict = isRunning
    ? "scanning"
    : result
      ? result.overall_verdict
      : "idle";

  return (
    <div className="relative min-h-[100dvh] bg-[#07080B]">
      <PortalBackdrop mode={portalMode} />

      <div className="relative z-10">
        <TopBar
          activeView={activeView}
          onChangeView={(v) => {
            setActiveView(v);
            if (v === "ledger") refreshLedger();
          }}
          ledgerCount={ledgerStats.total || 0}
          providerSettings={providerSettings}
          onOpenSettings={() => setSettingsOpen(true)}
          portalMode={portalMode}
        />

        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <AnimatePresence mode="wait">
            {activeView === "workbench" ? (
              <motion.div
                key="workbench"
                initial={{ opacity: 0, transform: "translateY(6px)" }}
                animate={{ opacity: 1, transform: "translateY(0px)" }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                className={isEmptyHero ? "space-y-7 pt-6 sm:pt-12" : "space-y-5"}
              >
                {isEmptyHero && (
                  <div className="mx-auto max-w-2xl space-y-3 text-center">
                    <motion.h1
                      initial={{ opacity: 0, transform: "translateY(10px)" }}
                      animate={{ opacity: 1, transform: "translateY(0px)" }}
                      transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
                      className="text-3xl font-semibold tracking-[-0.03em] text-[#F5F5F7] sm:text-5xl leading-[1.12]"
                    >
                      Expose{" "}
                      <span className="inline-block">
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={HERO_TARGETS[heroWordIdx].word}
                            initial={{ opacity: 0, transform: "translateY(8px)" }}
                            animate={{ opacity: 1, transform: "translateY(0px)" }}
                            exit={{ opacity: 0, transform: "translateY(-8px)" }}
                            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                            className="inline-block"
                            style={{ color: HERO_TARGETS[heroWordIdx].color }}
                          >
                            {HERO_TARGETS[heroWordIdx].word}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                      <br />
                      with forensic proof.
                    </motion.h1>

                    <motion.p
                      initial={{ opacity: 0, transform: "translateY(8px)" }}
                      animate={{ opacity: 1, transform: "translateY(0px)" }}
                      transition={{ duration: 0.42, delay: 0.08, ease: [0.23, 1, 0.32, 1] }}
                      className="mx-auto max-w-xl text-sm leading-relaxed text-[#9CA3AF]"
                    >
                      Drop any link, photo, audio clip, or claim — Litmus runs C2PA provenance, Llama 4 Vision, ELA heatmaps, live news &amp; DOI audits, and outputs signed counter-proof.
                    </motion.p>
                  </div>
                )}

                <IntakeComposer
                  samples={samples}
                  isRunning={isRunning}
                  onRunText={handleRunText}
                  onRunMedia={handleRunMedia}
                  onRunSampleImage={handleRunSampleImage}
                />

                <AnimatePresence>
                  {isEmptyHero && (
                    <HeroShowcase
                      isRunning={isRunning}
                      onTrySample={(sid) => handleRunText({ sample_id: sid })}
                      onTryTamperImage={handleRunSampleImage}
                    />
                  )}
                </AnimatePresence>

                {error && (
                  <motion.div
                    role="alert"
                    initial={{ opacity: 0, transform: "scale(0.97)" }}
                    animate={{ opacity: 1, transform: "scale(1)" }}
                    className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/14 px-4 py-3 text-xs font-medium text-[#FDA4AF]"
                  >
                    <WarningCircle size={16} weight="bold" className="shrink-0" />
                    <span>{error}</span>
                  </motion.div>
                )}

                <div className="mx-auto max-w-4xl space-y-4">
                  <AgentSwarmStream activeAgent={activeAgent} steps={liveSteps} isRunning={isRunning} />

                  {result && (
                    <div className="space-y-4">
                      <VerdictBanner result={result} />

                      {/* Spring-Morphing 1-Word Segmented Tab Bar */}
                      <div className="flex items-center gap-1 border-b border-white/[0.08] pb-2.5">
                        {(
                          [
                            { id: "media", label: "Media", show: Boolean(result.media_forensics) },
                            { id: "claims", label: "Claims", show: result.claims.length > 0 },
                            { id: "forensics", label: "Scores", show: Boolean(result.forensic_scorecard) },
                            { id: "graph", label: "Graph", show: true },
                            { id: "domain", label: "Source", show: Boolean(result.domain_forensics) },
                            { id: "counterproof", label: "Share", show: true },
                          ] as Array<{ id: ResultTab; label: string; show: boolean }>
                        )
                          .filter((t) => t.show)
                          .map((t) => {
                            const active = resultTab === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setResultTab(t.id)}
                                className={`pressable relative z-10 rounded-lg px-3 py-1.5 text-xs font-medium ${
                                  active ? "text-[#07080B]" : "text-[#9CA3AF] hover:text-white"
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="litmus-result-tab"
                                    transition={{ type: "spring", stiffness: 440, damping: 32 }}
                                    className="absolute inset-0 -z-10 rounded-lg bg-[#F5F5F7]"
                                  />
                                )}
                                {t.label}
                              </button>
                            );
                          })}
                      </div>

                      <AnimatePresence mode="wait">
                        <motion.div
                          key={resultTab}
                          initial={{ opacity: 0, filter: "blur(3px)", transform: "translateY(5px)" }}
                          animate={{ opacity: 1, filter: "blur(0px)", transform: "translateY(0px)" }}
                          exit={{ opacity: 0, filter: "blur(2px)" }}
                          transition={{ duration: 0.19, ease: [0.23, 1, 0.32, 1] }}
                        >
                          {resultTab === "claims" && (
                            <div className="space-y-4">
                              <InlineRedlineView
                                rawText={result.raw_text}
                                claims={result.claims}
                                textForensics={result.text_forensics}
                              />
                              {result.forensic_scorecard && (
                                <ForensicTelemetryPanel
                                  scorecard={result.forensic_scorecard}
                                  verdict={result.overall_verdict}
                                  isMediaPrimary={false}
                                />
                              )}
                            </div>
                          )}
                          {resultTab === "forensics" && result.forensic_scorecard && (
                            <ForensicTelemetryPanel
                              scorecard={result.forensic_scorecard}
                              verdict={result.overall_verdict}
                              isMediaPrimary={
                                (result.input_type === "image" || result.input_type === "audio") &&
                                result.claims.length === 0
                              }
                            />
                          )}
                          {resultTab === "graph" && (
                            <EvidenceGraph nodes={result.graph_nodes} edges={result.graph_edges} />
                          )}
                          {resultTab === "media" && result.media_forensics && (
                            <div className="space-y-4">
                              <MediaForensicsPanel media={result.media_forensics} />
                              {result.forensic_scorecard && (
                                <ForensicTelemetryPanel
                                  scorecard={result.forensic_scorecard}
                                  verdict={result.overall_verdict}
                                  isMediaPrimary={result.claims.length === 0}
                                />
                              )}
                            </div>
                          )}
                          {resultTab === "domain" && result.domain_forensics && (
                            <DomainForensicsPanel domain={result.domain_forensics} />
                          )}
                          {resultTab === "counterproof" && <CounterProofPanel result={result} />}
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="ledger"
                initial={{ opacity: 0, transform: "translateY(6px)" }}
                animate={{ opacity: 1, transform: "translateY(0px)" }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              >
                <PublicLedger
                  items={ledgerItems}
                  stats={ledgerStats}
                  onFilter={(v, q) => refreshLedger(v, q)}
                  onSelectDossier={handleLoadDossier}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      <ProviderDrawer
        open={settingsOpen}
        settings={providerSettings}
        onChange={setProviderSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
