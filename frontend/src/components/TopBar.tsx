"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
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
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#E7E5E0] bg-[#FBFBF9]/90 backdrop-blur-sm">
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
            className="h-7 w-7 rounded-[7px] object-cover"
          />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#111111]">
            Litmus
          </span>
        </button>

        <div className="flex items-center gap-1">
          <nav aria-label="Primary" className="flex items-center gap-0.5 rounded-lg bg-[#F1F0EC] p-0.5">
            <button
              type="button"
              onClick={() => onChangeView("workbench")}
              className={`pressable rounded-[6px] px-3 py-1 text-xs font-medium ${
                activeView === "workbench"
                  ? "bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                  : "text-[#5C5A54] hover:text-[#111111]"
              }`}
            >
              Verify
            </button>
            <button
              type="button"
              onClick={() => onChangeView("ledger")}
              className={`pressable flex items-center gap-1.5 rounded-[6px] px-3 py-1 text-xs font-medium ${
                activeView === "ledger"
                  ? "bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                  : "text-[#5C5A54] hover:text-[#111111]"
              }`}
            >
              <span>Ledger</span>
              <span className="font-mono text-[11px] text-[#8A877F] tabular-nums">
                {ledgerCount}
              </span>
            </button>
          </nav>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Engine settings"
            title="Engine settings"
            className="pressable ml-1.5 flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5E0] bg-white text-[#5C5A54] hover:border-[#D4D1C9] hover:text-[#111111]"
          >
            <SlidersHorizontal size={15} weight="bold" />
          </button>
        </div>
      </div>
    </header>
  );
}
