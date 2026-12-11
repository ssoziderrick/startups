/**
 * Next.js session + tenant context, shared by every product app.
 * Each app calls createSessionKit(product, db) once in its own src/lib/session.ts.
 */
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, deleteSession, getSessionUser, SESSION_DAYS } from "./auth";
import type { Db } from "./db";

export type Role = "owner" | "admin" | "member";
export type Ctx<S = Record<string, unknown>> = {
  user: { id: string; email: string; name: string };
  org: { id: string; name: string; plan: string; trial_ends_at: Date; payment_status: string; settings: S };
  role: Role;
};

export function createSessionKit<S = Record<string, unknown>>(product: string, db: () => Promise<Db>) {
  const COOKIE = `${product}_session`;
  const ORG_COOKIE = `${product}_org`; // which workspace to show when the user belongs to several
  const cookieOpts = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

  async function startSession(userId: string) {
    const { token, expiresAt } = await createSession(await db(), userId);
    (await cookies()).set(COOKIE, token, {
      ...cookieOpts,
      expires: expiresAt,
      maxAge: SESSION_DAYS * 86400,
    });
  }

  async function endSession() {
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (token) await deleteSession(await db(), token);
    jar.delete(COOKIE);
    jar.delete(ORG_COOKIE);
  }

  const getCtx = cache(async (): Promise<Ctx<S> | null> => {
    const jar = await cookies(); // cookie read first: marks the route dynamic
    const token = jar.get(COOKIE)?.value;
    if (!token) return null;
    const preferred = jar.get(ORG_COOKIE)?.value ?? "";
    const d = await db();
    const user = await getSessionUser(d, token);
    if (!user) return null;
    const [row] = await d.query<Ctx<S>["org"] & { role: Role }>(
      `SELECT o.id, o.name, o.plan, o.trial_ends_at, o.payment_status, o.settings, m.role
       FROM memberships m JOIN organizations o ON o.id = m.org_id
       WHERE m.user_id = $1 AND o.product = $2 ORDER BY (o.id::text = $3) DESC, m.created_at LIMIT 1`,
      [user.id, product, preferred],
    );
    if (!row) return null;
    const { role, ...org } = row;
    return { user, org, role };
  });

  async function requireCtx(): Promise<Ctx<S>> {
    const ctx = await getCtx();
    if (!ctx) redirect("/login");
    return ctx;
  }

  /** Every workspace of this product the signed-in user belongs to. */
  async function listOrgs(userId: string) {
    return (await db()).query<{ id: string; name: string; role: Role }>(
      `SELECT o.id, o.name, m.role FROM memberships m JOIN organizations o ON o.id = m.org_id
       WHERE m.user_id = $1 AND o.product = $2 ORDER BY m.created_at`,
      [userId, product],
    );
  }

  /** Switches the workspace shown, after checking the user is a member of it. */
  async function switchOrg(userId: string, orgId: string) {
    const ok = (await listOrgs(userId)).some((o) => o.id === orgId);
    if (ok) (await cookies()).set(ORG_COOKIE, orgId, { ...cookieOpts, maxAge: SESSION_DAYS * 86400 });
    return ok;
  }

  return { product, startSession, endSession, getCtx, requireCtx, listOrgs, switchOrg };
}

export function isAdmin(ctx: { role: Role }) {
  return ctx.role === "owner" || ctx.role === "admin";
}
