"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  FileAudio,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  User,
  Wrench,
} from "lucide-react";
import {
  AppLanguage,
  EquipmentIssueItem,
  FacilityDepartment,
  HandoverRecord,
  MaintenanceStatus,
  PendingPriority,
  PendingWorkItem,
  SafetySeverity,
  SafetyWarningItem,
  ShiftType,
  StructuredHandoverDraft,
} from "@/types/handover";
import {
  LANGUAGES,
  SAMPLE_TRANSCRIPTS,
  getSpeechLocale,
} from "@/lib/presets-and-i18n";
import { apiFetch } from "@/lib/api-client";
import { convertAudioBlobToWav16k } from "@/lib/audio-wav";
import { buildWisprDictionaryContext } from "@/lib/wispr-dictionary";

interface RecordHandoverTabProps {
  department: FacilityDepartment;
  shift: ShiftType;
  language: AppLanguage;
  defaultOperatorName: string;
  hasServerStt: boolean;
  hasWisprKey: boolean;
  handovers: HandoverRecord[];
  customDictionary: string[];
  onUpdateCustomDictionary: (terms: string[]) => Promise<void>;
  onSelectPresetContext: (
    dept: FacilityDepartment,
    shift: ShiftType,
    lang: AppLanguage
  ) => void;
  onHandoverPublished: (record: HandoverRecord) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const WAVEFORM_BARS = 16;

export function RecordHandoverTab({
  department,
  shift,
  language,
  defaultOperatorName,
  hasServerStt,
  hasWisprKey,
  handovers,
  customDictionary,
  onUpdateCustomDictionary,
  onSelectPresetContext,
  onHandoverPublished,
}: RecordHandoverTabProps) {
  const [workerName, setWorkerName] = useState(
    defaultOperatorName || "Shift Supervisor"
  );
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micWarning, setMicWarning] = useState<string | null>(null);
  const [waveLevels, setWaveLevels] = useState<number[]>(
    Array.from({ length: WAVEFORM_BARS }, () => 22)
  );

  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioDurationSec, setAudioDurationSec] = useState<number | undefined>(
    undefined
  );
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [sttNotice, setSttNotice] = useState<string | null>(null);

  const [wisprDesktopMode, setWisprDesktopMode] = useState(false);
  const [autoStructureOnPause, setAutoStructureOnPause] = useState(false);
  const [showDictDrawer, setShowDictDrawer] = useState(false);
  const [newDictTerm, setNewDictTerm] = useState("");
  const [copiedDict, setCopiedDict] = useState(false);

  const [isStructuring, setIsStructuring] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState<StructuredHandoverDraft | null>(null);
  const [previewLang, setPreviewLang] = useState<AppLanguage>(language);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isRecordingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const transcriptRef = useRef<HTMLTextAreaElement | null>(null);

  const dictionaryTerms = buildWisprDictionaryContext(
    department,
    handovers,
    customDictionary
  );

  useEffect(() => {
    setPreviewLang(language);
  }, [language]);

  useEffect(() => {
    if (defaultOperatorName) {
      setWorkerName((prev) =>
        prev === "Shift Supervisor" || !prev.trim()
          ? defaultOperatorName
          : prev
      );
    }
  }, [defaultOperatorName]);

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  useEffect(() => {
    if (!wisprDesktopMode || !autoStructureOnPause || isStructuring || draft) {
      return;
    }
    const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;
    if (wordCount < 6) return;

    const timer = setTimeout(() => {
      handleStructure();
    }, 1800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, wisprDesktopMode, autoStructureOnPause]);

  const cleanupAudioVisuals = () => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setWaveLevels(Array.from({ length: WAVEFORM_BARS }, () => 22));
  };

  const processRecordedOrUploadedBlob = async (
    rawBlob: Blob,
    filenameHint: string
  ) => {
    setSttNotice(null);
    let finalBlob = rawBlob;
    let durationSec: number | undefined;

    try {
      const encoded = await convertAudioBlobToWav16k(rawBlob);
      finalBlob = encoded.wavBlob;
      durationSec = encoded.durationSec;
    } catch {
      // If browser decoder fails on an exotic container, keep original blob
    }

    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    const preview = URL.createObjectURL(finalBlob);
    setAudioBlob(finalBlob);
    setAudioPreviewUrl(preview);
    setAudioDurationSec(durationSec);

    if (hasServerStt) {
      setIsTranscribing(true);
      try {
        const currentBeforeText = transcript.trim();
        const fd = new FormData();
        fd.append(
          "audio",
          finalBlob,
          finalBlob.type.includes("wav") ? "recording.wav" : filenameHint
        );
        fd.append("language", language);
        fd.append("department", department);
        if (currentBeforeText) {
          fd.append("beforeText", currentBeforeText);
        }

        const res = await apiFetch("/api/transcribe", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (res.ok && data.transcript) {
          setTranscript((prev) =>
            data.appendMode && prev.trim()
              ? `${prev.trim()} ${data.transcript}`
              : data.transcript
          );
          if (data.wisprMeta) {
            const ms = data.wisprMeta.totalTimeMs
              ? ` • ${data.wisprMeta.totalTimeMs}ms`
              : "";
            const dict = data.wisprMeta.dictionaryCount
              ? ` • ${data.wisprMeta.dictionaryCount} context terms`
              : "";
            setSttNotice(
              `Transcribed via ${data.providerUsed}${ms} • Auto-Edited${dict}`
            );
          } else {
            setSttNotice(`Transcribed via ${data.providerUsed}`);
          }
        } else if (data.reason === "stt_failed" && data.detail) {
          setMicWarning(`Server transcription notice: ${data.detail}`);
        }
      } catch {
        // Keep browser live transcript if server STT failed
      } finally {
        setIsTranscribing(false);
      }
    }
  };

  const stopRecording = () => {
    isRecordingRef.current = false;
    setIsRecording(false);
    setInterimTranscript("");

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
      cleanupAudioVisuals();
    }
  };

  useEffect(() => {
    return () => {
      stopRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleRecording = async () => {
    setErrorMsg(null);
    setMicWarning(null);
    setSttNotice(null);

    if (isRecording) {
      stopRecording();
      return;
    }

    if (hasWisprKey) {
      apiFetch("/api/transcribe/warmup", { method: "POST" }).catch(
        () => undefined
      );
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicWarning(
        "Microphone API requires HTTPS or localhost. You can upload an audio file or type your update below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      // Start real audio recording via MediaRecorder
      if (typeof MediaRecorder !== "undefined") {
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          const mime = recorder.mimeType || "audio/webm";
          const chunks = audioChunksRef.current;
          cleanupAudioVisuals();
          mediaRecorderRef.current = null;
          if (chunks.length > 0) {
            const rawBlob = new Blob(chunks, { type: mime });
            await processRecordedOrUploadedBlob(rawBlob, "recording.webm");
          }
        };

        recorder.start(250);
      }

      // Live Web Audio Spectrum
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        const source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!isRecordingRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          const next = Array.from({ length: WAVEFORM_BARS }, (_, i) => {
            const val = dataArray[i % dataArray.length] ?? 40;
            return Math.max(18, Math.min(100, Math.round((val / 255) * 100)));
          });
          setWaveLevels(next);
          animFrameRef.current = requestAnimationFrame(tick);
        };
        isRecordingRef.current = true;
        tick();
      } else {
        isRecordingRef.current = true;
      }

      // Live Browser SpeechRecognition preview alongside real audio recording
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRecCtor =
        win.SpeechRecognition || win.webkitSpeechRecognition;

      if (SpeechRecCtor) {
        const recognition = new SpeechRecCtor();
        recognition.lang = getSpeechLocale(language);
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let finalChunk = "";
          let interimChunk = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const text = res[0]?.transcript ?? "";
            if (res.isFinal) {
              finalChunk += `${text} `;
            } else {
              interimChunk += text;
            }
          }
          if (finalChunk.trim()) {
            setTranscript((prev) =>
              prev.trim()
                ? `${prev.trim()} ${finalChunk.trim()}`
                : finalChunk.trim()
            );
          }
          setInterimTranscript(interimChunk.trim());
        };

        recognition.onerror = (ev) => {
          if (ev.error !== "aborted" && ev.error !== "no-speech") {
            setMicWarning(
              hasServerStt
                ? `Live browser preview unavailable (${ev.error}); your audio is still recording and will be transcribed on stop.`
                : `Browser speech notice (${ev.error}). Your audio recording is saved and you can edit text below.`
            );
          }
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          // Audio recording continues even if SpeechRecognition fails
        }
      } else if (!hasServerStt) {
        setMicWarning(
          "Live speech-to-text is unavailable in this browser. Your real voice audio is still being recorded — type notes below or connect Gemini/Groq/OpenAI in Settings for automatic audio transcription."
        );
      }

      setIsRecording(true);
      setElapsedSeconds(0);
      timerRef.current = setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setMicWarning(
        "Microphone permission denied or no mic found. You can upload an audio file or type your update below."
      );
      stopRecording();
    }
  };

  const handleAudioUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setMicWarning(null);
    await processRecordedOrUploadedBlob(file, file.name);
    if (!hasServerStt) {
      setMicWarning(
        "Audio file attached! Connect Gemini, Groq, or OpenAI in Settings to auto-transcribe uploaded voice notes, or enter the summary below."
      );
    }
  };

  const handleLoadPreset = (presetId: string) => {
    const preset = SAMPLE_TRANSCRIPTS.find((p) => p.id === presetId);
    if (!preset) return;
    if (isRecording) stopRecording();
    setTranscript(preset.transcript);
    setWorkerName(preset.workerName);
    setDraft(null);
    setErrorMsg(null);
    setMicWarning(null);
    setSttNotice(null);
    onSelectPresetContext(preset.department, preset.shift, preset.language);
  };

  const handleStructure = async () => {
    if (!transcript.trim()) {
      setErrorMsg("Please speak, upload audio, or enter a shift update first.");
      return;
    }
    setIsStructuring(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch("/api/handovers/structure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: transcript.trim(),
          department,
          shift,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to structure handover");
      }
      setDraft(data.structured);
      setPreviewLang(language);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to structure transcript"
      );
    } finally {
      setIsStructuring(false);
    }
  };

  const handlePublish = async () => {
    if (!draft) return;
    setIsPublishing(true);
    setErrorMsg(null);
    try {
      let persistedAudioUrl: string | undefined;
      if (audioBlob) {
        const fd = new FormData();
        fd.append(
          "audio",
          audioBlob,
          audioBlob.type.includes("wav") ? "handover.wav" : "handover.webm"
        );
        const upRes = await apiFetch("/api/audio", { method: "POST", body: fd });
        if (upRes.ok) {
          const upData = await upRes.json();
          persistedAudioUrl = upData.audioUrl;
        }
      }

      const res = await apiFetch("/api/handovers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          department,
          shift,
          outgoingWorkerName: workerName.trim() || "Shift Supervisor",
          sourceLanguage: language,
          rawTranscript: transcript.trim(),
          draft,
          audioUrl: persistedAudioUrl,
          audioDurationSec,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to publish handover");
      }
      setDraft(null);
      setTranscript("");
      setAudioBlob(null);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(null);
      setAudioDurationSec(undefined);
      setSttNotice(null);
      onHandoverPublished(data.handover);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to publish handover"
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const formatTimer = (secs: number) => {
    const mm = String(Math.floor(secs / 60)).padStart(2, "0");
    const ss = String(secs % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  };

  const updatePendingItem = (
    id: string,
    patch: Partial<PendingWorkItem>
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      pendingWork: draft.pendingWork.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const removePendingItem = (id: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      pendingWork: draft.pendingWork.filter((item) => item.id !== id),
    });
  };

  const addPendingItem = () => {
    if (!draft) return;
    setDraft({
      ...draft,
      pendingWork: [
        ...draft.pendingWork,
        {
          id: `pw-custom-${Date.now().toString(36)}`,
          task: "New follow-up task",
          priority: "MEDIUM",
          status: "PENDING",
        },
      ],
    });
  };

  const updateEquipmentItem = (
    id: string,
    patch: Partial<EquipmentIssueItem>
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      equipmentIssues: draft.equipmentIssues.map((eq) =>
        eq.id === id ? { ...eq, ...patch } : eq
      ),
    });
  };

  const removeEquipmentItem = (id: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      equipmentIssues: draft.equipmentIssues.filter((eq) => eq.id !== id),
    });
  };

  const updateSafetyWarning = (
    id: string,
    patch: Partial<SafetyWarningItem>
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      safetyWarnings: draft.safetyWarnings.map((w) =>
        w.id === id ? { ...w, ...patch } : w
      ),
    });
  };

  const removeSafetyWarning = (id: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      safetyWarnings: draft.safetyWarnings.filter((w) => w.id !== id),
    });
  };

  const addSafetyWarning = () => {
    if (!draft) return;
    setDraft({
      ...draft,
      safetyWarnings: [
        ...draft.safetyWarnings,
        {
          id: `sw-custom-${Date.now().toString(36)}`,
          title: "New Safety Precaution",
          severity: "WARNING",
          actionRequired: "Verify area safety before starting equipment",
          acknowledged: false,
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      {/* Main Voice Capture Card */}
      <section className="glass-card overflow-hidden p-5 sm:p-7">
        <div className="flex flex-col items-center gap-6 lg:flex-row lg:items-start">
          {/* Left: Pulsing Microphone + Waveform + Audio Upload */}
          <div className="flex w-full flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#121216] p-6 lg:w-[340px] lg:shrink-0">
            <div className="relative flex items-center justify-center">
              {isRecording && (
                <>
                  <span className="absolute h-36 w-36 animate-ping rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5]/20" />
                  <span className="absolute h-32 w-32 animate-pulse rounded-full border-2 border-sky-400/50" />
                </>
              )}
              <button
                type="button"
                onClick={toggleRecording}
                className={`relative z-10 flex h-28 w-28 flex-col items-center justify-center rounded-full border-2 text-center shadow-2xl transition-all active:scale-95 ${
                  isRecording
                    ? "border-sky-300 bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] text-white shadow-sky-500/40"
                    : "border-sky-500/50 bg-[#1D1D1D] text-sky-300 hover:border-sky-400 hover:bg-[#1D1D1D]"
                }`}
                aria-label={
                  isRecording
                    ? "Stop recording shift update"
                    : "Tap to Speak Shift Update"
                }
              >
                {isRecording ? (
                  <MicOff className="h-9 w-9" />
                ) : (
                  <Mic className="h-9 w-9" />
                )}
                <span className="mt-1 text-[11px] font-bold uppercase tracking-wide">
                  {isRecording ? "Stop" : "Tap Mic"}
                </span>
              </button>
            </div>

            <p className="mt-4 text-center text-sm font-bold text-white">
              {isRecording
                ? "Recording real audio… Speak naturally"
                : "Tap to Speak Shift Update"}
            </p>
            <p className="mt-1 text-center text-xs text-[#8C8C8C]">
              Locale:{" "}
              <span className="font-semibold text-sky-400">
                {getSpeechLocale(language)}
              </span>{" "}
              • {hasServerStt ? "Server Audio AI + Live STT" : "WAV + Browser STT"}
            </p>

            {/* Recording Timer + Live Waveform Bars */}
            <div className="mt-4 flex w-full flex-col items-center gap-3 rounded-xl border border-white/[0.07] bg-[#151515] px-4 py-3">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-sky-300">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    isRecording ? "animate-pulse bg-[#5A4CF5]" : "bg-slate-600"
                  }`}
                />
                <Clock className="h-3.5 w-3.5" />
                <span>{formatTimer(elapsedSeconds)}</span>
              </div>

              <div
                className="flex h-10 w-full items-end justify-center gap-1"
                aria-hidden="true"
              >
                {waveLevels.map((lvl, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${isRecording ? lvl : 18}%` }}
                    className={`w-1.5 rounded-full transition-all duration-100 ${
                      isRecording ? "bg-sky-400" : "bg-slate-700"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Upload Existing Voice Note */}
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm"
              onChange={handleAudioUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#1D1D1D] px-3 text-xs font-semibold text-white/90 transition hover:border-sky-400 hover:text-white"
            >
              <Upload className="h-4 w-4 text-sky-400" />
              Upload Audio / Voice Note
            </button>

            {interimTranscript && (
              <div className="mt-3 w-full rounded-xl border border-sky-500/30 bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5]/10 p-2.5 text-xs text-sky-200">
                <span className="font-bold uppercase tracking-wider text-sky-400">
                  Live Interim:
                </span>{" "}
                {interimTranscript}
              </div>
            )}
          </div>

          {/* Right: Worker Meta, Audio Preview, Editable Transcript */}
          <div className="flex w-full flex-1 flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex flex-1 flex-col gap-1.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8C8C8C]">
                  <User className="h-3.5 w-3.5 text-sky-400" />
                  Outgoing Supervisor / Staff Name
                </span>
                <input
                  type="text"
                  value={workerName}
                  onChange={(e) => setWorkerName(e.target.value)}
                  placeholder="e.g., Rajesh Verma (Line Lead)"
                  className="min-h-[48px] w-full rounded-xl border border-white/[0.1] bg-[#121216] px-3.5 text-sm text-white placeholder-[#6E6E6E] outline-none focus:border-sky-400"
                />
              </label>

              <div className="rounded-xl border border-white/[0.07] bg-[#121216] px-3.5 py-2.5 text-xs text-white/85">
                <div className="font-semibold text-[#8C8C8C]">Target Log</div>
                <div className="mt-0.5 font-bold text-white">
                  {department} • {shift}
                </div>
              </div>
            </div>

            {/* Real Recorded / Uploaded Audio Player */}
            {(audioPreviewUrl || isTranscribing) && (
              <div className="rounded-xl border border-sky-500/40 bg-sky-950/20 p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-sky-300">
                    <FileAudio className="h-4 w-4" />
                    Captured Voice Note{" "}
                    {audioDurationSec ? `(${audioDurationSec}s)` : ""} — Will be
                    attached to handover
                  </span>
                  <div className="flex items-center gap-2">
                    {isTranscribing && (
                      <span className="flex items-center gap-1 text-sky-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Transcribing audio...
                      </span>
                    )}
                    {sttNotice && (
                      <span className="font-semibold text-[#7DD3FC]">
                        {sttNotice}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAudioBlob(null);
                        if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
                        setAudioPreviewUrl(null);
                        setAudioDurationSec(undefined);
                        setSttNotice(null);
                      }}
                      className="text-[#8C8C8C] hover:text-[#A78BFA]"
                      aria-label="Remove attached audio"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {audioPreviewUrl && (
                  <audio
                    controls
                    src={audioPreviewUrl}
                    className="h-10 w-full"
                  />
                )}
              </div>
            )}

            {micWarning && (
              <div className="rounded-xl border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-4 py-3 text-xs text-[#BFDBFE]">
                {micWarning}
              </div>
            )}

            {/* Wispr Flow Desktop Dictation Bar + Domain Dictionary */}
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/15 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !wisprDesktopMode;
                      setWisprDesktopMode(next);
                      if (next) {
                        setTimeout(() => transcriptRef.current?.focus(), 40);
                      }
                    }}
                    className={`flex min-h-[40px] items-center gap-2 rounded-lg border px-3 text-xs font-bold transition ${
                      wisprDesktopMode
                        ? "border-cyan-400 bg-cyan-500 text-white"
                        : "border-cyan-500/40 bg-[#1D1D1D] text-cyan-200 hover:bg-cyan-500/20"
                    }`}
                  >
                    <Keyboard className="h-4 w-4" />
                    {wisprDesktopMode
                      ? "Wispr Flow Desktop Active (Hold Fn)"
                      : "Dictate with Wispr Flow Desktop (Fn)"}
                  </button>

                  {wisprDesktopMode && (
                    <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#151515] px-2.5 py-1.5 text-[11px] font-semibold text-white/90">
                      <input
                        type="checkbox"
                        checked={autoStructureOnPause}
                        onChange={(e) =>
                          setAutoStructureOnPause(e.target.checked)
                        }
                        className="accent-cyan-400"
                      />
                      Auto-Structure on Pause (1.8s)
                    </label>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowDictDrawer((v) => !v)}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-3 text-xs font-semibold text-white/90 hover:border-cyan-400"
                >
                  <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
                  Domain Dictionary ({dictionaryTerms.length})
                </button>
              </div>

              {wisprDesktopMode && (
                <p className="mt-2 text-[11px] text-cyan-200/85">
                  Cursor is locked in the transcript box below. Hold{" "}
                  <kbd className="rounded bg-[#1D1D1D] px-1.5 py-0.5 font-mono text-cyan-300">
                    Fn
                  </kbd>{" "}
                  (Mac) or{" "}
                  <kbd className="rounded bg-[#1D1D1D] px-1.5 py-0.5 font-mono text-cyan-300">
                    Ctrl+Win
                  </kbd>{" "}
                  (Windows) to speak in Hinglish, Hindi, Marathi, Tamil, or
                  English using Wispr Flow&apos;s auto-edit dictation.
                </p>
              )}

              {showDictDrawer && (
                <div className="mt-3 space-y-2.5 border-t border-cyan-500/20 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-white/85">
                      Injected as Wispr Flow{" "}
                      <code className="text-cyan-300">dictionary_context</code>{" "}
                      for {department}:
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(
                          dictionaryTerms.join(", ")
                        );
                        setCopiedDict(true);
                        setTimeout(() => setCopiedDict(false), 2000);
                      }}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      {copiedDict ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#38BDF8]" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Terms for Wispr Flow App
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {dictionaryTerms.map((term) => {
                      const isCustom = customDictionary.includes(term);
                      return (
                        <span
                          key={term}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            isCustom
                              ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-200"
                              : "border-white/[0.1] bg-[#1D1D1D] text-white/85"
                          }`}
                        >
                          {term}
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomDictionary(
                                  customDictionary.filter((t) => t !== term)
                                )
                              }
                              className="ml-0.5 text-[#8C8C8C] hover:text-[#A78BFA]"
                              aria-label={`Remove ${term}`}
                            >
                              ×
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDictTerm}
                      onChange={(e) => setNewDictTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const clean = newDictTerm.trim();
                          if (clean && !customDictionary.includes(clean)) {
                            onUpdateCustomDictionary([
                              ...customDictionary,
                              clean,
                            ]);
                          }
                          setNewDictTerm("");
                        }
                      }}
                      placeholder="Add plant/ward term (e.g., Boiler #7, Troponin-I)..."
                      className="min-h-[38px] flex-1 rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-3 text-xs text-white placeholder-[#6E6E6E] outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newDictTerm.trim();
                        if (clean && !customDictionary.includes(clean)) {
                          onUpdateCustomDictionary([
                            ...customDictionary,
                            clean,
                          ]);
                        }
                        setNewDictTerm("");
                      }}
                      className="min-h-[38px] rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      + Add Term
                    </button>
                  </div>
                </div>
              )}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#8C8C8C]">
                Shift Transcript (Wispr Flow Dictation, Transcribed Audio, or Manual Edit)
              </span>
              <textarea
                ref={transcriptRef}
                rows={5}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Tap the mic, hold Fn with Wispr Flow Desktop, or type your shift update in English, Hinglish, Hindi, Marathi, or Tamil..."
                className={`min-h-[140px] w-full rounded-xl border bg-[#121216] p-4 text-sm leading-relaxed text-white placeholder-[#6E6E6E] outline-none transition focus:ring-2 ${
                  wisprDesktopMode
                    ? "border-cyan-400 ring-2 ring-cyan-500/30"
                    : "border-white/[0.1] focus:border-sky-400 focus:ring-sky-500/20"
                }`}
              />
            </label>

            {/* Optional Collapsible Sample Presets */}
            <details className="rounded-xl border border-white/[0.07] bg-[#121216] px-3.5 py-2.5">
              <summary className="cursor-pointer select-none text-xs font-semibold text-[#8C8C8C] hover:text-white/90">
                Load sample transcript (optional quick test)
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SAMPLE_TRANSCRIPTS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset.id)}
                    className="flex min-h-[52px] flex-col items-start justify-center rounded-xl border border-white/[0.07] bg-[#121216] px-3.5 py-2 text-left transition hover:border-sky-500/60 hover:bg-[#222228]"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wide text-sky-400">
                      {preset.badge}
                    </span>
                    <span className="mt-0.5 text-xs font-semibold text-white">
                      {preset.title}
                    </span>
                  </button>
                ))}
              </div>
            </details>

            {errorMsg && (
              <div className="rounded-xl border border-[#5A4CF5]/45 bg-[#5A4CF5]/15 px-4 py-3 text-sm font-medium text-[#DDD6FE]">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleStructure}
                disabled={isStructuring || !transcript.trim()}
                className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-sky-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isStructuring ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Structuring Shift Log...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    Generate Structured Handover
                  </>
                )}
              </button>

              {transcript && (
                <button
                  type="button"
                  onClick={() => {
                    setTranscript("");
                    setDraft(null);
                  }}
                  className="flex min-h-[52px] items-center justify-center rounded-xl border border-white/[0.1] bg-[#1D1D1D] px-4 text-sm font-semibold text-white/85 transition hover:bg-[#1D1D1D] hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Structured Preview & Quick Inline Editor */}
      {draft && (
        <section className="glass-card space-y-5 border-sky-500/30 p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-3 border-b border-white/[0.07] pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-white">
                Review &amp; Edit Structured Handover
              </h2>
              <p className="text-xs text-[#8C8C8C]">
                Verify priorities, maintenance status, and safety instructions
                before publishing to the incoming shift.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setPreviewLang(l.code)}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    previewLang === l.code
                      ? "bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] text-white"
                      : "border border-white/[0.1] bg-[#1D1D1D] text-white/85 hover:bg-[#1D1D1D]"
                  }`}
                >
                  {l.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#121216] p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-400">
              AI Shift Summary ({previewLang.toUpperCase()})
            </div>
            {previewLang === "en" ? (
              <textarea
                rows={2}
                value={draft.summary}
                onChange={(e) =>
                  setDraft({ ...draft, summary: e.target.value })
                }
                className="mt-2 w-full rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
              />
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-white">
                {draft.translations[previewLang]?.summary || draft.summary}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Safety Warnings */}
            <div className="rounded-xl border border-[#5A4CF5]/45 bg-[#181626] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#C4B5FD]">
                  <AlertOctagon className="h-4 w-4 text-[#A78BFA]" />
                  Safety Warnings ({draft.safetyWarnings.length})
                </h3>
                <button
                  type="button"
                  onClick={addSafetyWarning}
                  className="flex min-h-[38px] items-center gap-1 rounded-lg border border-[#5A4CF5]/45 bg-[#5A4CF5]/15 px-2.5 text-xs font-bold text-[#DDD6FE] hover:bg-[#5A4CF5]/15"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="space-y-3">
                {draft.safetyWarnings.length === 0 && (
                  <p className="text-xs text-[#8C8C8C]">
                    No safety warnings extracted.
                  </p>
                )}
                {draft.safetyWarnings.map((w) => (
                  <div
                    key={w.id}
                    className="space-y-2 rounded-xl border border-[#5A4CF5]/45 bg-[#121216] p-3"
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={w.severity}
                        onChange={(e) =>
                          updateSafetyWarning(w.id, {
                            severity: e.target.value as SafetySeverity,
                          })
                        }
                        className="min-h-[40px] rounded-lg border border-[#5A4CF5]/45 bg-[#1D1D1D] px-2.5 text-xs font-bold text-[#C4B5FD]"
                      >
                        <option value="CRITICAL">CRITICAL</option>
                        <option value="WARNING">WARNING</option>
                      </select>
                      <input
                        type="text"
                        value={w.title}
                        onChange={(e) =>
                          updateSafetyWarning(w.id, { title: e.target.value })
                        }
                        className="min-h-[40px] flex-1 rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-2.5 text-xs font-semibold text-white"
                      />
                      <button
                        type="button"
                        onClick={() => removeSafetyWarning(w.id)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] text-[#8C8C8C] hover:border-[#5A4CF5]/45 hover:text-[#A78BFA]"
                        aria-label="Remove warning"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={w.actionRequired}
                      onChange={(e) =>
                        updateSafetyWarning(w.id, {
                          actionRequired: e.target.value,
                        })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-2.5 text-xs text-white/90"
                      placeholder="Required safety action"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Equipment Issues */}
            <div className="rounded-xl border border-[#2F6BFF]/40 bg-[#151824] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#93C5FD]">
                  <Wrench className="h-4 w-4 text-[#60A5FA]" />
                  Equipment Issues ({draft.equipmentIssues.length})
                </h3>
              </div>
              <div className="space-y-3">
                {draft.equipmentIssues.length === 0 && (
                  <p className="text-xs text-[#8C8C8C]">
                    No equipment faults extracted.
                  </p>
                )}
                {draft.equipmentIssues.map((eq) => (
                  <div
                    key={eq.id}
                    className="space-y-2 rounded-xl border border-white/[0.1] bg-[#121216] p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={eq.equipment}
                        onChange={(e) =>
                          updateEquipmentItem(eq.id, {
                            equipment: e.target.value,
                          })
                        }
                        className="min-h-[40px] flex-1 rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-2.5 text-xs font-bold text-white"
                      />
                      <select
                        value={eq.maintenanceStatus}
                        onChange={(e) =>
                          updateEquipmentItem(eq.id, {
                            maintenanceStatus: e.target
                              .value as MaintenanceStatus,
                          })
                        }
                        className="min-h-[40px] rounded-lg border border-[#2F6BFF]/40 bg-[#1D1D1D] px-2.5 text-xs font-bold text-[#93C5FD]"
                      >
                        <option value="UNINSPECTED">UNINSPECTED</option>
                        <option value="REPORTED">REPORTED</option>
                        <option value="IN_REPAIR">IN_REPAIR</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removeEquipmentItem(eq.id)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] text-[#8C8C8C] hover:border-[#5A4CF5]/45 hover:text-[#A78BFA]"
                        aria-label="Remove equipment issue"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={eq.issue}
                      onChange={(e) =>
                        updateEquipmentItem(eq.id, { issue: e.target.value })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-2.5 text-xs text-white/90"
                      placeholder="Issue description"
                    />
                    <input
                      type="text"
                      value={eq.safetyInstruction}
                      onChange={(e) =>
                        updateEquipmentItem(eq.id, {
                          safetyInstruction: e.target.value,
                        })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#1D1D1D] px-2.5 text-xs text-[#BFDBFE]"
                      placeholder="Safety instruction"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Pending Work */}
            <div className="rounded-xl border border-[#2F6BFF]/40 bg-[#121216] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#93C5FD]">
                  <ClipboardCheck className="h-4 w-4 text-[#60A5FA]" />
                  Pending Work ({draft.pendingWork.length})
                </h3>
                <button
                  type="button"
                  onClick={addPendingItem}
                  className="flex min-h-[38px] items-center gap-1 rounded-lg border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-2.5 text-xs font-bold text-[#BFDBFE] hover:bg-[#2F6BFF]/15"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Task
                </button>
              </div>
              <div className="space-y-2.5">
                {draft.pendingWork.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#151515] p-2.5"
                  >
                    <select
                      value={item.priority}
                      onChange={(e) =>
                        updatePendingItem(item.id, {
                          priority: e.target.value as PendingPriority,
                        })
                      }
                      className="min-h-[40px] rounded-lg border border-white/[0.1] bg-[#121216] px-2 text-xs font-bold text-[#93C5FD]"
                    >
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                    <input
                      type="text"
                      value={item.task}
                      onChange={(e) =>
                        updatePendingItem(item.id, { task: e.target.value })
                      }
                      className="min-h-[40px] flex-1 rounded-lg border border-white/[0.1] bg-[#121216] px-2.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => removePendingItem(item.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] text-[#8C8C8C] hover:border-[#5A4CF5]/45 hover:text-[#A78BFA]"
                      aria-label="Remove pending task"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Completed Tasks */}
            <div className="rounded-xl border border-[#38BDF8]/40 bg-[#131A22] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#7DD3FC]">
                  <CheckCircle2 className="h-4 w-4 text-[#38BDF8]" />
                  Completed Tasks ({draft.completedTasks.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      completedTasks: [
                        ...draft.completedTasks,
                        "Completed shift item",
                      ],
                    })
                  }
                  className="flex min-h-[38px] items-center gap-1 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 text-xs font-bold text-[#BAE6FD] hover:bg-[#38BDF8]/15"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="space-y-2.5">
                {draft.completedTasks.map((task, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={task}
                      onChange={(e) => {
                        const next = [...draft.completedTasks];
                        next[idx] = e.target.value;
                        setDraft({ ...draft, completedTasks: next });
                      }}
                      className="min-h-[40px] flex-1 rounded-lg border border-white/[0.1] bg-[#121216] px-3 text-xs text-[#E0F2FE]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          completedTasks: draft.completedTasks.filter(
                            (_, i) => i !== idx
                          ),
                        })
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] text-[#8C8C8C] hover:border-[#5A4CF5]/45 hover:text-[#A78BFA]"
                      aria-label="Remove completed item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-white/[0.07] pt-4">
            <button
              type="button"
              onClick={handlePublish}
              disabled={isPublishing}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] px-8 py-3 text-base font-extrabold text-white shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50 sm:w-auto"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Publishing to Shift Log...
                </>
              ) : (
                <>
                  <Send className="h-5 w-5" />
                  Publish Shift Handover
                </>
              )}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
