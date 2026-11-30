import { NextRequest, NextResponse } from "next/server";

function isOriginAllowed(origin: string | null, allowlistRaw: string): boolean {
  if (!origin) return true;
  if (!allowlistRaw) return true;

  const patterns = allowlistRaw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (patterns.length === 0 || patterns.includes("*")) return true;

  for (const pattern of patterns) {
    if (pattern === origin) return true;
    if (pattern.startsWith("https://*.") || pattern.startsWith("http://*.")) {
      const [proto, domain] = pattern.split("*.");
      if (origin.startsWith(proto) && origin.endsWith(`.${domain}`)) {
        return true;
      }
    }
  }
  return false;
}

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowlistRaw = process.env.CORS_ALLOWED_ORIGINS?.trim() || "";
  const allowed = isOriginAllowed(origin, allowlistRaw);
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, Accept, X-Requested-With",
    "Access-Control-Expose-Headers": "X-TTS-Provider",
    Vary: "Origin",
  };

  if (allowed) {
    headers["Access-Control-Allow-Origin"] = origin || "*";
    if (origin) {
      headers["Access-Control-Allow-Credentials"] = "true";
    }
  }
  return headers;
}

export function middleware(req: NextRequest) {
  const origin = req.headers.get("origin");
  const corsHeaders = buildCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: corsHeaders });
  }

  const res = NextResponse.next();
  for (const [k, v] of Object.entries(corsHeaders)) {
    res.headers.set(k, v);
  }
  return res;
}

export const config = {
  matcher: ["/api/:path*"],
};
