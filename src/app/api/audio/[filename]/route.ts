import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { audioGet, isPostgresEnabled } from "@/lib/db";
import { getDataDir } from "@/lib/settings-storage";

const MIME_MAP: Record<string, string> = {
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".ogg": "audio/ogg",
  ".webm": "audio/webm",
  ".aac": "audio/aac",
};

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;
    const safeName = path.basename(filename);
    if (!safeName || safeName !== filename) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    if (isPostgresEnabled()) {
      const record = await audioGet(safeName);
      if (!record) {
        return NextResponse.json({ error: "Audio not found" }, { status: 404 });
      }
      return new NextResponse(new Uint8Array(record.data), {
        status: 200,
        headers: {
          "Content-Type": record.contentType || "audio/wav",
          "Content-Length": String(record.data.byteLength),
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    const filePath = path.join(getDataDir(), "audio", safeName);
    const data = await fs.readFile(filePath);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_MAP[ext] || "application/octet-stream";

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(data.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Audio not found" }, { status: 404 });
  }
}
