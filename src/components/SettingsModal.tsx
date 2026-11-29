"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Wifi,
  X,
} from "lucide-react";
import {
  AIProviderChoice,
  AppLanguage,
  EngineStatus,
  PublicSettingsSummary,
} from "@/types/handover";
import { getSpeechLocale } from "@/lib/presets-and-i18n";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  engineStatus: EngineStatus;
  language: AppLanguage;
  onSettingsUpdated: (
    engineStatus: EngineStatus,
    settings: PublicSettingsSummary
  ) => void;
  onResetDemoData: () => Promise<void>;
  onClearSampleData: () => Promise<void>;
}

export function SettingsModal({
  open,
  onClose,
  engineStatus,
  language,
  onSettingsUpdated,
  onResetDemoData,
  onClearSampleData,
}: SettingsModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [preferredProvider, setPreferredProvider] =
    useState<AIProviderChoice>("auto");
  const [operatorName, setOperatorName] = useState("Shift Supervisor");
  const [wisprApiKey, setWisprApiKey] = useState("");
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-4-hydrogen");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [openaiModel, setOpenaiModel] = useState("gpt-4o-mini");
  const [groqApiKey, setGroqApiKey] = useState("");
  const [groqModel, setGroqModel] = useState("llama-3.3-70b-versatile");
  const [ollamaBaseUrl, setOllamaBaseUrl] = useState("http://127.0.0.1:11434");
  const [ollamaModel, setOllamaModel] = useState("");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [customDepartments, setCustomDepartments] = useState<string[]>([]);
  const [newDeptName, setNewDeptName] = useState("");

  const [summary, setSummary] = useState<PublicSettingsSummary | null>(null);
  const [showKeys, setShowKeys] = useState(false);

  const [resetting, setResetting] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setTestResult(null);
    setSaveNotice(null);
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.settings) {
          const s = data.settings as PublicSettingsSummary;
          setSummary(s);
          setPreferredProvider(s.preferredProvider);
          setOperatorName(s.operatorName || "Shift Supervisor");
          setGeminiModel(s.geminiModel || "gemini-4-hydrogen");
          setOpenaiModel(s.openaiModel || "gpt-4o-mini");
          setGroqModel(s.groqModel || "llama-3.3-70b-versatile");
          setOllamaBaseUrl(s.ollamaBaseUrl || "http://127.0.0.1:11434");
          setOllamaModel(s.ollamaModel || "");
          setCustomDepartments(s.customDepartments || []);
          setWisprApiKey("");
          setGeminiApiKey("");
          setOpenaiApiKey("");
          setGroqApiKey("");
        }
        if (Array.isArray(data.ollamaModels)) {
          setOllamaModels(data.ollamaModels);
        }
      })
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const hasSpeechRec =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const saveConfig = async (extra?: Record<string, unknown>) => {
    setSaving(true);
    setSaveNotice(null);
    setTestResult(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferredProvider,
          operatorName,
          wisprApiKey: wisprApiKey || undefined,
          geminiApiKey: geminiApiKey || undefined,
          geminiModel,
          openaiApiKey: openaiApiKey || undefined,
          openaiModel,
          groqApiKey: groqApiKey || undefined,
          groqModel,
          ollamaBaseUrl,
          ollamaModel,
          customDepartments,
          ...extra,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSummary(data.settings);
        setOllamaModels(data.ollamaModels || []);
        setWisprApiKey("");
        setGeminiApiKey("");
        setOpenaiApiKey("");
        setGroqApiKey("");
        onSettingsUpdated(data.engineStatus, data.settings);
        setSaveNotice("Settings saved & active immediately.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      await saveConfig();
      const res = await fetch("/api/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: preferredProvider }),
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message: data.message || "Test completed",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleAddDepartment = () => {
    const clean = newDeptName.trim();
    if (!clean) return;
    if (!customDepartments.includes(clean)) {
      setCustomDepartments([...customDepartments, clean]);
    }
    setNewDeptName("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="glass-card max-h-[90vh] w-full max-w-2xl overflow-y-auto border-slate-700 bg-slate-900/95 p-5 text-slate-100 sm:p-6">
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="text-lg font-bold text-white"
              >
                Live AI Provider, Voice &amp; Workspace Settings
              </h2>
              <p className="text-xs text-slate-400">
                Connect Gemini, Groq (Whisper STT + Llama 3.3), OpenAI, or Local Ollama
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-slate-300">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-sky-400" />
            Loading configuration...
          </div>
        ) : (
          <div className="space-y-5">
            {/* Engine Status Notice */}
            {!engineStatus.hasApiKey ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div>
                    <p className="text-sm font-semibold text-amber-200">
                      API key not set — running in built-in Local Parser mode
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                      Paste a Gemini, Groq, or OpenAI API key below (or select a running Ollama model) and click <strong>Save &amp; Test Connection</strong> to enable full neural structuring, real server-side audio transcription, and native 5-language LLM translation.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-200">
                      Live AI Active: {engineStatus.provider.toUpperCase()}
                      {engineStatus.modelName ? ` (${engineStatus.modelName})` : ""}
                    </p>
                    <p className="mt-1 text-xs text-emerald-100/80">
                      Server Audio STT:{" "}
                      {engineStatus.hasServerStt
                        ? "Enabled (recorded/uploaded audio is transcribed accurately on server)"
                        : "Browser SpeechRecognition + Audio Recording"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Operator & Provider Mode */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Your Name (Audit Sign-Offs)
                </span>
                <input
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  placeholder="e.g., Parth (Plant Supervisor)"
                  className="min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-sky-400"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Active AI Engine Mode
                </span>
                <select
                  value={preferredProvider}
                  onChange={(e) =>
                    setPreferredProvider(e.target.value as AIProviderChoice)
                  }
                  className="min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm font-semibold text-white outline-none focus:border-sky-400"
                >
                  <option value="auto">Auto-Detect (Key / Ollama / Local)</option>
                  <option value="gemini">Google Gemini (LLM + Audio STT)</option>
                  <option value="groq">Groq (Llama 3.3 + Whisper STT)</option>
                  <option value="openai">OpenAI (GPT-4o-mini + Whisper STT)</option>
                  <option value="ollama">Local Ollama (Private On-Device)</option>
                  <option value="local-nlp">Offline Local Smart Parser</option>
                </select>
              </label>
            </div>

            {/* API Keys Section */}
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Provider Credentials (Stored Locally in data/settings.json)
                </span>
                <button
                  type="button"
                  onClick={() => setShowKeys((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  {showKeys ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Hide
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Show
                    </>
                  )}
                </button>
              </div>

              {/* Wispr Flow Voice Interface API */}
              <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/15 p-3">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-cyan-300">
                    Wispr Flow API Key (platform.wisprflow.ai • Priority #1 Voice STT)
                  </span>
                  {summary?.hasWisprKey && (
                    <span className="flex items-center gap-2 text-emerald-400">
                      Saved ({summary.wisprKeyMasked})
                      <button
                        type="button"
                        onClick={() => saveConfig({ clearWisprKey: true })}
                        className="text-red-400 underline hover:text-red-300"
                      >
                        Clear
                      </button>
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type={showKeys ? "text" : "password"}
                    value={wisprApiKey}
                    onChange={(e) => setWisprApiKey(e.target.value)}
                    placeholder={
                      summary?.hasWisprKey
                        ? "Enter new Wispr key to replace saved key"
                        : "fl-... (or leave blank to use Wispr Flow Desktop Fn dictation)"
                    }
                    className="min-h-[42px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    disabled={testing || saving}
                    onClick={async () => {
                      setTesting(true);
                      setTestResult(null);
                      try {
                        await saveConfig();
                        const res = await fetch("/api/settings/test", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ provider: "wispr" }),
                        });
                        const data = await res.json();
                        setTestResult({
                          ok: Boolean(data.ok),
                          message: data.message || "Wispr test complete",
                        });
                      } finally {
                        setTesting(false);
                      }
                    }}
                    className="min-h-[42px] shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                  >
                    Test Wispr Key
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-cyan-100/70">
                  No key yet? Use Wispr Flow Desktop (hold <kbd className="rounded bg-slate-900 px-1 py-0.5 text-cyan-300">Fn</kbd>) right inside Record Handover or Ask AI.
                </p>
              </div>

              {/* Gemini */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      Google Gemini API Key
                    </span>
                    {summary?.hasGeminiKey && (
                      <span className="flex items-center gap-2 text-emerald-400">
                        Saved ({summary.geminiKeyMasked})
                        <button
                          type="button"
                          onClick={() => saveConfig({ clearGeminiKey: true })}
                          className="text-red-400 underline hover:text-red-300"
                        >
                          Clear
                        </button>
                      </span>
                    )}
                  </div>
                  <input
                    type={showKeys ? "text" : "password"}
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder={
                      summary?.hasGeminiKey
                        ? "Enter new key to replace saved key"
                        : "AIza..."
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-300">
                    Gemini Model
                  </div>
                  <input
                    type="text"
                    value={geminiModel}
                    onChange={(e) => setGeminiModel(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Groq */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      Groq API Key (Whisper STT + Llama)
                    </span>
                    {summary?.hasGroqKey && (
                      <span className="flex items-center gap-2 text-emerald-400">
                        Saved ({summary.groqKeyMasked})
                        <button
                          type="button"
                          onClick={() => saveConfig({ clearGroqKey: true })}
                          className="text-red-400 underline hover:text-red-300"
                        >
                          Clear
                        </button>
                      </span>
                    )}
                  </div>
                  <input
                    type={showKeys ? "text" : "password"}
                    value={groqApiKey}
                    onChange={(e) => setGroqApiKey(e.target.value)}
                    placeholder={
                      summary?.hasGroqKey
                        ? "Enter new key to replace saved key"
                        : "gsk_..."
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-300">
                    Groq Model
                  </div>
                  <input
                    type="text"
                    value={groqModel}
                    onChange={(e) => setGroqModel(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* OpenAI */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">
                      OpenAI API Key
                    </span>
                    {summary?.hasOpenAIKey && (
                      <span className="flex items-center gap-2 text-emerald-400">
                        Saved ({summary.openaiKeyMasked})
                        <button
                          type="button"
                          onClick={() => saveConfig({ clearOpenAIKey: true })}
                          className="text-red-400 underline hover:text-red-300"
                        >
                          Clear
                        </button>
                      </span>
                    )}
                  </div>
                  <input
                    type={showKeys ? "text" : "password"}
                    value={openaiApiKey}
                    onChange={(e) => setOpenaiApiKey(e.target.value)}
                    placeholder={
                      summary?.hasOpenAIKey
                        ? "Enter new key to replace saved key"
                        : "sk-..."
                    }
                    className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-300">
                    OpenAI Model
                  </div>
                  <input
                    type="text"
                    value={openaiModel}
                    onChange={(e) => setOpenaiModel(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Local Ollama */}
              <div className="grid grid-cols-1 gap-2 border-t border-slate-800/80 pt-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-300">
                    Ollama Base URL (Local Private LLM)
                  </div>
                  <input
                    type="text"
                    value={ollamaBaseUrl}
                    onChange={(e) => setOllamaBaseUrl(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-300">
                    Ollama Model ({ollamaModels.length} detected)
                  </div>
                  {ollamaModels.length > 0 ? (
                    <select
                      value={ollamaModel || ollamaModels[0]}
                      onChange={(e) => setOllamaModel(e.target.value)}
                      className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white outline-none focus:border-sky-400"
                    >
                      {ollamaModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={ollamaModel}
                      onChange={(e) => setOllamaModel(e.target.value)}
                      placeholder="e.g., qwen2.5:7b (run: ollama pull qwen2.5:7b)"
                      className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => saveConfig()}
                  disabled={saving}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Settings
                </button>

                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testing || saving}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 text-xs font-bold text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
                >
                  {testing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wifi className="h-4 w-4" />
                  )}
                  Save &amp; Test Connection
                </button>

                {saveNotice && (
                  <span className="text-xs font-semibold text-emerald-400">
                    {saveNotice}
                  </span>
                )}
              </div>

              {testResult && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                    testResult.ok
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-red-500/40 bg-red-500/15 text-red-200"
                  }`}
                >
                  {testResult.message}
                </div>
              )}
            </div>

            {/* Custom Facilities / Departments */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Add Custom Facility / Ward / Line
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="e.g., Assembly Line 3 (Pune Plant)"
                  className="min-h-[42px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={handleAddDepartment}
                  className="flex min-h-[42px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-white hover:bg-slate-700"
                >
                  <Plus className="h-4 w-4" /> Add
                </button>
              </div>
              {customDepartments.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {customDepartments.map((dept) => (
                    <span
                      key={dept}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-200"
                    >
                      {dept}
                      <button
                        type="button"
                        onClick={() =>
                          setCustomDepartments(
                            customDepartments.filter((d) => d !== dept)
                          )
                        }
                        className="text-slate-400 hover:text-red-400"
                        aria-label={`Remove ${dept}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Voice & Storage Diagnostics + Data Management */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs text-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <Database className="h-4 w-4 text-slate-400" />
                  Storage: <code className="text-sky-300">data/handovers.json</code> &amp;{" "}
                  <code className="text-sky-300">data/audio/</code>
                </span>
                <span>
                  Mic STT:{" "}
                  <strong className="text-white">
                    {hasSpeechRec ? "Web Speech + WAV" : "WAV Recorder"}
                  </strong>{" "}
                  ({getSpeechLocale(language)})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setClearing(true);
                    try {
                      await onClearSampleData();
                    } finally {
                      setClearing(false);
                    }
                  }}
                  disabled={clearing}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 text-xs font-bold text-red-200 hover:bg-red-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  {clearing ? "Clearing..." : "Clear Sample Data (Start Empty)"}
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    setResetting(true);
                    try {
                      await onResetDemoData();
                    } finally {
                      setResetting(false);
                    }
                  }}
                  disabled={resetting}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                >
                  <RotateCcw
                    className={`h-4 w-4 ${resetting ? "animate-spin" : ""}`}
                  />
                  {resetting ? "Restoring..." : "Restore 3 Sample Shifts"}
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[44px] items-center justify-center rounded-xl bg-slate-800 px-5 text-xs font-bold text-white hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
