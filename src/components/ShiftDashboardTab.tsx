"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileAudio,
  Filter,
  MessageSquarePlus,
  Play,
  Plus,
  Search,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
  Wrench,
} from "lucide-react";
import {
  AppLanguage,
  HandoverRecord,
  MaintenanceStatus,
  PendingPriority,
} from "@/types/handover";
import {
  DEPARTMENTS,
  SHIFTS,
  UI_LABELS,
  buildSpeechBriefingText,
  getSpeechLocale,
} from "@/lib/presets-and-i18n";

interface ShiftDashboardTabProps {
  handovers: HandoverRecord[];
  language: AppLanguage;
  operatorName: string;
  customDepartments?: string[];
  onPatchItem: (
    handoverId: string,
    payload: {
      actionType:
        | "acknowledge_warning"
        | "start_task"
        | "complete_task"
        | "update_equipment_status"
        | "add_task"
        | "add_note";
      itemId?: string;
      maintenanceStatus?: MaintenanceStatus;
      actor?: string;
      task?: string;
      priority?: PendingPriority;
      text?: string;
    }
  ) => Promise<void>;
  onDeleteHandover: (handoverId: string) => Promise<void>;
  onClearSampleData: () => Promise<void>;
}

export function ShiftDashboardTab({
  handovers,
  language,
  operatorName,
  customDepartments = [],
  onPatchItem,
  onDeleteHandover,
  onClearSampleData,
}: ShiftDashboardTabProps) {
  const [deptFilter, setDeptFilter] = useState<string>("ALL");
  const [shiftFilter, setShiftFilter] = useState<string>("ALL");
  const [unresolvedOnly, setUnresolvedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [newTaskText, setNewTaskText] = useState<Record<string, string>>({});
  const [newTaskPriority, setNewTaskPriority] = useState<
    Record<string, PendingPriority>
  >({});
  const [newNoteText, setNewNoteText] = useState<Record<string, string>>({});

  const labels = UI_LABELS[language] || UI_LABELS.en;
  const allDepartments = Array.from(
    new Set([
      ...DEPARTMENTS,
      ...customDepartments,
      ...handovers.map((h) => h.department),
    ])
  );
  const hasSeedRecords = handovers.some((h) => h.isSeed);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const speakText = (id: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    if (speakingId === id) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getSpeechLocale(language);
    utterance.rate = 0.96;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const criticalBanners = useMemo(() => {
    const items: Array<{
      key: string;
      handoverId: string;
      department: string;
      shift: string;
      headline: string;
      statusText: string;
      instruction: string;
      warningId?: string;
    }> = [];

    for (const h of handovers) {
      const view = h.translations[language] || h.translations.en;

      for (const eq of h.equipmentIssues) {
        if (eq.maintenanceStatus === "UNINSPECTED") {
          const teq = view.equipmentIssues[eq.id];
          const matchingWarn = h.safetyWarnings.find(
            (w) =>
              !w.acknowledged &&
              w.title
                .toLowerCase()
                .includes(eq.equipment.toLowerCase().split(" ")[0])
          );
          items.push({
            key: `${h.id}-${eq.id}`,
            handoverId: h.id,
            department: h.department,
            shift: h.shift,
            headline: `${teq?.equipment || eq.equipment} — ${teq?.issue || eq.issue}`,
            statusText: "Maintenance: NOT YET INSPECTED",
            instruction: teq?.safetyInstruction || eq.safetyInstruction,
            warningId: matchingWarn?.id,
          });
        }
      }

      for (const w of h.safetyWarnings) {
        if (w.severity === "CRITICAL" && !w.acknowledged) {
          const alreadyListed = items.some(
            (it) => it.handoverId === h.id && it.warningId === w.id
          );
          if (!alreadyListed) {
            const tw = view.safetyWarnings[w.id];
            items.push({
              key: `${h.id}-${w.id}`,
              handoverId: h.id,
              department: h.department,
              shift: h.shift,
              headline: tw?.title || w.title,
              statusText: "CRITICAL SAFETY ALERT (UNACKNOWLEDGED)",
              instruction: tw?.actionRequired || w.actionRequired,
              warningId: w.id,
            });
          }
        }
      }
    }
    return items;
  }, [handovers, language]);

  const filteredHandovers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return handovers.filter((h) => {
      if (deptFilter !== "ALL" && h.department !== deptFilter) return false;
      if (shiftFilter !== "ALL" && h.shift !== shiftFilter) return false;

      const hasUnresolved =
        h.safetyWarnings.some((w) => !w.acknowledged) ||
        h.equipmentIssues.some((e) => e.maintenanceStatus !== "RESOLVED") ||
        h.pendingWork.some((p) => p.status !== "COMPLETED");

      if (unresolvedOnly && !hasUnresolved) return false;

      if (q) {
        const hay = [
          h.department,
          h.shift,
          h.outgoingWorkerName,
          h.summary,
          h.rawTranscript,
          ...h.completedTasks,
          ...h.pendingWork.map((p) => p.task),
          ...h.equipmentIssues.map(
            (e) => `${e.equipment} ${e.issue} ${e.safetyInstruction}`
          ),
          ...h.safetyWarnings.map((w) => `${w.title} ${w.actionRequired}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [handovers, deptFilter, shiftFilter, unresolvedOnly, searchQuery]);

  const runAction = async (
    key: string,
    handoverId: string,
    payload: Parameters<ShiftDashboardTabProps["onPatchItem"]>[1]
  ) => {
    setBusyKey(key);
    try {
      await onPatchItem(handoverId, payload);
    } finally {
      setBusyKey(null);
    }
  };

  const handleListenAllFiltered = () => {
    if (filteredHandovers.length === 0) return;
    const text = filteredHandovers
      .slice(0, 3)
      .map((h) => buildSpeechBriefingText(h, language))
      .join(" Next handover: ");
    speakText("ALL_BRIEFING", text);
  };

  const handleExportCsv = () => {
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = [
      [
        "ID",
        "Timestamp",
        "Department",
        "Shift",
        "Outgoing Lead",
        "Summary",
        "Pending Tasks",
        "Equipment Issues",
        "Safety Warnings",
      ].join(","),
    ];
    for (const h of filteredHandovers) {
      rows.push(
        [
          escape(h.id),
          escape(h.createdAt),
          escape(h.department),
          escape(h.shift),
          escape(h.outgoingWorkerName),
          escape(h.summary),
          escape(
            h.pendingWork
              .map((p) => `[${p.priority}/${p.status}] ${p.task}`)
              .join(" | ")
          ),
          escape(
            h.equipmentIssues
              .map(
                (e) =>
                  `${e.equipment} (${e.maintenanceStatus}): ${e.issue}`
              )
              .join(" | ")
          ),
          escape(
            h.safetyWarnings
              .map(
                (w) =>
                  `[${w.severity}/${w.acknowledged ? "ACK" : "OPEN"}] ${w.title}`
              )
              .join(" | ")
          ),
        ].join(",")
      );
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bolke-shift-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Sample Data Banner */}
      {hasSeedRecords && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-3 text-xs">
          <span className="text-slate-300">
            Showing initial sample shift logs alongside your real records. Ready for real operations?
          </span>
          <button
            type="button"
            onClick={onClearSampleData}
            className="min-h-[38px] rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 font-bold text-sky-300 hover:bg-sky-500/25"
          >
            Clear Sample Data &amp; Start Fresh
          </button>
        </div>
      )}

      {/* CRITICAL SAFETY ALERT BANNER */}
      {criticalBanners.length > 0 && (
        <section
          className="rounded-2xl border-2 border-red-500/80 bg-gradient-to-r from-red-950/90 via-red-900/50 to-slate-900/90 p-4 shadow-xl shadow-red-950/40 sm:p-5"
          role="alert"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500 text-white">
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-red-200 sm:text-base">
                  Active Critical Safety &amp; Equipment Alerts ({criticalBanners.length})
                </h2>
                <p className="text-xs text-red-200/80">
                  Review and acknowledge hazards before starting machinery or shift tasks
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {criticalBanners.map((b) => (
                <div
                  key={b.key}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-red-500/50 bg-slate-950/80 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded bg-red-600 px-2 py-0.5 font-extrabold text-white">
                        CRITICAL
                      </span>
                      <span className="font-semibold text-red-200">
                        {b.department} • {b.shift}
                      </span>
                      <span className="rounded border border-red-500/40 bg-red-500/15 px-2 py-0.5 font-bold text-red-300">
                        {b.statusText}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white">{b.headline}</p>
                    <p className="text-xs font-medium text-red-200">
                      Safety Instruction: {b.instruction}
                    </p>
                  </div>

                  {b.warningId && (
                    <button
                      type="button"
                      disabled={busyKey === b.key}
                      onClick={() =>
                        runAction(b.key, b.handoverId, {
                          actionType: "acknowledge_warning",
                          itemId: b.warningId!,
                          actor: operatorName || "Incoming Shift",
                        })
                      }
                      className="flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-red-500 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-red-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {labels.ackBtn}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Search, Filter, Export & Global Voice Briefing Bar */}
      <section className="glass-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search equipment, patient, batch..."
                className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-10 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="min-h-[48px] rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-sm text-white outline-none focus:border-sky-400"
              aria-label="Filter by Department"
            >
              <option value="ALL">All Departments</option>
              {allDepartments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className="min-h-[48px] rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-sm text-white outline-none focus:border-sky-400"
              aria-label="Filter by Shift"
            >
              <option value="ALL">All Shifts</option>
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setUnresolvedOnly((v) => !v)}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${
                unresolvedOnly
                  ? "border-amber-500 bg-amber-500/20 text-amber-200"
                  : "border-slate-700 bg-slate-950/80 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <Filter className="h-4 w-4" />
              Unresolved Alerts Only
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredHandovers.length === 0}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 text-xs font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={handleListenAllFiltered}
              disabled={filteredHandovers.length === 0}
              className={`flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold transition ${
                speakingId === "ALL_BRIEFING"
                  ? "bg-red-500 text-white"
                  : "bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-50"
              }`}
            >
              {speakingId === "ALL_BRIEFING" ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  {labels.stopAudioBtn}
                </>
              ) : (
                <>
                  <Volume2 className="h-5 w-5" />
                  {labels.listenBtn}
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Handover Cards */}
      {filteredHandovers.length === 0 ? (
        <div className="glass-card p-10 text-center">
          <p className="text-base font-semibold text-slate-200">
            No shift handovers recorded yet.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Go to Record Handover to capture a real voice or text shift update.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredHandovers.map((h) => {
            const view = h.translations[language] || h.translations.en;
            const isSpeakingThis = speakingId === h.id;
            const createdFormatted = new Date(h.createdAt).toLocaleString(
              "en-IN",
              {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              }
            );

            return (
              <article key={h.id} className="glass-card overflow-hidden p-5 sm:p-6">
                {/* Card Header */}
                <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-300">
                        {h.department}
                      </span>
                      <span className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200">
                        {h.shift}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3.5 w-3.5" />
                        {createdFormatted}
                      </span>
                      {h.isSeed && (
                        <span className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-400">
                          Sample
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                      Outgoing Lead:{" "}
                      <span className="font-semibold text-slate-200">
                        {h.outgoingWorkerName}
                      </span>{" "}
                      •{" "}
                      <span className="text-slate-500">
                        {h.aiProviderUsed || h.aiEngineUsed}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speakText(h.id, buildSpeechBriefingText(h, language))
                      }
                      className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                        isSpeakingThis
                          ? "border-red-500 bg-red-500/20 text-red-200"
                          : "border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                      }`}
                    >
                      {isSpeakingThis ? (
                        <>
                          <Square className="h-4 w-4 fill-current" />
                          {labels.stopAudioBtn}
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-4 w-4" />
                          {labels.listenBtn}
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteHandover(h.id)}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400 transition hover:border-red-500/50 hover:text-red-400"
                      title="Delete this shift log"
                      aria-label="Delete shift log"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Original Recorded Audio Player */}
                {h.audioUrl && (
                  <div className="mt-4 rounded-xl border border-sky-500/30 bg-sky-950/15 p-3">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-sky-300">
                      <FileAudio className="h-4 w-4" />
                      Original Outgoing Voice Note{" "}
                      {h.audioDurationSec ? `(${h.audioDurationSec}s)` : ""}
                    </div>
                    <audio controls src={h.audioUrl} className="h-10 w-full" />
                  </div>
                )}

                {/* Multilingual Summary */}
                <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                    {labels.summary}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                    {view.summary}
                  </p>
                </div>

                {/* 4 Structured Sections */}
                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {/* Safety Warnings */}
                  {h.safetyWarnings.length > 0 && (
                    <div className="space-y-2.5 rounded-xl border border-red-500/35 bg-red-950/15 p-4">
                      <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-red-300">
                        <AlertTriangle className="h-4 w-4 text-red-400" />
                        {labels.safetyWarnings}
                      </h3>
                      {h.safetyWarnings.map((w) => {
                        const tw = view.safetyWarnings[w.id];
                        const isCrit = w.severity === "CRITICAL";
                        return (
                          <div
                            key={w.id}
                            className={`rounded-xl border p-3.5 ${
                              w.acknowledged
                                ? "border-emerald-500/40 bg-emerald-950/20"
                                : isCrit
                                  ? "border-red-500/60 bg-slate-950/80"
                                  : "border-amber-500/50 bg-slate-950/80"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${
                                  w.acknowledged
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : isCrit
                                      ? "bg-red-600 text-white"
                                      : "bg-amber-500 text-slate-950"
                                }`}
                              >
                                {w.acknowledged ? "ACKNOWLEDGED" : w.severity}
                              </span>
                              {w.auditNote && (
                                <span className="text-[11px] font-semibold text-emerald-300">
                                  {w.auditNote}
                                </span>
                              )}
                            </div>
                            <p className="mt-2 text-sm font-bold text-white">
                              {tw?.title || w.title}
                            </p>
                            <p className="mt-1 text-xs text-slate-300">
                              {tw?.actionRequired || w.actionRequired}
                            </p>
                            {!w.acknowledged && (
                              <button
                                type="button"
                                disabled={busyKey === `${h.id}-${w.id}`}
                                onClick={() =>
                                  runAction(`${h.id}-${w.id}`, h.id, {
                                    actionType: "acknowledge_warning",
                                    itemId: w.id,
                                    actor: operatorName || "Incoming Shift",
                                  })
                                }
                                className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-500 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-red-400 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                {labels.ackBtn}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Equipment Issues */}
                  {h.equipmentIssues.length > 0 && (
                    <div className="space-y-2.5 rounded-xl border border-amber-500/35 bg-amber-950/10 p-4">
                      <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                        <Wrench className="h-4 w-4 text-amber-400" />
                        {labels.equipmentIssues}
                      </h3>
                      {h.equipmentIssues.map((eq) => {
                        const teq = view.equipmentIssues[eq.id];
                        const statusColor =
                          eq.maintenanceStatus === "RESOLVED"
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : eq.maintenanceStatus === "UNINSPECTED"
                              ? "border-red-500/50 bg-red-500/20 text-red-300"
                              : "border-amber-500/50 bg-amber-500/20 text-amber-300";

                        return (
                          <div
                            key={eq.id}
                            className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-bold text-white">
                                {teq?.equipment || eq.equipment}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${statusColor}`}
                              >
                                {eq.maintenanceStatus}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs text-slate-300">
                              {teq?.issue || eq.issue}
                            </p>
                            <p className="mt-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200">
                              {teq?.safetyInstruction || eq.safetyInstruction}
                            </p>
                            {eq.auditNote && (
                              <p className="mt-2 text-[11px] font-semibold text-emerald-300">
                                {eq.auditNote}
                              </p>
                            )}
                            {eq.maintenanceStatus !== "RESOLVED" && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {eq.maintenanceStatus !== "IN_REPAIR" && (
                                  <button
                                    type="button"
                                    disabled={busyKey === `${h.id}-${eq.id}-rep`}
                                    onClick={() =>
                                      runAction(`${h.id}-${eq.id}-rep`, h.id, {
                                        actionType: "update_equipment_status",
                                        itemId: eq.id,
                                        maintenanceStatus: "IN_REPAIR",
                                        actor: operatorName || "Maintenance",
                                      })
                                    }
                                    className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                                  >
                                    Mark In Repair
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyKey === `${h.id}-${eq.id}-res`}
                                  onClick={() =>
                                    runAction(`${h.id}-${eq.id}-res`, h.id, {
                                      actionType: "update_equipment_status",
                                      itemId: eq.id,
                                      maintenanceStatus: "RESOLVED",
                                      actor: operatorName || "Maintenance",
                                    })
                                  }
                                  className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-emerald-500/20 px-3 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/50 hover:bg-emerald-500/30"
                                >
                                  Mark Resolved
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Pending Work + Add Follow-up Task */}
                  <div className="space-y-2.5 rounded-xl border border-amber-500/30 bg-slate-950/50 p-4">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      {labels.pendingWork}
                    </h3>
                    {h.pendingWork.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No pending tasks recorded.
                      </p>
                    ) : (
                      h.pendingWork.map((task) => {
                        const tText =
                          view.pendingWork[task.id]?.task || task.task;
                        const isDone = task.status === "COMPLETED";
                        const isInProg = task.status === "IN_PROGRESS";
                        return (
                          <div
                            key={task.id}
                            className={`rounded-xl border p-3.5 ${
                              isDone
                                ? "border-emerald-500/40 bg-emerald-950/20"
                                : "border-slate-800 bg-slate-900/80"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${
                                    task.priority === "HIGH"
                                      ? "bg-red-500/20 text-red-300"
                                      : task.priority === "MEDIUM"
                                        ? "bg-amber-500/20 text-amber-300"
                                        : "bg-slate-700 text-slate-300"
                                  }`}
                                >
                                  {task.priority}
                                </span>
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                    isDone
                                      ? "bg-emerald-500/20 text-emerald-300"
                                      : isInProg
                                        ? "bg-sky-500/20 text-sky-300"
                                        : "bg-amber-500/15 text-amber-200"
                                  }`}
                                >
                                  {task.status}
                                </span>
                              </div>
                              {task.auditNote && (
                                <span className="text-[11px] font-semibold text-emerald-300">
                                  {task.auditNote}
                                </span>
                              )}
                            </div>

                            <p
                              className={`mt-2 text-sm font-medium ${
                                isDone
                                  ? "text-emerald-100 line-through opacity-80"
                                  : "text-white"
                              }`}
                            >
                              {tText}
                            </p>

                            {!isDone && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {!isInProg && (
                                  <button
                                    type="button"
                                    disabled={
                                      busyKey === `${h.id}-${task.id}-start`
                                    }
                                    onClick={() =>
                                      runAction(
                                        `${h.id}-${task.id}-start`,
                                        h.id,
                                        {
                                          actionType: "start_task",
                                          itemId: task.id,
                                          actor: operatorName || "Incoming Shift",
                                        }
                                      )
                                    }
                                    className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                                  >
                                    <Play className="h-3.5 w-3.5" />
                                    {labels.startBtn}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={
                                    busyKey === `${h.id}-${task.id}-done`
                                  }
                                  onClick={() =>
                                    runAction(
                                      `${h.id}-${task.id}-done`,
                                      h.id,
                                      {
                                        actionType: "complete_task",
                                        itemId: task.id,
                                        actor: operatorName || "Incoming Shift",
                                      }
                                    )
                                  }
                                  className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                                >
                                  <CheckCircle2 className="h-4 w-4" />
                                  {labels.completeBtn}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}

                    {/* Add Follow-up Task */}
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const val = (newTaskText[h.id] || "").trim();
                        if (!val) return;
                        await runAction(`${h.id}-addtask`, h.id, {
                          actionType: "add_task",
                          task: val,
                          priority: newTaskPriority[h.id] || "MEDIUM",
                          actor: operatorName || "Incoming Shift",
                        });
                        setNewTaskText((prev) => ({ ...prev, [h.id]: "" }));
                      }}
                      className="flex flex-wrap gap-2 pt-2"
                    >
                      <select
                        value={newTaskPriority[h.id] || "MEDIUM"}
                        onChange={(e) =>
                          setNewTaskPriority((prev) => ({
                            ...prev,
                            [h.id]: e.target.value as PendingPriority,
                          }))
                        }
                        className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs font-bold text-amber-300"
                      >
                        <option value="HIGH">HIGH</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="LOW">LOW</option>
                      </select>
                      <input
                        type="text"
                        value={newTaskText[h.id] || ""}
                        onChange={(e) =>
                          setNewTaskText((prev) => ({
                            ...prev,
                            [h.id]: e.target.value,
                          }))
                        }
                        placeholder="Add follow-up task..."
                        className="min-h-[42px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                      />
                      <button
                        type="submit"
                        className="flex min-h-[42px] items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    </form>
                  </div>

                  {/* Completed Tasks & Shift Notes */}
                  <div className="space-y-4">
                    <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-4">
                      <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        {labels.completedTasks}
                      </h3>
                      {view.completedTasks.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          No completed items listed.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {view.completedTasks.map((ct, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 rounded-xl border border-emerald-500/20 bg-slate-950/60 px-3 py-2.5 text-sm text-emerald-100"
                            >
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                              <span>{ct}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Incoming Shift Notes */}
                    <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                      <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-300">
                        <MessageSquarePlus className="h-4 w-4 text-sky-400" />
                        Shift Notes &amp; Audit Comments
                      </h3>
                      {h.shiftNotes && h.shiftNotes.length > 0 && (
                        <div className="space-y-1.5">
                          {h.shiftNotes.map((note) => (
                            <div
                              key={note.id}
                              className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs"
                            >
                              <span className="font-bold text-sky-300">
                                {note.author}:
                              </span>{" "}
                              <span className="text-slate-200">{note.text}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const val = (newNoteText[h.id] || "").trim();
                          if (!val) return;
                          await runAction(`${h.id}-addnote`, h.id, {
                            actionType: "add_note",
                            text: val,
                            actor: operatorName || "Incoming Shift",
                          });
                          setNewNoteText((prev) => ({ ...prev, [h.id]: "" }));
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={newNoteText[h.id] || ""}
                          onChange={(e) =>
                            setNewNoteText((prev) => ({
                              ...prev,
                              [h.id]: e.target.value,
                            }))
                          }
                          placeholder="Add verification note..."
                          className="min-h-[42px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                        />
                        <button
                          type="submit"
                          className="flex min-h-[42px] items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                        >
                          <Plus className="h-3.5 w-3.5" /> Note
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
