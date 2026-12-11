/** Team members, roles and email invitations. Framework-free; callers pass the acting user's context. */
import { z } from "zod";
import { audit, hashPassword, isLoginLocked, recordLoginAttempt, verifyPassword } from "./auth";
import type { Db } from "./db";
import { sendEmail } from "./email";
import { hashToken, newToken, validTokenShape } from "./tokens";
import { LIMITS, rateLimit, securityEvent } from "./security";

type Role = "owner" | "admin" | "member";
export type Actor = { user: { id: string; name: string }; org: { id: string; name: string }; role: Role };
export type Member = { user_id: string; name: string; email: string; role: Role; created_at: Date };
export type Invite = { id: string; email: string; role: "admin" | "member"; expires_at: Date; created_at: Date };

const MAX_PENDING = 20;
const isAdmin = (r: Role) => r === "owner" || r === "admin";

export async function listTeam(db: Db, orgId: string) {
  const members = await db.query<Member>(
    `SELECT u.id AS user_id, u.name, u.email, m.role, m.created_at FROM memberships m JOIN users u ON u.id=m.user_id
     WHERE m.org_id=$1 ORDER BY (m.role='owner') DESC, m.created_at`,
    [orgId],
  );
  const invites = await db.query<Invite>(
    `SELECT id, email, role, expires_at, created_at FROM invitations WHERE org_id=$1 AND accepted_at IS NULL AND expires_at > now() ORDER BY created_at DESC`,
    [orgId],
  );
  return { members, invites };
}

/** Creates an invitation and emails it. Returns the link too, so it can be shared by hand when email isn't set up. */
export async function inviteMember(db: Db, a: Actor, input: { email: string; role: string; origin: string; productName: string }) {
  if (!isAdmin(a.role)) return { error: "Only owners and admins can invite people." };
  const p = z.object({ email: z.email("Enter a valid email address.").max(200), role: z.enum(["admin", "member"]) }).safeParse({ email: input.email.trim().toLowerCase(), role: input.role });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Please check the form." };
  const { email, role } = p.data;
  if (role === "admin" && a.role !== "owner") return { error: "Only the owner can invite admins." };
  const already = await db.query(`SELECT 1 FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.org_id=$1 AND u.email=$2`, [a.org.id, email]);
  if (already.length) return { error: "That person is already on the team." };
  const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM invitations WHERE org_id=$1 AND accepted_at IS NULL AND expires_at > now()`, [a.org.id]);
  if (n >= MAX_PENDING) return { error: `You can have up to ${MAX_PENDING} pending invitations.` };
  const { token, hash } = newToken();
  await db.transaction(async (tx) => {
    await tx.query(`DELETE FROM invitations WHERE org_id=$1 AND email=$2 AND accepted_at IS NULL`, [a.org.id, email]);
    await tx.query(
      `INSERT INTO invitations (org_id, email, role, token_hash, invited_by, expires_at) VALUES ($1,$2,$3,$4,$5, now() + interval '7 days')`,
      [a.org.id, email, role, hash, a.user.id],
    );
    await audit(tx, { orgId: a.org.id, userId: a.user.id, action: "team.invited", detail: { email, role } });
  });
  const link = `${input.origin}/invite/${token}`;
  const status = await sendEmail(db, {
    orgId: a.org.id,
    to: email,
    subject: `${a.user.name} invited you to ${a.org.name} on ${input.productName}`,
    text: `Hello,\n\n${a.user.name} invited you to join ${a.org.name} on ${input.productName}.\n\nAccept the invitation (valid for 7 days):\n${link}\n\nIf you weren't expecting this, you can ignore this email.`,
  });
  return { ok: status === "sent" ? `Invitation emailed to ${email}.` : `Invitation created for ${email}. Email sending isn't set up, so share this link with them yourself.`, link };
}

export async function revokeInvite(db: Db, a: Actor, inviteId: string) {
  if (!isAdmin(a.role) || !z.uuid().safeParse(inviteId).success) return;
  await db.query(`DELETE FROM invitations WHERE id=$1 AND org_id=$2 AND accepted_at IS NULL`, [inviteId, a.org.id]);
}

export async function removeMember(db: Db, a: Actor, userId: string) {
  if (!z.uuid().safeParse(userId).success) return { error: "Member not found." };
  if (userId === a.user.id) return { error: "You can't remove yourself." };
  const [m] = await db.query<{ role: Role }>(`SELECT role FROM memberships WHERE org_id=$1 AND user_id=$2`, [a.org.id, userId]);
  if (!m) return { error: "Member not found." };
  if (m.role === "owner") return { error: "The owner can't be removed." };
  if (!(a.role === "owner" || (a.role === "admin" && m.role === "member"))) return { error: "You don't have permission to remove this person." };
  await db.transaction(async (tx) => {
    await tx.query(`DELETE FROM memberships WHERE org_id=$1 AND user_id=$2`, [a.org.id, userId]);
    await audit(tx, { orgId: a.org.id, userId: a.user.id, action: "team.removed", detail: { userId } });
  });
  return { ok: "Removed from the team." };
}

export async function setRole(db: Db, a: Actor, userId: string, role: string) {
  if (a.role !== "owner") return { error: "Only the owner can change roles." };
  if (!z.uuid().safeParse(userId).success || !["admin", "member"].includes(role)) return { error: "Invalid change." };
  const rows = await db.query(`UPDATE memberships SET role=$3 WHERE org_id=$1 AND user_id=$2 AND role <> 'owner' RETURNING 1`, [a.org.id, userId, role]);
  if (!rows.length) return { error: "Member not found." };
  await audit(db, { orgId: a.org.id, userId: a.user.id, action: "team.role_changed", detail: { userId, role } });
  return { ok: "Role updated." };
}

export type InviteInfo = { orgName: string; email: string; role: string; hasAccount: boolean };

export async function inviteInfo(db: Db, product: string, token: string): Promise<InviteInfo | null> {
  if (!validTokenShape(token)) return null;
  const [i] = await db.query<{ org_name: string; email: string; role: string; has_account: boolean }>(
    `SELECT o.name AS org_name, i.email, i.role, EXISTS (SELECT 1 FROM users u WHERE u.email=i.email) AS has_account
     FROM invitations i JOIN organizations o ON o.id=i.org_id
     WHERE i.token_hash=$1 AND o.product=$2 AND i.accepted_at IS NULL AND i.expires_at > now()`,
    [hashToken(token), product],
  );
  return i ? { orgName: i.org_name, email: i.email, role: i.role, hasAccount: i.has_account } : null;
}

/**
 * Accepts an invitation. People with an account confirm with their password (or are already
 * signed in as the invited email); new people choose a name and password. Returns user and org ids.
 */
export async function acceptInvite(
  db: Db,
  product: string,
  token: string,
  fd: FormData,
  signedIn: { id: string; email: string } | null,
  caller?: string,
): Promise<{ error: string } | { userId: string; orgId: string }> {
  if (caller && !(await rateLimit(db, LIMITS.invite_accept, caller))) return { error: "Too many attempts from your network. Please try again in an hour." };
  const info = await inviteInfo(db, product, token);
  if (!info) return { error: "This invitation is invalid, already used or expired." };
  const password = String(fd.get("password") ?? "");
  let userId: string;
  if (signedIn && signedIn.email === info.email) {
    userId = signedIn.id;
  } else if (info.hasAccount) {
    if (await isLoginLocked(db, info.email)) return { error: "Too many failed attempts. Wait 15 minutes and try again." };
    const [u] = await db.query<{ id: string; password_hash: string }>(`SELECT id, password_hash FROM users WHERE email=$1`, [info.email]);
    const ok = await verifyPassword(password, u.password_hash);
    await recordLoginAttempt(db, info.email, ok);
    if (!ok) {
      await securityEvent(db, { kind: "invite.wrong_password", ipHash: caller, userId: u.id });
      return { error: "That password is incorrect." };
    }
    userId = u.id;
  } else {
    if (fd.get("terms") !== "on") return { error: "Please agree to the terms of service to create your account." };
    const p = z.object({ name: z.string().trim().min(2, "Enter your name.").max(80), password: z.string().min(10, "Use at least 10 characters for your password.").max(200) })
      .safeParse({ name: String(fd.get("name") ?? ""), password });
    if (!p.success) return { error: p.error.issues[0]?.message ?? "Please check the form." };
    const hash = await hashPassword(p.data.password);
    try {
      const [u] = await db.query<{ id: string }>(`INSERT INTO users (email, name, password_hash, terms_accepted_at, terms_version) VALUES ($1,$2,$3,now(),$4) RETURNING id`, [info.email, p.data.name, hash, "2026-12-11"]);
      userId = u.id;
    } catch (e) {
      if ((e as { code?: string }).code === "23505") return { error: "An account with this email was just created. Reload the page and enter its password." };
      throw e;
    }
  }
  const orgId = await db.transaction(async (tx) => {
    const [i] = await tx.query<{ org_id: string; role: string }>(
      `UPDATE invitations SET accepted_at=now() WHERE token_hash=$1 AND accepted_at IS NULL AND expires_at > now() RETURNING org_id, role`,
      [hashToken(token)],
    );
    if (!i) return null;
    await tx.query(`INSERT INTO memberships (org_id, user_id, role) VALUES ($1,$2,$3) ON CONFLICT (org_id, user_id) DO NOTHING`, [i.org_id, userId, i.role]);
    await audit(tx, { orgId: i.org_id, userId, action: "team.joined" });
    return i.org_id;
  });
  return orgId ? { userId, orgId } : { error: "This invitation is invalid, already used or expired." };
}
