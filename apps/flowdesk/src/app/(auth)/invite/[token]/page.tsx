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
