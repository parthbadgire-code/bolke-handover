import { NextResponse } from "next/server";
import { resetHandoversToSeed } from "@/lib/storage";

export async function POST() {
  try {
    const handovers = await resetHandoversToSeed();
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
