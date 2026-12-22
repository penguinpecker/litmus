"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "@phosphor-icons/react";
import type { ProviderSettings } from "@/lib/types";

interface ProviderDrawerProps {
  open: boolean;
  settings: ProviderSettings;
  onChange: (next: ProviderSettings) => void;
  onClose: () => void;
}

export function ProviderDrawer({ open, settings, onChange, onClose }: ProviderDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
        >
          <motion.div
            initial={{ transform: "translateX(100%)" }}
            animate={{ transform: "translateX(0%)" }}
            exit={{ transform: "translateX(100%)" }}
            transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-[#0D1017] p-6"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="text-sm font-semibold text-[#F5F5F7]">Engine</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="pressable rounded-md p-1 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-4 overflow-y-auto">
              <div>
                <label htmlFor="provider-select" className="mb-1.5 block text-xs font-medium text-[#9CA3AF]">
                  Provider
                </label>
                <select
                  id="provider-select"
                  value={settings.provider}
                  onChange={(e) =>
                    onChange({ ...settings, provider: e.target.value as ProviderSettings["provider"] })
                  }
                  className="w-full rounded-lg border border-white/12 bg-[#080A0F] px-3 py-2 text-sm text-[#F5F5F7]"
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
                  <label htmlFor="api-key-input" className="mb-1.5 block text-xs font-medium text-[#9CA3AF]">
                    API Key
                  </label>
                  <input
                    id="api-key-input"
                    type="password"
                    value={settings.apiKey}
                    onChange={(e) => onChange({ ...settings, apiKey: e.target.value })}
                    placeholder="Optional (session only)"
                    className="w-full rounded-lg border border-white/12 bg-[#080A0F] px-3 py-2 text-sm text-[#F5F5F7] placeholder:text-[#6B7280]"
                  />
                </div>
              )}

              {settings.provider === "cloudflare" && (
                <div>
                  <label htmlFor="cf-acct" className="mb-1.5 block text-xs font-medium text-[#9CA3AF]">
                    Account ID
                  </label>
                  <input
                    id="cf-acct"
                    type="text"
                    value={settings.cfAccountId}
                    onChange={(e) => onChange({ ...settings, cfAccountId: e.target.value })}
                    className="w-full rounded-lg border border-white/12 bg-[#080A0F] px-3 py-2 font-mono text-xs text-[#F5F5F7]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="model-override" className="mb-1.5 block text-xs font-medium text-[#9CA3AF]">
                  Model
                </label>
                <input
                  id="model-override"
                  type="text"
                  value={settings.model}
                  onChange={(e) => onChange({ ...settings, model: e.target.value })}
                  placeholder="Default"
                  className="w-full rounded-lg border border-white/12 bg-[#080A0F] px-3 py-2 font-mono text-xs text-[#F5F5F7] placeholder:text-[#6B7280]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="pressable w-full rounded-lg bg-[#F5F5F7] py-2 text-xs font-semibold text-[#07080B] hover:bg-white"
            >
              Done
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
