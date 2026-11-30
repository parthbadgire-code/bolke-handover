"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Loader2,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  AppLanguage,
  ChatMessage,
  FacilityDepartment,
} from "@/types/handover";
import {
  STARTER_AI_QUESTIONS,
  STARTER_AI_QUESTIONS_BY_LANG,
  UI_LABELS,
  getSpeechLocale,
} from "@/lib/presets-and-i18n";

interface AskAiTabProps {
  department: FacilityDepartment;
  language: AppLanguage;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function AskAiTab({ department, language }: AskAiTabProps) {
  const labels = UI_LABELS[language] || UI_LABELS.en;
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-1",
      role: "assistant",
      timestamp: new Date().toISOString(),
      text: (UI_LABELS[language] || UI_LABELS.en).welcomeMessage,
    },
  ]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === "welcome-1") {
        return [
          {
            ...prev[0],
            text: (UI_LABELS[language] || UI_LABELS.en).welcomeMessage,
          },
        ];
      }
      return prev;
    });
  }, [language]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [isListening, setIsListening] = useState(false);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (recRef.current) {
        try {
          recRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const speakAnswer = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text.replace(/\*\*/g, "").replace(/•/g, "");
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = getSpeechLocale(language);
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          department,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to query shift logs");
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        text: data.answer,
        timestamp: new Date().toISOString(),
        citations: data.citations || [],
        engineLabel: data.engineStatus?.label,
      };
      setMessages((prev) => [...prev, aiMsg]);

      if (readAloud) {
        speakAnswer(data.answer);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text:
            err instanceof Error
              ? `Error: ${err.message}`
              : "Unable to reach shift Q&A endpoint.",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleVoiceQuestion = () => {
    if (isListening) {
      recRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecCtor) {
      setMessages((prev) => [
        ...prev,
        {
          id: `no-mic-${Date.now()}`,
          role: "assistant",
          text: "Browser Web Speech API is unavailable here. Type your question or tap one of the quick-tap chips below.",
          timestamp: new Date().toISOString(),
        },
      ]);
      return;
    }

    const rec = new SpeechRecCtor();
    rec.lang = getSpeechLocale(language);
    rec.continuous = false;
    rec.interimResults = false;

    rec.onresult = (ev) => {
      const spoken = ev.results[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setInput(spoken);
        askQuestion(spoken);
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);

    recRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  return (
    <div className="glass-card flex flex-col overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              {labels.askAiTitle}
            </h2>
            <p className="text-xs text-slate-400">
              {labels.askAiSub}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !readAloud;
            setReadAloud(next);
            if (!next && typeof window !== "undefined" && "speechSynthesis" in window) {
              window.speechSynthesis.cancel();
            }
          }}
          className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-4 text-xs font-bold transition ${
            readAloud
              ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
              : "border-slate-700 bg-slate-900 text-slate-400"
          }`}
        >
          {readAloud ? (
            <>
              <Volume2 className="h-4 w-4" />
              {labels.readAloudOn}
            </>
          ) : (
            <>
              <VolumeX className="h-4 w-4" />
              {labels.readAloudOff}
            </>
          )}
        </button>
      </div>

      {/* Quick-Tap Starter Question Chips */}
      <div className="border-b border-slate-800/80 bg-slate-950/50 px-5 py-3">
        <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {labels.quickTapQuestions}
        </div>
        <div className="flex flex-wrap gap-2">
          {(STARTER_AI_QUESTIONS_BY_LANG[language] || STARTER_AI_QUESTIONS).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => askQuestion(q)}
              disabled={isLoading}
              className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-left text-xs font-semibold text-slate-200 transition hover:border-sky-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation History */}
      <div className="max-h-[440px] min-h-[300px] space-y-4 overflow-y-auto p-5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${
                msg.role === "user"
                  ? "bg-sky-500 font-semibold text-slate-950"
                  : "border border-slate-800 bg-slate-950/80 text-slate-100"
              }`}
            >
              <div className="whitespace-pre-line">{msg.text}</div>

              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {labels.verifiedLogCitations}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {msg.citations.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-800 bg-slate-900/90 p-2 text-[11px]"
                      >
                        <div className="font-bold text-sky-300">
                          {c.department} • {c.shift}
                        </div>
                        <div className="font-semibold text-white">
                          {c.itemName}{" "}
                          <span className="text-amber-300">({c.status})</span>
                        </div>
                        <div className="text-slate-300">
                          Action: {c.safetyAction}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {msg.role === "assistant" && msg.id !== "welcome-1" && (
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-2">
                  <span className="text-[10px] text-slate-500">
                    {msg.engineLabel || "Grounded Shift Engine"}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakAnswer(msg.text)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-semibold text-sky-300 hover:bg-slate-800"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {labels.replayAudio}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            {labels.checkingLogs}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Voice + Text Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(input);
        }}
        className="flex items-center gap-2 border-t border-slate-800 bg-slate-950/80 p-3 sm:p-4"
      >
        <button
          type="button"
          onClick={toggleVoiceQuestion}
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition ${
            isListening
              ? "animate-pulse border-sky-400 bg-sky-500 text-slate-950"
              : "border-slate-700 bg-slate-900 text-sky-400 hover:border-sky-400"
          }`}
          aria-label="Speak your question"
          title="Tap to speak your question"
        >
          {isListening ? (
            <MicOff className="h-5 w-5" />
          ) : (
            <Mic className="h-5 w-5" />
          )}
        </button>

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={labels.askPlaceholder}
          className="min-h-[48px] flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.focus()}
          className="hidden min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20 sm:flex"
          title="Focus input for Wispr Flow Desktop (Fn) push-to-talk dictation"
        >
          Wispr Fn
        </button>

        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-extrabold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{labels.askBtn}</span>
        </button>
      </form>
    </div>
  );
}
