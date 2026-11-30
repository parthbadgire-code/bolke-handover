import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { getRequestUser, unauthorizedResponse } from "@/lib/auth";
import { getEffectiveSettings, isValidSecret } from "@/lib/settings-storage";
import { AppLanguage } from "@/types/handover";

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/`/g, "")
    .replace(/#/g, "")
    .replace(/•/g, ". ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1600);
}

function splitSpeechChunks(text: string, maxLen = 180): string[] {
  const sentences = text.split(/(?<=[.।!?;,])\s+/);
  const chunks: string[] = [];
  let current = "";

  for (const part of sentences) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    if (trimmed.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const words = trimmed.split(/\s+/);
      let sub = "";
      for (const word of words) {
        if ((sub + " " + word).trim().length <= maxLen) {
          sub = (sub + " " + word).trim();
        } else {
          if (sub) chunks.push(sub);
          sub = word.slice(0, maxLen);
        }
      }
      if (sub) chunks.push(sub);
      continue;
    }

    if ((current + " " + trimmed).trim().length <= maxLen) {
      current = (current + " " + trimmed).trim();
    } else {
      if (current) chunks.push(current);
      current = trimmed;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function mapLanguageToIndicTtsCode(lang: AppLanguage): string {
  if (lang === "hi") return "hi";
  if (lang === "hinglish") return "hi";
  if (lang === "mr") return "mr";
  if (lang === "ta") return "ta";
  return "en-IN";
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const body = await req.json();
    const cleanText = cleanSpeechText(String(body?.text || ""));
    const language = (body?.language || "en") as AppLanguage;

    if (!cleanText) {
      return NextResponse.json(
        { error: "Speech text is required" },
        { status: 400 }
      );
    }

    const settings = await getEffectiveSettings();
    const hasGroq = isValidSecret(settings.groqApiKey);
    const hasGemini = isValidSecret(settings.geminiApiKey);
    const hasOpenAI = isValidSecret(settings.openaiApiKey);

    // 1. Groq Orpheus Neural TTS (fast English WAV)
    if (hasGroq && language === "en" && cleanText.length <= 360) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/audio/speech", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${settings.groqApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "canopylabs/orpheus-v1-english",
            input: cleanText,
            voice: "troy",
            response_format: "wav",
          }),
          signal: AbortSignal.timeout(12000),
        });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.byteLength > 256) {
            return new NextResponse(new Uint8Array(buf), {
              status: 200,
              headers: {
                "Content-Type": "audio/wav",
                "Content-Length": String(buf.byteLength),
                "X-TTS-Provider": "groq-orpheus",
                "Cache-Control": "no-store",
              },
            });
          }
        }
      } catch {
        // Fall through to other providers
      }
    }

    // 2. Gemini Neural TTS
    if (hasGemini) {
      try {
        const ai = new GoogleGenAI({ apiKey: settings.geminiApiKey });
        const interaction = await ai.interactions.create({
          model: "gemini-3.8-flash-lite-tts",
          input: cleanText,
          response_modalities: ["audio"],
        });
        const outputs = (interaction.outputs || []) as Array<{
          type?: string;
          data?: string;
          mime_type?: string;
        }>;
        const audioOut = outputs.find(
          (o) => o.type === "audio" && typeof o.data === "string"
        );
        if (audioOut?.data) {
          const buf = Buffer.from(audioOut.data, "base64");
          if (buf.byteLength > 256) {
            return new NextResponse(new Uint8Array(buf), {
              status: 200,
              headers: {
                "Content-Type": audioOut.mime_type || "audio/wav",
                "Content-Length": String(buf.byteLength),
                "X-TTS-Provider": "gemini-tts",
                "Cache-Control": "no-store",
              },
            });
          }
        }
      } catch {
        // Fall through
      }
    }

    // 3. OpenAI Neural TTS
    if (hasOpenAI) {
      try {
        const res = await fetch("https://api.openai.com/v1/audio/speech", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${settings.openaiApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "tts-1",
            voice: "alloy",
            input: cleanText,
            response_format: "mp3",
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.byteLength > 256) {
            return new NextResponse(new Uint8Array(buf), {
              status: 200,
              headers: {
                "Content-Type": "audio/mpeg",
                "Content-Length": String(buf.byteLength),
                "X-TTS-Provider": "openai-tts-1",
                "Cache-Control": "no-store",
              },
            });
          }
        }
      } catch {
        // Fall through to multilingual Indic neural TTS
      }
    }

    // 4. Multilingual Indic Neural TTS (hi, mr, ta, hinglish, en-IN)
    const tl = mapLanguageToIndicTtsCode(language);
    const chunks = splitSpeechChunks(cleanText, 180);
    const audioParts: Buffer[] = [];

    for (const chunk of chunks) {
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(chunk)}`;
      const res = await fetch(ttsUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Referer: "https://translate.google.com/",
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        throw new Error(`Indic TTS returned HTTP ${res.status}`);
      }
      const part = Buffer.from(await res.arrayBuffer());
      if (part.byteLength > 0) {
        audioParts.push(part);
      }
    }

    if (audioParts.length === 0) {
      return NextResponse.json(
        { error: "Unable to synthesize speech audio" },
        { status: 502 }
      );
    }

    const combined = Buffer.concat(audioParts);
    return new NextResponse(new Uint8Array(combined), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(combined.byteLength),
        "X-TTS-Provider": `neural-indic-${tl}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to synthesize speech",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
