import { NextRequest, NextResponse } from "next/server";
import { testProviderConnection } from "@/lib/ai-engine";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const provider =
      typeof body?.provider === "string" ? body.provider : undefined;
    const result = await testProviderConnection(provider);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        provider: "unknown",
        latencyMs: 0,
        message: error instanceof Error ? error.message : "Test failed",
      },
      { status: 500 }
    );
  }
}
