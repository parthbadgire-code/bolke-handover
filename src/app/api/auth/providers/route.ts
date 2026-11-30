import { NextResponse } from "next/server";
import { ensureEnvLoaded } from "@/lib/env-loader";
import { isValidSecret } from "@/lib/settings-storage";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureEnvLoaded();
  const google =
    isValidSecret(process.env.GOOGLE_CLIENT_ID) &&
    isValidSecret(process.env.GOOGLE_CLIENT_SECRET);
  const github =
    isValidSecret(process.env.GITHUB_CLIENT_ID) &&
    isValidSecret(process.env.GITHUB_CLIENT_SECRET);

  return NextResponse.json({ google, github });
}
