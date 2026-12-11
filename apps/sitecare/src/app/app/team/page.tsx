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
