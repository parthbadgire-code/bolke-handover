"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  AppLanguage,
  EngineStatus,
  FacilityDepartment,
  HandoverRecord,
  MaintenanceStatus,
  PendingPriority,
  PublicSettingsSummary,
  ShiftType,
} from "@/types/handover";
import { PrimaryTab, TopNavHeader } from "@/components/TopNavHeader";
import { RecordHandoverTab } from "@/components/RecordHandoverTab";
import { ShiftDashboardTab } from "@/components/ShiftDashboardTab";
import { AskAiTab } from "@/components/AskAiTab";
import { SettingsModal } from "@/components/SettingsModal";

const DEFAULT_ENGINE_STATUS: EngineStatus = {
  mode: "local-parser",
  provider: "local-nlp",
  label: "Engine: Local Smart Parser (No-Key Mode)",
  hasApiKey: false,
  hasServerStt: false,
  hasWisprKey: false,
  sttLabel: "Wispr Desktop (Fn) / Browser STT",
};

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<PrimaryTab>("record");
  const [department, setDepartment] = useState<FacilityDepartment>(
    "Factory Floor (Plant A)"
  );
  const [shift, setShift] = useState<ShiftType>("Morning (06:00–14:00)");
  const [language, setLanguage] = useState<AppLanguage>("hinglish");

  const [handovers, setHandovers] = useState<HandoverRecord[]>([]);
  const [engineStatus, setEngineStatus] = useState<EngineStatus>(
    DEFAULT_ENGINE_STATUS
  );
  const [operatorName, setOperatorName] = useState("Shift Supervisor");
  const [customDepartments, setCustomDepartments] = useState<string[]>([]);
  const [customDictionary, setCustomDictionary] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadInitialData = useCallback(async () => {
    try {
      const [hoRes, setRes] = await Promise.all([
        fetch("/api/handovers", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (hoRes.ok) {
        const data = await hoRes.json();
        if (Array.isArray(data.handovers)) {
          setHandovers(data.handovers);
        }
        if (data.engineStatus) {
          setEngineStatus(data.engineStatus);
        }
      }
      if (setRes.ok) {
        const sData = await setRes.json();
        if (sData.settings) {
          const s = sData.settings as PublicSettingsSummary;
          setOperatorName(s.operatorName || "Shift Supervisor");
          setCustomDepartments(s.customDepartments || []);
          setCustomDictionary(s.customDictionary || []);
        }
        if (sData.engineStatus) {
          setEngineStatus(sData.engineStatus);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const criticalAlertCount = useMemo(() => {
    let count = 0;
    for (const h of handovers) {
      count += h.safetyWarnings.filter(
        (w) => w.severity === "CRITICAL" && !w.acknowledged
      ).length;
      count += h.equipmentIssues.filter(
        (e) => e.maintenanceStatus === "UNINSPECTED"
      ).length;
    }
    return count;
  }, [handovers]);

  const handlePatchItem = async (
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
  ) => {
    const res = await fetch(`/api/handovers/${handoverId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.handover) {
      setHandovers((prev) =>
        prev.map((item) => (item.id === handoverId ? data.handover : item))
      );
    }
  };

  const handleDeleteHandover = async (handoverId: string) => {
    const res = await fetch(`/api/handovers/${handoverId}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setHandovers((prev) => prev.filter((item) => item.id !== handoverId));
  };

  const handleResetDemoData = async () => {
    const res = await fetch("/api/handovers/reset", { method: "POST" });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.handovers)) {
      setHandovers(data.handovers);
    }
  };

  const handleClearSampleData = async () => {
    const res = await fetch("/api/handovers/clear", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "seed-only" }),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.handovers)) {
      setHandovers(data.handovers);
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] pb-24 md:pb-10">
      <TopNavHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        department={department}
        onDepartmentChange={setDepartment}
        customDepartments={customDepartments}
        shift={shift}
        onShiftChange={setShift}
        language={language}
        onLanguageChange={setLanguage}
        engineStatus={engineStatus}
        criticalAlertCount={criticalAlertCount}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-7">
        {loading ? (
          <div className="glass-card flex min-h-[260px] flex-col items-center justify-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
            <p className="text-sm font-semibold text-slate-300">
              Loading shift handover logs...
            </p>
          </div>
        ) : (
          <>
            {activeTab === "record" && (
              <RecordHandoverTab
                department={department}
                shift={shift}
                language={language}
                defaultOperatorName={operatorName}
                hasServerStt={engineStatus.hasServerStt}
                hasWisprKey={engineStatus.hasWisprKey}
                handovers={handovers}
                customDictionary={customDictionary}
                onUpdateCustomDictionary={async (nextTerms) => {
                  setCustomDictionary(nextTerms);
                  await fetch("/api/settings", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ customDictionary: nextTerms }),
                  });
                }}
                onSelectPresetContext={(dept, sh, lang) => {
                  setDepartment(dept);
                  setShift(sh);
                  setLanguage(lang);
                }}
                onHandoverPublished={(newRecord) => {
                  setHandovers((prev) => [newRecord, ...prev]);
                  setActiveTab("dashboard");
                }}
              />
            )}

            {activeTab === "dashboard" && (
              <ShiftDashboardTab
                handovers={handovers}
                language={language}
                operatorName={operatorName}
                customDepartments={customDepartments}
                onPatchItem={handlePatchItem}
                onDeleteHandover={handleDeleteHandover}
                onClearSampleData={handleClearSampleData}
              />
            )}

            {activeTab === "ask" && (
              <AskAiTab department={department} language={language} />
            )}
          </>
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        engineStatus={engineStatus}
        language={language}
        onSettingsUpdated={(nextEngine, nextSettings) => {
          setEngineStatus(nextEngine);
          setOperatorName(nextSettings.operatorName || "Shift Supervisor");
          setCustomDepartments(nextSettings.customDepartments || []);
          setCustomDictionary(nextSettings.customDictionary || []);
        }}
        onResetDemoData={handleResetDemoData}
        onClearSampleData={handleClearSampleData}
      />
    </div>
  );
}
