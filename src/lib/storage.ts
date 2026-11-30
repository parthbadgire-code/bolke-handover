import fs from "node:fs/promises";
import path from "node:path";
import { audioDelete, isPostgresEnabled, kvGet, kvSet } from "@/lib/db";
import { ensureEnvLoaded, resolveAppRoot } from "@/lib/env-loader";
import { getInitialSeedHandovers } from "@/lib/seed-data";
import {
  AppLanguage,
  HandoverRecord,
  MaintenanceStatus,
  PendingPriority,
} from "@/types/handover";
import { translateTextLocal } from "@/lib/local-nlp";

export function getHandoversFilePath(): string {
  ensureEnvLoaded();
  return (
    process.env.HANDOVER_DATA_PATH ||
    path.join(resolveAppRoot(), "data", "handovers.json")
  );
}

function formatTimeHHMM(date: Date = new Date()): string {
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  });
}

let writeQueue: Promise<void> = Promise.resolve();

async function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const previous = writeQueue;
  let release!: () => void;
  writeQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

export async function ensureHandoversFile(): Promise<string> {
  if (isPostgresEnabled()) {
    const existing = await kvGet<HandoverRecord[]>("handovers");
    if (!existing.found) {
      const seeded = getInitialSeedHandovers();
      await kvSet("handovers", seeded);
    }
    return "postgres://bolke_kv/handovers";
  }

  const filePath = getHandoversFilePath();
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });

  try {
    await fs.access(filePath);
  } catch {
    const seeded = getInitialSeedHandovers();
    await fs.writeFile(filePath, JSON.stringify(seeded, null, 2), "utf-8");
  }

  return filePath;
}

export async function readHandovers(): Promise<HandoverRecord[]> {
  if (isPostgresEnabled()) {
    const res = await kvGet<HandoverRecord[]>("handovers");
    if (res.found && Array.isArray(res.value)) {
      return res.value;
    }
    const seeded = getInitialSeedHandovers();
    await kvSet("handovers", seeded);
    return seeded;
  }

  const filePath = await ensureHandoversFile();
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as HandoverRecord[];
    }
  } catch {
    // Re-seed only if file is unreadable/corrupted
  }
  const seeded = getInitialSeedHandovers();
  await fs.writeFile(filePath, JSON.stringify(seeded, null, 2), "utf-8");
  return seeded;
}

export async function writeHandovers(records: HandoverRecord[]): Promise<void> {
  if (isPostgresEnabled()) {
    await kvSet("handovers", records);
    return;
  }

  const filePath = await ensureHandoversFile();
  await fs.writeFile(filePath, JSON.stringify(records, null, 2), "utf-8");
}

export async function createHandover(
  record: HandoverRecord
): Promise<HandoverRecord> {
  return withWriteLock(async () => {
    const existing = await readHandovers();
    const updated = [record, ...existing];
    await writeHandovers(updated);
    return record;
  });
}

export type HandoverPatchAction =
  | {
      type: "acknowledge_warning";
      warningId: string;
      actor?: string;
    }
  | {
      type: "start_task";
      taskId: string;
      actor?: string;
    }
  | {
      type: "complete_task";
      taskId: string;
      actor?: string;
    }
  | {
      type: "update_equipment_status";
      equipmentId: string;
      maintenanceStatus: MaintenanceStatus;
      actor?: string;
    }
  | {
      type: "add_task";
      task: string;
      priority?: PendingPriority;
      actor?: string;
    }
  | {
      type: "add_note";
      text: string;
      actor?: string;
    };

export async function updateHandoverItem(
  handoverId: string,
  patch: HandoverPatchAction
): Promise<HandoverRecord | null> {
  return withWriteLock(async () => {
    const records = await readHandovers();
    const idx = records.findIndex((item) => item.id === handoverId);
    if (idx === -1) return null;

    const record = structuredClone(records[idx]);
    const now = new Date();
    const iso = now.toISOString();
    const hhmm = formatTimeHHMM(now);
    const actor = patch.actor?.trim() || "Incoming Shift";

    if (patch.type === "acknowledge_warning") {
      const warning = record.safetyWarnings.find(
        (w) => w.id === patch.warningId
      );
      if (!warning) return null;
      warning.acknowledged = true;
      warning.acknowledgedAt = iso;
      warning.auditNote = `Acknowledged by ${actor} at ${hhmm}`;
      record.auditEvents.unshift({
        id: `ae-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: "ACK_WARNING",
        actor,
        timestamp: iso,
        displayMessage: `Safety alert "${warning.title}" acknowledged by ${actor} at ${hhmm}`,
      });
    } else if (patch.type === "start_task") {
      const task = record.pendingWork.find((t) => t.id === patch.taskId);
      if (!task) return null;
      task.status = "IN_PROGRESS";
      task.updatedAt = iso;
      task.auditNote = `Started by ${actor} at ${hhmm}`;
      record.auditEvents.unshift({
        id: `ae-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: "START_TASK",
        actor,
        timestamp: iso,
        displayMessage: `Task "${task.task}" started by ${actor} at ${hhmm}`,
      });
    } else if (patch.type === "complete_task") {
      const task = record.pendingWork.find((t) => t.id === patch.taskId);
      if (!task) return null;
      task.status = "COMPLETED";
      task.updatedAt = iso;
      task.auditNote = `Completed by ${actor} at ${hhmm}`;
      record.auditEvents.unshift({
        id: `ae-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: "COMPLETE_TASK",
        actor,
        timestamp: iso,
        displayMessage: `Task "${task.task}" marked complete by ${actor} at ${hhmm}`,
      });
    } else if (patch.type === "update_equipment_status") {
      const equip = record.equipmentIssues.find(
        (e) => e.id === patch.equipmentId
      );
      if (!equip) return null;
      equip.maintenanceStatus = patch.maintenanceStatus;
      equip.updatedAt = iso;
      equip.auditNote = `Marked ${patch.maintenanceStatus.replace("_", " ")} by ${actor} at ${hhmm}`;
      record.auditEvents.unshift({
        id: `ae-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: "EQUIPMENT_STATUS",
        actor,
        timestamp: iso,
        displayMessage: `${equip.equipment} marked ${patch.maintenanceStatus} by ${actor} at ${hhmm}`,
      });
    } else if (patch.type === "add_task") {
      const taskId = `pw-add-${Date.now().toString(36)}`;
      const cleanTask = patch.task.trim();
      if (!cleanTask) return null;
      record.pendingWork.push({
        id: taskId,
        task: cleanTask,
        priority: patch.priority || "MEDIUM",
        status: "PENDING",
        auditNote: `Added by ${actor} at ${hhmm}`,
        updatedAt: iso,
      });
      if (record.translations) {
        const langs: AppLanguage[] = ["en", "hinglish", "hi", "mr", "ta"];
        for (const l of langs) {
          if (!record.translations[l]) {
            record.translations[l] = {
              summary: record.summary,
              completedTasks: [...record.completedTasks],
              pendingWork: {},
              equipmentIssues: {},
              safetyWarnings: {},
            };
          }
          if (!record.translations[l].pendingWork) {
            record.translations[l].pendingWork = {};
          }
          record.translations[l].pendingWork[taskId] = {
            task: translateTextLocal(cleanTask, l),
          };
        }
      }
      record.auditEvents.unshift({
        id: `ae-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: "ADD_TASK",
        actor,
        timestamp: iso,
        displayMessage: `Added task "${cleanTask}" by ${actor} at ${hhmm}`,
      });
    } else if (patch.type === "add_note") {
      const cleanText = patch.text.trim();
      if (!cleanText) return null;
      if (!Array.isArray(record.shiftNotes)) {
        record.shiftNotes = [];
      }
      record.shiftNotes.unshift({
        id: `sn-${Date.now().toString(36)}`,
        author: actor,
        text: cleanText,
        createdAt: iso,
      });
      record.auditEvents.unshift({
        id: `ae-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: "ADD_NOTE",
        actor,
        timestamp: iso,
        displayMessage: `Shift note added by ${actor} at ${hhmm}`,
      });
    }

    records[idx] = record;
    await writeHandovers(records);
    return record;
  });
}

export async function deleteHandover(handoverId: string): Promise<boolean> {
  return withWriteLock(async () => {
    const records = await readHandovers();
    const target = records.find((h) => h.id === handoverId);
    if (!target) return false;

    if (target.audioUrl && target.audioUrl.startsWith("/api/audio/")) {
      const safeName = path.basename(target.audioUrl);
      if (isPostgresEnabled()) {
        await audioDelete(safeName).catch(() => undefined);
      } else {
        const audioPath = path.join(
          path.dirname(getHandoversFilePath()),
          "audio",
          safeName
        );
        await fs.unlink(audioPath).catch(() => undefined);
      }
    }

    const remaining = records.filter((h) => h.id !== handoverId);
    await writeHandovers(remaining);
    return true;
  });
}

export async function clearHandovers(
  mode: "seed-only" | "all" = "seed-only"
): Promise<HandoverRecord[]> {
  return withWriteLock(async () => {
    if (mode === "all") {
      await writeHandovers([]);
      return [];
    }
    const existing = await readHandovers();
    const kept = existing.filter((h) => !h.isSeed);
    await writeHandovers(kept);
    return kept;
  });
}

export async function resetHandoversToSeed(): Promise<HandoverRecord[]> {
  return withWriteLock(async () => {
    const seeded = getInitialSeedHandovers();
    await writeHandovers(seeded);
    return seeded;
  });
}
