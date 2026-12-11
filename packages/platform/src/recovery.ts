/** Password reset: one-hour, single-use tokens; only their hashes are stored. */
import { z } from "zod";
import { audit, hashPassword } from "./auth";
import type { Db } from "./db";
import { sendEmail } from "./email";
import { hashToken, newToken, validTokenShape } from "./tokens";
import { LIMITS, rateLimit, securityEvent } from "./security";

const RESETS_PER_HOUR = 3;
export const RESET_SENT_MESSAGE = "If an account exists for that email, we've sent a link to reset the password. It works for one hour.";

export async function requestPasswordReset(db: Db, opts: { email: string; origin: string; productName: string; caller?: string }) {
  const email = opts.email.trim().toLowerCase().slice(0, 200);
  if (!z.email().safeParse(email).success) return { error: "Enter a valid email address." };
  if (opts.caller && !(await rateLimit(db, LIMITS.forgot, opts.caller)))
    return { error: "Too many reset requests from your network. Please try again in an hour." };
  const [u] = await db.query<{ id: string; name: string }>(`SELECT id, name FROM users WHERE email=$1`, [email]);
  // Same answer whether or not the account exists, so this can't be used to find accounts.
  if (!u) return { ok: RESET_SENT_MESSAGE };
  const [{ n }] = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM password_resets WHERE user_id=$1 AND created_at > now() - interval '1 hour'`,
    [u.id],
  );
  if (n >= RESETS_PER_HOUR) {
    await securityEvent(db, { kind: "password_reset.throttled", ipHash: opts.caller, userId: u.id });
    return { ok: RESET_SENT_MESSAGE };
  }
  const { token, hash } = newToken();
  await db.query(`INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1,$2, now() + interval '1 hour')`, [hash, u.id]);
  await sendEmail(db, {
    to: email,
    subject: `Reset your ${opts.productName} password`,
    text: `Hello ${u.name},\n\nSomeone (hopefully you) asked to reset your ${opts.productName} password. Use this link within one hour:\n\n${opts.origin}/reset/${token}\n\nIf you didn't ask for this, ignore this email; your password stays the same.`,
  });
  return { ok: RESET_SENT_MESSAGE };
}

export async function resetTokenValid(db: Db, token: string) {
  if (!validTokenShape(token)) return false;
  const rows = await db.query(`SELECT 1 FROM password_resets WHERE token_hash=$1 AND used_at IS NULL AND expires_at > now()`, [hashToken(token)]);
  return rows.length > 0;
}

/** Sets the new password, uses up the token and signs the user out everywhere. Returns the user id. */
export async function resetPassword(db: Db, token: string, password: string, confirm: string): Promise<{ error: string } | { userId: string }> {
  if (password.length < 10) return { error: "Use at least 10 characters for your password." };
  if (password.length > 200) return { error: "That password is too long." };
  if (password !== confirm) return { error: "The two passwords don't match." };
  if (!validTokenShape(token)) return { error: "This reset link is invalid or has expired." };
  if (!(await resetTokenValid(db, token))) return { error: "This reset link is invalid or has expired." };
  const hash = await hashPassword(password);
  const userId = await db.transaction(async (tx) => {
    const [r] = await tx.query<{ user_id: string }>(
      `UPDATE password_resets SET used_at=now() WHERE token_hash=$1 AND used_at IS NULL AND expires_at > now() RETURNING user_id`,
      [hashToken(token)],
    );
    if (!r) return null;
    await tx.query(`UPDATE users SET password_hash=$2 WHERE id=$1`, [r.user_id, hash]);
    await tx.query(`DELETE FROM sessions WHERE user_id=$1`, [r.user_id]);
    await tx.query(`UPDATE password_resets SET used_at=now() WHERE user_id=$1 AND used_at IS NULL`, [r.user_id]);
    await audit(tx, { userId: r.user_id, action: "password.reset" });
    return r.user_id;
  });
  return userId ? { userId } : { error: "This reset link is invalid or has expired." };
}
