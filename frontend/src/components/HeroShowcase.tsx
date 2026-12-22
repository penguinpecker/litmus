"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  CheckCircle,
  FileMagnifyingGlass,
  Image as ImageIcon,
  Pulse,
  Scan,
  ShieldWarning,
  UploadSimple,
  XCircle,
} from "@phosphor-icons/react";

interface HeroShowcaseProps {
  onTrySample: (sampleId: string) => void;
  onTryTamperImage: () => void;
  isRunning: boolean;
}

const SCENES = [
  {
    id: "photo",
    tab: "AI Image Scan",
    icon: ImageIcon,
    accent: "#A855F7",
    headline: "Drop any photo — get a clear AI or authentic verdict",
    detail: "C2PA metadata, Llama 4 Scout Vision, ELA tamper heatmaps, and 32-band entropy telemetry.",
    cta: "Run live image scan",
  },
  {
    id: "claims",
    tab: "X Links & Claims",
    icon: FileMagnifyingGlass,
    accent: "#10B981",
    headline: "Verify viral posts, breaking news, and inline DOIs",
    detail: "Reads X, Reddit, YouTube, and articles — grounds every claim against live news, OpenAlex, PubMed, and Crossref.",
    cta: "Test fake DOIs sample",
  },
  {
    id: "signals",
    tab: "Scores & Graph",
    icon: Pulse,
    accent: "#38BDF8",
    headline: "Inspect the math behind every verdict",
    detail: "6-axis forensic radar, calibrated 0–100 gauge, weighted skill scores, provenance graph, and SHA-256 receipt.",
    cta: "Audit viral forward",
  },
] as const;

const TYPING_DEMO = "https://x.com/BullTheoryio/status/2135306086978863256";

export function HeroShowcase({
  onTrySample,
  onTryTamperImage,
  isRunning,
}: HeroShowcaseProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [typedLen, setTypedLen] = useState(0);
  const [photoPhase, setPhotoPhase] = useState<0 | 1 | 2>(0); // 0=upload, 1=laser scan, 2=verdict

  // Auto-cycle showcase scenes every 5.6s unless hovered
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % SCENES.length);
    }, 5600);
    return () => clearInterval(id);
  }, [paused]);

  // Scene 0: Photo upload -> laser scan -> AI verdict animation choreography
  useEffect(() => {
    if (sceneIdx !== 0) return;
    setPhotoPhase(0);
    const t1 = setTimeout(() => setPhotoPhase(1), 1150);
    const t2 = setTimeout(() => setPhotoPhase(2), 2700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [sceneIdx]);

  // Scene 1: Live typing animation inside mock forensic terminal
  useEffect(() => {
    if (sceneIdx !== 1) return;
    setTypedLen(0);
    const id = setInterval(() => {
      setTypedLen((n) => (n >= TYPING_DEMO.length ? n : n + 2));
    }, 38);
    return () => clearInterval(id);
  }, [sceneIdx]);

  const active = SCENES[sceneIdx];

  const handleCta = () => {
    if (isRunning) return;
    if (sceneIdx === 0) onTryTamperImage();
    else if (sceneIdx === 1) onTrySample("fabricated-retracted-slop");
    else onTrySample("mangled-health-forward");
  };

  return (
    <motion.section
      initial={{ opacity: 0, transform: "translateY(14px)" }}
      animate={{ opacity: 1, transform: "translateY(0px)" }}
      exit={{ opacity: 0, transform: "translateY(-8px)" }}
      transition={{ duration: 0.4, delay: 0.12, ease: [0.23, 1, 0.32, 1] }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0B0E15]/88 backdrop-blur-xl"
    >
      {/* Interactive Scene Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center gap-1">
          {SCENES.map((s, idx) => {
            const Icon = s.icon;
            const isActive = idx === sceneIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSceneIdx(idx)}
                className={`pressable relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  isActive ? "text-[#F5F5F7]" : "text-[#6B7280] hover:text-[#D1D5DB]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="litmus-hero-scene-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-lg border border-white/12 bg-white/[0.06]"
                  />
                )}
                <Icon size={13} weight="bold" style={{ color: isActive ? s.accent : undefined }} />
                <span>{s.tab}</span>
              </button>
            );
          })}
        </div>

        <span className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B7280] sm:inline-flex sm:items-center sm:gap-1.5">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: active.accent, boxShadow: `0 0 8px ${active.accent}` }}
          />
          Live Pipeline Preview
        </span>
      </div>

      {/* Main Split Stage: Live Animated Simulation + Actionable Explanation */}
      <div className="grid grid-cols-1 divide-y divide-white/[0.07] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Live Animated Simulation Viewport */}
        <div className="relative flex min-h-[250px] items-center justify-center overflow-hidden bg-[#07090E] p-5 lg:col-span-7">
          {/* Subtle coordinate grid backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />

          <AnimatePresence mode="wait">
            {/* SCENE 0: PHOTO UPLOADING + LASER ELA SCAN + VERDICT */}
            {sceneIdx === 0 && (
              <motion.div
                key="scene-photo"
                initial={{ opacity: 0, transform: "scale(0.97)" }}
                animate={{ opacity: 1, transform: "scale(1)" }}
                exit={{ opacity: 0, transform: "scale(0.97)" }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="relative z-10 w-full max-w-[400px] space-y-3"
              >
                <div className="relative overflow-hidden rounded-xl border border-white/12 bg-[#0D111A] p-3">
                  {/* Corner reticles */}
                  <span className="pointer-events-none absolute top-2 left-2 h-3 w-3 border-t-2 border-l-2 border-[#38BDF8]/70" />
                  <span className="pointer-events-none absolute top-2 right-2 h-3 w-3 border-t-2 border-r-2 border-[#38BDF8]/70" />
                  <span className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b-2 border-l-2 border-[#38BDF8]/70" />
                  <span className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b-2 border-r-2 border-[#38BDF8]/70" />

                  {/* Simulated Photo Frame with Drop-In + ELA Thermal Wipe */}
                  <motion.div
                    initial={{ opacity: 0, transform: "translateY(-16px) scale(0.95)" }}
                    animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
                    transition={{ duration: 0.55, ease: [0.23, 1, 0.32, 1] }}
                    className="relative h-36 overflow-hidden rounded-lg border border-white/10 bg-[#080B12]"
                  >
                    {/* Geometric architectural portrait/scene silhouette (clean vector geometry) */}
                    <svg viewBox="0 0 360 144" className="h-full w-full" aria-hidden="true">
                      <defs>
                        <linearGradient id="demoSky" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#161E31" />
                          <stop offset="100%" stopColor="#090D16" />
                        </linearGradient>
                      </defs>
                      <rect width="360" height="144" fill="url(#demoSky)" />
                      <circle cx="96" cy="56" r="26" fill="#1F2A44" stroke="#38BDF8" strokeOpacity="0.3" />
                      <path d="M 38 144 Q 96 86 154 144 Z" fill="#182238" />
                      <rect x="184" y="34" width="144" height="76" rx="6" fill="#111827" stroke="rgba(255,255,255,0.14)" />
                      <rect x="196" y="46" width="66" height="10" rx="2" fill="#F43F5E" fillOpacity="0.8" />
                      <rect x="196" y="64" width="118" height="7" rx="2" fill="#E5E7EB" fillOpacity="0.35" />
                      <rect x="196" y="77" width="96" height="7" rx="2" fill="#E5E7EB" fillOpacity="0.22" />
                      <rect x="196" y="90" width="74" height="7" rx="2" fill="#A855F7" fillOpacity="0.45" />
                    </svg>

                    {/* ELA Thermal Heatmap Reveal Layer on Phase >= 1 */}
                    <motion.div
                      initial={{ clipPath: "inset(0 100% 0 0)" }}
                      animate={{
                        clipPath: photoPhase >= 2 ? "inset(0 45% 0 0)" : photoPhase === 1 ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)",
                      }}
                      transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }}
                      className="pointer-events-none absolute inset-0"
                    >
                      <svg viewBox="0 0 360 144" className="h-full w-full" aria-hidden="true">
                        <rect width="360" height="144" fill="#0B1228" fillOpacity="0.86" />
                        {/* Highlighted splice anomaly grid blocks */}
                        <rect x="184" y="34" width="144" height="76" fill="#A855F7" fillOpacity="0.34" />
                        <rect x="194" y="44" width="72" height="16" fill="#F43F5E" fillOpacity="0.72" />
                        <rect x="274" y="44" width="46" height="16" fill="#F59E0B" fillOpacity="0.55" />
                        <rect x="68" y="30" width="56" height="52" fill="#38BDF8" fillOpacity="0.24" />
                      </svg>
                    </motion.div>

                    {/* Sweeping Cyan Laser Scanline during Phase 1 */}
                    {photoPhase === 1 && (
                      <motion.div
                        initial={{ transform: "translateY(-100%)" }}
                        animate={{ transform: "translateY(380%)" }}
                        transition={{ duration: 1.35, ease: [0.23, 1, 0.32, 1] }}
                        className="pointer-events-none absolute inset-x-0 top-0 h-10 border-b-2 border-[#38BDF8] bg-gradient-to-b from-transparent to-[#38BDF8]/30"
                      />
                    )}

                    {/* Top status chip */}
                    <div className="absolute top-2 left-2.5 flex items-center gap-1.5 rounded-md border border-white/12 bg-[#07080B]/85 px-2 py-0.5 font-mono text-[10px] text-[#E5E7EB]">
                      {photoPhase === 0 ? (
                        <>
                          <UploadSimple size={11} weight="bold" className="text-[#38BDF8]" />
                          <span>Uploading viral_capture.jpg…</span>
                        </>
                      ) : photoPhase === 1 ? (
                        <>
                          <Scan size={11} weight="bold" className="text-[#38BDF8]" />
                          <span>Scanning C2PA · ELA · Llama 4 Vision…</span>
                        </>
                      ) : (
                        <>
                          <ShieldWarning size={11} weight="bold" className="text-[#D8B4FE]" />
                          <span className="text-[#D8B4FE]">AI-GENERATED · 96%</span>
                        </>
                      )}
                    </div>
                  </motion.div>

                  {/* Upload / Score Progress Strip */}
                  <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded border border-[#A855F7]/35 bg-[#A855F7]/15 px-1.5 py-0.5 text-[#D8B4FE]">
                        C2PA: SynthID
                      </span>
                      <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[#9CA3AF]">
                        ELA 85.4
                      </span>
                    </div>
                    <span className="text-[#9CA3AF] tabular-nums">
                      {photoPhase === 0 ? "68%" : photoPhase === 1 ? "Analyzing…" : "AI 98%"}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}

            {/* SCENE 1: LIVE TYPING CLAIM / X LINK + INLINE REDLINE */}
            {sceneIdx === 1 && (
              <motion.div
                key="scene-claims"
                initial={{ opacity: 0, transform: "scale(0.97)" }}
                animate={{ opacity: 1, transform: "scale(1)" }}
                exit={{ opacity: 0, transform: "scale(0.97)" }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="relative z-10 w-full max-w-[410px] space-y-2.5"
              >
                {/* Live Typing Input Bar */}
                <div className="flex items-center justify-between rounded-xl border border-[#38BDF8]/30 bg-[#0D111A] px-3 py-2 font-mono text-[11px] text-[#E5E7EB]">
                  <span className="truncate">
                    {TYPING_DEMO.slice(0, typedLen)}
                    <span className="ml-0.5 inline-block h-3.5 w-[2px] align-middle bg-[#38BDF8] animate-pulse" />
                  </span>
                  <span className="ml-2 shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-[#9CA3AF]">
                    X API
                  </span>
                </div>

                {/* Live Inline Redline Card */}
                <motion.div
                  initial={{ opacity: 0, transform: "translateY(6px)" }}
                  animate={{ opacity: typedLen > 24 ? 1 : 0.25, transform: "translateY(0px)" }}
                  transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
                  className="space-y-2 rounded-xl border border-white/10 bg-[#0D111A] p-3 text-xs"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle size={14} weight="bold" className="mt-0.5 shrink-0 text-[#10B981]" />
                    <p className="leading-relaxed text-[#D1FAE5]">
                      <span className="rounded border-b-2 border-[#10B981] bg-[#10B981]/18 px-1">
                        India&apos;s banking cash shortage hit its worst level since March 2010.
                      </span>
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <XCircle size={14} weight="bold" className="mt-0.5 shrink-0 text-[#F43F5E]" />
                    <p className="leading-relaxed text-[#FFE4E6]">
                      <span className="rounded border-b-2 border-[#F43F5E] bg-[#F43F5E]/18 px-1">
                        DOI 10.9999/fake.2025.0042 — Fabricated citation caught in Crossref.
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2 font-mono text-[10px]">
                    <span className="rounded border border-[#10B981]/30 bg-[#10B981]/12 px-1.5 py-0.5 text-[#6EE7B7]">
                      NEWS · Economic Times
                    </span>
                    <span className="rounded border border-[#F43F5E]/35 bg-[#F43F5E]/12 px-1.5 py-0.5 text-[#FDA4AF]">
                      OPENALEX · Retracted
                    </span>
                    <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[#9CA3AF]">
                      RDAP · Verified
                    </span>
                  </div>
                </motion.div>
              </motion.div>
            )}

            {/* SCENE 2: COMPLEX FORENSIC GAUGE + SPECTRUM + SIGNAL CONDUITS */}
            {sceneIdx === 2 && (
              <motion.div
                key="scene-signals"
                initial={{ opacity: 0, transform: "scale(0.97)" }}
                animate={{ opacity: 1, transform: "scale(1)" }}
                exit={{ opacity: 0, transform: "scale(0.97)" }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="relative z-10 grid w-full max-w-[410px] grid-cols-12 gap-2.5"
              >
                {/* Mini Radial Score Gauge */}
                <div className="col-span-5 flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0D111A] p-3">
                  <svg viewBox="0 0 120 100" className="w-24" aria-hidden="true">
                    <path
                      d="M 22 80 A 44 44 0 1 1 98 80"
                      fill="none"
                      stroke="rgba(255,255,255,0.09)"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    <motion.path
                      d="M 22 80 A 44 44 0 1 1 94 74"
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="8"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
                    />
                    <text x="60" y="62" textAnchor="middle" fill="#F5F5F7" className="font-mono text-[22px] font-bold">
                      96
                    </text>
                    <text x="60" y="76" textAnchor="middle" fill="#9CA3AF" className="font-mono text-[8px]">
                      FORENSIC IDX
                    </text>
                  </svg>
                </div>

                {/* Mini 16-Band Oscilloscope + Flowing Signal Bars */}
                <div className="col-span-7 flex flex-col justify-between rounded-xl border border-white/10 bg-[#0D111A] p-3">
                  <div className="flex items-center justify-between font-mono text-[9px] text-[#9CA3AF]">
                    <span>SPECTRAL ENTROPY</span>
                    <span className="text-[#38BDF8]">5 SKILLS</span>
                  </div>
                  <svg viewBox="0 0 200 72" className="my-1.5 w-full" aria-hidden="true">
                    {[22, 34, 28, 48, 62, 54, 30, 24, 38, 68, 58, 40, 26, 32, 44, 28].map((h, i) => (
                      <motion.rect
                        key={i}
                        x={4 + i * 12}
                        y={68 - h}
                        width={7}
                        height={h}
                        rx={2}
                        fill={h >= 55 ? "#A855F7" : "#38BDF8"}
                        fillOpacity={h >= 55 ? 0.85 : 0.45}
                        initial={{ opacity: 0, transform: "scaleY(0.2)" }}
                        animate={{ opacity: 1, transform: "scaleY(1)" }}
                        transition={{ duration: 0.4, delay: i * 0.025, ease: [0.23, 1, 0.32, 1] }}
                        style={{ transformOrigin: `${7.5 + i * 12}px 68px` }}
                      />
                    ))}
                  </svg>
                  <div className="flex items-center justify-between font-mono text-[9px] text-[#6B7280]">
                    <span>SHA-256 #9cbcb5d1</span>
                    <span className="text-[#6EE7B7]">SIGNED</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Eye-Catching Explanation & 1-Click Live Launch */}
        <div className="flex flex-col justify-between p-5 lg:col-span-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, transform: "translateY(6px)" }}
              animate={{ opacity: 1, transform: "translateY(0px)" }}
              exit={{ opacity: 0, transform: "translateY(-4px)" }}
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-2.5"
            >
              <h2 className="text-base font-semibold tracking-[-0.02em] text-[#F5F5F7] leading-snug">
                {active.headline}
              </h2>
              <p className="text-xs leading-relaxed text-[#9CA3AF]">
                {active.detail}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 space-y-3 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              disabled={isRunning}
              onClick={handleCta}
              className="pressable inline-flex w-full items-center justify-between rounded-xl border border-white/12 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-[#F5F5F7] hover:border-white/25 hover:bg-white/[0.09] disabled:opacity-40"
            >
              <span>{active.cta}</span>
              <ArrowRight size={14} weight="bold" style={{ color: active.accent }} />
            </button>

            {/* Scene Progress Dots */}
            <div className="flex items-center gap-1.5">
              {SCENES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Show ${s.tab}`}
                  onClick={() => setSceneIdx(idx)}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.08]"
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: idx === sceneIdx ? "100%" : idx < sceneIdx ? "100%" : "0%",
                      backgroundColor: idx === sceneIdx ? s.accent : "rgba(255,255,255,0.22)",
                    }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
