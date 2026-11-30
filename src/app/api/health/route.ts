import { NextResponse } from "next/server";
import { getEngineStatus } from "@/lib/ai-engine";
import { isPostgresEnabled } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const engineStatus = await getEngineStatus();
    return NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      storageMode: isPostgresEnabled() ? "postgres" : "file",
      engineStatus,
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Health check failed",
      },
      { status: 500 }
    );
  }
}
