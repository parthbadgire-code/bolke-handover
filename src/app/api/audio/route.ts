import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getRequestUser, unauthorizedResponse } from "@/lib/auth";
import { audioSave, isPostgresEnabled } from "@/lib/db";
import { getDataDir } from "@/lib/settings-storage";

function getSafeExtension(mimeType: string, originalName: string): string {
  const extFromName = path
    .extname(originalName)
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, "");
  if (
    [".wav", ".mp3", ".m4a", ".ogg", ".webm", ".mp4", ".aac"].includes(
      extFromName
    )
  ) {
    return extFromName;
  }
  if (mimeType.includes("wav")) return ".wav";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return ".mp3";
  if (mimeType.includes("ogg")) return ".ogg";
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return ".m4a";
  return ".webm";
}

const MIME_BY_EXT: Record<string, string> = {
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".ogg": "audio/ogg",
  ".webm": "audio/webm",
  ".aac": "audio/aac",
};

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const formData = await req.formData();
    const file = formData.get("audio");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Audio file field 'audio' is required" },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > 25 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Audio file must be between 1 byte and 25 MB" },
        { status: 400 }
      );
    }

    const ext = getSafeExtension(file.type || "", file.name || "");
    const filename = `voice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = MIME_BY_EXT[ext] || file.type || "audio/wav";

    if (isPostgresEnabled()) {
      await audioSave(filename, contentType, bytes);
    } else {
      const audioDir = path.join(getDataDir(), "audio");
      await fs.mkdir(audioDir, { recursive: true });
      const targetPath = path.join(audioDir, filename);
      await fs.writeFile(targetPath, bytes);
    }

    return NextResponse.json(
      {
        audioUrl: `/api/audio/${filename}`,
        filename,
        size: file.size,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to save audio recording",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
