import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  upsertOAuthUser,
} from "@/lib/auth";
import { writeRuntimeSettings } from "@/lib/settings-storage";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const provider = body?.provider === "github" ? "github" : "google";
    const user = await upsertOAuthUser({
      provider,
      email: typeof body?.email === "string" ? body.email : undefined,
      name: typeof body?.name === "string" ? body.name : undefined,
    });

    await writeRuntimeSettings({ operatorName: user.name });
    const token = await createSessionToken(user);

    const res = NextResponse.json({ user });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Social sign-in failed",
      },
      { status: 400 }
    );
  }
}
