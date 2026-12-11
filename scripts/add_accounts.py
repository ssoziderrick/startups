"""Adds password reset, team invites and workspace switching to a product app.

usage: python scripts/add_accounts.py <app_id> "<Product Name>"
Idempotent: files are rewritten, nav and login links are only added once.
"""
import os, re, sys

app, name = sys.argv[1], sys.argv[2]
root = os.path.join(os.path.dirname(__file__), "..", "apps", app, "src")

def w(rel, text):
    p = os.path.join(root, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(text.lstrip("\n"))

w("app/account-actions.ts", f'''
"use server";

import {{ redirect }} from "next/navigation";
import {{ revalidatePath }} from "next/cache";
import {{ appOrigin }} from "@startups/platform/origin";
import {{ requestPasswordReset, resetPassword }} from "@startups/platform/recovery";
import {{ acceptInvite, inviteMember, removeMember, revokeInvite, setRole }} from "@startups/platform/team";
import {{ getSessionUser }} from "@startups/platform/auth";
import type {{ AccountState }} from "@startups/ui/account-forms";
import {{ cookies }} from "next/headers";
import {{ db }} from "@/lib/db";
import {{ PRODUCT, requireCtx, startSession, switchOrg }} from "@/lib/session";

const PRODUCT_NAME = "{name}";
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function forgotAction(_: AccountState, fd: FormData): Promise<AccountState> {{
  const r = await requestPasswordReset(await db(), {{ email: s(fd, "email"), origin: await appOrigin(), productName: PRODUCT_NAME }});
  return "error" in r ? {{ error: r.error, values: {{ email: s(fd, "email") }} }} : {{ ok: r.ok }};
}}

export async function resetAction(_: AccountState, fd: FormData): Promise<AccountState> {{
  const r = await resetPassword(await db(), s(fd, "token"), String(fd.get("password") ?? ""), String(fd.get("confirm") ?? ""));
  if ("error" in r) return {{ error: r.error }};
  await startSession(r.userId);
  redirect("/app");
}}

export async function acceptInviteAction(_: AccountState, fd: FormData): Promise<AccountState> {{
  const d = await db();
  const signedIn = await getSessionUser(d, (await cookies()).get(`${{PRODUCT}}_session`)?.value);
  const r = await acceptInvite(d, PRODUCT, s(fd, "token"), fd, signedIn);
  if ("error" in r) return {{ error: r.error, values: {{ name: s(fd, "name") }} }};
  if (!signedIn || signedIn.id !== r.userId) await startSession(r.userId);
  await switchOrg(r.userId, r.orgId);
  redirect("/app");
}}

export async function inviteAction(_: AccountState, fd: FormData): Promise<AccountState> {{
  const ctx = await requireCtx();
  const r = await inviteMember(await db(), ctx, {{ email: s(fd, "email"), role: s(fd, "role"), origin: await appOrigin(), productName: PRODUCT_NAME }});
  revalidatePath("/app/team");
  return "error" in r ? {{ error: r.error, values: {{ email: s(fd, "email") }} }} : r;
}}

export async function revokeAction(fd: FormData) {{
  await revokeInvite(await db(), await requireCtx(), s(fd, "id"));
  revalidatePath("/app/team");
}}

export async function removeAction(fd: FormData) {{
  await removeMember(await db(), await requireCtx(), s(fd, "userId"));
  revalidatePath("/app/team");
}}

export async function roleAction(fd: FormData) {{
  await setRole(await db(), await requireCtx(), s(fd, "userId"), s(fd, "role"));
  revalidatePath("/app/team");
}}

export async function switchAction(fd: FormData) {{
  const ctx = await requireCtx();
  await switchOrg(ctx.user.id, s(fd, "orgId"));
  redirect("/app");
}}
''')

w("app/(auth)/forgot/page.tsx", '''
import Link from "next/link";
import { ForgotForm } from "@startups/ui/account-forms";
import { forgotAction } from "@/app/account-actions";

export const metadata = { title: "Reset your password" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="text-sm text-ink-2 mt-1.5">Enter your email and we&apos;ll send you a link. <Link href="/login" className="text-brand underline underline-offset-2">Back to log in</Link></p>
      <ForgotForm action={forgotAction} />
    </>
  );
}
''')

w("app/(auth)/reset/[token]/page.tsx", '''
import Link from "next/link";
import { resetTokenValid } from "@startups/platform/recovery";
import { ResetForm } from "@startups/ui/account-forms";
import { db } from "@/lib/db";
import { resetAction } from "@/app/account-actions";

export const metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ok = await resetTokenValid(await db(), token);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      {ok ? (
        <>
          <p className="text-sm text-ink-2 mt-1.5">You&apos;ll be signed out on every other device.</p>
          <ResetForm action={resetAction} token={token} />
        </>
      ) : (
        <p className="text-sm text-ink-2 mt-3">This link is invalid, already used or expired. <Link href="/forgot" className="text-brand underline underline-offset-2">Request a new one</Link>.</p>
      )}
    </>
  );
}
''')

w("app/(auth)/invite/[token]/page.tsx", '''
import Link from "next/link";
import { cookies } from "next/headers";
import { getSessionUser } from "@startups/platform/auth";
import { inviteInfo } from "@startups/platform/team";
import { AcceptInviteForm } from "@startups/ui/account-forms";
import { db } from "@/lib/db";
import { PRODUCT } from "@/lib/session";
import { acceptInviteAction } from "@/app/account-actions";

export const metadata = { title: "Join your team", robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const d = await db();
  const info = await inviteInfo(d, PRODUCT, token);
  if (!info)
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Invitation not valid</h1>
        <p className="text-sm text-ink-2 mt-3">It may have been used, cancelled or have expired. Ask the person who invited you to send a new one, or <Link href="/login" className="text-brand underline underline-offset-2">log in</Link>.</p>
      </>
    );
  const me = await getSessionUser(d, (await cookies()).get(`${PRODUCT}_session`)?.value);
  const mode = me?.email === info.email ? "signed-in" : info.hasAccount ? "password" : "new";
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Join {info.orgName}</h1>
      <p className="text-sm text-ink-2 mt-1.5">
        You were invited as {info.role === "admin" ? "an admin" : "a member"} with <span className="font-medium text-ink">{info.email}</span>.
        {mode === "password" && " Enter your password to accept."}
        {mode === "new" && " Choose your name and a password to create your account."}
      </p>
      <AcceptInviteForm action={acceptInviteAction} token={token} mode={mode} />
    </>
  );
}
''')

w("app/app/team/page.tsx", '''
import { listTeam } from "@startups/platform/team";
import { TeamPanel } from "@startups/ui/team-panel";
import { db } from "@/lib/db";
import { listOrgs, requireCtx } from "@/lib/session";
import { inviteAction, removeAction, revokeAction, roleAction, switchAction } from "@/app/account-actions";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const ctx = await requireCtx();
  const { members, invites } = await listTeam(await db(), ctx.org.id);
  const orgs = await listOrgs(ctx.user.id);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">People who can use {ctx.org.name}.</p>
      <TeamPanel me={{ id: ctx.user.id, role: ctx.role }} members={members} invites={invites} orgs={orgs} currentOrgId={ctx.org.id}
        invite={inviteAction} revoke={revokeAction} remove={removeAction} changeRole={roleAction} switchTo={switchAction} />
    </>
  );
}
''')

# session.ts: export listOrgs and switchOrg
p = os.path.join(root, "lib", "session.ts"); s = open(p, encoding="utf-8").read()
s = re.sub(r"export const \{ startSession, endSession, getCtx, requireCtx \}", "export const { startSession, endSession, getCtx, requireCtx, listOrgs, switchOrg }", s)
open(p, "w", encoding="utf-8", newline="\n").write(s)
assert "switchOrg" in s, "session.ts not updated"

# nav: add Team before Settings (or at the end)
p = os.path.join(root, "app", "app", "nav.tsx"); s = open(p, encoding="utf-8").read()
if '"/app/team"' not in s:
    if '["/app/settings"' in s:
        s = s.replace('  ["/app/settings"', '  ["/app/team", "Team"],\n  ["/app/settings"', 1)
    else:
        s = re.sub(r"(\n\] as const;)", '\n  ["/app/team", "Team"],\\1', s, count=1)
    open(p, "w", encoding="utf-8", newline="\n").write(s)
assert '"/app/team"' in s, "nav not updated"

# login page: forgot link
p = os.path.join(root, "app", "(auth)", "login", "page.tsx"); s = open(p, encoding="utf-8").read()
if "/forgot" not in s:
    s = s.replace("<LoginForm />", '<LoginForm />\n      <p className="mt-4 text-sm"><Link href="/forgot" className="text-ink-2 underline underline-offset-2 hover:text-ink">Forgot your password?</Link></p>', 1)
    if "import Link" not in s:
        s = 'import Link from "next/link";\n' + s
    open(p, "w", encoding="utf-8", newline="\n").write(s)
assert "/forgot" in s, "login page not updated"
print("added accounts to", app)
