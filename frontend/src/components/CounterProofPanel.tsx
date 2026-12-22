"use client";

import { useState } from "react";
import { Check, Copy, DownloadSimple } from "@phosphor-icons/react";
import type { InvestigationResult } from "@/lib/types";

interface CounterProofPanelProps {
  result: InvestigationResult;
}

type FormatKey = "whatsapp" | "x_post" | "reddit" | "markdown_dossier";

const FORMAT_LABELS: Record<FormatKey, string> = {
  whatsapp: "WhatsApp",
  x_post: "X",
  reddit: "Reddit",
  markdown_dossier: "Markdown",
};

export function CounterProofPanel({ result }: CounterProofPanelProps) {
  const [format, setFormat] = useState<FormatKey>("whatsapp");
  const [copied, setCopied] = useState(false);

  const activeText = result.counter_proof[format];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E0] px-4 py-3">
        <div className="flex items-center gap-1">
          {(Object.keys(FORMAT_LABELS) as FormatKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFormat(key)}
              className={`pressable rounded-md px-2.5 py-1 text-xs font-medium ${
                format === key
                  ? "bg-[#111111] text-white"
                  : "text-[#5C5A54] hover:bg-[#F4F3EF] hover:text-[#111111]"
              }`}
            >
              {FORMAT_LABELS[key]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              downloadFile(
                result.counter_proof.markdown_dossier,
                `litmus-${result.id}.md`,
                "text/markdown;charset=utf-8"
              )
            }
            className="pressable inline-flex items-center gap-1 rounded-md border border-[#E7E5E0] bg-white px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#F4F3EF]"
          >
            <DownloadSimple size={13} weight="bold" />
            <span>.md</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                JSON.stringify(result, null, 2),
                `litmus-${result.id}.json`,
                "application/json;charset=utf-8"
              )
            }
            className="pressable inline-flex items-center gap-1 rounded-md border border-[#E7E5E0] bg-white px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#F4F3EF]"
          >
            <DownloadSimple size={13} weight="bold" />
            <span>.json</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="pressable inline-flex items-center gap-1.5 rounded-md bg-[#111111] px-3 py-1 text-xs font-semibold text-white hover:bg-[#2A2A28]"
          >
            {copied ? <Check size={13} weight="bold" /> : <Copy size={13} weight="bold" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
      </div>

      <pre className="max-h-80 overflow-auto whitespace-pre-wrap bg-[#FBFBF9] p-5 font-mono text-xs leading-relaxed text-[#111111]">
        {activeText}
      </pre>
    </section>
  );
}
