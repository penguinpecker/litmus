"use client";

import { CheckCircle, CircleNotch, WarningCircle } from "@phosphor-icons/react";
import type { AgentTraceStep } from "@/lib/types";

interface AgentSwarmStreamProps {
  activeAgent: { agent: string; detail: string } | null;
  steps: AgentTraceStep[];
  isRunning: boolean;
}

export function AgentSwarmStream({ activeAgent, steps, isRunning }: AgentSwarmStreamProps) {
  if (!isRunning && steps.length === 0) return null;

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-[#0F172A]">
          Multi-Agent Forensic Execution Trace
        </h2>
        <span className="font-mono text-xs text-[#475569] tabular-nums">
          {steps.length} stage{steps.length === 1 ? "" : "s"} completed
        </span>
      </div>

      <div className="divide-y divide-[#F1F5F9]">
        {steps.map((step, idx) => (
          <div key={`${step.agent}-${idx}`} className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-2.5">
              {step.status === "warning" ? (
                <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-[#D97706]" />
              ) : (
                <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[#0F172A]">{step.agent}</span>
                  <span className="text-xs text-[#64748B]">{step.role}</span>
                </div>
                <p className="mt-0.5 text-xs text-[#475569]">{step.summary}</p>
                {step.tools_used.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {step.tools_used.map((tool) => (
                      <span
                        key={tool}
                        className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] text-[#334155]"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <span className="shrink-0 font-mono text-xs text-[#64748B] tabular-nums">
              {step.duration_ms} ms
            </span>
          </div>
        ))}

        {isRunning && activeAgent && (
          <div className="flex items-start gap-2.5 py-2.5">
            <CircleNotch size={18} weight="bold" className="mt-0.5 shrink-0 animate-spin text-[#1D4ED8]" />
            <div>
              <span className="text-sm font-medium text-[#0F172A]">{activeAgent.agent}</span>
              <p className="mt-0.5 text-xs text-[#475569]">{activeAgent.detail}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
