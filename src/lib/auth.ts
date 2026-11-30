import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { isPostgresEnabled, kvGet, kvSet } from "@/lib/db";
import { ensureEnvLoaded } from "@/lib/env-loader";
import { getDataDir } from "@/lib/settings-storage";

export const SESSION_COOKIE_NAME = "bolke_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface StoredUser {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  role?: string;
  department?: string;
  provider?: "credentials" | "google" | "github";
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface PublicAuthUser {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  role?: string;
  department?: string;
}

interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role?: string;
  department?: string;
  exp: number;
}

let authWriteQueue: Promise<void> = Promise.resolve();

async function withAuthLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = authWriteQueue;
  let release!: () => void;
  authWriteQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

function getUsersFilePath(): string {
  return path.join(getDataDir(), "users.json");
}

function getSecretFilePath(): string {
  return path.join(getDataDir(), ".auth-secret");
}

async function getSigningSecret(): Promise<string> {
  ensureEnvLoaded();
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim().length >= 16) {
    return process.env.AUTH_SECRET.trim();
  }

  if (isPostgresEnabled()) {
    const res = await kvGet<string>("auth_secret");
    if (res.found && typeof res.value === "string" && res.value.trim().length >= 32) {
      return res.value.trim();
    }
    const generated = crypto.randomBytes(32).toString("hex");
    await kvSet("auth_secret", generated);
    return generated;
  }

  const secretPath = getSecretFilePath();
  await fs.mkdir(path.dirname(secretPath), { recursive: true });
  try {
    const existing = await fs.readFile(secretPath, "utf-8");
    if (existing.trim().length >= 32) {
      return existing.trim();
    }
  } catch {
    // Generate persistent secret on first boot
  }
  const generated = crypto.randomBytes(32).toString("hex");
  await fs.writeFile(secretPath, generated, { encoding: "utf-8", mode: 0o600 });
  return generated;
}

async function readUsers(): Promise<StoredUser[]> {
  if (isPostgresEnabled()) {
    const res = await kvGet<StoredUser[]>("users");
    return res.found && Array.isArray(res.value) ? res.value : [];
  }

  const filePath = getUsersFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

async function writeUsers(users: StoredUser[]): Promise<void> {
  if (isPostgresEnabled()) {
    await kvSet("users", users);
    return;
  }

  const filePath = getUsersFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(users, null, 2), "utf-8");
}

function toPublicUser(u: StoredUser): PublicAuthUser {
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    name: u.name,
    email: u.email,
    role: u.role,
    department: u.department,
  };
}

export function formatActorDisplay(user: PublicAuthUser): string {
  return user.role ? `${user.name} (${user.role})` : user.name;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(
  password: string,
  salt: string,
  storedHex: string
): boolean {
  if (!salt || !storedHex) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHex, "hex");
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

export async function registerUser(params: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role?: string;
  department?: string;
}): Promise<PublicAuthUser> {
  const firstName = params.firstName.trim();
  const lastName = params.lastName.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;
  const role = params.role?.trim() || "Shift Supervisor";
  const department = params.department?.trim() || "Factory Floor (Plant A)";

  if (!firstName || !lastName) {
    throw new Error("First name and last name are required.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid work email address.");
  }
  if (password.length < 8) {
    throw new Error("Password requires at least 8 characters.");
  }

  return withAuthLock(async () => {
    const users = await readUsers();
    if (users.some((u) => u.email === email)) {
      throw new Error(
        "An account with this email already exists. Please log in."
      );
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const user: StoredUser = {
      id: `usr-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
      firstName,
      lastName,
      name: `${firstName} ${lastName}`.trim(),
      email,
      role,
      department,
      provider: "credentials",
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
      createdAt: new Date().toISOString(),
    };

    users.push(user);
    await writeUsers(users);
    return toPublicUser(user);
  });
}

export async function authenticateUser(params: {
  email: string;
  password: string;
}): Promise<PublicAuthUser> {
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!email || !password) {
    throw new Error("Email and password are required.");
  }

  const users = await readUsers();
  const found = users.find((u) => u.email === email);
  if (
    !found ||
    !verifyPassword(password, found.passwordSalt, found.passwordHash)
  ) {
    throw new Error("Invalid email or password.");
  }

  return toPublicUser(found);
}

export async function upsertOAuthUser(params: {
  provider: "google" | "github";
  email: string;
  name?: string;
  role?: string;
  department?: string;
}): Promise<PublicAuthUser> {
  const fallbackLabel = params.provider === "google" ? "Google" : "GitHub";
  const email = params.email.trim().toLowerCase();
  if (!email) {
    throw new Error("OAuth provider did not return an email address.");
  }
  const fullName = params.name?.trim() || `${fallbackLabel} Shift Lead`;
  const [firstName, ...rest] = fullName.split(/\s+/);
  const lastName = rest.join(" ") || "Lead";
  const role = params.role?.trim() || "Shift Supervisor";
  const department = params.department?.trim() || "Factory Floor (Plant A)";

  return withAuthLock(async () => {
    const users = await readUsers();
    const existing = users.find((u) => u.email === email);
    if (existing) {
      return toPublicUser(existing);
    }

    const user: StoredUser = {
      id: `usr-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
      firstName: firstName || fallbackLabel,
      lastName,
      name: fullName,
      email,
      role,
      department,
      provider: params.provider,
      passwordSalt: "",
      passwordHash: "",
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    await writeUsers(users);
    return toPublicUser(user);
  });
}

export async function createSessionToken(
  user: PublicAuthUser
): Promise<string> {
  const secret = await getSigningSecret();
  const payload: SessionPayload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    department: user.department,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined
): Promise<PublicAuthUser | null> {
  if (!token || !token.includes(".")) return null;
  try {
    const [encoded, providedSig] = token.split(".");
    if (!encoded || !providedSig) return null;

    const secret = await getSigningSecret();
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(encoded)
      .digest("base64url");

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8")
    ) as SessionPayload;
    if (!payload.exp || Date.now() > payload.exp) {
      return null;
    }

    const users = await readUsers();
    const matched = users.find((u) => u.id === payload.userId);
    if (matched) {
      return toPublicUser(matched);
    }

    const [firstName, ...rest] = (payload.name || "Operator").split(/\s+/);
    return {
      id: payload.userId,
      firstName: firstName || "Operator",
      lastName: rest.join(" "),
      name: payload.name,
      email: payload.email,
      role: payload.role,
      department: payload.department,
    };
  } catch {
    return null;
  }
}

export async function getRequestUser(
  req: NextRequest
): Promise<PublicAuthUser | null> {
  const authHeader = req.headers.get("authorization");
  let token: string | undefined;
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  }
  if (!token) {
    token = req.nextUrl.searchParams.get("token") || undefined;
  }
  return verifySessionToken(token);
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { error: "Authentication required. Please sign in to Shift Desk." },
    { status: 401 }
  );
}

export async function createOAuthState(payload: {
  provider: "google" | "github";
  redirectOrigin: string;
}): Promise<string> {
  const secret = await getSigningSecret();
  const data = {
    ...payload,
    nonce: crypto.randomBytes(8).toString("hex"),
    exp: Date.now() + 10 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(data), "utf-8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export async function verifyOAuthState(
  state: string | null
): Promise<{ provider: "google" | "github"; redirectOrigin: string } | null> {
  if (!state || !state.includes(".")) return null;
  try {
    const [encoded, providedSig] = state.split(".");
    if (!encoded || !providedSig) return null;
    const secret = await getSigningSecret();
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(encoded)
      .digest("base64url");
    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8")
    ) as { provider?: string; redirectOrigin?: string; exp?: number };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (parsed.provider !== "google" && parsed.provider !== "github") {
      return null;
    }
    return {
      provider: parsed.provider,
      redirectOrigin: parsed.redirectOrigin || "/",
    };
  } catch {
    return null;
  }
}
