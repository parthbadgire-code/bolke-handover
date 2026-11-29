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
import { GlassIrisShell, IrisTab } from "@/components/GlassIrisShell";
import { GlassIrisHub } from "@/components/GlassIrisHub";
import { RecordHandoverTab } from "@/components/RecordHandoverTab";
import { ShiftDashboardTab } from "@/components/ShiftDashboardTab";
import { SettingsModal } from "@/components/SettingsModal";
import BolkeAuthScreen, { AuthUser } from "@/components/AuthScreen";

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
  const [activeTab, setActiveTab] = useState<IrisTab>("chat");
  const [tabHistory, setTabHistory] = useState<IrisTab[]>(["chat"]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");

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
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const navigateTab = (next: IrisTab) => {
    if (next === activeTab) return;
    const sliced = tabHistory.slice(0, historyIdx + 1);
    const updated = [...sliced, next];
    setTabHistory(updated);
    setHistoryIdx(updated.length - 1);
    setActiveTab(next);
  };

  const handleBack = () => {
    if (historyIdx > 0) {
      const nextIdx = historyIdx - 1;
      setHistoryIdx(nextIdx);
      setActiveTab(tabHistory[nextIdx]);
    }
  };

  const handleForward = () => {
    if (historyIdx < tabHistory.length - 1) {
      const nextIdx = historyIdx + 1;
      setHistoryIdx(nextIdx);
      setActiveTab(tabHistory[nextIdx]);
    }
  };

  const loadInitialData = useCallback(async () => {
    try {
      const [meRes, hoRes, setRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/handovers", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setAuthUser(meData.user || null);
        if (meData.user?.name) {
          const display = meData.user.role
            ? `${meData.user.name} (${meData.user.role})`
            : meData.user.name;
          setOperatorName(display);
        }
        if (meData.user?.department) {
          setDepartment(meData.user.department as FacilityDepartment);
        }
      }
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

  const alertCount = useMemo(() => {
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

  const runningCount = useMemo(() => {
    let items = 0;
    for (const h of handovers) {
      items += h.pendingWork.filter((p) => p.status !== "COMPLETED").length;
      items += h.equipmentIssues.filter(
        (e) => e.maintenanceStatus !== "RESOLVED"
      ).length;
    }
    return items || handovers.length;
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

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setAuthUser(null);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0E0E0E] text-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#2F6BFF]" />
        <p className="text-sm font-medium text-[#8C8C8C]">
          Loading Bolke Handover...
        </p>
      </div>
    );
  }

  if (!authUser) {
    return (
      <BolkeAuthScreen
        initialMode="signup"
        onAuthenticated={(user) => {
          setAuthUser(user);
          const display = user.role ? `${user.name} (${user.role})` : user.name;
          setOperatorName(display);
          if (user.department) {
            setDepartment(user.department as FacilityDepartment);
          }
          loadInitialData();
        }}
      />
    );
  }

  const firstName =
    authUser.firstName || authUser.name.split(/\s+/)[0] || "Supervisor";

  return (
    <>
      <GlassIrisShell
        activeTab={activeTab}
        onTabChange={navigateTab}
        onBack={handleBack}
        onForward={handleForward}
        canGoBack={historyIdx > 0}
        canGoForward={historyIdx < tabHistory.length - 1}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        department={department}
        onDepartmentChange={setDepartment}
        customDepartments={customDepartments}
        shift={shift}
        onShiftChange={setShift}
        language={language}
        onLanguageChange={setLanguage}
        engineStatus={engineStatus}
        alertCount={alertCount}
        runningCount={runningCount}
        authUser={authUser}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={handleLogout}
      >
        {activeTab === "chat" && (
          <GlassIrisHub
            firstName={firstName}
            operatorName={operatorName}
            department={department}
            shift={shift}
            language={language}
            handovers={handovers}
            hasServerStt={engineStatus.hasServerStt}
            hasWisprKey={engineStatus.hasWisprKey}
            onHandoverPublished={(newRecord) => {
              setHandovers((prev) => [newRecord, ...prev]);
              navigateTab("overview");
            }}
            onOpenOverview={() => navigateTab("overview")}
            onOpenRecordStudio={() => navigateTab("record")}
          />
        )}

        {activeTab === "overview" && (
          <ShiftDashboardTab
            handovers={handovers}
            language={language}
            operatorName={operatorName}
            customDepartments={customDepartments}
            externalSearchQuery={searchQuery}
            onPatchItem={handlePatchItem}
            onDeleteHandover={handleDeleteHandover}
            onClearSampleData={handleClearSampleData}
          />
        )}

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
              navigateTab("overview");
            }}
          />
        )}
      </GlassIrisShell>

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
    </>
  );
}
