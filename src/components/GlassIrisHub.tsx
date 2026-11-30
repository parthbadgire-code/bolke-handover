"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  FileAudio,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  AppLanguage,
  ChatMessage,
  FacilityDepartment,
  HandoverRecord,
  ShiftType,
  StructuredHandoverDraft,
} from "@/types/handover";
import { GlassIrisOrb } from "@/components/GlassIrisOrb";
import { convertAudioBlobToWav16k } from "@/lib/audio-wav";
import {
  UI_LABELS,
  buildSpeechBriefingText,
  getSpeechLocale,
} from "@/lib/presets-and-i18n";

interface GlassIrisHubProps {
  firstName: string;
  operatorName: string;
  department: FacilityDepartment;
  shift: ShiftType;
  language: AppLanguage;
  handovers: HandoverRecord[];
  hasServerStt: boolean;
  hasWisprKey: boolean;
  onHandoverPublished: (record: HandoverRecord) => void;
  onOpenOverview: () => void;
  onOpenRecordStudio: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getTimeGreeting(lang: AppLanguage): string {
  const hour = new Date().getHours();
  const labels = UI_LABELS[lang] || UI_LABELS.en;
  if (hour < 12) return labels.greetingMorning;
  if (hour < 17) return labels.greetingAfternoon;
  return labels.greetingEvening;
}

function formatRelativeAge(iso: string): string {
  const diffMin = Math.max(
    1,
    Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  );
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export function GlassIrisHub({
  firstName,
  operatorName,
  department,
  shift,
  language,
  handovers,
  hasServerStt,
  hasWisprKey,
  onHandoverPublished,
  onOpenOverview,
  onOpenRecordStudio,
}: GlassIrisHubProps) {
  const prefersReducedMotion = useReducedMotion();
  const [composerMode, setComposerMode] = useState<"ask" | "log">("ask");
  const [deepCitations, setDeepCitations] = useState(true);
  const [readAloud, setReadAloud] = useState(true);
  const [wisprFocus, setWisprFocus] = useState(false);

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState<StructuredHandoverDraft | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isBriefingPlaying, setIsBriefingPlaying] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Real voice & WAV capture
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioDurationSec, setAudioDurationSec] = useState<number | undefined>(
    undefined
  );

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const isRecRef = useRef(false);

  const labels = UI_LABELS[language] || UI_LABELS.en;
  const greeting = useMemo(() => getTimeGreeting(language), [language]);

  useEffect(() => {
    return () => {
      stopVoiceCapture();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cleanupAudio = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  };

  const stopVoiceCapture = () => {
    isRecRef.current = false;
    setIsRecording(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    } else {
      cleanupAudio();
    }
  };

  const handleAudioBlob = async (rawBlob: Blob, filenameHint: string) => {
    let finalBlob = rawBlob;
    let dur: number | undefined;
    try {
      const encoded = await convertAudioBlobToWav16k(rawBlob);
      finalBlob = encoded.wavBlob;
      dur = encoded.durationSec;
    } catch {
      // keep raw
    }
    setAudioBlob(finalBlob);
    setAudioDurationSec(dur);

    if (hasServerStt) {
      setIsProcessing(true);
      setStatusNotice("Transcribing voice audio...");
      try {
        const beforeText = input.trim();
        const fd = new FormData();
        fd.append(
          "audio",
          finalBlob,
          finalBlob.type.includes("wav") ? "voice.wav" : filenameHint
        );
        fd.append("language", language);
        fd.append("department", department);
        if (beforeText) fd.append("beforeText", beforeText);

        const res = await fetch("/api/transcribe", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (res.ok && data.transcript) {
          setInput((prev) =>
            data.appendMode && prev.trim()
              ? `${prev.trim()} ${data.transcript}`
              : data.transcript
          );
          setStatusNotice(`Transcribed via ${data.providerUsed}`);
        } else {
          setStatusNotice(null);
        }
      } catch {
        setStatusNotice(null);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  const toggleVoiceCapture = async () => {
    setStatusNotice(null);
    if (isRecording) {
      stopVoiceCapture();
      return;
    }

    if (hasWisprKey) {
      fetch("/api/transcribe/warmup", { method: "POST" }).catch(
        () => undefined
      );
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusNotice(
        "Microphone unavailable here — use Wispr Flow (Fn) or upload an audio clip."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioChunksRef.current = [];

      if (typeof MediaRecorder !== "undefined") {
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = async () => {
          const mime = recorder.mimeType || "audio/webm";
          const chunks = audioChunksRef.current;
          cleanupAudio();
          mediaRecorderRef.current = null;
          if (chunks.length > 0) {
            await handleAudioBlob(
              new Blob(chunks, { type: mime }),
              "recording.webm"
            );
          }
        };
        recorder.start(250);
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const arr = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!isRecRef.current) return;
          analyser.getByteFrequencyData(arr);
          const avg = arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
          setAudioLevel(Math.min(100, Math.round((avg / 140) * 100)));
          rafRef.current = requestAnimationFrame(tick);
        };
        isRecRef.current = true;
        tick();
      } else {
        isRecRef.current = true;
      }

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = getSpeechLocale(language);
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          let finalTxt = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            if (ev.results[i].isFinal) {
              finalTxt += `${ev.results[i][0]?.transcript || ""} `;
            }
          }
          if (finalTxt.trim()) {
            setInput((prev) =>
              prev.trim() ? `${prev.trim()} ${finalTxt.trim()}` : finalTxt.trim()
            );
          }
        };
        rec.onerror = () => undefined;
        recognitionRef.current = rec;
        try {
          rec.start();
        } catch {
          // ignore
        }
      }

      setIsRecording(true);
    } catch {
      setStatusNotice(
        "Microphone permission blocked — use Wispr Flow (Fn) or type below."
      );
      stopVoiceCapture();
    }
  };

  const speakText = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/\*\*/g, "").replace(/•/g, "");
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = getSpeechLocale(language);
    u.rate = 0.98;
    u.onend = () => setIsBriefingPlaying(false);
    u.onerror = () => setIsBriefingPlaying(false);
    window.speechSynthesis.speak(u);
  };

  const runAskShiftAi = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isProcessing) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setDraft(null);
    setIsProcessing(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, department, language }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Query failed");
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.answer,
        timestamp: new Date().toISOString(),
        citations: deepCitations ? data.citations || [] : [],
        engineLabel: data.engineStatus?.label,
      };
      setMessages((prev) => [...prev, aiMsg]);
      if (readAloud) speakText(data.answer);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: err instanceof Error ? err.message : "Failed to query shift logs",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const runStructureUpdate = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isProcessing) return;
    setIsProcessing(true);
    setStatusNotice(null);
    try {
      const res = await fetch("/api/handovers/structure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: trimmed,
          department,
          shift,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to structure update");
      setDraft(data.structured);
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : "Structuring failed"
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleComposerSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isRecording) stopVoiceCapture();
    if (!input.trim()) return;
    if (composerMode === "ask") {
      await runAskShiftAi(input);
    } else {
      await runStructureUpdate(input);
    }
  };

  const handlePublishDraft = async () => {
    if (!draft || isPublishing) return;
    setIsPublishing(true);
    try {
      let persistedAudioUrl: string | undefined;
      if (audioBlob) {
        const fd = new FormData();
        fd.append(
          "audio",
          audioBlob,
          audioBlob.type.includes("wav") ? "handover.wav" : "handover.webm"
        );
        const upRes = await fetch("/api/audio", { method: "POST", body: fd });
        if (upRes.ok) {
          const up = await upRes.json();
          persistedAudioUrl = up.audioUrl;
        }
      }
      const res = await fetch("/api/handovers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          department,
          shift,
          outgoingWorkerName: operatorName || "Shift Supervisor",
          sourceLanguage: language,
          rawTranscript: input.trim(),
          draft,
          audioUrl: persistedAudioUrl,
          audioDurationSec,
        }),
      });
      const data = await res.json();
      if (res.ok && data.handover) {
        setDraft(null);
        setInput("");
        setAudioBlob(null);
        setAudioDurationSec(undefined);
        onHandoverPublished(data.handover);
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const handlePlayLatestBriefing = () => {
    if (
      isBriefingPlaying &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
      setIsBriefingPlaying(false);
      return;
    }
    const target =
      handovers.find((h) => h.department === department) || handovers[0];
    if (!target) {
      setStatusNotice("No shift handover logs available to read aloud yet.");
      return;
    }
    setIsBriefingPlaying(true);
    speakText(buildSpeechBriefingText(target, language));
  };

  const recentFeed = useMemo(() => {
    const items: Array<{ id: string; label: string; time: string; q: string }> =
      [];
    for (const h of handovers.slice(0, 2)) {
      items.push({
        id: h.id,
        label: `${h.department}: ${h.summary.slice(0, 68)}${h.summary.length > 68 ? "…" : ""}`,
        time: formatRelativeAge(h.createdAt),
        q: `Summarize the latest handover for ${h.department}`,
      });
    }
    const defaults = [
      {
        id: "q-pending",
        label: "What tasks are still pending across shifts?",
        time: "Quick Check",
        q: "What tasks are still pending?",
      },
      {
        id: "q-machines",
        label: "Are there any uninspected machines or safety alerts?",
        time: "Safety SOP",
        q: "Are there any unresolved safety warnings?",
      },
    ];
    for (const d of defaults) {
      if (items.length < 4) items.push(d);
    }
    return items.slice(0, 4);
  }, [handovers]);

  const anim = (delay: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.45, delay, ease: "easeOut" as const },
        };

  return (
    <div className="mx-auto flex w-full max-w-[708px] flex-col items-center pb-8 pt-2 sm:pt-4">
      {/* Living Swirling Glass Iris Orb */}
      <motion.div
        {...(prefersReducedMotion
          ? {}
          : {
              initial: { opacity: 0, scale: 0.92 },
              animate: { opacity: 1, scale: 1 },
              transition: { duration: 0.65, ease: "easeOut" },
            })}
        className="mb-1"
      >
        <GlassIrisOrb
          audioLevel={audioLevel}
          isRecording={isRecording}
          onClick={toggleVoiceCapture}
          title={
            isRecording
              ? "Tap orb to stop voice capture"
              : "Tap orb to speak shift question or handover"
          }
        />
      </motion.div>

      {/* Greeting + Headline + Subline */}
      <div className="mt-2 text-center">
        <motion.p
          {...anim(0.08)}
          className="text-[17px] font-normal text-[#8C8C8C]"
        >
          {greeting}, {firstName || "Supervisor"}
        </motion.p>

        <motion.h2
          {...anim(0.16)}
          className="mt-1.5 text-[24px] font-medium uppercase tracking-[-0.02em] text-white sm:text-[30px]"
        >
          {labels.whatsOnYourShift}
        </motion.h2>

        <motion.p
          {...anim(0.24)}
          className="mt-1.5 text-sm text-[#8C8C8C]"
        >
          {labels.hubSubline}
        </motion.p>
      </div>

      {/* Gradient-Hairline Composer */}
      <motion.form
        {...anim(0.3)}
        onSubmit={handleComposerSubmit}
        className="iris-composer-border mt-6 flex min-h-[114px] w-full flex-col justify-between rounded-[14px] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
      >
        <textarea
          ref={inputRef}
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleComposerSubmit();
            }
          }}
          placeholder={
            composerMode === "ask"
              ? labels.composerAskPlaceholder
              : labels.composerLogPlaceholder
          }
          className="w-full resize-none bg-transparent text-sm text-white placeholder-[#6E6E6E] outline-none"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) await handleAudioBlob(file, file.name);
          }}
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-1">
          {/* Left Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach audio / WhatsApp voice note"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1D1D1D] text-[#8C8C8C] transition hover:border-[#2F6BFF]/60 hover:text-white"
            >
              <Plus className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setComposerMode((m) => (m === "ask" ? "log" : "ask"));
                setDraft(null);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1D1D1D] px-2.5 text-xs font-medium text-white transition hover:border-[#2F6BFF]/60"
            >
              <span>
                {composerMode === "ask" ? labels.askShiftAi : labels.logShiftUpdate}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#8C8C8C]" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (composerMode === "ask") {
                  setDeepCitations((v) => !v);
                } else {
                  setWisprFocus((v) => !v);
                  inputRef.current?.focus();
                }
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                (composerMode === "ask" && deepCitations) ||
                (composerMode === "log" && wisprFocus)
                  ? "border-[#5A4CF5]/60 bg-[#5A4CF5]/20 text-white"
                  : "border-white/[0.08] bg-[#1D1D1D] text-[#8C8C8C] hover:text-white"
              }`}
            >
              {composerMode === "ask" ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#5A4CF5]" />
                  <span>{labels.deepCitations}</span>
                </>
              ) : (
                <>
                  <Keyboard className="h-3.5 w-3.5 text-[#2F6BFF]" />
                  <span>{labels.wisprFn}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !readAloud;
                setReadAloud(next);
                if (
                  !next &&
                  typeof window !== "undefined" &&
                  "speechSynthesis" in window
                ) {
                  window.speechSynthesis.cancel();
                }
              }}
              title="Toggle voice readout"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1D1D1D] text-[#8C8C8C] transition hover:text-white"
            >
              {readAloud ? (
                <Volume2 className="h-3.5 w-3.5 text-[#2F6BFF]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Right Voice & Gradient Send */}
          <div className="flex items-center gap-2">
            {audioBlob && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#1D1D1D] px-2 py-1 text-[11px] text-[#8FA4C8]">
                <FileAudio className="h-3 w-3 text-[#2F6BFF]" />
                {audioDurationSec ? `${audioDurationSec}s` : "WAV"}
              </span>
            )}

            <button
              type="button"
              onClick={toggleVoiceCapture}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                isRecording
                  ? "animate-pulse border-[#38BDF8] bg-[#2F6BFF]/30 text-white"
                  : "border-white/[0.08] bg-[#1D1D1D] text-white/90 hover:border-[#2F6BFF]/60"
              }`}
            >
              {isRecording ? (
                <>
                  <MicOff className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>{labels.stopBtn}</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 text-[#2F6BFF]" />
                  <span>{labels.voiceBtn}</span>
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={isProcessing || !input.trim()}
              aria-label="Send"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#2F6BFF] to-[#5A4CF5] text-white shadow-[0_0_20px_rgba(47,107,255,0.4)] transition hover:brightness-110 active:scale-95 disabled:opacity-40"
            >
              {isProcessing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </motion.form>

      {statusNotice && (
        <div className="mt-2.5 w-full rounded-xl border border-[#2F6BFF]/30 bg-[#151515] px-3.5 py-2 text-xs text-[#8FA4C8]">
          {statusNotice}
        </div>
      )}

      {/* Live Inline Conversation Output (Ask Shift AI Mode) */}
      {messages.length > 0 && composerMode === "ask" && (
        <div className="mt-4 w-full space-y-3 rounded-2xl border border-white/[0.08] bg-[#151515]/95 p-4">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
            <span className="text-xs font-medium text-[#8C8C8C]">
              Grounded Shift Assistant
            </span>
            <button
              type="button"
              onClick={() => setMessages([])}
              className="text-xs text-[#6E6E6E] hover:text-white"
            >
              Clear Thread
            </button>
          </div>

          <div className="max-h-[300px] space-y-3 overflow-y-auto pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm ${
                    m.role === "user"
                      ? "bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] font-medium text-white"
                      : "border border-white/[0.07] bg-[#1B1B1E] text-white/95"
                  }`}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-white/[0.08] pt-2 sm:grid-cols-2">
                      {m.citations.map((c, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-[#2F6BFF]/25 bg-[#12131A] p-2 text-[11px]"
                        >
                          <div className="font-semibold text-[#60A5FA]">
                            {c.department} • {c.shift}
                          </div>
                          <div className="font-medium text-white">
                            {c.itemName}{" "}
                            <span className="text-[#A78BFA]">({c.status})</span>
                          </div>
                          <div className="text-[#8C8C8C]">
                            Action: {c.safetyAction}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Inline Structured Draft Preview (Log Shift Update Mode) */}
      {draft && composerMode === "log" && (
        <div className="mt-4 w-full space-y-3 rounded-2xl border border-[#2F6BFF]/40 bg-[#151515] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {labels.draftReady} ({department})
              </h3>
              <p className="text-xs text-[#8C8C8C]">{draft.summary}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onOpenRecordStudio}
                className="rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#25252A]"
              >
                {labels.editInStudio}
              </button>
              <button
                type="button"
                disabled={isPublishing}
                onClick={handlePublishDraft}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {isPublishing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {isPublishing ? labels.publishing : labels.publishShiftLog}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-lg bg-[#1B1B1F] p-2.5">
              <span className="text-[#8C8C8C]">{labels.safetyWarnings}</span>
              <p className="mt-0.5 text-base font-semibold text-[#A78BFA]">
                {draft.safetyWarnings.length}
              </p>
            </div>
            <div className="rounded-lg bg-[#1B1B1F] p-2.5">
              <span className="text-[#8C8C8C]">{labels.equipmentIssues}</span>
              <p className="mt-0.5 text-base font-semibold text-[#60A5FA]">
                {draft.equipmentIssues.length}
              </p>
            </div>
            <div className="rounded-lg bg-[#1B1B1F] p-2.5">
              <span className="text-[#8C8C8C]">{labels.pendingWork}</span>
              <p className="mt-0.5 text-base font-semibold text-white">
                {draft.pendingWork.length}
              </p>
            </div>
            <div className="rounded-lg bg-[#1B1B1F] p-2.5">
              <span className="text-[#8C8C8C]">{labels.completedTasks}</span>
              <p className="mt-0.5 text-base font-semibold text-[#38BDF8]">
                {draft.completedTasks.length}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Three Quick-Action Cards */}
      <motion.div
        {...anim(0.38)}
        className="mt-5 grid w-full grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <button
          type="button"
          onClick={() => {
            setComposerMode("log");
            setWisprFocus(true);
            inputRef.current?.focus();
          }}
          className="flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-[#151515] p-4 text-left transition hover:border-[#2F6BFF]/50 hover:bg-[#19191D]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2F6BFF]/15 text-[#2F6BFF]">
            <Mic className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-medium text-white">
              {labels.speakUpdateTitle}
            </div>
            <div className="text-xs text-[#8C8C8C]">
              {labels.speakUpdateSub}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setComposerMode("ask");
            runAskShiftAi(
              "Are there any machines or safety warnings that need attention?"
            );
          }}
          className="flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-[#151515] p-4 text-left transition hover:border-[#5A4CF5]/50 hover:bg-[#19191D]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5A4CF5]/15 text-[#5A4CF5]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-medium text-white">
              {labels.inspectHazardsTitle}
            </div>
            <div className="text-xs text-[#8C8C8C]">
              {labels.inspectHazardsSub}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={handlePlayLatestBriefing}
          className="flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-[#151515] p-4 text-left transition hover:border-[#435BF8]/50 hover:bg-[#19191D]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#435BF8]/15 text-[#435BF8]">
            <Volume2 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-medium text-white">
              {isBriefingPlaying ? labels.stopBriefingTitle : labels.playBriefingTitle}
            </div>
            <div className="text-xs text-[#8C8C8C]">
              {labels.playBriefingSub}
            </div>
          </div>
        </button>
      </motion.div>

      {/* Recent Conversations & Shift Logs Tree */}
      <motion.div {...anim(0.45)} className="mt-7 w-full">
        <div className="mb-2.5 text-xs font-medium uppercase tracking-wider text-[#6E6E6E]">
          {labels.recentShiftContext}
        </div>

        <div className="iris-tree-fade relative ml-2 space-y-3 border-l border-white/[0.1] pl-5">
          {recentFeed.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setComposerMode("ask");
                runAskShiftAi(item.q);
              }}
              className="group relative flex w-full flex-col justify-between gap-0.5 text-left transition sm:flex-row sm:items-center sm:gap-4"
            >
              <span
                aria-hidden="true"
                className="absolute -left-[24.5px] top-2 h-2 w-2 rounded-full border border-[#2F6BFF]/70 bg-[#0E0E0E] transition group-hover:bg-[#2F6BFF]"
              />
              <span className="truncate text-sm text-[#8C8C8C] transition group-hover:text-white">
                {item.label}
              </span>
              <span className="shrink-0 text-xs text-[#6E6E6E]">
                {item.time}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenOverview}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#8C8C8C] transition hover:text-white"
        >
          <span>{labels.seeMore}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </motion.div>
    </div>
  );
}
