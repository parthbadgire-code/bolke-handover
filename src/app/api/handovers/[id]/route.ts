import { NextRequest, NextResponse } from "next/server";
import {
  formatActorDisplay,
  getRequestUser,
  unauthorizedResponse,
} from "@/lib/auth";
import { emitHandoverEvent } from "@/lib/events-bus";
import {
  deleteHandover,
  readHandovers,
  updateHandoverItem,
} from "@/lib/storage";
import { MaintenanceStatus, PendingPriority } from "@/types/handover";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const { id } = await params;
    const handovers = await readHandovers();
    const record = handovers.find((h) => h.id === id);
    if (!record) {
      return NextResponse.json(
        { error: "Handover not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ handover: record });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to load handover",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const { id } = await params;
    const body = await req.json();
    const { actionType, itemId, maintenanceStatus, task, priority, text } =
      body as {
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
      };

    if (!actionType) {
      return NextResponse.json(
        { error: "Missing actionType" },
        { status: 400 }
      );
    }

    const actor = formatActorDisplay(user);

    let updated = null;
    if (actionType === "acknowledge_warning") {
      if (!itemId) {
        return NextResponse.json({ error: "Missing itemId" }, { status: 400 });
      }
      updated = await updateHandoverItem(id, {
        type: "acknowledge_warning",
        warningId: itemId,
        actor,
      });
    } else if (actionType === "start_task") {
      if (!itemId) {
        return NextResponse.json({ error: "Missing itemId" }, { status: 400 });
      }
      updated = await updateHandoverItem(id, {
        type: "start_task",
        taskId: itemId,
        actor,
      });
    } else if (actionType === "complete_task") {
      if (!itemId) {
        return NextResponse.json({ error: "Missing itemId" }, { status: 400 });
      }
      updated = await updateHandoverItem(id, {
        type: "complete_task",
        taskId: itemId,
        actor,
      });
    } else if (actionType === "update_equipment_status") {
      if (!itemId || !maintenanceStatus) {
        return NextResponse.json(
          { error: "Missing itemId or maintenanceStatus" },
          { status: 400 }
        );
      }
      updated = await updateHandoverItem(id, {
        type: "update_equipment_status",
        equipmentId: itemId,
        maintenanceStatus,
        actor,
      });
    } else if (actionType === "add_task") {
      if (!task?.trim()) {
        return NextResponse.json(
          { error: "Task text required" },
          { status: 400 }
        );
      }
      updated = await updateHandoverItem(id, {
        type: "add_task",
        task,
        priority,
        actor,
      });
    } else if (actionType === "add_note") {
      if (!text?.trim()) {
        return NextResponse.json(
          { error: "Note text required" },
          { status: 400 }
        );
      }
      updated = await updateHandoverItem(id, {
        type: "add_note",
        text,
        actor,
      });
    } else {
      return NextResponse.json(
        { error: "Unsupported actionType" },
        { status: 400 }
      );
    }

    if (!updated) {
      return NextResponse.json(
        { error: "Handover or target item not found" },
        { status: 404 }
      );
    }

    emitHandoverEvent({
      type: "updated",
      handoverId: updated.id,
      actor,
    });

    return NextResponse.json({ handover: updated });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to update handover",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const { id } = await params;
    const deleted = await deleteHandover(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Handover not found" },
        { status: 404 }
      );
    }
    emitHandoverEvent({
      type: "deleted",
      handoverId: id,
      actor: formatActorDisplay(user),
    });
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to delete handover",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
