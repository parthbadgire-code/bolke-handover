import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  upsertOAuthUser,
  verifyOAuthState,
} from "@/lib/auth";
import { ensureEnvLoaded } from "@/lib/env-loader";

export async function GET(req: NextRequest) {
  ensureEnvLoaded();
  const code = req.nextUrl.searchParams.get("code");
  const stateParam = req.nextUrl.searchParams.get("state");
  const parsedState = await verifyOAuthState(stateParam);

  if (!code || !parsedState) {
    return NextResponse.json(
      { error: "Invalid or expired OAuth callback state" },
      { status: 400 }
    );
  }

  const backendOrigin =
    process.env.PUBLIC_BACKEND_URL?.replace(/\/+$/, "") || req.nextUrl.origin;
  const callbackUrl = `${backendOrigin}/api/auth/oauth/callback`;

  try {
    let email = "";
    let name = "";

    if (parsedState.provider === "google") {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
          client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
          redirect_uri: callbackUrl,
          grant_type: "authorization_code",
        }),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error("Failed to exchange Google authorization code");
      }
      const profileRes = await fetch(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        }
      );
      const profile = (await profileRes.json()) as {
        email?: string;
        name?: string;
      };
      email = profile.email || "";
      name = profile.name || "";
    } else {
      const tokenRes = await fetch(
        "https://github.com/login/oauth/access_token",
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            client_id: process.env.GITHUB_CLIENT_ID!.trim(),
            client_secret: process.env.GITHUB_CLIENT_SECRET!.trim(),
            code,
            redirect_uri: callbackUrl,
          }),
        }
      );
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error("Failed to exchange GitHub authorization code");
      }
      const userRes = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
          Accept: "application/vnd.github+json",
        },
      });
      const ghUser = (await userRes.json()) as {
        email?: string;
        name?: string;
        login?: string;
      };
      email = ghUser.email || "";
      name = ghUser.name || ghUser.login || "";

      if (!email) {
        const emailsRes = await fetch("https://api.github.com/user/emails", {
          headers: {
            Authorization: `Bearer ${tokenJson.access_token}`,
            Accept: "application/vnd.github+json",
          },
        });
        const emails = (await emailsRes.json()) as Array<{
          email: string;
          primary: boolean;
          verified: boolean;
        }>;
        const primary =
          emails.find((e) => e.primary && e.verified) || emails[0];
        email = primary?.email || "";
      }
    }

    const user = await upsertOAuthUser({
      provider: parsedState.provider,
      email,
      name,
    });
    const sessionToken = await createSessionToken(user);
    const targetUrl = `${parsedState.redirectOrigin.replace(/\/+$/, "")}/#auth_token=${encodeURIComponent(sessionToken)}`;

    const res = NextResponse.redirect(targetUrl);
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "OAuth sign-in failed",
      },
      { status: 400 }
    );
  }
}
