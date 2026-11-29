"use client";

import React from "react";
import {
  ClipboardList,
  Cpu,
  LogOut,
  MessageSquareText,
  Mic,
  Settings,
  ShieldAlert,
  User,
} from "lucide-react";
import {
  AppLanguage,
  EngineStatus,
  FacilityDepartment,
  ShiftType,
} from "@/types/handover";
import { DEPARTMENTS, LANGUAGES, SHIFTS } from "@/lib/presets-and-i18n";

export type PrimaryTab = "record" | "dashboard" | "ask";

interface TopNavHeaderProps {
  activeTab: PrimaryTab;
  onTabChange: (tab: PrimaryTab) => void;
  department: FacilityDepartment;
  onDepartmentChange: (dept: FacilityDepartment) => void;
  customDepartments?: string[];
  shift: ShiftType;
  onShiftChange: (shift: ShiftType) => void;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  engineStatus: EngineStatus;
  criticalAlertCount: number;
  onOpenSettings: () => void;
  authUser?: { name: string; email: string } | null;
  onLogout?: () => void;
}

export function TopNavHeader({
  activeTab,
  onTabChange,
  department,
  onDepartmentChange,
  customDepartments = [],
  shift,
  onShiftChange,
  language,
  onLanguageChange,
  engineStatus,
  criticalAlertCount,
  onOpenSettings,
  authUser,
  onLogout,
}: TopNavHeaderProps) {
  const allDepartments = Array.from(
    new Set([...DEPARTMENTS, ...customDepartments])
  );

  const tabs: Array<{
    id: PrimaryTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: "record",
      label: "Record Handover",
      shortLabel: "Record",
      icon: <Mic className="h-4 w-4" />,
    },
    {
      id: "dashboard",
      label: "Shift Dashboard",
      shortLabel: "Dashboard",
      icon: <ClipboardList className="h-4 w-4" />,
      badge: criticalAlertCount > 0 ? criticalAlertCount : undefined,
    },
    {
      id: "ask",
      label: "Ask AI",
      shortLabel: "Ask AI",
      icon: <MessageSquareText className="h-4 w-4" />,
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#090D16]/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-3 py-3 sm:px-6">
          {/* Top Brand + Clickable Engine Status Pill + Desktop Tabs + Settings */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/25 to-cyan-600/10 text-sky-400 shadow-lg shadow-sky-500/10">
                <Mic className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    Bolke Handover
                  </h1>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    title="Click to configure Wispr Flow & AI Providers"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      engineStatus.hasApiKey
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                        : "border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                    }`}
                  >
                    <Cpu className="h-3 w-3" />
                    {engineStatus.label}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    title="Active Speech-to-Text Engine"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      engineStatus.hasWisprKey
                        ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                        : "border-slate-700 bg-slate-900/90 text-slate-300 hover:border-cyan-500/40"
                    }`}
                  >
                    <Mic className="h-3 w-3 text-cyan-400" />
                    {engineStatus.sttLabel}
                  </button>
                </div>
                <p className="text-xs text-slate-400">
                  Voice-First Shift Continuity • Scaler × Wispr Flow (&quot;India Runs on Voice&quot;)
                </p>
              </div>
            </div>

            {/* Desktop Segmented Tabs */}
            <nav
              className="hidden items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1 md:flex"
              aria-label="Primary Navigation"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`flex min-h-[48px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                      isActive
                        ? "bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                          isActive
                            ? "bg-red-600 text-white"
                            : "bg-red-500/20 text-red-400 ring-1 ring-red-500/50"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              {criticalAlertCount > 0 && (
                <button
                  type="button"
                  onClick={() => onTabChange("dashboard")}
                  className="hidden min-h-[48px] items-center gap-1.5 rounded-xl border border-red-500/50 bg-red-500/15 px-3 text-xs font-bold text-red-300 transition hover:bg-red-500/25 lg:inline-flex"
                >
                  <ShieldAlert className="h-4 w-4 text-red-400" />
                  {criticalAlertCount} Critical
                </button>
              )}

              <button
                type="button"
                onClick={onOpenSettings}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/90 text-slate-300 transition hover:border-sky-500/50 hover:text-white"
                aria-label="Open Settings"
                title="AI Provider & System Settings"
              >
                <Settings className="h-5 w-5" />
              </button>

              {authUser && onLogout && (
                <div className="flex items-center gap-1.5">
                  <span
                    className="hidden items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2.5 text-xs font-semibold text-slate-200 xl:inline-flex"
                    title={authUser.email}
                  >
                    <User className="h-3.5 w-3.5 text-sky-400" />
                    {authUser.name}
                  </span>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="flex h-12 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 text-xs font-semibold text-slate-300 transition hover:border-red-500/50 hover:text-red-300"
                    aria-label="Log out"
                    title={`Log out (${authUser.email})`}
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="hidden sm:inline">Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Persistent Facility, Shift & Preferred Language Selectors */}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Facility / Department
              </span>
              <select
                value={department}
                onChange={(e) =>
                  onDepartmentChange(e.target.value as FacilityDepartment)
                }
                className="min-h-[48px] w-full rounded-xl border border-slate-700/90 bg-slate-900/90 px-3 text-sm font-medium text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              >
                {allDepartments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Active Shift
              </span>
              <select
                value={shift}
                onChange={(e) => onShiftChange(e.target.value as ShiftType)}
                className="min-h-[48px] w-full rounded-xl border border-slate-700/90 bg-slate-900/90 px-3 text-sm font-medium text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              >
                {SHIFTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Preferred Language (Voice &amp; Briefing)
              </span>
              <select
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as AppLanguage)}
                className="min-h-[48px] w-full rounded-xl border border-slate-700/90 bg-slate-900/90 px-3 text-sm font-medium text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-[#090D16]/95 px-2 py-2 backdrop-blur-xl md:hidden"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-3 gap-1.5">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800/80"
                }`}
              >
                {tab.icon}
                <span>{tab.shortLabel}</span>
                {tab.badge !== undefined && (
                  <span className="absolute right-2 top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
