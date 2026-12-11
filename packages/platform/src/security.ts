/**
 * Abuse protection shared by every product:
 * - clientKey(): a salted hash of the caller's IP, so raw addresses are never stored.
 * - rateLimit(): fixed-window counter in Postgres (works across serverless instances).
 * - securityEvent(): records suspicious activity in security_events and the server log.
 * - purgeOldRecords(): enforces the retention periods promised in the privacy policy.
 */
import { createHash } from "node:crypto";
import type { Db } from "./db";

/** Best-effort client IP. On Vercel, x-forwarded-for is set by the platform, first entry is the client. */
export function clientIp(h: Headers): string {
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || h.get("x-real-ip") || "unknown";
}

/** Salted so the stored value can't be reversed with a table of all IPv4 addresses. */
export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT || (process.env.NODE_ENV === "production" ? "" : "dev-salt");
  if (!salt) throw new Error("IP_HASH_SALT is required in production.");
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export type Limit = { name: string; max: number; windowSec: number };

/** Common limits. Keep them generous enough for offices sharing one IP. */
export const LIMITS = {
  login: { name: "login", max: 30, windowSec: 900 },
  signup: { name: "signup", max: 5, windowSec: 3600 },
  forgot: { name: "forgot", max: 10, windowSec: 3600 },
  invite_accept: { name: "invite_accept", max: 20, windowSec: 3600 },
  public_form: { name: "public_form", max: 20, windowSec: 3600 },
  chat: { name: "chat", max: 60, windowSec: 3600 },
  lookup: { name: "lookup", max: 300, windowSec: 600 },
} satisfies Record<string, Limit>;

/**
 * Counts a hit for (limit, subject) and returns false when over the limit.
 * subject is usually hashIp(clientIp(headers)); it can include another id (e.g. an assistant).
 */
export async function rateLimit(db: Pick<Db, "query">, limit: Limit, subject: string): Promise<boolean> {
  const now = Date.now();
  const windowStart = new Date(now - (now % (limit.windowSec * 1000)));
  const [row] = await db.query<{ hits: number }>(
    `INSERT INTO rate_limits (key, window_start) VALUES ($1, $2)
     ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits`,
    [`${limit.name}:${subject}`, windowStart],
  );
  if (Math.random() < 0.01) void purgeOldRecords(db).catch(() => {});
  if (row.hits > limit.max) {
    if (row.hits === limit.max + 1) await securityEvent(db, { kind: `rate_limited.${limit.name}`, ipHash: subject.split(":")[0] });
    return false;
  }
  return true;
}

/** Convenience: limit by caller IP from request headers. */
export async function limitByIp(db: Pick<Db, "query">, limit: Limit, headers: Headers, extra = ""): Promise<boolean> {
  return rateLimit(db, limit, hashIp(clientIp(headers)) + (extra ? `:${extra}` : ""));
}

export async function securityEvent(
  db: Pick<Db, "query">,
  e: { kind: string; ipHash?: string | null; userId?: string | null; detail?: Record<string, unknown> },
) {
  console.warn(`[security] ${e.kind}`, JSON.stringify({ ip: e.ipHash ?? null, user: e.userId ?? null, ...(e.detail ?? {}) }));
  await db.query(`INSERT INTO security_events (kind, ip_hash, user_id, detail) VALUES ($1,$2,$3,$4)`, [
    e.kind,
    e.ipHash ?? null,
    e.userId ?? null,
    JSON.stringify(e.detail ?? {}),
  ]);
}

/** Retention promised in the privacy policy. Safe to run any time. */
export async function purgeOldRecords(db: Pick<Db, "query">) {
  await db.query(`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`);
  await db.query(`DELETE FROM login_attempts WHERE created_at < now() - interval '30 days'`);
  await db.query(`DELETE FROM sessions WHERE expires_at < now()`);
  await db.query(`DELETE FROM password_resets WHERE expires_at < now() - interval '30 days'`);
  await db.query(`DELETE FROM security_events WHERE created_at < now() - interval '12 months'`);
}
