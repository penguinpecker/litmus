"use client";

import { useState } from "react";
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
    <div className="rounded-xl border border-[#E7E5E0] bg-white">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {isRunning ? (
            <CircleNotch size={15} weight="bold" className="shrink-0 animate-spin text-[#111111]" />
          ) : (
            <CheckCircle size={15} weight="fill" className="shrink-0 text-[#10B981]" />
          )}
          <span className="truncate text-xs font-medium text-[#111111]">
            {isRunning && activeAgent
              ? activeAgent.agent
              : `${steps.length} checks completed`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {!isRunning && (
            <span className="font-mono text-[11px] text-[#8A877F] tabular-nums">
              {(totalMs / 1000).toFixed(1)}s
            </span>
          )}
          <CaretDown
            size={13}
            weight="bold"
            className={`text-[#8A877F] transition-transform duration-150 ${expanded ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {(expanded || isRunning) && steps.length > 0 && (
        <div className="divide-y divide-[#F1F0EC] border-t border-[#F1F0EC] px-4">
          {steps.map((step, idx) => (
            <div key={`${step.agent}-${idx}`} className="flex items-center justify-between gap-3 py-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                {step.status === "warning" ? (
                  <WarningCircle size={14} weight="fill" className="shrink-0 text-[#D97706]" />
                ) : (
                  <CheckCircle size={14} weight="fill" className="shrink-0 text-[#10B981]" />
                )}
                <span className="font-medium text-[#111111]">{step.agent}</span>
                <span className="hidden truncate text-[#8A877F] sm:inline">{step.summary}</span>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-[#8A877F] tabular-nums">
                {step.duration_ms}ms
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
