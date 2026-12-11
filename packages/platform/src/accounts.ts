/**
 * Sign-up and login logic shared by every product. Framework-free: returns either
 * an error message for the form or the user id to start a session for.
 */
import { z } from "zod";
import { audit, hashPassword, isLoginLocked, recordLoginAttempt, verifyPassword } from "./auth";
import type { Db } from "./db";
import { LIMITS, rateLimit, securityEvent } from "./security";

const TERMS_VERSION = "2026-12-11"; // keep in step with @startups/ui/legal

export type AuthResult = { error: string; values?: Record<string, string> } | { userId: string };

const signupSchema = z.object({
  name: z.string().min(2, "Enter your name.").max(80),
  org: z.string().min(2, "Enter your business name.").max(80),
  email: z.email("Enter a valid email address.").max(200).toLowerCase(),
  password: z.string().min(10, "Use at least 10 characters for your password.").max(200),
});

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** caller: salted IP hash from callerKey(); omitted only in scripts and tests. */
export async function signupWithForm(db: Db, product: string, fd: FormData, caller?: string): Promise<AuthResult> {
  const values = { name: s(fd, "name"), org: s(fd, "org"), email: s(fd, "email") };
  if (fd.get("terms") !== "on") return { error: "Please agree to the terms of service to create an account.", values };
  if (caller && !(await rateLimit(db, LIMITS.signup, caller)))
    return { error: "Too many sign-ups from your network. Please try again in an hour.", values };
  const parsed = signupSchema.safeParse({ ...values, password: String(fd.get("password") ?? "") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form.", values };
  const { name, org, email, password } = parsed.data;
  const hash = await hashPassword(password);
  try {
    const userId = await db.transaction(async (tx) => {
      const [u] = await tx.query<{ id: string }>(
        `INSERT INTO users (email, name, password_hash, terms_accepted_at, terms_version) VALUES ($1,$2,$3,now(),$4) RETURNING id`,
        [email, name, hash, TERMS_VERSION],
      );
      const [o] = await tx.query<{ id: string }>(`INSERT INTO organizations (name, product) VALUES ($1,$2) RETURNING id`, [org, product]);
      await tx.query(`INSERT INTO memberships (org_id, user_id, role) VALUES ($1,$2,'owner')`, [o.id, u.id]);
      await audit(tx, { orgId: o.id, userId: u.id, action: "account.created" });
      return u.id;
    });
    return { userId };
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { error: "An account with that email already exists. Try logging in.", values };
    throw e;
  }
}

/**
 * One login (users table) works across products. If the user exists but has no
 * organisation for this product yet, one is created so they can start using it.
 */
export async function loginWithForm(db: Db, product: string, fd: FormData, caller?: string): Promise<AuthResult> {
  const email = s(fd, "email").toLowerCase().slice(0, 200);
  const password = String(fd.get("password") ?? "").slice(0, 200);
  if (!email || !password) return { error: "Enter your email and password.", values: { email } };
  // Per-IP limit stops one address guessing across many accounts; the per-email lock stops guessing one account.
  if (caller && !(await rateLimit(db, LIMITS.login, caller)))
    return { error: "Too many sign-in attempts from your network. Wait 15 minutes and try again.", values: { email } };
  if (await isLoginLocked(db, email)) {
    await securityEvent(db, { kind: "login.locked", ipHash: caller, detail: { email } });
    return { error: "Too many failed attempts. Wait 15 minutes and try again.", values: { email } };
  }
  const [u] = await db.query<{ id: string; name: string; password_hash: string }>(
    `SELECT id, name, password_hash FROM users WHERE email = $1`,
    [email],
  );
  // Always hash, so timing doesn't reveal whether the email exists.
  const ok = await verifyPassword(password, u?.password_hash ?? "scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA==$AAAA");
  await recordLoginAttempt(db, email, Boolean(u && ok));
  if (!u || !ok) {
    await securityEvent(db, { kind: "login.failed", ipHash: caller, userId: u?.id ?? null });
    return { error: "Email or password is incorrect.", values: { email } };
  }
  const has = await db.query(
    `SELECT 1 FROM memberships m JOIN organizations o ON o.id = m.org_id WHERE m.user_id = $1 AND o.product = $2`,
    [u.id, product],
  );
  if (!has.length) {
    await db.transaction(async (tx) => {
      const [o] = await tx.query<{ id: string }>(`INSERT INTO organizations (name, product) VALUES ($1,$2) RETURNING id`, [
        `${u.name}'s workspace`,
        product,
      ]);
      await tx.query(`INSERT INTO memberships (org_id, user_id, role) VALUES ($1,$2,'owner')`, [o.id, u.id]);
    });
  }
  return { userId: u.id };
}
