import { apiFetch } from "@/lib/api-client";
import { getSpeechLocale } from "@/lib/presets-and-i18n";
import { AppLanguage } from "@/types/handover";

let activeAudio: HTMLAudioElement | null = null;
let activeAbort: AbortController | null = null;
let activeObjectUrl: string | null = null;

function cleanupAudioObject() {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = "";
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore
    }
    activeObjectUrl = null;
  }
}

export function stopAllSpeech(): void {
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  cleanupAudioObject();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export async function playMultilingualSpeech(opts: {
  text: string;
  language: AppLanguage;
  onEnd?: () => void;
  onError?: () => void;
}): Promise<void> {
  const clean = opts.text.replace(/\*\*/g, "").replace(/•/g, "").trim();
  if (!clean) {
    opts.onEnd?.();
    return;
  }

  stopAllSpeech();
  const controller = new AbortController();
  activeAbort = controller;

  try {
    const res = await apiFetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: clean,
        language: opts.language,
      }),
      signal: controller.signal,
    });

    if (controller.signal.aborted) return;

    if (res.ok) {
      const blob = await res.blob();
      if (controller.signal.aborted) return;
      if (blob.size > 200) {
        const objectUrl = URL.createObjectURL(blob);
        activeObjectUrl = objectUrl;
        const audio = new Audio(objectUrl);
        activeAudio = audio;
        audio.onended = () => {
          cleanupAudioObject();
          opts.onEnd?.();
        };
        audio.onerror = () => {
          cleanupAudioObject();
          opts.onError?.();
        };
        await audio.play();
        return;
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return;
    }
  }

  // Fallback to browser Web Speech Synthesis if offline / TTS blocked
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = getSpeechLocale(opts.language);
    utterance.rate = 0.96;
    utterance.onend = () => opts.onEnd?.();
    utterance.onerror = () => opts.onError?.();
    window.speechSynthesis.speak(utterance);
  } else {
    opts.onError?.();
  }
}
