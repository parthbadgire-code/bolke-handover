import { NextRequest, NextResponse } from "next/server";
import { structureHandover } from "@/lib/ai-engine";
import { getRequestUser, unauthorizedResponse } from "@/lib/auth";
import { AppLanguage, FacilityDepartment, ShiftType } from "@/types/handover";

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const body = await req.json();
    const { transcript, department, shift, language } = body as {
      transcript?: string;
      department?: FacilityDepartment;
      shift?: ShiftType;
      language?: AppLanguage;
    };

    if (!transcript || !transcript.trim()) {
      return NextResponse.json(
        { error: "Transcript text is required" },
        { status: 400 }
      );
    }

    const result = await structureHandover({
      transcript: transcript.trim(),
      department: department || "Factory Floor (Plant A)",
      shift: shift || "Morning (06:00–14:00)",
      language: language || "hinglish",
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to structure handover transcript",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
