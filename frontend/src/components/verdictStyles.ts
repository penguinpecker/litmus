import type { Verdict } from "@/lib/types";

export const VERDICT_META: Record<
  Verdict,
  {
    label: string;
    barColor: string;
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
    badgeClass: "bg-[#EDF6F0] text-[#1D5E3A] border-[#C5E4D1]",
    highlightClass: "bg-[#DCFCE7]/75 hover:bg-[#BBF7D0] border-b-2 border-[#10B981] text-[#14532D]",
    strokeHex: "#10B981",
    fillHex: "#EDF6F0",
    textHex: "#1D5E3A",
  },
  MANGLED: {
    label: "Mangled",
    barColor: "#D97706",
    badgeClass: "bg-[#FBF3DB] text-[#8A5600] border-[#F2D99B]",
    highlightClass: "bg-[#FEF3C7]/85 hover:bg-[#FDE68A] border-b-2 border-[#D97706] text-[#78350F]",
    strokeHex: "#D97706",
    fillHex: "#FBF3DB",
    textHex: "#8A5600",
  },
  REFUTED: {
    label: "Refuted",
    barColor: "#E11D48",
    badgeClass: "bg-[#FDEBEC] text-[#9F1239] border-[#F8C4CC]",
    highlightClass: "bg-[#FFE4E6]/85 hover:bg-[#FECDD3] border-b-2 border-[#E11D48] text-[#881337]",
    strokeHex: "#E11D48",
    fillHex: "#FDEBEC",
    textHex: "#9F1239",
  },
  SYNTHETIC: {
    label: "Synthetic",
    barColor: "#7C3AED",
    badgeClass: "bg-[#F3EEFE] text-[#5B21B6] border-[#DDD1FC]",
    highlightClass: "bg-[#EDE9FE]/85 hover:bg-[#DDD6FE] border-b-2 border-[#7C3AED] text-[#4C1D95]",
    strokeHex: "#7C3AED",
    fillHex: "#F3EEFE",
    textHex: "#5B21B6",
  },
  UNVERIFIED: {
    label: "Unverified",
    barColor: "#78756E",
    badgeClass: "bg-[#F3F2EE] text-[#474540] border-[#DDDAD2]",
    highlightClass: "bg-[#E7E5E0]/75 hover:bg-[#D6D3CD] border-b-2 border-[#78756E] text-[#292524]",
    strokeHex: "#78756E",
    fillHex: "#F3F2EE",
    textHex: "#474540",
  },
};
