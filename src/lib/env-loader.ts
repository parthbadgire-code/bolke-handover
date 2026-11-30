import fs from "node:fs";
import path from "node:path";

const g = globalThis as unknown as { __bolkeEnvLoaded?: boolean };

function parseAndApplyEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = val;
    }
  }
}

export function resolveAppRoot(): string {
  const cwd = process.cwd();
  const standaloneSuffix = path.join(".next", "standalone");
  if (cwd.endsWith(standaloneSuffix)) {
    return path.resolve(cwd, "..", "..");
  }
  return cwd;
}

export function ensureEnvLoaded(): void {
  if (g.__bolkeEnvLoaded) return;
  g.__bolkeEnvLoaded = true;
  try {
    const candidates = [
      path.join(process.cwd(), ".env.local"),
      path.join(process.cwd(), ".env"),
      path.join(resolveAppRoot(), ".env.local"),
      path.join(resolveAppRoot(), ".env"),
    ];
    for (const candidate of candidates) {
      parseAndApplyEnvFile(candidate);
    }
  } catch {
    // Ignore read errors if running without .env
  }
}
