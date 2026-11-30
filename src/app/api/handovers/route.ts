import { NextRequest, NextResponse } from "next/server";
import { getEngineStatus } from "@/lib/ai-engine";
import {
  formatActorDisplay,
  getRequestUser,
  unauthorizedResponse,
} from "@/lib/auth";
import { emitHandoverEvent } from "@/lib/events-bus";
import { syncTranslationsWithDraft } from "@/lib/local-nlp";
import { createHandover, readHandovers } from "@/lib/storage";
import {
  AppLanguage,
  FacilityDepartment,
  HandoverRecord,
  ShiftType,
  StructuredHandoverDraft,
} from "@/types/handover";

export async function GET(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const handovers = await readHandovers();
    const engineStatus = await getEngineStatus();
    return NextResponse.json({ handovers, engineStatus });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to read handovers",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const body = await req.json();
    const {
      department,
      shift,
      outgoingWorkerName,
      sourceLanguage,
      rawTranscript,
      draft,
      audioUrl,
      audioDurationSec,
    } = body as {
      department: FacilityDepartment;
      shift: ShiftType;
      outgoingWorkerName?: string;
      sourceLanguage?: AppLanguage;
      rawTranscript: string;
      draft: StructuredHandoverDraft;
      audioUrl?: string;
      audioDurationSec?: number;
    };

    if (!department || !shift || !rawTranscript || !draft) {
      return NextResponse.json(
        { error: "Missing required handover fields" },
        { status: 400 }
      );
    }

    const engineStatus = await getEngineStatus();
    const nowIso = new Date().toISOString();
    const syncedTranslations = syncTranslationsWithDraft(draft);
    const authenticatedActor = formatActorDisplay(user);
    const leadName = outgoingWorkerName?.trim() || authenticatedActor;

    const record: HandoverRecord = {
      id: `ho-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      department,
      shift,
      createdAt: nowIso,
      outgoingWorkerName: leadName,
      sourceLanguage: sourceLanguage || "hinglish",
      rawTranscript: rawTranscript.trim(),
      aiEngineUsed: engineStatus.mode,
      aiProviderUsed: engineStatus.modelName
        ? `${engineStatus.provider} (${engineStatus.modelName})`
        : engineStatus.provider,
      audioUrl: typeof audioUrl === "string" ? audioUrl : undefined,
      audioDurationSec:
        typeof audioDurationSec === "number" ? audioDurationSec : undefined,
      shiftNotes: [],
      isSeed: false,
      summary: draft.summary,
      completedTasks: draft.completedTasks || [],
      pendingWork: draft.pendingWork || [],
      equipmentIssues: draft.equipmentIssues || [],
      safetyWarnings: draft.safetyWarnings || [],
      translations: draft.translations || syncedTranslations,
      auditEvents: [
        {
          id: `ae-${Date.now().toString(36)}`,
          action: "CREATED",
          actor: authenticatedActor,
          timestamp: nowIso,
          displayMessage: `Published by ${leadName} (${department})`,
        },
      ],
    };

    const created = await createHandover(record);
    emitHandoverEvent({
      type: "created",
      handoverId: created.id,
      actor: authenticatedActor,
    });
    return NextResponse.json({ handover: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to publish handover",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
