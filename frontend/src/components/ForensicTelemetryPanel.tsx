"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  CheckCircle,
  Cpu,
  Fingerprint,
  Info,
  MathOperations,
  Pulse,
  Warning,
  XCircle,
} from "@phosphor-icons/react";
import type { ForensicScorecard, ForensicSkillScore, Verdict } from "@/lib/types";
import { VERDICT_META } from "./verdictStyles";

interface ForensicTelemetryPanelProps {
  scorecard: ForensicScorecard;
  verdict: Verdict;
  isMediaPrimary?: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function skillStatusStyle(status: ForensicSkillScore["status"]) {
  if (status === "pass") return { color: "#10B981", pill: "border-[#10B981]/30 bg-[#10B981]/12 text-[#6EE7B7]" };
  if (status === "fail") return { color: "#F43F5E", pill: "border-[#F43F5E]/35 bg-[#F43F5E]/12 text-[#FDA4AF]" };
  if (status === "warn") return { color: "#F59E0B", pill: "border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FCD34D]" };
  return { color: "#94A3B8", pill: "border-white/12 bg-white/[0.04] text-[#CBD5E1]" };
}

export function ForensicTelemetryPanel({
  scorecard,
  verdict,
  isMediaPrimary = false,
}: ForensicTelemetryPanelProps) {
  const [hoveredAxis, setHoveredAxis] = useState<number | null>(null);
  const [hoveredBand, setHoveredBand] = useState<number | null>(null);
  const meta = VERDICT_META[verdict];

  // Radial 240-deg Gauge geometry (-120deg to +120deg)
  const gaugeAngleStart = -120;
  const gaugeAngleEnd = 120;
  const isRiskPrimary = verdict === "SYNTHETIC" || verdict === "REFUTED";
  const primaryValue = isRiskPrimary ? scorecard.synthetic_risk_index : scorecard.authenticity_index;
  const primaryLabel = isRiskPrimary
    ? isMediaPrimary
      ? "AI / Synthetic Index"
      : "Deception Risk Index"
    : "Authenticity Index";
  const valueAngle = gaugeAngleStart + (Math.max(2, Math.min(100, primaryValue)) / 100) * 240;

  const gaugeTicks = useMemo(() => {
    return Array.from({ length: 21 }, (_, i) => {
      const pct = i * 5;
      const ang = gaugeAngleStart + (pct / 100) * 240;
      const major = pct % 25 === 0;
      const p1 = polarToCartesian(120, 118, major ? 76 : 80, ang);
      const p2 = polarToCartesian(120, 118, 86, ang);
      return { pct, p1, p2, major };
    });
  }, []);

  // 6-Axis Forensic Radar geometry
  const radarCx = 160;
  const radarCy = 128;
  const radarR = 84;
  const axes = scorecard.radar_axes.length >= 3 ? scorecard.radar_axes : [];

  const radarData = useMemo(() => {
    const count = Math.max(axes.length, 6);
    const points = axes.map((ax, i) => {
      const ang = (i * 360) / count;
      const val = isRiskPrimary ? ax.risk : ax.score;
      const pt = polarToCartesian(radarCx, radarCy, (Math.max(8, val) / 100) * radarR, ang);
      const benchPt = polarToCartesian(radarCx, radarCy, (ax.benchmark / 100) * radarR, ang);
      const outer = polarToCartesian(radarCx, radarCy, radarR, ang);
      const labelPt = polarToCartesian(radarCx, radarCy, radarR + 22, ang);
      return { ...ax, displayVal: val, pt, benchPt, outer, labelPt, ang };
    });
    const polyPath = points.map((p) => `${p.pt.x.toFixed(1)},${p.pt.y.toFixed(1)}`).join(" ");
    const benchPath = points.map((p) => `${p.benchPt.x.toFixed(1)},${p.benchPt.y.toFixed(1)}`).join(" ");
    const rings = [25, 50, 75, 100].map((lvl) =>
      points
        .map((p) => {
          const rp = polarToCartesian(radarCx, radarCy, (lvl / 100) * radarR, p.ang);
          return `${rp.x.toFixed(1)},${rp.y.toFixed(1)}`;
        })
        .join(" ")
    );
    return { points, polyPath, benchPath, rings };
  }, [axes, isRiskPrimary]);

  // 32-Band Spectral / Residual Waveform geometry
  const spectrum = scorecard.signal_spectrum.length ? scorecard.signal_spectrum : Array(32).fill(20);
  const specW = 760;
  const specH = 124;
  const specGeom = useMemo(() => {
    const padX = 16;
    const padTop = 14;
    const padBot = 18;
    const innerW = specW - padX * 2;
    const innerH = specH - padTop - padBot;
    const step = innerW / Math.max(spectrum.length - 1, 1);

    const pts = spectrum.map((v, i) => ({
      x: padX + i * step,
      y: padTop + innerH - (Math.max(2, Math.min(100, v)) / 100) * innerH,
      v,
      i,
    }));

    // Smooth cubic path
    let line = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cx = (prev.x + curr.x) / 2;
      line += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;
    const thresholdY = padTop + innerH * 0.3; // 70% anomaly line
    return { pts, line, area, baseY: padTop + innerH, thresholdY, barW: Math.max(6, step * 0.56) };
  }, [spectrum]);

  const activeAxis = hoveredAxis != null ? radarData.points[hoveredAxis] : null;
  const activeBand = hoveredBand != null ? specGeom.pts[hoveredBand] : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D1017]/90 backdrop-blur-xl divide-y divide-white/[0.07]">
      {/* Row 1: Precision Radial Index Gauge + 6-Axis Forensic Radar */}
      <div className="grid grid-cols-1 divide-y divide-white/[0.07] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: 240-deg Calibrated Arc Gauge */}
        <div className="flex flex-col justify-between p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#9CA3AF]">
              <Fingerprint size={14} weight="bold" style={{ color: meta.barColor }} />
              {primaryLabel}
            </span>
            <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
              THR {scorecard.decision_threshold}
            </span>
          </div>

          <div className="relative mx-auto my-2 w-full max-w-[240px]">
            <svg viewBox="0 0 240 190" className="w-full" role="img" aria-label="Forensic composite score gauge">
              {/* Measuring ticks */}
              {gaugeTicks.map((t) => (
                <line
                  key={t.pct}
                  x1={t.p1.x}
                  y1={t.p1.y}
                  x2={t.p2.x}
                  y2={t.p2.y}
                  stroke={t.pct === 50 ? "#38BDF8" : t.major ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.12)"}
                  strokeWidth={t.major ? 1.5 : 1}
                />
              ))}

              {/* Track arc */}
              <path
                d={describeArc(120, 118, 66, gaugeAngleStart, gaugeAngleEnd)}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={10}
                strokeLinecap="round"
              />

              {/* Animated verdict score arc */}
              <motion.path
                d={describeArc(120, 118, 66, gaugeAngleStart, valueAngle)}
                fill="none"
                stroke={meta.barColor}
                strokeWidth={10}
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.72, ease: [0.23, 1, 0.32, 1] }}
                style={{ filter: `drop-shadow(0 0 8px ${meta.barColor})` }}
              />

              {/* Threshold marker at 50 */}
              <circle cx={120} cy={52} r={2.4} fill="#38BDF8" />

              {/* Center numeric readout */}
              <text
                x="120"
                y="114"
                textAnchor="middle"
                fill="#F5F5F7"
                className="font-mono text-[34px] font-bold tabular-nums"
              >
                {primaryValue}
              </text>
              <text
                x="120"
                y="134"
                textAnchor="middle"
                fill="#9CA3AF"
                className="font-mono text-[10px] uppercase tracking-[0.12em]"
              >
                OUT OF 100
              </text>

              {/* Scale labels */}
              <text x="52" y="166" fill="#6B7280" className="font-mono text-[9px]">0</text>
              <text x="115" y="34" fill="#38BDF8" className="font-mono text-[9px]">50</text>
              <text x="176" y="166" fill="#6B7280" className="font-mono text-[9px]">100</text>
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3 font-mono text-[11px] tabular-nums">
            <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 py-1.5">
              <span className="text-[#9CA3AF]">AUTH</span>
              <span className="font-semibold text-[#6EE7B7]">{scorecard.authenticity_index}%</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 py-1.5">
              <span className="text-[#9CA3AF]">RISK</span>
              <span className="font-semibold text-[#D8B4FE]">{scorecard.synthetic_risk_index}%</span>
            </div>
          </div>
        </div>

        {/* Right: 6-Axis Forensic Radar Chart */}
        <div className="flex flex-col justify-between p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#9CA3AF]">
              <Cpu size={14} weight="bold" className="text-[#38BDF8]" />
              6-Axis Forensic Vector ({isRiskPrimary ? "Risk Profile" : "Integrity Profile"})
            </span>
            <span className="font-mono text-[11px] text-[#E5E7EB] tabular-nums">
              {activeAxis
                ? `${activeAxis.label}: ${activeAxis.displayVal}/100`
                : `${scorecard.skills.length} skills active`}
            </span>
          </div>

          <div className="mx-auto my-1 w-full max-w-[340px]">
            <svg viewBox="0 0 320 256" className="w-full" role="img" aria-label="6-axis forensic radar chart">
              {/* Concentric calibration hexagons */}
              {radarData.rings.map((ring, idx) => (
                <polygon
                  key={idx}
                  points={ring}
                  fill="none"
                  stroke={idx === 1 ? "rgba(56,189,248,0.25)" : "rgba(255,255,255,0.08)"}
                  strokeDasharray={idx === 1 ? "3 3" : undefined}
                  strokeWidth={1}
                />
              ))}

              {/* Axis spokes */}
              {radarData.points.map((p, idx) => (
                <line
                  key={idx}
                  x1={radarCx}
                  y1={radarCy}
                  x2={p.outer.x}
                  y2={p.outer.y}
                  stroke="rgba(255,255,255,0.09)"
                  strokeWidth={1}
                />
              ))}

              {/* Baseline reference polygon */}
              <polygon
                points={radarData.benchPath}
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeDasharray="2 3"
                strokeWidth={1}
              />

              {/* Animated Forensic Signal Polygon */}
              <motion.polygon
                points={radarData.polyPath}
                fill={meta.fillHex}
                stroke={meta.barColor}
                strokeWidth={2}
                initial={{ opacity: 0, transform: "scale(0.92)" }}
                animate={{ opacity: 1, transform: "scale(1)" }}
                transition={{ duration: 0.48, ease: [0.23, 1, 0.32, 1] }}
                style={{
                  transformOrigin: `${radarCx}px ${radarCy}px`,
                  filter: `drop-shadow(0 0 10px ${meta.glowRgba})`,
                }}
              />

              {/* Interactive vertices + axis labels */}
              {radarData.points.map((p, idx) => {
                const isHot = hoveredAxis === idx;
                return (
                  <g
                    key={p.label}
                    onMouseEnter={() => setHoveredAxis(idx)}
                    onMouseLeave={() => setHoveredAxis(null)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={p.pt.x}
                      cy={p.pt.y}
                      r={isHot ? 5.5 : 3.6}
                      fill="#07080B"
                      stroke={isHot ? "#FFFFFF" : meta.barColor}
                      strokeWidth={2}
                    />
                    <text
                      x={p.labelPt.x}
                      y={p.labelPt.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={isHot ? "#FFFFFF" : "#9CA3AF"}
                      className="font-mono text-[10px] font-medium"
                    >
                      {p.label}
                    </text>
                    <text
                      x={p.labelPt.x}
                      y={p.labelPt.y + 11}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={meta.textHex}
                      className="font-mono text-[9px] font-semibold tabular-nums"
                    >
                      {p.displayVal}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Row 2: 32-Band Spectral & Residual Signal Analyzer */}
      <div className="bg-[#080A0F] p-5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#9CA3AF]">
            <Pulse size={14} weight="bold" style={{ color: meta.barColor }} />
            {scorecard.spectrum_label}
          </span>
          <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
            {activeBand
              ? `Band #${activeBand.i + 1} · Amplitude ${activeBand.v}%`
              : `Peak ${Math.max(...spectrum)}% · Mean ${Math.round(spectrum.reduce((a, b) => a + b, 0) / spectrum.length)}%`}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${specW} ${specH}`}
          className="w-full"
          role="img"
          aria-label="32-band forensic spectral profile"
        >
          <defs>
            <linearGradient id="litmusSpecGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={meta.barColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={meta.barColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal measuring rules */}
          {[0.25, 0.5, 0.75].map((r) => {
            const y = 14 + (specH - 32) * r;
            return (
              <line
                key={r}
                x1={16}
                y1={y}
                x2={specW - 16}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth={1}
              />
            );
          })}

          {/* 70% anomaly threshold */}
          <line
            x1={16}
            y1={specGeom.thresholdY}
            x2={specW - 16}
            y2={specGeom.thresholdY}
            stroke="rgba(56,189,248,0.35)"
            strokeDasharray="4 4"
            strokeWidth={1}
          />

          {/* 32 Frequency / Residual Bars */}
          {specGeom.pts.map((pt) => {
            const h = Math.max(2, specGeom.baseY - pt.y);
            const isSpike = pt.v >= 72;
            const isHot = hoveredBand === pt.i;
            return (
              <rect
                key={pt.i}
                x={pt.x - specGeom.barW / 2}
                y={pt.y}
                width={specGeom.barW}
                height={h}
                rx={2}
                fill={isHot ? "#FFFFFF" : isSpike ? meta.barColor : "rgba(255,255,255,0.16)"}
                fillOpacity={isHot ? 0.95 : isSpike ? 0.65 : 0.45}
                onMouseEnter={() => setHoveredBand(pt.i)}
                onMouseLeave={() => setHoveredBand(null)}
                className="cursor-pointer transition-opacity"
              />
            );
          })}

          {/* Smooth cubic area & signal curve */}
          <path d={specGeom.area} fill="url(#litmusSpecGrad)" className="pointer-events-none" />
          <motion.path
            d={specGeom.line}
            fill="none"
            stroke={meta.barColor}
            strokeWidth={2}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.75, ease: [0.23, 1, 0.32, 1] }}
            className="pointer-events-none"
          />

          {/* Highlight anomaly spikes */}
          {specGeom.pts
            .filter((pt) => pt.v >= 72)
            .map((pt) => (
              <circle
                key={`pk-${pt.i}`}
                cx={pt.x}
                cy={pt.y}
                r={3}
                fill="#FFFFFF"
                stroke={meta.barColor}
                strokeWidth={1.5}
                className="pointer-events-none"
              />
            ))}
        </svg>
      </div>

      {/* Row 3: Weighted Forensic Skills Matrix */}
      <div className="divide-y divide-white/[0.06]">
        {scorecard.skills.map((sk, idx) => {
          const st = skillStatusStyle(sk.status);
          const displayScore = isRiskPrimary ? sk.risk_score : sk.score;
          const activeCells = Math.max(1, Math.round(displayScore / 10));

          return (
            <motion.div
              key={sk.id}
              initial={{ opacity: 0, transform: "translateY(4px)" }}
              animate={{ opacity: 1, transform: "translateY(0px)" }}
              transition={{ duration: 0.24, delay: idx * 0.04, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {sk.status === "pass" ? (
                    <CheckCircle size={14} weight="bold" className="shrink-0 text-[#10B981]" />
                  ) : sk.status === "fail" ? (
                    <XCircle size={14} weight="bold" className="shrink-0 text-[#F43F5E]" />
                  ) : sk.status === "warn" ? (
                    <Warning size={14} weight="bold" className="shrink-0 text-[#F59E0B]" />
                  ) : (
                    <Info size={14} weight="bold" className="shrink-0 text-[#94A3B8]" />
                  )}
                  <span className="text-xs font-semibold text-[#F5F5F7]">{sk.name}</span>
                  <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${st.pill}`}>
                    {sk.metric}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#9CA3AF]">{sk.finding}</p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <span className="font-mono text-[10px] text-[#6B7280] tabular-nums">
                  w={Math.round(sk.weight * 100)}%
                </span>
                {/* 10-Cell Segmented Precision Meter */}
                <div className="flex items-center gap-0.5" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, c) => (
                    <span
                      key={c}
                      className="h-3.5 w-1.5 rounded-[1.5px]"
                      style={{
                        backgroundColor: c < activeCells ? st.color : "rgba(255,255,255,0.08)",
                        opacity: c < activeCells ? 0.55 + (c / 10) * 0.45 : 1,
                      }}
                    />
                  ))}
                </div>
                <span className="w-10 text-right font-mono text-xs font-semibold text-[#F5F5F7] tabular-nums">
                  {displayScore}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Row 4: Transparent Conclusion Math Strip */}
      <div className="flex items-center gap-2 bg-[#080A0F] px-5 py-3 font-mono text-[11px] text-[#9CA3AF]">
        <MathOperations size={14} weight="bold" className="shrink-0 text-[#38BDF8]" />
        <span className="truncate text-[#D1D5DB]">{scorecard.conclusion_formula}</span>
      </div>
    </section>
  );
}
