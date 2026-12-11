/**
 * Database adapter shared by every product.
 *
 * - Production: set DATABASE_URL (Supabase or any PostgreSQL). Uses postgres-js.
 * - Local development: leave DATABASE_URL empty. Uses PGlite, a real PostgreSQL
 *   engine compiled to WASM, persisted to PGLITE_DIR (default ./.data/pglite).
 *
 * Every query is parameterised ($1, $2 ...). Never interpolate user input into SQL.
 */
import path from "node:path";

export type Row = Record<string, unknown>;

export interface Db {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  /** Runs a multi-statement SQL script (migrations only, no parameters). */
  exec(script: string): Promise<void>;
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}
export type Tx = Pick<Db, "query" | "exec">;

/** A schema change. Applied once, in order, recorded in schema_migrations. Never edit one that has shipped: add a new one. */
export type Migration = { id: string; sql: string };

type Global = typeof globalThis & { __startupsDb?: Promise<Db> };
const g = globalThis as Global;

async function createPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, {
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    prepare: false, // required for Supabase's transaction pooler
    // Encrypt the connection to the database in production (Supabase requires it).
    ssl: process.env.NODE_ENV === "production" || /[?&]sslmode=require/.test(url) ? "require" : undefined,
    // A sleeping free-tier database can take a few seconds to wake. Fail fast, then retry once (see wrap).
    connect_timeout: 10,
    onnotice: () => {},
  });
  type Unsafe = { unsafe: (text: string, params?: never[]) => PromiseLike<unknown> };
  const wrap = (s: Unsafe) => ({
    async query<T>(text: string, params: unknown[] = []) {
      try {
        return (await s.unsafe(text, params as never[])) as T[];
      } catch (e) {
        // CONNECT_TIMEOUT means nothing was sent yet, so retrying is safe even for writes.
        if ((e as { code?: string }).code !== "CONNECT_TIMEOUT") throw e;
        return (await s.unsafe(text, params as never[])) as T[];
      }
    },
    async exec(script: string) {
      await s.unsafe(script);
    },
  });
  return {
    ...wrap(sql as unknown as Unsafe),
    async transaction(fn) {
      return (await sql.begin((tx) => fn(wrap(tx as unknown as Unsafe)))) as never;
    },
  };
}

async function createPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
  const { mkdir } = await import("node:fs/promises");
  await mkdir(dir, { recursive: true });
  const pg = new PGlite(dir);
  await pg.waitReady;
  const q = (c: { query: typeof pg.query; exec: typeof pg.exec }) => ({
    async query<T>(text: string, params: unknown[] = []) {
      return (await c.query<T>(text, params)).rows;
    },
    async exec(script: string) {
      await c.exec(script);
    },
  });
  return {
    ...q(pg),
    async transaction(fn) {
      return pg.transaction((tx) => fn(q(tx as never)));
    },
  };
}

/**
 * Applies pending migrations. Each runs in its own transaction under an advisory lock,
 * so several server instances starting at once never apply one twice.
 */
async function migrate(db: Db, migrations: Migration[]): Promise<boolean> {
  // One query in the normal case (table exists), so a cold start costs as few round trips as possible.
  let done: Set<string>;
  try {
    done = new Set((await db.query<{ id: string }>(`SELECT id FROM schema_migrations`)).map((r) => r.id));
  } catch {
    await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    done = new Set((await db.query<{ id: string }>(`SELECT id FROM schema_migrations`)).map((r) => r.id));
  }
  let applied = false;
  for (const m of migrations) {
    if (done.has(m.id)) continue;
    await db.transaction(async (tx) => {
      await tx.query(`SELECT pg_advisory_xact_lock(hashtext('schema_migrations'))`);
      if ((await tx.query(`SELECT 1 FROM schema_migrations WHERE id = $1`, [m.id])).length) return;
      await tx.exec(m.sql);
      await tx.query(`INSERT INTO schema_migrations (id) VALUES ($1)`, [m.id]);
      applied = true;
    });
  }
  return applied;
}

/**
 * Supabase exposes every table in the public schema through its own web API, protected only by
 * row-level security. Turning RLS on with no policies blocks that API completely, while our
 * servers (which connect as the table owner) are unaffected. Runs after each start; cheap and idempotent.
 */
async function lockDownTables(db: Db) {
  await db.exec(`DO $$ DECLARE r record; BEGIN
    FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity LOOP
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
    END LOOP; END $$;`);
}

/** Returns the shared connection. Pending migrations run once per process. */
export function getDb(migrations: Migration[] = []): Promise<Db> {
  if (!g.__startupsDb) {
    g.__startupsDb = (async () => {
      const url = process.env.DATABASE_URL;
      // The embedded database is for local development only: on a server it would lose data on every restart.
      if (!url && process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required in production.");
      const db = url ? await createPostgres(url) : await createPglite();
      // Only migrations create tables, so row-level security needs re-checking only after one ran.
      if (await migrate(db, migrations)) await lockDownTables(db);
      return db;
    })().catch((err) => {
      g.__startupsDb = undefined;
      throw err;
    });
  }
  return g.__startupsDb;
}
