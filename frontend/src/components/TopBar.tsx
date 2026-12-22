"use client";

import {
  Database,
  MagnifyingGlass,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import type { ProviderSettings } from "@/lib/types";

interface TopBarProps {
  activeView: "workbench" | "ledger";
  onChangeView: (view: "workbench" | "ledger") => void;
  ledgerCount: number;
  providerSettings: ProviderSettings;
  onOpenSettings: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  ledgerCount,
  providerSettings,
  onOpenSettings,
}: TopBarProps) {
  const engineLabel =
    providerSettings.provider === "deterministic"
      ? "Deterministic + Open APIs"
      : providerSettings.apiKey.trim()
        ? `${providerSettings.provider.toUpperCase()} + Forensics`
        : "Auto Forensic Mode";

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onChangeView("workbench")}
            className="flex items-center gap-2.5 text-left focus-visible:rounded-md"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="CounterProof"
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span className="text-[16px] font-semibold tracking-tight text-[#0F172A]">
              CounterProof
            </span>
          </button>

          <nav aria-label="Primary" className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeView("workbench")}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                activeView === "workbench"
                  ? "bg-[#F1F5F9] text-[#0F172A]"
                  : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <MagnifyingGlass size={16} weight="bold" />
              <span>Workbench</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView("ledger")}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                activeView === "ledger"
                  ? "bg-[#F1F5F9] text-[#0F172A]"
                  : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <Database size={16} weight="bold" />
              <span>Public Ledger</span>
              <span className="rounded-full bg-[#E2E8F0] px-2 py-0.5 font-mono text-xs text-[#334155] tabular-nums">
                {ledgerCount}
              </span>
            </button>
          </nav>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm font-medium text-[#0F172A] transition hover:bg-[#F8FAFC] active:scale-[0.98] whitespace-nowrap"
        >
          <SlidersHorizontal size={16} weight="bold" className="text-[#1D4ED8]" />
          <span className="hidden sm:inline">{engineLabel}</span>
          <span className="sm:hidden">Engine</span>
        </button>
      </div>
    </header>
  );
}
