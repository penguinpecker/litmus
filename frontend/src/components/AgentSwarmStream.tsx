"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretDown, CheckCircle, CircleNotch, WarningCircle } from "@phosphor-icons/react";
import type { AgentTraceStep } from "@/lib/types";

interface AgentSwarmStreamProps {
  activeAgent: { agent: string; detail: string } | null;
  steps: AgentTraceStep[];
  isRunning: boolean;
}

export function AgentSwarmStream({ activeAgent, steps, isRunning }: AgentSwarmStreamProps) {
  const [expanded, setExpanded] = useState(false);

  if (!isRunning && steps.length === 0) return null;

  const totalMs = steps.reduce((sum, s) => sum + s.duration_ms, 0);

  return (
    <motion.div
      initial={{ opacity: 0, transform: "translateY(8px) scale(0.98)" }}
      animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      className="overflow-hidden rounded-xl border border-white/[0.09] bg-[#0D1017]/85 backdrop-blur-md"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {isRunning ? (
            <CircleNotch size={15} weight="bold" className="shrink-0 animate-spin text-[#38BDF8]" />
          ) : (
            <CheckCircle size={15} weight="fill" className="shrink-0 text-[#10B981]" />
          )}
          <span className="truncate text-xs font-medium text-[#F5F5F7]">
            {isRunning && activeAgent
              ? activeAgent.agent
              : `${steps.length} agents verified`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {isRunning ? (
            <span className="flex items-center gap-1">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="h-1 w-1 rounded-full bg-[#38BDF8] animate-pulse"
                  style={{ animationDelay: `${dot * 160}ms` }}
                />
              ))}
            </span>
          ) : (
            <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
              {(totalMs / 1000).toFixed(1)}s
            </span>
          )}
          <CaretDown
            size={13}
            weight="bold"
            className={`text-[#6B7280] transition-transform duration-150 ${expanded ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {(expanded || isRunning) && steps.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="divide-y divide-white/[0.06] border-t border-white/[0.06] px-4"
          >
            {steps.map((step, idx) => (
              <motion.div
                key={`${step.agent}-${idx}`}
                initial={{ opacity: 0, transform: "translateX(-6px)" }}
                animate={{ opacity: 1, transform: "translateX(0px)" }}
                transition={{ duration: 0.22, delay: idx * 0.035, ease: [0.23, 1, 0.32, 1] }}
                className="flex items-center justify-between gap-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {step.status === "warning" ? (
                    <WarningCircle size={14} weight="fill" className="shrink-0 text-[#F59E0B]" />
                  ) : (
                    <CheckCircle size={14} weight="fill" className="shrink-0 text-[#10B981]" />
                  )}
                  <span className="font-medium text-[#E5E7EB]">{step.agent}</span>
                  <span className="hidden truncate text-[#6B7280] sm:inline">{step.summary}</span>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[#6B7280] tabular-nums">
                  {step.duration_ms}ms
                </span>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
