import { Pool } from "pg";
import { ensureEnvLoaded } from "@/lib/env-loader";

const g = globalThis as unknown as {
  __bolkePgPool?: Pool;
  __bolkePgSchemaPromise?: Promise<void>;
};

export function isPostgresEnabled(): boolean {
  ensureEnvLoaded();
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && /^postgres(ql)?:\/\//i.test(url));
}

function getPool(): Pool {
  if (g.__bolkePgPool) return g.__bolkePgPool;
  const connectionString = process.env.DATABASE_URL!.trim();
  const isLocal = /localhost|127\.0\.0\.1/.test(connectionString);
  const pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
  });
  g.__bolkePgPool = pool;
  return pool;
}

export async function ensureDbSchema(): Promise<void> {
  if (!isPostgresEnabled()) return;
  if (!g.__bolkePgSchemaPromise) {
    g.__bolkePgSchemaPromise = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS bolke_kv (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS bolke_audio (
          filename TEXT PRIMARY KEY,
          content_type TEXT NOT NULL,
          data BYTEA NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })();
  }
  await g.__bolkePgSchemaPromise;
}

export async function kvGet<T>(
  key: string
): Promise<{ found: boolean; value: T | null }> {
  await ensureDbSchema();
  const pool = getPool();
  const res = await pool.query<{ value: T }>(
    "SELECT value FROM bolke_kv WHERE key = $1 LIMIT 1",
    [key]
  );
  if (res.rowCount === 0 || !res.rows[0]) {
    return { found: false, value: null };
  }
  return { found: true, value: res.rows[0].value };
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  await ensureDbSchema();
  const pool = getPool();
  await pool.query(
    `INSERT INTO bolke_kv (key, value, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (key)
     DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, JSON.stringify(value)]
  );
}

export async function audioSave(
  filename: string,
  contentType: string,
  data: Uint8Array
): Promise<void> {
  await ensureDbSchema();
  const pool = getPool();
  await pool.query(
    `INSERT INTO bolke_audio (filename, content_type, data, created_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (filename)
     DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data`,
    [filename, contentType, Buffer.from(data)]
  );
}

export async function audioGet(
  filename: string
): Promise<{ contentType: string; data: Buffer } | null> {
  await ensureDbSchema();
  const pool = getPool();
  const res = await pool.query<{ content_type: string; data: Buffer }>(
    "SELECT content_type, data FROM bolke_audio WHERE filename = $1 LIMIT 1",
    [filename]
  );
  if (res.rowCount === 0 || !res.rows[0]) return null;
  return {
    contentType: res.rows[0].content_type,
    data: res.rows[0].data,
  };
}

export async function audioDelete(filename: string): Promise<void> {
  if (!isPostgresEnabled()) return;
  await ensureDbSchema();
  const pool = getPool();
  await pool.query("DELETE FROM bolke_audio WHERE filename = $1", [filename]);
}
