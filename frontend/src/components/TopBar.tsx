"use client";

import { motion } from "motion/react";
import { SlidersHorizontal } from "@phosphor-icons/react";
import type { ProviderSettings, Verdict } from "@/lib/types";
import { VERDICT_META } from "./verdictStyles";

interface TopBarProps {
  activeView: "workbench" | "ledger";
  onChangeView: (view: "workbench" | "ledger") => void;
  ledgerCount: number;
  providerSettings: ProviderSettings;
  onOpenSettings: () => void;
  portalMode: "idle" | "scanning" | Verdict;
}

export function TopBar({
  activeView,
  onChangeView,
  ledgerCount,
  onOpenSettings,
  portalMode,
}: TopBarProps) {
  const dotColor =
    portalMode === "scanning"
      ? "#38BDF8"
      : portalMode === "idle"
        ? "#64748B"
        : VERDICT_META[portalMode].barColor;

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-white/[0.07] bg-[#07080B]/75 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onChangeView("workbench")}
          className="pressable flex items-center gap-2.5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Litmus"
            width={28}
            height={28}
            className="h-7 w-7 rounded-[7px] border border-white/10 object-cover"
          />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#F5F5F7]">
            Litmus
          </span>
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
              portalMode === "scanning" ? "animate-ping" : ""
            }`}
            style={{ backgroundColor: dotColor }}
          />
        </button>

        <div className="flex items-center gap-1.5">
          <nav
            aria-label="Primary"
            className="relative flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5"
          >
            {(
              [
                { id: "workbench", label: "Verify" },
                { id: "ledger", label: "Ledger", count: ledgerCount },
              ] as const
            ).map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeView(item.id)}
                  className={`pressable relative z-10 flex items-center gap-1.5 rounded-[6px] px-3 py-1 text-xs font-medium ${
                    active ? "text-[#07080B]" : "text-[#9CA3AF] hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="top-nav-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 34 }}
                      className="absolute inset-0 -z-10 rounded-[6px] bg-[#F5F5F7]"
                    />
                  )}
                  <span>{item.label}</span>
                  {"count" in item && (
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? "text-[#52525B]" : "text-[#6B7280]"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Engine settings"
            title="Engine"
            className="pressable flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.03] text-[#9CA3AF] hover:border-white/25 hover:text-white"
          >
            <SlidersHorizontal size={15} weight="bold" />
          </button>
        </div>
      </div>
    </header>
  );
}
