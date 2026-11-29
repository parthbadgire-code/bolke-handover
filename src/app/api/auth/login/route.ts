import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  authenticateUser,
  createSessionToken,
} from "@/lib/auth";
import { writeRuntimeSettings } from "@/lib/settings-storage";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const user = await authenticateUser({
      email: String(body?.email || ""),
      password: String(body?.password || ""),
    });

    const operatorDisplay = user.role
      ? `${user.name} (${user.role})`
      : user.name;
    await writeRuntimeSettings({ operatorName: operatorDisplay });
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
        error: error instanceof Error ? error.message : "Invalid credentials",
      },
      { status: 401 }
    );
  }
}
