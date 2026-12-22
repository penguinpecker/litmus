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
    <div className="fixed inset-0 z-50 flex justify-end bg-[#111111]/30">
      <div className="flex h-full w-full max-w-sm flex-col border-l border-[#E7E5E0] bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#F1F0EC] pb-4">
          <h2 className="text-sm font-semibold text-[#111111]">Engine</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="pressable rounded-md p-1 text-[#8A877F] hover:bg-[#F4F3EF] hover:text-[#111111]"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-4 overflow-y-auto">
          <div>
            <label htmlFor="provider-select" className="mb-1.5 block text-xs font-medium text-[#5C5A54]">
              Provider
            </label>
            <select
              id="provider-select"
              value={settings.provider}
              onChange={(e) =>
                onChange({ ...settings, provider: e.target.value as ProviderSettings["provider"] })
              }
              className="w-full rounded-lg border border-[#E7E5E0] bg-white px-3 py-2 text-sm text-[#111111]"
            >
              <option value="auto">Auto (Workers AI Llama 3.3 70B)</option>
              <option value="deterministic">Deterministic Only</option>
              <option value="gemini">Google Gemini</option>
              <option value="groq">Groq</option>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="cloudflare">Cloudflare Workers AI</option>
              <option value="ollama">Local Ollama</option>
            </select>
          </div>

          {settings.provider !== "deterministic" && settings.provider !== "ollama" && (
            <div>
              <label htmlFor="api-key-input" className="mb-1.5 block text-xs font-medium text-[#5C5A54]">
                API Key
              </label>
              <input
                id="api-key-input"
                type="password"
                value={settings.apiKey}
                onChange={(e) => onChange({ ...settings, apiKey: e.target.value })}
                placeholder="Optional (session only)"
                className="w-full rounded-lg border border-[#E7E5E0] bg-white px-3 py-2 text-sm text-[#111111] placeholder:text-[#8A877F]"
              />
            </div>
          )}

          {settings.provider === "cloudflare" && (
            <div>
              <label htmlFor="cf-acct" className="mb-1.5 block text-xs font-medium text-[#5C5A54]">
                Account ID
              </label>
              <input
                id="cf-acct"
                type="text"
                value={settings.cfAccountId}
                onChange={(e) => onChange({ ...settings, cfAccountId: e.target.value })}
                className="w-full rounded-lg border border-[#E7E5E0] bg-white px-3 py-2 font-mono text-xs text-[#111111]"
              />
            </div>
          )}

          <div>
            <label htmlFor="model-override" className="mb-1.5 block text-xs font-medium text-[#5C5A54]">
              Model
            </label>
            <input
              id="model-override"
              type="text"
              value={settings.model}
              onChange={(e) => onChange({ ...settings, model: e.target.value })}
              placeholder="Default"
              className="w-full rounded-lg border border-[#E7E5E0] bg-white px-3 py-2 font-mono text-xs text-[#111111] placeholder:text-[#8A877F]"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="pressable w-full rounded-lg bg-[#111111] py-2 text-xs font-semibold text-white hover:bg-[#2A2A28]"
        >
          Done
        </button>
      </div>
    </div>
  );
}
