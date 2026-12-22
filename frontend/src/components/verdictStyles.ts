import type { Verdict } from "@/lib/types";

export const VERDICT_META: Record<
  Verdict,
  {
    label: string;
    shortDesc: string;
    badgeClass: string;
    highlightClass: string;
    strokeHex: string;
    fillHex: string;
    textHex: string;
  }
> = {
  VERIFIED: {
    label: "Verified",
    shortDesc: "Corroborated by authoritative primary sources",
    badgeClass: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
    highlightClass: "bg-[#D1FAE5]/70 hover:bg-[#A7F3D0] border-b-2 border-[#059669] text-[#064E3B]",
    strokeHex: "#059669",
    fillHex: "#ECFDF5",
    textHex: "#065F46",
  },
  MANGLED: {
    label: "Mangled",
    shortDesc: "Real topic or study distorted, exaggerated, or stripped of caveats",
    badgeClass: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
    highlightClass: "bg-[#FEF3C7]/85 hover:bg-[#FDE68A] border-b-2 border-[#D97706] text-[#78350F]",
    strokeHex: "#D97706",
    fillHex: "#FFFBEB",
    textHex: "#92400E",
  },
  REFUTED: {
    label: "Refuted",
    shortDesc: "Contradicted by primary literature, fact-checks, or fabricated citations",
    badgeClass: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
    highlightClass: "bg-[#FEE2E2]/85 hover:bg-[#FECACA] border-b-2 border-[#DC2626] text-[#7F1D1D]",
    strokeHex: "#DC2626",
    fillHex: "#FEF2F2",
    textHex: "#991B1B",
  },
  SYNTHETIC: {
    label: "Synthetic / Manipulated",
    shortDesc: "Forensic signals indicate AI generation, splicing, or metadata tampering",
    badgeClass: "bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]",
    highlightClass: "bg-[#EDE9FE]/85 hover:bg-[#DDD6FE] border-b-2 border-[#7C3AED] text-[#4C1D95]",
    strokeHex: "#7C3AED",
    fillHex: "#F5F3FF",
    textHex: "#5B21B6",
  },
  UNVERIFIED: {
    label: "Unverified",
    shortDesc: "Insufficient primary evidence — refused to fabricate a verdict",
    badgeClass: "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]",
    highlightClass: "bg-[#E2E8F0]/75 hover:bg-[#CBD5E1] border-b-2 border-[#64748B] text-[#1E293B]",
    strokeHex: "#64748B",
    fillHex: "#F1F5F9",
    textHex: "#334155",
  },
};
