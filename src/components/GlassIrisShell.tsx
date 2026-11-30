"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  LogOut,
  Mic,
  Search,
  Settings,
  Sparkles,
  User,
} from "lucide-react";
import {
  AppLanguage,
  EngineStatus,
  FacilityDepartment,
  ShiftType,
} from "@/types/handover";
import {
  DEPARTMENTS,
  LANGUAGES,
  SHIFTS,
  UI_LABELS,
  localizeDepartment,
  localizeShift,
} from "@/lib/presets-and-i18n";

export type IrisTab = "chat" | "overview" | "record";

interface GlassIrisShellProps {
  activeTab: IrisTab;
  onTabChange: (tab: IrisTab) => void;
  onBack: () => void;
  onForward: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  department: FacilityDepartment;
  onDepartmentChange: (dept: FacilityDepartment) => void;
  customDepartments?: string[];
  shift: ShiftType;
  onShiftChange: (shift: ShiftType) => void;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  engineStatus: EngineStatus;
  alertCount: number;
  runningCount: number;
  authUser: { name: string; email: string };
  onOpenSettings: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function GlassIrisShell({
  activeTab,
  onTabChange,
  onBack,
  onForward,
  canGoBack,
  canGoForward,
  searchQuery,
  onSearchChange,
  department,
  onDepartmentChange,
  customDepartments = [],
  shift,
  onShiftChange,
  language,
  onLanguageChange,
  engineStatus,
  alertCount,
  runningCount,
  authUser,
  onOpenSettings,
  onLogout,
  children,
}: GlassIrisShellProps) {
  const prefersReducedMotion = useReducedMotion();
  const labels = UI_LABELS[language] || UI_LABELS.en;
  const allDepartments = Array.from(
    new Set([...DEPARTMENTS, ...customDepartments])
  );

  const initials = authUser.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const breadcrumbLabel =
    activeTab === "chat"
      ? labels.chatMode
      : activeTab === "overview"
        ? labels.overviewMode
        : labels.recordStudioMode;

  const railAnim = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.45, ease: "easeOut" as const },
      };

  return (
    <div className="relative flex min-h-dvh w-full overflow-x-hidden bg-[#0E0E0E] text-white">
      {/* Top Electric-Blue + Violet + Cyan Atmospheric Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[520px] overflow-hidden"
      >
        {/* Left faint cyan lobe */}
        <div className="absolute left-[18%] -top-44 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.20)_0%,transparent_70%)] blur-2xl" />
        {/* Center cool electric blue radial */}
        <div className="absolute left-1/2 -top-48 h-[480px] w-[620px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(64,110,255,0.78)_0%,rgba(47,107,255,0.22)_46%,transparent_74%)] blur-2xl" />
        {/* Right violet lobe */}
        <div className="absolute right-[16%] -top-40 h-[440px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(124,72,240,0.42)_0%,transparent_72%)] blur-2xl" />
      </div>

      {/* Left Rail (48u / 56px on desktop) */}
      <motion.aside
        {...railAnim}
        aria-label="Workspace Rail"
        className="sticky top-0 z-30 hidden h-dvh w-14 shrink-0 flex-col items-center justify-between border-r border-white/[0.06] bg-[#0E0E0E]/85 py-3.5 backdrop-blur-xl md:flex"
      >
        <div className="flex flex-col items-center gap-4">
          {/* White Logo Tile */}
          <button
            type="button"
            onClick={() => onTabChange("chat")}
            title="Bolke Handover • Glass Iris"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.2)] transition hover:scale-105"
          >
            <Mic className="h-4 w-4" />
          </button>

          {/* Grouped 32u Icon Tiles */}
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.06] bg-[#151515]/80 p-1.5">
            <button
              type="button"
              onClick={() => onTabChange("chat")}
              title="AI Assistant (Chat & Voice)"
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                activeTab === "chat"
                  ? "bg-gradient-to-br from-[#2F6BFF] to-[#5A4CF5] text-white"
                  : "text-[#8C8C8C] hover:bg-[#1D1D1D] hover:text-white"
              }`}
            >
              <Sparkles className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onTabChange("overview")}
              title="Shift Overview"
              className={`relative flex h-8 w-8 items-center justify-center rounded-lg transition ${
                activeTab === "overview"
                  ? "bg-gradient-to-br from-[#2F6BFF] to-[#5A4CF5] text-white"
                  : "text-[#8C8C8C] hover:bg-[#1D1D1D] hover:text-white"
              }`}
            >
              <Layers className="h-4 w-4" />
              {alertCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#5A4CF5]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange("record")}
              title="Record Studio"
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                activeTab === "record"
                  ? "bg-gradient-to-br from-[#2F6BFF] to-[#5A4CF5] text-white"
                  : "text-[#8C8C8C] hover:bg-[#1D1D1D] hover:text-white"
              }`}
            >
              <Mic className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onTabChange("record")}
              title="Wispr Domain Dictionary"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8C8C8C] transition hover:bg-[#1D1D1D] hover:text-white"
            >
              <BookOpen className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Bottom User Tile + Settings Tile */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onLogout}
            title={`${authUser.name} • Click to Log Out`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#151515] text-[11px] font-semibold text-white/90 transition hover:border-[#2F6BFF]/60"
          >
            {initials || <User className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="AI Provider & Voice Settings"
            aria-label="Open Settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#151515] text-[#8C8C8C] transition hover:border-[#2F6BFF]/60 hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </motion.aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col pb-20 md:pb-6">
        {/* Top Bar (Wraps cleanly into 2 rows on phone) */}
        <motion.header
          {...railAnim}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-6"
        >
          {/* Left: Back Tile, Forward Arrow & Breadcrumbs */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onBack}
                disabled={!canGoBack}
                aria-label="Back"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#151515] text-[#8C8C8C] transition hover:bg-[#1D1D1D] hover:text-white disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onForward}
                disabled={!canGoForward}
                aria-label="Forward"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#151515] text-[#8C8C8C] transition hover:bg-[#1D1D1D] hover:text-white disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs sm:text-sm">
              <button
                type="button"
                onClick={() => onTabChange("chat")}
                className="text-[#8C8C8C] transition hover:text-white"
              >
                Home
              </button>
              <span className="text-[#6E6E6E]">›</span>
              <span className="font-medium text-white">{breadcrumbLabel}</span>
            </div>
          </div>

          {/* Right: Glass Search Field, Bell & Avatar */}
          <div className="flex w-full items-center justify-between gap-2.5 sm:w-auto sm:justify-end">
            <div className="relative flex-1 sm:w-64 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7C93B8]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (e.target.value.trim() && activeTab !== "overview") {
                    onTabChange("overview");
                  }
                }}
                placeholder={labels.searchPlaceholder}
                className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#151515]/85 pl-8 pr-3 text-xs font-medium text-[#A9BEDE] placeholder-[#7C93B8]/80 backdrop-blur-md outline-none transition focus:border-[#2F6BFF]/70"
              />
            </div>

            <button
              type="button"
              onClick={() => onTabChange("overview")}
              title={`${alertCount} active shift alerts`}
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#151515]/90 text-[#8C8C8C] transition hover:border-[#2F6BFF]/50 hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {alertCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#5A4CF5] px-1 text-[10px] font-semibold text-white">
                  {alertCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              title="Settings"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#151515]/90 text-[#8C8C8C] transition hover:text-white md:hidden"
            >
              <Settings className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <span
                title={authUser.email}
                className="flex h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#151515]/90 px-2.5 text-xs font-medium text-white"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#2F6BFF] to-[#5A4CF5] text-[10px] font-semibold text-white">
                  {initials || "U"}
                </span>
                <span className="hidden sm:inline">{authUser.name}</span>
              </span>
              <button
                type="button"
                onClick={onLogout}
                title="Log out"
                aria-label="Log out"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#151515]/90 text-[#8C8C8C] transition hover:border-[#5A4CF5]/60 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.header>

        {/* Sub-Bar Under Top Bar: Segmented Toggle + Context Controls + Status Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3.5 sm:px-6">
          {/* Left: Segmented Toggle */}
          <div className="inline-flex items-center rounded-xl border border-white/[0.08] bg-[#151515] p-1">
            <button
              type="button"
              onClick={() => onTabChange("chat")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === "chat"
                  ? "bg-white text-black shadow"
                  : "text-[#8C8C8C] hover:text-white"
              }`}
            >
              {labels.chatMode}
            </button>
            <button
              type="button"
              onClick={() => onTabChange("overview")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === "overview"
                  ? "bg-white text-black shadow"
                  : "text-[#8C8C8C] hover:text-white"
              }`}
            >
              {labels.overviewMode}
            </button>
            <button
              type="button"
              onClick={() => onTabChange("record")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === "record"
                  ? "bg-white text-black shadow"
                  : "text-[#8C8C8C] hover:text-white"
              }`}
            >
              {labels.recordStudioMode}
            </button>
          </div>

          {/* Right: Compact Shift Context Selectors + Glass Status Pill */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={department}
              onChange={(e) =>
                onDepartmentChange(e.target.value as FacilityDepartment)
              }
              aria-label="Facility"
              className="h-8 rounded-lg border border-white/[0.08] bg-[#151515] px-2.5 text-xs font-medium text-white/90 outline-none focus:border-[#2F6BFF]"
            >
              {allDepartments.map((d) => (
                <option key={d} value={d}>
                  {localizeDepartment(d, language)}
                </option>
              ))}
            </select>

            <select
              value={shift}
              onChange={(e) => onShiftChange(e.target.value as ShiftType)}
              aria-label="Shift"
              className="h-8 rounded-lg border border-white/[0.08] bg-[#151515] px-2.5 text-xs font-medium text-white/90 outline-none focus:border-[#2F6BFF]"
            >
              {SHIFTS.map((s) => (
                <option key={s} value={s}>
                  {localizeShift(s, language)}
                </option>
              ))}
            </select>

            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as AppLanguage)}
              aria-label="Language"
              className="h-8 rounded-lg border border-white/[0.08] bg-[#151515] px-2.5 text-xs font-medium text-white/90 outline-none focus:border-[#2F6BFF]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenSettings}
              title={`${engineStatus.label} • ${engineStatus.sttLabel}`}
              className="inline-flex h-8 items-center gap-2 rounded-full border border-white/[0.09] bg-[#151515]/85 px-3 text-xs font-medium text-white/90 backdrop-blur-md transition hover:border-[#2F6BFF]/50"
            >
              <span className="h-2 w-2 rounded-full bg-[#2F6BFF] shadow-[0_0_8px_#2F6BFF]" />
              <span>
                {engineStatus.hasApiKey
                  ? `AI Agents Running (${engineStatus.provider.toUpperCase()})`
                  : "AI Agents Running"}
              </span>
              <span className="rounded-full bg-[#2F6BFF]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#60A5FA]">
                {runningCount}
              </span>
            </button>
          </div>
        </div>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0E0E0E]/95 px-3 py-2 backdrop-blur-xl md:hidden"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onTabChange("chat")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-medium ${
              activeTab === "chat"
                ? "bg-white text-black"
                : "bg-[#151515] text-[#8C8C8C]"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            {labels.chatMode}
          </button>
          <button
            type="button"
            onClick={() => onTabChange("overview")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-medium ${
              activeTab === "overview"
                ? "bg-white text-black"
                : "bg-[#151515] text-[#8C8C8C]"
            }`}
          >
            <Layers className="h-4 w-4" />
            {labels.overviewMode}
          </button>
          <button
            type="button"
            onClick={() => onTabChange("record")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-medium ${
              activeTab === "record"
                ? "bg-white text-black"
                : "bg-[#151515] text-[#8C8C8C]"
            }`}
          >
            <Mic className="h-4 w-4" />
            {labels.recordStudioMode}
          </button>
        </div>
      </nav>
    </div>
  );
}
