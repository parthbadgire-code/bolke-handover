"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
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
  localizeDepartment,
  localizeShift,
} from "@/lib/presets-and-i18n";

interface ShiftDashboardTabProps {
  handovers: HandoverRecord[];
  language: AppLanguage;
  operatorName: string;
  customDepartments?: string[];
  externalSearchQuery?: string;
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
  externalSearchQuery = "",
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

  useEffect(() => {
    setSearchQuery(externalSearchQuery);
  }, [externalSearchQuery]);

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

    const currentLabels = UI_LABELS[language] || UI_LABELS.en;
    for (const h of handovers) {
      const view = h.translations[language] || h.translations.en;
      const deptLoc = localizeDepartment(h.department, language);
      const shiftLoc = localizeShift(h.shift, language);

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
            department: deptLoc,
            shift: shiftLoc,
            headline: `${teq?.equipment || eq.equipment} — ${teq?.issue || eq.issue}`,
            statusText: currentLabels.notYetInspected,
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
              department: deptLoc,
              shift: shiftLoc,
              headline: tw?.title || w.title,
              statusText: currentLabels.unackAlert,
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
                (e) => `${e.equipment} (${e.maintenanceStatus}): ${e.issue}`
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#151515] px-4 py-3 text-xs">
          <span className="text-[#8C8C8C]">
            Showing initial sample shift logs alongside your real records. Ready for real operations?
          </span>
          <button
            type="button"
            onClick={onClearSampleData}
            className="min-h-[38px] rounded-xl border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-3 font-semibold text-[#60A5FA] hover:bg-[#2F6BFF]/25"
          >
            Clear Sample Data &amp; Start Fresh
          </button>
        </div>
      )}

      {/* Priority Safety Alert Banner (Violet-Indigo Glass) */}
      {criticalBanners.length > 0 && (
        <section
          className="rounded-2xl border border-[#5A4CF5]/60 bg-gradient-to-r from-[#1A1635]/95 via-[#171726]/95 to-[#151515] p-4 shadow-[0_16px_50px_rgba(90,76,245,0.2)] sm:p-5"
          role="alert"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F6BFF] to-[#5A4CF5] text-white">
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-white sm:text-base">
                  {labels.activeAlertsTitle} ({criticalBanners.length})
                </h2>
                <p className="text-xs text-[#A5B4FC]">
                  {labels.activeAlertsSub}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {criticalBanners.map((b) => (
                <div
                  key={b.key}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#5A4CF5]/35 bg-[#121218]/90 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] px-2 py-0.5 font-semibold text-white">
                        PRIORITY
                      </span>
                      <span className="font-medium text-[#C4B5FD]">
                        {b.department} • {b.shift}
                      </span>
                      <span className="rounded border border-[#5A4CF5]/40 bg-[#5A4CF5]/15 px-2 py-0.5 font-semibold text-[#C4B5FD]">
                        {b.statusText}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white">
                      {b.headline}
                    </p>
                    <p className="text-xs font-medium text-[#93C5FD]">
                      {labels.safetyInstruction}: {b.instruction}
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
                      className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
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
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E6E]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={labels.searchPlaceholder}
                className="min-h-[46px] w-full rounded-xl border border-white/[0.08] bg-[#1D1D1D] pl-10 pr-3 text-sm text-white placeholder-[#6E6E6E] outline-none focus:border-[#2F6BFF]"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="min-h-[46px] rounded-xl border border-white/[0.08] bg-[#1D1D1D] px-3 text-sm text-white outline-none focus:border-[#2F6BFF]"
              aria-label="Filter by Department"
            >
              <option value="ALL">{labels.allDepartments}</option>
              {allDepartments.map((d) => (
                <option key={d} value={d}>
                  {localizeDepartment(d, language)}
                </option>
              ))}
            </select>

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className="min-h-[46px] rounded-xl border border-white/[0.08] bg-[#1D1D1D] px-3 text-sm text-white outline-none focus:border-[#2F6BFF]"
              aria-label="Filter by Shift"
            >
              <option value="ALL">{labels.allShifts}</option>
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {localizeShift(s, language)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setUnresolvedOnly((v) => !v)}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${
                unresolvedOnly
                  ? "border-[#5A4CF5] bg-[#5A4CF5]/20 text-white"
                  : "border-white/[0.08] bg-[#1D1D1D] text-[#8C8C8C] hover:text-white"
              }`}
            >
              <Filter className="h-4 w-4" />
              {labels.unresolvedOnly}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredHandovers.length === 0}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[#1D1D1D] px-4 text-xs font-semibold text-white/90 hover:border-[#2F6BFF]/50 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {labels.exportCsv}
            </button>

            <button
              type="button"
              onClick={handleListenAllFiltered}
              disabled={filteredHandovers.length === 0}
              className={`flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition ${
                speakingId === "ALL_BRIEFING"
                  ? "bg-[#5A4CF5]"
                  : "bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] hover:brightness-110 disabled:opacity-50"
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
          <p className="text-base font-semibold text-white">
            {labels.noHandoversYet}
          </p>
          <p className="mt-1 text-xs text-[#8C8C8C]">
            {labels.noHandoversSub}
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
                <div className="flex flex-col justify-between gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-2.5 py-1 text-xs font-semibold text-[#93C5FD]">
                        {localizeDepartment(h.department, language)}
                      </span>
                      <span className="rounded-lg border border-white/[0.08] bg-[#1D1D1D] px-2.5 py-1 text-xs font-medium text-white/90">
                        {localizeShift(h.shift, language)}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-[#8C8C8C]">
                        <Clock className="h-3.5 w-3.5" />
                        {createdFormatted}
                      </span>
                      {h.isSeed && (
                        <span className="rounded border border-white/[0.08] bg-[#1D1D1D] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#6E6E6E]">
                          Sample
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-[#8C8C8C]">
                      {labels.outgoingLead}:{" "}
                      <span className="font-medium text-white">
                        {h.outgoingWorkerName}
                      </span>{" "}
                      •{" "}
                      <span className="text-[#6E6E6E]">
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
                      className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                        isSpeakingThis
                          ? "border-[#5A4CF5] bg-[#5A4CF5]/25 text-white"
                          : "border-[#2F6BFF]/40 bg-[#2F6BFF]/10 text-[#93C5FD] hover:bg-[#2F6BFF]/20"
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
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1D1D1D] text-[#8C8C8C] transition hover:border-[#5A4CF5]/60 hover:text-white"
                      title="Delete this shift log"
                      aria-label="Delete shift log"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Original Recorded Audio Player */}
                {h.audioUrl && (
                  <div className="mt-4 rounded-xl border border-[#2F6BFF]/30 bg-[#181A24] p-3">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#93C5FD]">
                      <FileAudio className="h-4 w-4" />
                      {labels.originalVoiceNote}{" "}
                      {h.audioDurationSec ? `(${h.audioDurationSec}s)` : ""}
                    </div>
                    <audio controls src={h.audioUrl} className="h-10 w-full" />
                  </div>
                )}

                {/* Multilingual Summary */}
                <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#1B1B1E] p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#60A5FA]">
                    {labels.summary}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/95">
                    {view.summary}
                  </p>
                </div>

                {/* 4 Structured Sections */}
                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {/* Safety Warnings */}
                  {h.safetyWarnings.length > 0 && (
                    <div className="space-y-2.5 rounded-xl border border-[#5A4CF5]/35 bg-[#181626] p-4">
                      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
                        <ShieldAlert className="h-4 w-4 text-[#5A4CF5]" />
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
                                ? "border-[#38BDF8]/40 bg-[#141D26]"
                                : isCrit
                                  ? "border-[#5A4CF5]/60 bg-[#121218]"
                                  : "border-[#435BF8]/45 bg-[#121218]"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                  w.acknowledged
                                    ? "bg-[#38BDF8]/20 text-[#7DD3FC]"
                                    : isCrit
                                      ? "bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] text-white"
                                      : "bg-[#435BF8]/30 text-[#A5B4FC]"
                                }`}
                              >
                                {w.acknowledged ? "ACKNOWLEDGED" : w.severity}
                              </span>
                              {w.auditNote && (
                                <span className="text-[11px] font-medium text-[#7DD3FC]">
                                  {w.auditNote}
                                </span>
                              )}
                            </div>
                            <p className="mt-2 text-sm font-semibold text-white">
                              {tw?.title || w.title}
                            </p>
                            <p className="mt-1 text-xs text-[#8C8C8C]">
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
                                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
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
                    <div className="space-y-2.5 rounded-xl border border-[#2F6BFF]/35 bg-[#151824] p-4">
                      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                        <Wrench className="h-4 w-4 text-[#2F6BFF]" />
                        {labels.equipmentIssues}
                      </h3>
                      {h.equipmentIssues.map((eq) => {
                        const teq = view.equipmentIssues[eq.id];
                        const statusColor =
                          eq.maintenanceStatus === "RESOLVED"
                            ? "border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC]"
                            : eq.maintenanceStatus === "UNINSPECTED"
                              ? "border-[#5A4CF5]/60 bg-[#5A4CF5]/20 text-[#C4B5FD]"
                              : "border-[#2F6BFF]/50 bg-[#2F6BFF]/20 text-[#93C5FD]";

                        return (
                          <div
                            key={eq.id}
                            className="rounded-xl border border-white/[0.06] bg-[#121318] p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-white">
                                {teq?.equipment || eq.equipment}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${statusColor}`}
                              >
                                {eq.maintenanceStatus}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs text-[#8C8C8C]">
                              {teq?.issue || eq.issue}
                            </p>
                            <p className="mt-1.5 rounded-lg border border-[#2F6BFF]/30 bg-[#2F6BFF]/10 px-2.5 py-1.5 text-xs font-medium text-[#BFDBFE]">
                              {teq?.safetyInstruction || eq.safetyInstruction}
                            </p>
                            {eq.auditNote && (
                              <p className="mt-2 text-[11px] font-medium text-[#7DD3FC]">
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
                                    className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[#435BF8]/50 bg-[#435BF8]/15 px-3 text-xs font-semibold text-[#A5B4FC] hover:bg-[#435BF8]/25"
                                  >
                                    {labels.markInRepair}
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
                                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#38BDF8]/20 px-3 text-xs font-semibold text-[#7DD3FC] ring-1 ring-[#38BDF8]/50 hover:bg-[#38BDF8]/30"
                                >
                                  {labels.markResolved}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Pending Work + Add Follow-up Task */}
                  <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#18181B] p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                      {labels.pendingWork}
                    </h3>
                    {h.pendingWork.length === 0 ? (
                      <p className="text-xs text-[#6E6E6E]">
                        {labels.noPendingTasks}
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
                                ? "border-[#38BDF8]/35 bg-[#131C24]"
                                : "border-white/[0.07] bg-[#121215]"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                    task.priority === "HIGH"
                                      ? "bg-[#5A4CF5]/25 text-[#C4B5FD]"
                                      : task.priority === "MEDIUM"
                                        ? "bg-[#2F6BFF]/25 text-[#93C5FD]"
                                        : "bg-[#26262C] text-[#8C8C8C]"
                                  }`}
                                >
                                  {task.priority}
                                </span>
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                    isDone
                                      ? "bg-[#38BDF8]/20 text-[#7DD3FC]"
                                      : isInProg
                                        ? "bg-[#2F6BFF]/20 text-[#93C5FD]"
                                        : "bg-[#1D1D22] text-[#8C8C8C]"
                                  }`}
                                >
                                  {task.status}
                                </span>
                              </div>
                              {task.auditNote && (
                                <span className="text-[11px] font-medium text-[#7DD3FC]">
                                  {task.auditNote}
                                </span>
                              )}
                            </div>

                            <p
                              className={`mt-2 text-sm font-medium ${
                                isDone
                                    ? "text-[#93C5FD] line-through opacity-75"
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
                                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#2F6BFF]/45 bg-[#2F6BFF]/15 px-3 text-xs font-semibold text-[#93C5FD] hover:bg-[#2F6BFF]/25"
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
                                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] px-3 text-xs font-semibold text-white hover:brightness-110"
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
                        className="min-h-[42px] rounded-lg border border-white/[0.08] bg-[#121215] px-2 text-xs font-semibold text-[#93C5FD]"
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
                        placeholder={labels.addFollowUpTask}
                        className="min-h-[42px] flex-1 rounded-lg border border-white/[0.08] bg-[#121215] px-3 text-xs text-white placeholder-[#6E6E6E] outline-none focus:border-[#2F6BFF]"
                      />
                      <button
                        type="submit"
                        className="flex min-h-[42px] items-center gap-1 rounded-lg border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-3 text-xs font-semibold text-[#93C5FD] hover:bg-[#2F6BFF]/25"
                      >
                        <Plus className="h-3.5 w-3.5" /> {labels.addBtn}
                      </button>
                    </form>
                  </div>

                  {/* Completed Tasks & Shift Notes */}
                  <div className="space-y-4">
                    <div className="space-y-2.5 rounded-xl border border-[#38BDF8]/30 bg-[#131A22] p-4">
                      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
                        <CheckCircle2 className="h-4 w-4 text-[#38BDF8]" />
                        {labels.completedTasks}
                      </h3>
                      {view.completedTasks.length === 0 ? (
                        <p className="text-xs text-[#6E6E6E]">
                          {labels.noCompletedTasks}
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {view.completedTasks.map((ct, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 rounded-xl border border-[#38BDF8]/20 bg-[#12161E] px-3 py-2.5 text-sm text-[#E0F2FE]"
                            >
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                              <span>{ct}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Incoming Shift Notes */}
                    <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#18181B] p-4">
                      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                        <MessageSquarePlus className="h-4 w-4 text-[#2F6BFF]" />
                        {labels.shiftNotesTitle}
                      </h3>
                      {h.shiftNotes && h.shiftNotes.length > 0 && (
                        <div className="space-y-1.5">
                          {h.shiftNotes.map((note) => (
                            <div
                              key={note.id}
                              className="rounded-lg border border-white/[0.07] bg-[#121215] px-3 py-2 text-xs"
                            >
                              <span className="font-semibold text-[#60A5FA]">
                                {note.author}:
                              </span>{" "}
                              <span className="text-white/90">{note.text}</span>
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
                          placeholder={labels.addNotePlaceholder}
                          className="min-h-[42px] flex-1 rounded-lg border border-white/[0.08] bg-[#121215] px-3 text-xs text-white placeholder-[#6E6E6E] outline-none focus:border-[#2F6BFF]"
                        />
                        <button
                          type="submit"
                          className="flex min-h-[42px] items-center gap-1 rounded-lg border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-3 text-xs font-semibold text-[#93C5FD] hover:bg-[#2F6BFF]/25"
                        >
                          <Plus className="h-3.5 w-3.5" /> {labels.noteBtn}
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
