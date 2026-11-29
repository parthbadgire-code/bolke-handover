import { NextResponse } from "next/server";
import { getEffectiveSettings, isValidSecret } from "@/lib/settings-storage";

export async function POST() {
  try {
    const settings = await getEffectiveSettings();
    if (!isValidSecret(settings.wisprApiKey)) {
      return NextResponse.json({ warmed: false, reason: "no_wispr_key" });
    }

    const start = Date.now();
    const res = await fetch(
      "https://platform-api.wisprflow.ai/api/v1/dash/warmup_dash",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${settings.wisprApiKey}`,
        },
        signal: AbortSignal.timeout(2500),
      }
    );

    return NextResponse.json({
      warmed: res.ok,
      status: res.status,
      latencyMs: Date.now() - start,
    });
  } catch {
    return NextResponse.json({ warmed: false, reason: "timeout_or_network" });
  }
}
