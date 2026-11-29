import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { getEffectiveSettings, isValidSecret } from "@/lib/settings-storage";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("audio");
    const language = String(formData.get("language") || "hinglish");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Audio file is required" },
        { status: 400 }
      );
    }

    const settings = await getEffectiveSettings();
    const hasGemini = isValidSecret(settings.geminiApiKey);
    const hasGroq = isValidSecret(settings.groqApiKey);
    const hasOpenAI = isValidSecret(settings.openaiApiKey);

    if (!hasGemini && !hasGroq && !hasOpenAI) {
      return NextResponse.json({
        transcript: null,
        reason: "no_stt_provider",
      });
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

    // Priority respects user's chosen provider if it supports audio, else Groq -> Gemini -> OpenAI
    const tryOrder: Array<"gemini" | "groq" | "openai"> = [];
    if (settings.preferredProvider === "gemini" && hasGemini) tryOrder.push("gemini");
    if (settings.preferredProvider === "groq" && hasGroq) tryOrder.push("groq");
    if (settings.preferredProvider === "openai" && hasOpenAI) tryOrder.push("openai");
    if (hasGemini && !tryOrder.includes("gemini")) tryOrder.push("gemini");
    if (hasGroq && !tryOrder.includes("groq")) tryOrder.push("groq");
    if (hasOpenAI && !tryOrder.includes("openai")) tryOrder.push("openai");

    let lastError = "";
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
                  providerUsed: `gemini (${modelName})`,
                });
              }
            } catch (err) {
              lastError = err instanceof Error ? err.message : "Gemini STT error";
            }
          }
        }

        if (provider === "groq") {
          const groqForm = new FormData();
          groqForm.append("file", file, file.name || "recording.wav");
          groqForm.append("model", "whisper-large-v3-turbo");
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
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { text?: string };
            if (data.text?.trim()) {
              return NextResponse.json({
                transcript: data.text.trim(),
                providerUsed: "groq (whisper-large-v3-turbo)",
              });
            }
          } else {
            lastError = `Groq STT HTTP ${res.status}`;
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
            }
          );
          if (res.ok) {
            const data = (await res.json()) as { text?: string };
            if (data.text?.trim()) {
              return NextResponse.json({
                transcript: data.text.trim(),
                providerUsed: "openai (whisper-1)",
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
