import { NextRequest, NextResponse } from "next/server";
import { getEngineStatus } from "@/lib/ai-engine";
import {
  getEffectiveSettings,
  getPublicSettingsSummary,
  probeOllamaModels,
  writeRuntimeSettings,
} from "@/lib/settings-storage";

export async function GET() {
  try {
    const summary = await getPublicSettingsSummary();
    const effective = await getEffectiveSettings();
    const ollamaModels = await probeOllamaModels(effective.ollamaBaseUrl);
    const engineStatus = await getEngineStatus();
    return NextResponse.json({
      settings: summary,
      ollamaModels,
      engineStatus,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to load settings",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    await writeRuntimeSettings(body);
    const summary = await getPublicSettingsSummary();
    const effective = await getEffectiveSettings();
    const ollamaModels = await probeOllamaModels(effective.ollamaBaseUrl);
    const engineStatus = await getEngineStatus();

    return NextResponse.json({
      settings: summary,
      ollamaModels,
      engineStatus,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to save settings",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
