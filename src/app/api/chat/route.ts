import { NextRequest, NextResponse } from "next/server";
import { answerShiftQuestion } from "@/lib/ai-engine";
import { getRequestUser, unauthorizedResponse } from "@/lib/auth";
import { readHandovers } from "@/lib/storage";
import { AppLanguage } from "@/types/handover";

export async function POST(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  try {
    const body = await req.json();
    const { question, department, language } = body as {
      question?: string;
      department?: string;
      language?: AppLanguage;
    };

    if (!question || !question.trim()) {
      return NextResponse.json(
        { error: "Question is required" },
        { status: 400 }
      );
    }

    const handovers = await readHandovers();
    const result = await answerShiftQuestion({
      question: question.trim(),
      handovers,
      department,
      language,
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to answer shift question",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
