import { Button, Card, CardHeader } from "./ui";
import { InviteForm, type AccountState } from "./account-forms";

type Role = "owner" | "admin" | "member";
type Props = {
  me: { id: string; role: Role };
  members: { user_id: string; name: string; email: string; role: Role }[];
  invites: { id: string; email: string; role: string; expires_at: Date }[];
  orgs: { id: string; name: string; role: Role }[];
  currentOrgId: string;
  invite: (s: AccountState, fd: FormData) => Promise<AccountState>;
  revoke: (fd: FormData) => Promise<void>;
  remove: (fd: FormData) => Promise<void>;
  changeRole: (fd: FormData) => Promise<void>;
  switchTo: (fd: FormData) => Promise<void>;
};

const ROLE_LABEL: Record<string, string> = { owner: "Owner", admin: "Admin", member: "Member" };

/** Team page body shared by every product. */
export function TeamPanel(p: Props) {
  const admin = p.me.role === "owner" || p.me.role === "admin";
  return (
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
      <div className="space-y-6">
        <Card>
          <CardHeader title="Members" sub={`${p.members.length} ${p.members.length === 1 ? "person" : "people"}`} />
          <ul className="divide-y divide-line text-sm">
            {p.members.map((m) => (
              <li key={m.user_id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <span><span className="font-medium">{m.name}</span>{m.user_id === p.me.id && <span className="text-ink-3"> (you)</span>}<span className="block text-xs text-ink-3">{m.email}</span></span>
                <span className="flex items-center gap-2">
                  {p.me.role === "owner" && m.role !== "owner" ? (
                    <form action={p.changeRole} className="flex items-center gap-1">
                      <input type="hidden" name="userId" value={m.user_id} />
                      <input type="hidden" name="role" value={m.role === "admin" ? "member" : "admin"} />
                      <span className="text-xs rounded-full px-2 py-0.5 bg-paper">{ROLE_LABEL[m.role]}</span>
                      <Button size="sm" variant="secondary">{m.role === "admin" ? "Make member" : "Make admin"}</Button>
                    </form>
                  ) : (
                    <span className="text-xs rounded-full px-2 py-0.5 bg-paper">{ROLE_LABEL[m.role]}</span>
                  )}
                  {admin && m.role !== "owner" && m.user_id !== p.me.id && (p.me.role === "owner" || m.role === "member") && (
                    <form action={p.remove}><input type="hidden" name="userId" value={m.user_id} /><Button size="sm" variant="danger">Remove</Button></form>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        {p.invites.length > 0 && (
          <Card>
            <CardHeader title="Pending invitations" />
            <ul className="divide-y divide-line text-sm">
              {p.invites.map((i) => (
                <li key={i.id} className="px-5 py-3 flex justify-between items-center gap-3">
                  <span>{i.email} <span className="text-xs text-ink-3">· {ROLE_LABEL[i.role]} · expires {new Date(i.expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></span>
                  {admin && <form action={p.revoke}><input type="hidden" name="id" value={i.id} /><Button size="sm" variant="secondary">Cancel</Button></form>}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {p.orgs.length > 1 && (
          <Card>
            <CardHeader title="Your workspaces" sub="You belong to more than one." />
            <ul className="divide-y divide-line text-sm">
              {p.orgs.map((o) => (
                <li key={o.id} className="px-5 py-3 flex justify-between items-center">
                  <span>{o.name} <span className="text-xs text-ink-3">· {ROLE_LABEL[o.role]}</span></span>
                  {o.id === p.currentOrgId ? <span className="text-xs text-ink-3">Current</span> : (
                    <form action={p.switchTo}><input type="hidden" name="orgId" value={o.id} /><Button size="sm" variant="secondary">Switch</Button></form>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      {admin ? (
        <Card><CardHeader title="Invite someone" sub="They get an email with a link that works for 7 days." /><div className="p-5"><InviteForm action={p.invite} canInviteAdmins={p.me.role === "owner"} /></div></Card>
      ) : (
        <Card className="p-5 text-sm text-ink-2">Ask an owner or admin to invite new people.</Card>
      )}
    </div>
  );
}
