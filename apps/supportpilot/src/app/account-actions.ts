"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { appOrigin } from "@startups/platform/origin";
import { callerKey } from "@startups/platform/next-request";
import { requestPasswordReset, resetPassword } from "@startups/platform/recovery";
import { acceptInvite, inviteMember, removeMember, revokeInvite, setRole } from "@startups/platform/team";
import { getSessionUser } from "@startups/platform/auth";
import type { AccountState } from "@startups/ui/account-forms";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { PRODUCT, requireCtx, startSession, switchOrg } from "@/lib/session";

const PRODUCT_NAME = "SupportPilot";
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function forgotAction(_: AccountState, fd: FormData): Promise<AccountState> {
  const r = await requestPasswordReset(await db(), { email: s(fd, "email"), origin: await appOrigin(), productName: PRODUCT_NAME, caller: await callerKey() });
  return "error" in r ? { error: r.error, values: { email: s(fd, "email") } } : { ok: r.ok };
}

export async function resetAction(_: AccountState, fd: FormData): Promise<AccountState> {
  const r = await resetPassword(await db(), s(fd, "token"), String(fd.get("password") ?? ""), String(fd.get("confirm") ?? ""));
  if ("error" in r) return { error: r.error };
  await startSession(r.userId);
  redirect("/app");
}

export async function acceptInviteAction(_: AccountState, fd: FormData): Promise<AccountState> {
  const d = await db();
  const signedIn = await getSessionUser(d, (await cookies()).get(`${PRODUCT}_session`)?.value);
  const r = await acceptInvite(d, PRODUCT, s(fd, "token"), fd, signedIn, await callerKey());
  if ("error" in r) return { error: r.error, values: { name: s(fd, "name") } };
  if (!signedIn || signedIn.id !== r.userId) await startSession(r.userId);
  await switchOrg(r.userId, r.orgId);
  redirect("/app");
}

export async function inviteAction(_: AccountState, fd: FormData): Promise<AccountState> {
  const ctx = await requireCtx();
  const r = await inviteMember(await db(), ctx, { email: s(fd, "email"), role: s(fd, "role"), origin: await appOrigin(), productName: PRODUCT_NAME });
  revalidatePath("/app/team");
  return "error" in r ? { error: r.error, values: { email: s(fd, "email") } } : r;
}

export async function revokeAction(fd: FormData) {
  await revokeInvite(await db(), await requireCtx(), s(fd, "id"));
  revalidatePath("/app/team");
}

export async function removeAction(fd: FormData) {
  await removeMember(await db(), await requireCtx(), s(fd, "userId"));
  revalidatePath("/app/team");
}

export async function roleAction(fd: FormData) {
  await setRole(await db(), await requireCtx(), s(fd, "userId"), s(fd, "role"));
  revalidatePath("/app/team");
}

export async function switchAction(fd: FormData) {
  const ctx = await requireCtx();
  await switchOrg(ctx.user.id, s(fd, "orgId"));
  redirect("/app");
}
