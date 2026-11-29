import { NextRequest, NextResponse } from "next/server";
import { clearHandovers } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const mode = body?.mode === "all" ? "all" : "seed-only";
    const handovers = await clearHandovers(mode);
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
