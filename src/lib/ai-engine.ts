import { GoogleGenAI } from "@google/genai";
import {
  answerShiftQuestionLocal,
  buildTranslationsMap,
  structureTranscriptLocal,
} from "@/lib/local-nlp";
import {
  getEffectiveSettings,
  isValidSecret,
  probeOllamaModels,
} from "@/lib/settings-storage";
import {
  AppLanguage,
  ChatCitation,
  EngineStatus,
  EquipmentIssueItem,
  FacilityDepartment,
  HandoverRecord,
  MaintenanceStatus,
  PendingPriority,
  PendingWorkItem,
  RuntimeSettings,
  SafetySeverity,
  SafetyWarningItem,
  ShiftType,
  StructuredHandoverDraft,
  TranslatedHandoverView,
} from "@/types/handover";

interface ResolvedProvider {
  provider: "gemini" | "openai" | "groq" | "ollama" | "local-nlp";
  modelName?: string;
  settings: RuntimeSettings;
}

async function resolveActiveProvider(
  overrideProvider?: string
): Promise<ResolvedProvider> {
  const settings = await getEffectiveSettings();
  const choice = overrideProvider || settings.preferredProvider || "auto";

  const hasGemini = isValidSecret(settings.geminiApiKey);
  const hasOpenAI = isValidSecret(settings.openaiApiKey);
  const hasGroq = isValidSecret(settings.groqApiKey);

  if (choice === "local-nlp") {
    return { provider: "local-nlp", settings };
  }

  if (choice === "gemini" && hasGemini) {
    return { provider: "gemini", modelName: settings.geminiModel, settings };
  }
  if (choice === "openai" && hasOpenAI) {
    return { provider: "openai", modelName: settings.openaiModel, settings };
  }
  if (choice === "groq" && hasGroq) {
    return { provider: "groq", modelName: settings.groqModel, settings };
  }
  if (choice === "ollama") {
    const models = await probeOllamaModels(settings.ollamaBaseUrl);
    const chosenModel = settings.ollamaModel || models[0] || "";
    if (chosenModel) {
      return { provider: "ollama", modelName: chosenModel, settings };
    }
    return { provider: "local-nlp", settings };
  }

  // Auto-detect priority: Gemini -> Groq -> OpenAI -> Running Local Ollama -> Local Parser
  if (hasGemini) {
    return { provider: "gemini", modelName: settings.geminiModel, settings };
  }
  if (hasGroq) {
    return { provider: "groq", modelName: settings.groqModel, settings };
  }
  if (hasOpenAI) {
    return { provider: "openai", modelName: settings.openaiModel, settings };
  }

  const ollamaModels = await probeOllamaModels(settings.ollamaBaseUrl);
  if (ollamaModels.length > 0 || settings.ollamaModel) {
    const chosenModel = settings.ollamaModel || ollamaModels[0];
    if (chosenModel) {
      return { provider: "ollama", modelName: chosenModel, settings };
    }
  }

  return { provider: "local-nlp", settings };
}

export async function getEngineStatus(): Promise<EngineStatus> {
  const resolved = await resolveActiveProvider();
  const hasWispr = isValidSecret(resolved.settings.wisprApiKey);
  const hasGemini = isValidSecret(resolved.settings.geminiApiKey);
  const hasOpenAI = isValidSecret(resolved.settings.openaiApiKey);
  const hasGroq = isValidSecret(resolved.settings.groqApiKey);
  const hasServerStt = hasWispr || hasGemini || hasOpenAI || hasGroq;

  const sttLabel = hasWispr
    ? "Wispr Flow Voice API"
    : hasGemini
      ? "Gemini Audio STT"
      : hasGroq
        ? "Groq Whisper STT"
        : hasOpenAI
          ? "OpenAI Whisper STT"
          : "Wispr Desktop (Fn) / Browser STT";

  if (resolved.provider === "local-nlp") {
    return {
      mode: "local-parser",
      provider: "local-nlp",
      label: "Engine: Local Smart Parser (No-Key Mode)",
      hasApiKey: false,
      hasServerStt,
      hasWisprKey: hasWispr,
      sttLabel,
    };
  }

  const providerTag = resolved.provider.toUpperCase();
  return {
    mode: "live-llm",
    provider: resolved.provider,
    modelName: resolved.modelName,
    label: `Engine: Live LLM (${providerTag})`,
    hasApiKey: true,
    hasServerStt,
    hasWisprKey: hasWispr,
    sttLabel,
  };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<
        string,
        unknown
      >;
    }
    throw new Error("Model response was not valid JSON");
  }
}

function extractTextFromInteractionOutputs(
  outputs: Array<{ type?: string; text?: string }> | undefined
): string {
  if (!outputs || outputs.length === 0) return "";
  return outputs
    .filter((o) => o.type === "text" && typeof o.text === "string")
    .map((o) => o.text as string)
    .join("\n")
    .trim();
}

async function callGeminiText(
  prompt: string,
  apiKey: string,
  model: string
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const interaction = await ai.interactions.create({
    model: model || "gemini-4-hydrogen",
    input: prompt,
    response_mime_type: "application/json",
  });
  return extractTextFromInteractionOutputs(
    interaction.outputs as Array<{ type?: string; text?: string }> | undefined
  );
}

async function callOpenAICompatibleText(
  endpoint: string,
  apiKey: string,
  model: string,
  prompt: string
): Promise<string> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are Bolke Handover AI for Indian frontline industrial, hospital, warehouse, and hotel operations. Respond strictly in valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.1,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`API error (${res.status}): ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || "";
}

async function callOllamaText(
  baseUrl: string,
  model: string,
  prompt: string
): Promise<string> {
  const cleanUrl = baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${cleanUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      format: "json",
      stream: false,
      messages: [
        {
          role: "system",
          content:
            "You are Bolke Handover AI for frontline shift handovers. Respond strictly in valid JSON.",
        },
        { role: "user", content: prompt },
      ],
      options: { temperature: 0.1 },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Ollama error (${res.status}): ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as { message?: { content?: string } };
  return data.message?.content?.trim() || "";
}

async function invokeProviderJson(
  resolved: ResolvedProvider,
  prompt: string
): Promise<string> {
  if (resolved.provider === "gemini") {
    return callGeminiText(
      prompt,
      resolved.settings.geminiApiKey,
      resolved.modelName || "gemini-4-hydrogen"
    );
  }
  if (resolved.provider === "openai") {
    return callOpenAICompatibleText(
      "https://api.openai.com/v1/chat/completions",
      resolved.settings.openaiApiKey,
      resolved.modelName || "gpt-4o-mini",
      prompt
    );
  }
  if (resolved.provider === "groq") {
    return callOpenAICompatibleText(
      "https://api.groq.com/openai/v1/chat/completions",
      resolved.settings.groqApiKey,
      resolved.modelName || "llama-3.3-70b-versatile",
      prompt
    );
  }
  if (resolved.provider === "ollama" && resolved.modelName) {
    return callOllamaText(
      resolved.settings.ollamaBaseUrl,
      resolved.modelName,
      prompt
    );
  }
  throw new Error("No live LLM provider configured");
}

function mergeLlmTranslations(
  rawTranslations: unknown,
  fallbackMap: Record<AppLanguage, TranslatedHandoverView>,
  pendingWork: PendingWorkItem[],
  equipmentIssues: EquipmentIssueItem[],
  safetyWarnings: SafetyWarningItem[]
): Record<AppLanguage, TranslatedHandoverView> {
  if (!rawTranslations || typeof rawTranslations !== "object") {
    return fallbackMap;
  }

  const rt = rawTranslations as Record<string, unknown>;
  const langs: AppLanguage[] = ["en", "hinglish", "hi", "mr", "ta"];
  const result = {} as Record<AppLanguage, TranslatedHandoverView>;

  for (const lang of langs) {
    const fb = fallbackMap[lang];
    const candidate = rt[lang] as Record<string, unknown> | undefined;
    if (!candidate || typeof candidate !== "object") {
      result[lang] = fb;
      continue;
    }

    const summary =
      typeof candidate.summary === "string" && candidate.summary.trim()
        ? candidate.summary.trim()
        : fb.summary;

    const completedTasks = Array.isArray(candidate.completedTasks)
      ? candidate.completedTasks.filter(
          (s): s is string => typeof s === "string" && s.trim().length > 0
        )
      : fb.completedTasks;

    const pendingMap: TranslatedHandoverView["pendingWork"] = {};
    const rawPending = (candidate.pendingWork || {}) as Record<
      string,
      { task?: string }
    >;
    for (const pw of pendingWork) {
      pendingMap[pw.id] = {
        task: rawPending[pw.id]?.task?.trim() || fb.pendingWork[pw.id]?.task || pw.task,
      };
    }

    const equipMap: TranslatedHandoverView["equipmentIssues"] = {};
    const rawEquip = (candidate.equipmentIssues || {}) as Record<
      string,
      { equipment?: string; issue?: string; safetyInstruction?: string }
    >;
    for (const eq of equipmentIssues) {
      const fbEq = fb.equipmentIssues[eq.id];
      equipMap[eq.id] = {
        equipment:
          rawEquip[eq.id]?.equipment?.trim() || fbEq?.equipment || eq.equipment,
        issue: rawEquip[eq.id]?.issue?.trim() || fbEq?.issue || eq.issue,
        safetyInstruction:
          rawEquip[eq.id]?.safetyInstruction?.trim() ||
          fbEq?.safetyInstruction ||
          eq.safetyInstruction,
      };
    }

    const safetyMap: TranslatedHandoverView["safetyWarnings"] = {};
    const rawWarn = (candidate.safetyWarnings || {}) as Record<
      string,
      { title?: string; actionRequired?: string }
    >;
    for (const sw of safetyWarnings) {
      const fbSw = fb.safetyWarnings[sw.id];
      safetyMap[sw.id] = {
        title: rawWarn[sw.id]?.title?.trim() || fbSw?.title || sw.title,
        actionRequired:
          rawWarn[sw.id]?.actionRequired?.trim() ||
          fbSw?.actionRequired ||
          sw.actionRequired,
      };
    }

    result[lang] = {
      summary,
      completedTasks: completedTasks.length > 0 ? completedTasks : fb.completedTasks,
      pendingWork: pendingMap,
      equipmentIssues: equipMap,
      safetyWarnings: safetyMap,
    };
  }

  return result;
}

function coerceStructuredDraft(
  parsed: Record<string, unknown>,
  fallback: StructuredHandoverDraft
): StructuredHandoverDraft {
  const summary =
    typeof parsed.summary === "string" && parsed.summary.trim()
      ? parsed.summary.trim()
      : fallback.summary;

  const completedTasks = Array.isArray(parsed.completedTasks)
    ? parsed.completedTasks.filter(
        (x): x is string => typeof x === "string" && x.trim().length > 0
      )
    : fallback.completedTasks;

  const pendingWork: PendingWorkItem[] = Array.isArray(parsed.pendingWork)
    ? parsed.pendingWork.map((item, idx): PendingWorkItem => {
        const obj = (item || {}) as Record<string, unknown>;
        const priority: PendingPriority =
          obj.priority === "HIGH" ||
          obj.priority === "MEDIUM" ||
          obj.priority === "LOW"
            ? obj.priority
            : "MEDIUM";
        return {
          id:
            typeof obj.id === "string" && obj.id
              ? obj.id
              : `pw-llm-${Date.now()}-${idx}`,
          task:
            typeof obj.task === "string" && obj.task
              ? obj.task
              : "Follow-up task",
          priority,
          status: "PENDING",
        };
      })
    : fallback.pendingWork;

  const equipmentIssues: EquipmentIssueItem[] = Array.isArray(
    parsed.equipmentIssues
  )
    ? parsed.equipmentIssues.map((item, idx): EquipmentIssueItem => {
        const obj = (item || {}) as Record<string, unknown>;
        const ms = obj.maintenanceStatus;
        const maintenanceStatus: MaintenanceStatus =
          ms === "UNINSPECTED" ||
          ms === "REPORTED" ||
          ms === "IN_REPAIR" ||
          ms === "RESOLVED"
            ? ms
            : "UNINSPECTED";
        return {
          id:
            typeof obj.id === "string" && obj.id
              ? obj.id
              : `eq-llm-${Date.now()}-${idx}`,
          equipment:
            typeof obj.equipment === "string" && obj.equipment
              ? obj.equipment
              : "Facility Equipment",
          issue:
            typeof obj.issue === "string" && obj.issue
              ? obj.issue
              : "Equipment anomaly reported",
          maintenanceStatus,
          safetyInstruction:
            typeof obj.safetyInstruction === "string" && obj.safetyInstruction
              ? obj.safetyInstruction
              : "Verify safety clearance before use",
        };
      })
    : fallback.equipmentIssues;

  const safetyWarnings: SafetyWarningItem[] = Array.isArray(
    parsed.safetyWarnings
  )
    ? parsed.safetyWarnings.map((item, idx): SafetyWarningItem => {
        const obj = (item || {}) as Record<string, unknown>;
        const severity: SafetySeverity =
          obj.severity === "CRITICAL" ? "CRITICAL" : "WARNING";
        return {
          id:
            typeof obj.id === "string" && obj.id
              ? obj.id
              : `sw-llm-${Date.now()}-${idx}`,
          title:
            typeof obj.title === "string" && obj.title
              ? obj.title
              : "Safety Warning",
          severity,
          actionRequired:
            typeof obj.actionRequired === "string" && obj.actionRequired
              ? obj.actionRequired
              : "Follow safety precaution",
          acknowledged: false,
        };
      })
    : fallback.safetyWarnings;

  const fallbackTranslations = buildTranslationsMap(
    summary,
    completedTasks,
    pendingWork,
    equipmentIssues,
    safetyWarnings
  );

  const translations = mergeLlmTranslations(
    parsed.translations,
    fallbackTranslations,
    pendingWork,
    equipmentIssues,
    safetyWarnings
  );

  return {
    summary,
    completedTasks,
    pendingWork,
    equipmentIssues,
    safetyWarnings,
    translations,
  };
}

export async function structureHandover(params: {
  transcript: string;
  department: FacilityDepartment;
  shift: ShiftType;
  language: AppLanguage;
}): Promise<{
  structured: StructuredHandoverDraft;
  engineStatus: EngineStatus;
  fallbackUsed?: boolean;
}> {
  const resolved = await resolveActiveProvider();
  const engineStatus = await getEngineStatus();
  const localDraft = structureTranscriptLocal(
    params.transcript,
    params.department,
    params.shift,
    params.language
  );

  if (resolved.provider === "local-nlp") {
    return { structured: localDraft, engineStatus };
  }

  const prompt = `Extract a structured shift handover JSON object from this frontline worker transcript, AND provide fluent native translations for en, hinglish, hi (Devanagari Hindi), mr (Devanagari Marathi), and ta (Tamil) using the EXACT same item IDs.
Department: ${params.department}
Shift: ${params.shift}
Transcript: """${params.transcript}"""

Return ONLY valid JSON matching:
{
  "summary": "1-2 concise English sentences",
  "completedTasks": ["string"],
  "pendingWork": [{ "id": "pw-1", "task": "string", "priority": "HIGH|MEDIUM|LOW", "status": "PENDING" }],
  "equipmentIssues": [{ "id": "eq-1", "equipment": "string", "issue": "string", "maintenanceStatus": "UNINSPECTED|REPORTED|IN_REPAIR|RESOLVED", "safetyInstruction": "string" }],
  "safetyWarnings": [{ "id": "sw-1", "title": "string", "severity": "CRITICAL|WARNING", "actionRequired": "string", "acknowledged": false }],
  "translations": {
    "en": { "summary": "...", "completedTasks": ["..."], "pendingWork": { "pw-1": { "task": "..." } }, "equipmentIssues": { "eq-1": { "equipment": "...", "issue": "...", "safetyInstruction": "..." } }, "safetyWarnings": { "sw-1": { "title": "...", "actionRequired": "..." } } },
    "hinglish": { ...same structure in natural Hinglish... },
    "hi": { ...same structure in Devanagari Hindi... },
    "mr": { ...same structure in Devanagari Marathi... },
    "ta": { ...same structure in Tamil script... }
  }
}
Important:
- If maintenance was informed/called but inspection is not yet done (e.g., "inspection nahi hua hai"), set maintenanceStatus to "UNINSPECTED".
- Keep machine IDs, bed numbers, room numbers, batch numbers, and BP/temperature readings exact across all translations.`;

  try {
    const raw = await invokeProviderJson(resolved, prompt);
    const parsed = extractJsonObject(raw);
    return {
      structured: coerceStructuredDraft(parsed, localDraft),
      engineStatus,
    };
  } catch {
    return { structured: localDraft, engineStatus, fallbackUsed: true };
  }
}

export async function answerShiftQuestion(params: {
  question: string;
  handovers: HandoverRecord[];
  department?: string;
  language?: AppLanguage;
}): Promise<{
  answer: string;
  citations: ChatCitation[];
  engineStatus: EngineStatus;
}> {
  const resolved = await resolveActiveProvider();
  const engineStatus = await getEngineStatus();
  const localRes = answerShiftQuestionLocal(params.question, params.handovers, {
    departmentFilter: params.department,
    language: params.language,
  });

  if (resolved.provider === "local-nlp") {
    return { ...localRes, engineStatus };
  }

  const compactLogs = params.handovers.slice(0, 15).map((h) => ({
    id: h.id,
    department: h.department,
    shift: h.shift,
    createdAt: h.createdAt,
    summary: h.summary,
    completedTasks: h.completedTasks,
    pendingWork: h.pendingWork.map((p) => ({
      task: p.task,
      priority: p.priority,
      status: p.status,
    })),
    equipmentIssues: h.equipmentIssues.map((e) => ({
      equipment: e.equipment,
      issue: e.issue,
      maintenanceStatus: e.maintenanceStatus,
      safetyInstruction: e.safetyInstruction,
    })),
    safetyWarnings: h.safetyWarnings.map((w) => ({
      title: w.title,
      severity: w.severity,
      actionRequired: w.actionRequired,
      acknowledged: w.acknowledged,
    })),
  }));

  const targetLangHint =
    params.language === "hi"
      ? "Hindi (Devanagari)"
      : params.language === "mr"
        ? "Marathi (Devanagari)"
        : params.language === "ta"
          ? "Tamil"
          : params.language === "hinglish"
            ? "Hinglish"
            : "English";

  const prompt = `Answer the shift worker's question STRICTLY using the persisted shift handover logs below. Never invent or hallucinate facts not present in the logs. Always cite Department, Shift, Equipment/Task Name, Status, and Required Safety Action. Write the answer in ${targetLangHint} unless the user explicitly requested a specific format.
Question: """${params.question}"""
Logs JSON: ${JSON.stringify(compactLogs)}

Return ONLY valid JSON:
{
  "answer": "clear markdown answer citing exact records",
  "citations": [
    { "handoverId": "string", "department": "string", "shift": "string", "itemName": "string", "status": "string", "safetyAction": "string" }
  ]
}`;

  try {
    const raw = await invokeProviderJson(resolved, prompt);
    const parsed = extractJsonObject(raw);
    const answer =
      typeof parsed.answer === "string" && parsed.answer.trim()
        ? parsed.answer.trim()
        : localRes.answer;
    const citations = Array.isArray(parsed.citations)
      ? (parsed.citations as ChatCitation[])
      : localRes.citations;

    return { answer, citations, engineStatus };
  } catch {
    return { ...localRes, engineStatus };
  }
}

export async function testProviderConnection(
  overrideProvider?: string
): Promise<{
  ok: boolean;
  provider: string;
  model?: string;
  latencyMs: number;
  message: string;
}> {
  const start = Date.now();
  if (overrideProvider === "wispr") {
    const settings = await getEffectiveSettings();
    if (!isValidSecret(settings.wisprApiKey)) {
      return {
        ok: false,
        provider: "wispr",
        latencyMs: 0,
        message: "Wispr Flow API key is not set yet. Save your fl-... key first or use Wispr Flow Desktop (Fn) mode.",
      };
    }
    try {
      const res = await fetch(
        "https://platform-api.wisprflow.ai/api/v1/dash/warmup_dash",
        {
          method: "GET",
          headers: { Authorization: `Bearer ${settings.wisprApiKey}` },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return {
          ok: false,
          provider: "wispr",
          latencyMs: Date.now() - start,
          message: `Wispr Flow API returned HTTP ${res.status}: ${body.slice(0, 120)}`,
        };
      }
      return {
        ok: true,
        provider: "wispr",
        model: "Wispr Flow Voice API",
        latencyMs: Date.now() - start,
        message: `Connected cleanly to Wispr Flow Voice API (warmup OK in ${Date.now() - start}ms).`,
      };
    } catch (err) {
      return {
        ok: false,
        provider: "wispr",
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message : "Wispr Flow test failed",
      };
    }
  }

  const resolved = await resolveActiveProvider(overrideProvider);
  if (resolved.provider === "local-nlp") {
    return {
      ok: true,
      provider: "local-nlp",
      latencyMs: Date.now() - start,
      message:
        "Local Smart Parser active (offline deterministic mode, zero external keys).",
    };
  }

  try {
    const raw = await invokeProviderJson(
      resolved,
      'Return JSON exactly: {"status":"ok","engine":"ready"}'
    );
    const parsed = extractJsonObject(raw);
    return {
      ok: Boolean(parsed),
      provider: resolved.provider,
      model: resolved.modelName,
      latencyMs: Date.now() - start,
      message: `Connected cleanly to ${resolved.provider.toUpperCase()} (${resolved.modelName}) in ${Date.now() - start}ms.`,
    };
  } catch (err) {
    return {
      ok: false,
      provider: resolved.provider,
      model: resolved.modelName,
      latencyMs: Date.now() - start,
      message: err instanceof Error ? err.message : "Connection test failed",
    };
  }
}
