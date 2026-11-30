import { NextRequest, NextResponse } from "next/server";
import {
  formatActorDisplay,
  getRequestUser,
  unauthorizedResponse,
} from "@/lib/auth";
import { emitHandoverEvent } from "@/lib/events-bus";
import { clearHandovers } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const body = await req.json().catch(() => ({}));
    const mode = body?.mode === "all" ? "all" : "seed-only";
    const handovers = await clearHandovers(mode);
    emitHandoverEvent({
      type: "cleared",
      actor: formatActorDisplay(user),
    });
    return NextResponse.json({
      handovers,
      message:
        mode === "all"
          ? "All shift logs cleared."
          : "Initial sample logs cleared; real shift logs preserved.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to clear handover logs",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
