/**
 * Password hashing and session primitives. Framework-agnostic: the app layer
 * reads/writes the cookie and passes the raw token in.
 *
 * - Passwords: scrypt (N=2^15) with a 16-byte random salt, constant-time compare.
 * - Sessions: 32 random bytes sent to the browser; only the SHA-256 hash is stored,
 *   so a database leak does not leak usable session tokens.
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import type { Db } from "./db";

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const SESSION_DAYS = 30;
const MAX_FAILED_LOGINS = 8;
const LOCK_WINDOW_MIN = 15;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, 64, PARAMS);
  return `scrypt$${PARAMS.N}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, saltB64, keyB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const key = await scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    ...PARAMS,
    N: Number(n),
  });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(db: Pick<Db, "query">, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.query(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`, [
    sha256(token),
    userId,
    expiresAt,
  ]);
  return { token, expiresAt };
}

export type SessionUser = { id: string; email: string; name: string };

export async function getSessionUser(db: Db, token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const rows = await db.query<SessionUser>(
    `SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ?? null;
}

export async function deleteSession(db: Db, token: string) {
  await db.query(`DELETE FROM sessions WHERE token_hash = $1`, [sha256(token)]);
}

/** True when the email has too many recent failed logins. */
export async function isLoginLocked(db: Db, email: string): Promise<boolean> {
  const [row] = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM login_attempts
     WHERE email = $1 AND NOT succeeded AND created_at > now() - ($2 || ' minutes')::interval`,
    [email, String(LOCK_WINDOW_MIN)],
  );
  return (row?.n ?? 0) >= MAX_FAILED_LOGINS;
}

export async function recordLoginAttempt(db: Db, email: string, succeeded: boolean) {
  await db.query(`INSERT INTO login_attempts (email, succeeded) VALUES ($1, $2)`, [email, succeeded]);
}

export async function audit(
  db: Pick<Db, "query">,
  entry: { orgId?: string | null; userId?: string | null; action: string; detail?: unknown },
) {
  await db.query(`INSERT INTO audit_log (org_id, user_id, action, detail) VALUES ($1, $2, $3, $4)`, [
    entry.orgId ?? null,
    entry.userId ?? null,
    entry.action,
    JSON.stringify(entry.detail ?? {}),
  ]);
}
