import fs from "node:fs/promises";
import path from "node:path";
import { isPostgresEnabled, kvGet, kvSet } from "@/lib/db";
import { ensureEnvLoaded } from "@/lib/env-loader";
import { getHandoversFilePath } from "@/lib/storage";
import {
  AIProviderChoice,
  PublicSettingsSummary,
  RuntimeSettings,
} from "@/types/handover";

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";

export const RETIRED_GROQ_MODELS = new Set([
  "llama-3.3-70b-versatile",
  "llama-3.1-70b-versatile",
  "llama-3.1-8b-instant",
  "mixtral-8x7b-32768",
  "gemma2-9b-it",
]);

export function normalizeGroqModel(model?: string): string {
  const clean = model?.trim() || "";
  if (!clean || RETIRED_GROQ_MODELS.has(clean)) {
    return DEFAULT_GROQ_MODEL;
  }
  return clean;
}

const DEFAULT_SETTINGS: RuntimeSettings = {
  preferredProvider: "auto",
  wisprApiKey: "",
  geminiApiKey: "",
  geminiModel: "gemini-4-hydrogen",
  openaiApiKey: "",
  openaiModel: "gpt-4o-mini",
  groqApiKey: "",
  groqModel: DEFAULT_GROQ_MODEL,
  ollamaBaseUrl: "http://127.0.0.1:11434",
  ollamaModel: "",
  operatorName: "Shift Supervisor",
  customDepartments: [],
  customDictionary: [],
};

export function getDataDir(): string {
  return path.dirname(getHandoversFilePath());
}

export function getSettingsFilePath(): string {
  return path.join(getDataDir(), "settings.json");
}

export function isValidSecret(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("your_")) return false;
  if (lower.startsWith("replace_with")) return false;
  if (trimmed === "your_gemini_api_key_here") return false;
  if (trimmed === "your_openai_api_key_here") return false;
  if (trimmed === "your_wispr_flow_api_key_here") return false;
  if (trimmed === "your_groq_api_key_here") return false;
  return true;
}

function maskSecret(val: string): string {
  const t = val.trim();
  if (!isValidSecret(t)) return "";
  if (t.length <= 8) return "••••";
  return `${t.slice(0, 4)}••••${t.slice(-4)}`;
}

function hydrateParsedSettings(
  parsed: Partial<RuntimeSettings>
): RuntimeSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    groqModel: normalizeGroqModel(parsed.groqModel),
    customDepartments: Array.isArray(parsed.customDepartments)
      ? parsed.customDepartments.filter(
          (d): d is string => typeof d === "string" && d.trim().length > 0
        )
      : [],
    customDictionary: Array.isArray(parsed.customDictionary)
      ? parsed.customDictionary.filter(
          (t): t is string => typeof t === "string" && t.trim().length > 0
        )
      : [],
  };
}

export async function readRuntimeSettings(): Promise<RuntimeSettings> {
  ensureEnvLoaded();
  if (isPostgresEnabled()) {
    try {
      const res = await kvGet<Partial<RuntimeSettings>>("settings");
      if (res.found && res.value) {
        return hydrateParsedSettings(res.value);
      }
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
    return { ...DEFAULT_SETTINGS };
  }

  const filePath = getSettingsFilePath();
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<RuntimeSettings>;
    return hydrateParsedSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function getEffectiveSettings(): Promise<RuntimeSettings> {
  ensureEnvLoaded();
  const stored = await readRuntimeSettings();
  const envWispr = isValidSecret(process.env.WISPR_API_KEY)
    ? process.env.WISPR_API_KEY!.trim()
    : "";
  const envGemini = isValidSecret(process.env.GEMINI_API_KEY)
    ? process.env.GEMINI_API_KEY!.trim()
    : "";
  const envOpenAI = isValidSecret(process.env.OPENAI_API_KEY)
    ? process.env.OPENAI_API_KEY!.trim()
    : "";
  const envGroq = isValidSecret(process.env.GROQ_API_KEY)
    ? process.env.GROQ_API_KEY!.trim()
    : "";
  const envOllama = process.env.OLLAMA_BASE_URL?.trim() || "";

  return {
    ...stored,
    groqModel: normalizeGroqModel(stored.groqModel),
    wisprApiKey: isValidSecret(stored.wisprApiKey)
      ? stored.wisprApiKey.trim()
      : envWispr,
    geminiApiKey: isValidSecret(stored.geminiApiKey)
      ? stored.geminiApiKey.trim()
      : envGemini,
    openaiApiKey: isValidSecret(stored.openaiApiKey)
      ? stored.openaiApiKey.trim()
      : envOpenAI,
    groqApiKey: isValidSecret(stored.groqApiKey)
      ? stored.groqApiKey.trim()
      : envGroq,
    ollamaBaseUrl:
      stored.ollamaBaseUrl?.trim() || envOllama || "http://127.0.0.1:11434",
  };
}

export async function writeRuntimeSettings(
  updates: Partial<RuntimeSettings> & {
    clearWisprKey?: boolean;
    clearGeminiKey?: boolean;
    clearOpenAIKey?: boolean;
    clearGroqKey?: boolean;
  }
): Promise<RuntimeSettings> {
  const current = await readRuntimeSettings();
  const next: RuntimeSettings = {
    ...current,
    preferredProvider:
      (updates.preferredProvider as AIProviderChoice) ||
      current.preferredProvider,
    geminiModel: updates.geminiModel?.trim() || current.geminiModel,
    openaiModel: updates.openaiModel?.trim() || current.openaiModel,
    groqModel:
      updates.groqModel !== undefined
        ? normalizeGroqModel(updates.groqModel)
        : normalizeGroqModel(current.groqModel),
    ollamaBaseUrl: updates.ollamaBaseUrl?.trim() || current.ollamaBaseUrl,
    ollamaModel:
      updates.ollamaModel !== undefined
        ? updates.ollamaModel.trim()
        : current.ollamaModel,
    operatorName:
      updates.operatorName !== undefined
        ? updates.operatorName.trim() || "Shift Supervisor"
        : current.operatorName,
    customDepartments: Array.isArray(updates.customDepartments)
      ? Array.from(
          new Set(
            updates.customDepartments
              .map((d) => d.trim())
              .filter((d) => d.length > 0)
          )
        )
      : current.customDepartments,
    customDictionary: Array.isArray(updates.customDictionary)
      ? Array.from(
          new Set(
            updates.customDictionary
              .map((t) => t.trim())
              .filter((t) => t.length > 0)
          )
        )
      : current.customDictionary,
  };

  if (updates.clearWisprKey) {
    next.wisprApiKey = "";
  } else if (
    typeof updates.wisprApiKey === "string" &&
    updates.wisprApiKey.trim() &&
    !updates.wisprApiKey.includes("••••")
  ) {
    next.wisprApiKey = updates.wisprApiKey.trim();
  }

  if (updates.clearGeminiKey) {
    next.geminiApiKey = "";
  } else if (
    typeof updates.geminiApiKey === "string" &&
    updates.geminiApiKey.trim() &&
    !updates.geminiApiKey.includes("••••")
  ) {
    next.geminiApiKey = updates.geminiApiKey.trim();
  }

  if (updates.clearOpenAIKey) {
    next.openaiApiKey = "";
  } else if (
    typeof updates.openaiApiKey === "string" &&
    updates.openaiApiKey.trim() &&
    !updates.openaiApiKey.includes("••••")
  ) {
    next.openaiApiKey = updates.openaiApiKey.trim();
  }

  if (updates.clearGroqKey) {
    next.groqApiKey = "";
  } else if (
    typeof updates.groqApiKey === "string" &&
    updates.groqApiKey.trim() &&
    !updates.groqApiKey.includes("••••")
  ) {
    next.groqApiKey = updates.groqApiKey.trim();
  }

  if (isPostgresEnabled()) {
    await kvSet("settings", next);
    return next;
  }

  const filePath = getSettingsFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(next, null, 2), "utf-8");
  return next;
}

export async function getPublicSettingsSummary(): Promise<PublicSettingsSummary> {
  ensureEnvLoaded();
  const effective = await getEffectiveSettings();
  return {
    preferredProvider: effective.preferredProvider,
    hasWisprKey: isValidSecret(effective.wisprApiKey),
    wisprKeyMasked: maskSecret(effective.wisprApiKey),
    hasGeminiKey: isValidSecret(effective.geminiApiKey),
    geminiKeyMasked: maskSecret(effective.geminiApiKey),
    geminiModel: effective.geminiModel,
    hasOpenAIKey: isValidSecret(effective.openaiApiKey),
    openaiKeyMasked: maskSecret(effective.openaiApiKey),
    openaiModel: effective.openaiModel,
    hasGroqKey: isValidSecret(effective.groqApiKey),
    groqKeyMasked: maskSecret(effective.groqApiKey),
    groqModel: effective.groqModel,
    ollamaBaseUrl: effective.ollamaBaseUrl,
    ollamaModel: effective.ollamaModel,
    operatorName: effective.operatorName,
    customDepartments: effective.customDepartments,
    customDictionary: effective.customDictionary,
    storageMode: isPostgresEnabled() ? "postgres" : "file",
    envKeysDetected: {
      wispr: isValidSecret(process.env.WISPR_API_KEY),
      gemini: isValidSecret(process.env.GEMINI_API_KEY),
      openai: isValidSecret(process.env.OPENAI_API_KEY),
      groq: isValidSecret(process.env.GROQ_API_KEY),
    },
  };
}

export async function probeOllamaModels(baseUrl: string): Promise<string[]> {
  const cleanUrl = baseUrl.replace(/\/+$/, "");
  if (!cleanUrl) return [];
  try {
    const res = await fetch(`${cleanUrl}/api/tags`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{ name?: string; model?: string }>;
    };
    return (data.models || [])
      .map((m) => m.name || m.model || "")
      .filter(Boolean);
  } catch {
    return [];
  }
}
