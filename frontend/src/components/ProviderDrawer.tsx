"use client";

import { X } from "@phosphor-icons/react";
import type { ProviderSettings } from "@/lib/types";

interface ProviderDrawerProps {
  open: boolean;
  settings: ProviderSettings;
  onChange: (next: ProviderSettings) => void;
  onClose: () => void;
}

export function ProviderDrawer({ open, settings, onChange, onClose }: ProviderDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Forensic Engine Settings</h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Works 100% live with zero API keys, or upgrade reasoning with BYOK / Cloudflare Workers AI.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-4 overflow-y-auto">
          <div>
            <label htmlFor="provider-select" className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
              Reasoning Provider
            </label>
            <select
              id="provider-select"
              value={settings.provider}
              onChange={(e) =>
                onChange({ ...settings, provider: e.target.value as ProviderSettings["provider"] })
              }
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
            >
              <option value="auto">Auto (Server Env or Deterministic Open-APIs)</option>
              <option value="deterministic">Deterministic + Live Open APIs Only (Zero Key)</option>
              <option value="gemini">Google Gemini API</option>
              <option value="groq">Groq (Llama 3.3 70B)</option>
              <option value="openai">OpenAI (GPT-4o mini / GPT-4o)</option>
              <option value="anthropic">Anthropic Claude</option>
              <option value="cloudflare">Cloudflare Workers AI</option>
              <option value="ollama">Local Ollama (100% Offline LLM)</option>
            </select>
          </div>

          {settings.provider !== "deterministic" && settings.provider !== "ollama" && (
            <div>
              <label htmlFor="api-key-input" className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                Optional API Key (session-only, never persisted)
              </label>
              <input
                id="api-key-input"
                type="password"
                value={settings.apiKey}
                onChange={(e) => onChange({ ...settings, apiKey: e.target.value })}
                placeholder="Paste key or leave blank for server/free mode"
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B]"
              />
            </div>
          )}

          {settings.provider === "cloudflare" && (
            <div>
              <label htmlFor="cf-acct" className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                Cloudflare Account ID
              </label>
              <input
                id="cf-acct"
                type="text"
                value={settings.cfAccountId}
                onChange={(e) => onChange({ ...settings, cfAccountId: e.target.value })}
                placeholder="32-char Cloudflare account ID"
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#0F172A]"
              />
            </div>
          )}

          <div>
            <label htmlFor="model-override" className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
              Optional Model Override
            </label>
            <input
              id="model-override"
              type="text"
              value={settings.model}
              onChange={(e) => onChange({ ...settings, model: e.target.value })}
              placeholder="e.g. gemini-2.0-flash, llama-3.3-70b-versatile"
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#0F172A] placeholder:text-[#64748B]"
            />
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-[#334155] space-y-2">
            <div className="font-semibold text-[#0F172A]">Active Open-Source AI &amp; Forensic Stack</div>
            <ul className="space-y-1 font-mono text-[11px] text-[#334155]">
              <li>• Edge LLM: @cf/meta/llama-3.3-70b-instruct-fp8-fast</li>
              <li>• Semantic Grounding: @cf/baai/bge-base-en-v1.5 / DeBERTa-v3</li>
              <li>• Media Forensics: LLaVA Vision + ViT + ELA/C2PA/EXIF</li>
            </ul>
            <p className="leading-relaxed text-[#475569]">
              Paired with live OpenAlex (retraction flags), Crossref DOI verification, PubMed, Wikipedia, RDAP, Cloudflare DoH SPF/DMARC, Wayback Machine, and Cloudflare D1 ledger persistence.
            </p>
          </div>
        </div>

        <div className="border-t border-[#E2E8F0] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-[#0F172A] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1E293B]"
          >
            Apply Engine Config
          </button>
        </div>
      </div>
    </div>
  );
}
