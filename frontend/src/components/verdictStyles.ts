import type { Verdict } from "@/lib/types";

export const VERDICT_META: Record<
  Verdict,
  {
    label: string;
    barColor: string;
    glowRgba: string;
    badgeClass: string;
    highlightClass: string;
    strokeHex: string;
    fillHex: string;
    textHex: string;
  }
> = {
  VERIFIED: {
    label: "Verified",
    barColor: "#10B981",
    glowRgba: "rgba(16, 185, 129, 0.22)",
    badgeClass: "bg-[#10B981]/14 text-[#6EE7B7] border-[#10B981]/35",
    highlightClass: "bg-[#10B981]/18 hover:bg-[#10B981]/30 border-b-2 border-[#10B981] text-[#D1FAE5]",
    strokeHex: "#10B981",
    fillHex: "rgba(16, 185, 129, 0.12)",
    textHex: "#6EE7B7",
  },
  MANGLED: {
    label: "Mangled",
    barColor: "#F59E0B",
    glowRgba: "rgba(245, 158, 11, 0.22)",
    badgeClass: "bg-[#F59E0B]/14 text-[#FCD34D] border-[#F59E0B]/35",
    highlightClass: "bg-[#F59E0B]/18 hover:bg-[#F59E0B]/30 border-b-2 border-[#F59E0B] text-[#FEF3C7]",
    strokeHex: "#F59E0B",
    fillHex: "rgba(245, 158, 11, 0.12)",
    textHex: "#FCD34D",
  },
  REFUTED: {
    label: "Refuted",
    barColor: "#F43F5E",
    glowRgba: "rgba(244, 63, 94, 0.24)",
    badgeClass: "bg-[#F43F5E]/15 text-[#FDA4AF] border-[#F43F5E]/40",
    highlightClass: "bg-[#F43F5E]/18 hover:bg-[#F43F5E]/32 border-b-2 border-[#F43F5E] text-[#FFE4E6]",
    strokeHex: "#F43F5E",
    fillHex: "rgba(244, 63, 94, 0.13)",
    textHex: "#FDA4AF",
  },
  SYNTHETIC: {
    label: "Synthetic",
    barColor: "#A855F7",
    glowRgba: "rgba(168, 85, 247, 0.24)",
    badgeClass: "bg-[#A855F7]/15 text-[#D8B4FE] border-[#A855F7]/40",
    highlightClass: "bg-[#A855F7]/18 hover:bg-[#A855F7]/32 border-b-2 border-[#A855F7] text-[#F3E8FF]",
    strokeHex: "#A855F7",
    fillHex: "rgba(168, 85, 247, 0.13)",
    textHex: "#D8B4FE",
  },
  UNVERIFIED: {
    label: "Unverified",
    barColor: "#94A3B8",
    glowRgba: "rgba(148, 163, 184, 0.16)",
    badgeClass: "bg-white/8 text-[#CBD5E1] border-white/18",
    highlightClass: "bg-white/10 hover:bg-white/18 border-b-2 border-[#94A3B8] text-[#E2E8F0]",
    strokeHex: "#94A3B8",
    fillHex: "rgba(148, 163, 184, 0.10)",
    textHex: "#CBD5E1",
  },
};
