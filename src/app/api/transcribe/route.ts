import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { getRequestUser, unauthorizedResponse } from "@/lib/auth";
import { getEffectiveSettings, isValidSecret } from "@/lib/settings-storage";
import { readHandovers } from "@/lib/storage";
import {
  buildWisprDictionaryContext,
  mapAppLanguageToWisprCodes,
} from "@/lib/wispr-dictionary";
import { AppLanguage, FacilityDepartment } from "@/types/handover";

const GROQ_WHISPER_MODELS = ["whisper-large-v3-turbo", "whisper-large-v3"];

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const formData = await req.formData();
    const file = formData.get("audio");
    const language = String(
      formData.get("language") || "hinglish"
    ) as AppLanguage;
    const department = String(
      formData.get("department") || "Factory Floor (Plant A)"
    ) as FacilityDepartment;
    const beforeText = String(formData.get("beforeText") || "").trim();

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Audio file is required" },
        { status: 400 }
      );
    }

    const settings = await getEffectiveSettings();
    const hasWispr = isValidSecret(settings.wisprApiKey);
    const hasGemini = isValidSecret(settings.geminiApiKey);
    const hasGroq = isValidSecret(settings.groqApiKey);
    const hasOpenAI = isValidSecret(settings.openaiApiKey);

    if (!hasWispr && !hasGemini && !hasGroq && !hasOpenAI) {
      return NextResponse.json({
        transcript: null,
        reason: "no_stt_provider",
      });
    }

    // 1. Priority #1: Wispr Flow Voice Interface API (16kHz WAV + domain dictionary_context)
    let lastError = "";
    if (hasWispr) {
      try {
        const handovers = await readHandovers().catch(() => []);
        const dictionaryContext = buildWisprDictionaryContext(
          department,
          handovers,
          settings.customDictionary
        );
        const wavBytes = Buffer.from(await file.arrayBuffer());
        const base64Audio = wavBytes.toString("base64");

        const wisprRes = await fetch(
          "https://platform-api.wisprflow.ai/api/v1/dash/api",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${settings.wisprApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              audio: base64Audio,
              language: mapAppLanguageToWisprCodes(language),
              context: {
                app: {
                  type: "other",
                },
                dictionary_context: dictionaryContext,
                textbox_contents: {
                  before_text: beforeText ? `${beforeText} ` : "",
                  selected_text: "",
                  after_text: "",
                },
              },
            }),
            signal: AbortSignal.timeout(25000),
          }
        );

        if (wisprRes.ok) {
          const wisprData = (await wisprRes.json()) as {
            id?: string;
            text?: string;
            detected_language?: string;
            total_time?: number;
            generated_tokens?: number;
          };
          if (wisprData.text?.trim()) {
            return NextResponse.json({
              transcript: wisprData.text.trim(),
              appendMode: Boolean(beforeText),
              providerUsed: "Wispr Flow Voice API",
              wisprMeta: {
                id: wisprData.id,
                detectedLanguage: wisprData.detected_language,
                totalTimeMs: wisprData.total_time,
                tokens: wisprData.generated_tokens,
                dictionaryCount: dictionaryContext.length,
              },
            });
          }
        } else {
          const errBody = await wisprRes.text().catch(() => "");
          lastError = `Wispr Flow API HTTP ${wisprRes.status}: ${errBody.slice(0, 140)}`;
        }
      } catch (err) {
        lastError =
          err instanceof Error ? err.message : "Wispr Flow API request failed";
      }
    }

    const langHint =
      language === "hi"
        ? "Hindi"
        : language === "mr"
          ? "Marathi"
          : language === "ta"
            ? "Tamil"
            : language === "hinglish"
              ? "Hinglish (Hindi + English)"
              : "Indian English";

    // 2. Fallback order: user's preferred LLM audio provider -> Gemini -> Groq -> OpenAI
    const tryOrder: Array<"gemini" | "groq" | "openai"> = [];
    if (settings.preferredProvider === "gemini" && hasGemini)
      tryOrder.push("gemini");
    if (settings.preferredProvider === "groq" && hasGroq) tryOrder.push("groq");
    if (settings.preferredProvider === "openai" && hasOpenAI)
      tryOrder.push("openai");
    if (hasGemini && !tryOrder.includes("gemini")) tryOrder.push("gemini");
    if (hasGroq && !tryOrder.includes("groq")) tryOrder.push("groq");
    if (hasOpenAI && !tryOrder.includes("openai")) tryOrder.push("openai");

    for (const provider of tryOrder) {
      try {
        if (provider === "gemini") {
          const ai = new GoogleGenAI({ apiKey: settings.geminiApiKey });
          const bytes = Buffer.from(await file.arrayBuffer());
          const base64Audio = bytes.toString("base64");
          const mimeType =
            file.type && file.type.startsWith("audio/")
              ? (file.type as "audio/wav")
              : "audio/wav";

          const modelsToTry = [
            "gemini-3.5-transcribe",
            settings.geminiModel || "gemini-4-hydrogen",
          ];
          for (const modelName of modelsToTry) {
            try {
              const interaction = await ai.interactions.create({
                model: modelName,
                input: [
                  {
                    type: "audio",
                    data: base64Audio,
                    mime_type: mimeType,
                  },
                  {
                    type: "text",
                    text: `Transcribe this frontline workplace shift handover audio verbatim. Expected language: ${langHint}. Preserve all equipment IDs, batch numbers, room/bed numbers, and safety instructions accurately. Output ONLY the transcript text.`,
                  },
                ],
              });
              const outputs = (interaction.outputs || []) as Array<{
                type?: string;
                text?: string;
              }>;
              const transcript = outputs
                .filter((o) => o.type === "text" && typeof o.text === "string")
                .map((o) => o.text as string)
                .join(" ")
                .trim();
              if (transcript) {
                return NextResponse.json({
                  transcript,
                  appendMode: Boolean(beforeText),
                  providerUsed: `Gemini (${modelName})`,
                });
              }
            } catch (err) {
              lastError =
                err instanceof Error ? err.message : "Gemini STT error";
            }
          }
        }

        if (provider === "groq") {
          const audioBytes = await file.arrayBuffer();
          for (const whisperModel of GROQ_WHISPER_MODELS) {
            const audioBlob = new Blob([audioBytes], {
              type: file.type || "audio/wav",
            });
            const groqForm = new FormData();
            groqForm.append("file", audioBlob, file.name || "recording.wav");
            groqForm.append("model", whisperModel);
            if (language === "en") groqForm.append("language", "en");
            if (language === "hi") groqForm.append("language", "hi");
            if (language === "mr") groqForm.append("language", "mr");
            if (language === "ta") groqForm.append("language", "ta");

            const res = await fetch(
              "https://api.groq.com/openai/v1/audio/transcriptions",
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${settings.groqApiKey}`,
                },
                body: groqForm,
                signal: AbortSignal.timeout(25000),
              }
            );
            if (res.ok) {
              const data = (await res.json()) as { text?: string };
              return NextResponse.json({
                transcript: (data.text || "").trim(),
                appendMode: Boolean(beforeText),
                providerUsed: `Groq (${whisperModel})`,
              });
            } else {
              const errBody = await res.text().catch(() => "");
              lastError = `Groq STT (${whisperModel}) HTTP ${res.status}: ${errBody.slice(0, 120)}`;
            }
          }
        }

        if (provider === "openai") {
          const oaForm = new FormData();
          oaForm.append("file", file, file.name || "recording.wav");
          oaForm.append("model", "whisper-1");

          const res = await fetch(
            "https://api.openai.com/v1/audio/transcriptions",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${settings.openaiApiKey}`,
              },
              body: oaForm,
              signal: AbortSignal.timeout(25000),
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { text?: string };
            if (data.text?.trim()) {
              return NextResponse.json({
                transcript: data.text.trim(),
                appendMode: Boolean(beforeText),
                providerUsed: "OpenAI (whisper-1)",
              });
            }
          } else {
            lastError = `OpenAI STT HTTP ${res.status}`;
          }
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "STT call failed";
      }
    }

    return NextResponse.json({
      transcript: null,
      reason: "stt_failed",
      detail: lastError,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Transcription request failed",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
