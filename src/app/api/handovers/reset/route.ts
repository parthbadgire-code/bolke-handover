import { NextRequest, NextResponse } from "next/server";
import {
  formatActorDisplay,
  getRequestUser,
  unauthorizedResponse,
} from "@/lib/auth";
import { emitHandoverEvent } from "@/lib/events-bus";
import { resetHandoversToSeed } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const handovers = await resetHandoversToSeed();
    emitHandoverEvent({
      type: "reset",
      actor: formatActorDisplay(user),
    });
    return NextResponse.json({
      handovers,
      message: "Demo handover logs reset to initial seeded state.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to reset demo data",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
