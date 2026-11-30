import { NextRequest, NextResponse } from "next/server";
import { createOAuthState } from "@/lib/auth";
import { ensureEnvLoaded } from "@/lib/env-loader";
import { isValidSecret } from "@/lib/settings-storage";

export async function GET(req: NextRequest) {
  ensureEnvLoaded();
  const provider =
    req.nextUrl.searchParams.get("provider") === "github"
      ? "github"
      : "google";
  const redirectOrigin =
    req.nextUrl.searchParams.get("redirect_origin") || req.nextUrl.origin;

  const backendOrigin =
    process.env.PUBLIC_BACKEND_URL?.replace(/\/+$/, "") || req.nextUrl.origin;
  const callbackUrl = `${backendOrigin}/api/auth/oauth/callback`;

  if (provider === "google") {
    if (
      !isValidSecret(process.env.GOOGLE_CLIENT_ID) ||
      !isValidSecret(process.env.GOOGLE_CLIENT_SECRET)
    ) {
      return NextResponse.json(
        {
          error:
            "Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET or sign in with work email.",
        },
        { status: 501 }
      );
    }
    const state = await createOAuthState({ provider, redirectOrigin });
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
      redirect_uri: callbackUrl,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });
    return NextResponse.redirect(
      `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
    );
  }

  if (
    !isValidSecret(process.env.GITHUB_CLIENT_ID) ||
    !isValidSecret(process.env.GITHUB_CLIENT_SECRET)
  ) {
    return NextResponse.json(
      {
        error:
          "GitHub OAuth is not configured on this server. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET or sign in with work email.",
      },
      { status: 501 }
    );
  }

  const state = await createOAuthState({ provider, redirectOrigin });
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID!.trim(),
    redirect_uri: callbackUrl,
    scope: "read:user user:email",
    state,
  });
  return NextResponse.redirect(
    `https://github.com/login/oauth/authorize?${params.toString()}`
  );
}

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Direct simulated OAuth is disabled. Use configured Google/GitHub OAuth redirect or work email sign-in.",
    },
    { status: 501 }
  );
}
