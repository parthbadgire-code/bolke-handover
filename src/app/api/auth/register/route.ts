import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  registerUser,
} from "@/lib/auth";
import { writeRuntimeSettings } from "@/lib/settings-storage";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const user = await registerUser({
      firstName: String(body?.firstName || ""),
      lastName: String(body?.lastName || ""),
      email: String(body?.email || ""),
      password: String(body?.password || ""),
      role: typeof body?.role === "string" ? body.role : undefined,
      department:
        typeof body?.department === "string" ? body.department : undefined,
    });

    const operatorDisplay = user.role
      ? `${user.name} (${user.role})`
      : user.name;
    await writeRuntimeSettings({ operatorName: operatorDisplay });
    const token = await createSessionToken(user);

    const res = NextResponse.json({ user }, { status: 201 });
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
          error instanceof Error ? error.message : "Registration failed",
      },
      { status: 400 }
    );
  }
}
