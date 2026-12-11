import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { can, requireCtx } from "@/lib/session";
import { getClient, listSites } from "@/lib/data";
import { deleteClient, rotateReportLink } from "@/app/actions";
import { Button, ButtonLink, Card, CardHeader, Empty, StatusLabel } from "@startups/ui/ui";
import { fmtUptime, hostOf } from "@/lib/format";
import { CopyField } from "./copy-field";
import { ContactForm, SendNowForm } from "./report-forms";

export default async function ClientPage({ params }: PageProps<"/app/clients/[id]">) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const client = await getClient(ctx.org.id, id);
  if (!client) notFound();
  const sites = (await listSites(ctx.org.id)).filter((s) => s.client_id === client.id);
  const h = await headers();
  const origin = process.env.APP_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const reportUrl = `${origin}/r/${client.report_token}`;
  const now = new Date();
  const months = Array.from({ length: 4 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    return { key: d.toISOString().slice(0, 7), label: d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) };
  });

  return (
    <>
      <Link href="/app/clients" className="text-sm text-ink-2 hover:text-ink">← Clients</Link>
      <h1 className="text-2xl font-semibold tracking-tight mt-2">{client.name}</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">{[client.contact_name, client.contact_email].filter(Boolean).join(" · ") || "No contact details"}</p>

      <Card className="mb-6">
        <CardHeader title="Monthly report" sub="Anyone with this link can view this client's report. Rotate it if it's shared with the wrong person." />
        <div className="p-5 space-y-4">
          <CopyField value={reportUrl} />
          <div className="flex flex-wrap gap-2">
            {months.map((m) => (
              <ButtonLink key={m.key} href={`/r/${client.report_token}?month=${m.key}`} target="_blank" variant="secondary" size="sm">{m.label}</ButtonLink>
            ))}
          </div>
          <form action={rotateReportLink}><input type="hidden" name="id" value={client.id} /><Button variant="ghost" size="sm">Rotate link</Button></form>
        </div>
      </Card>

      <Card className="mb-6">
        <CardHeader title="Report emails" sub={client.last_report_sent_at ? `Last sent ${new Date(client.last_report_sent_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.` : "No report emailed yet."} />
        <div className="p-5 space-y-5">
          <ContactForm id={client.id} name={client.contact_name ?? ""} email={client.contact_email ?? ""} reportEmails={client.report_emails} />
          {client.contact_email && <SendNowForm id={client.id} />}
        </div>
      </Card>

      <Card className="mb-6">
        <CardHeader title={`Sites (${sites.length})`} action={<ButtonLink href="/app/sites/new" size="sm" variant="secondary">Add site</ButtonLink>} />
        {sites.length === 0 ? (
          <Empty title="No sites assigned" body="Choose this client when adding a site, or edit an existing site's settings." />
        ) : (
          <ul className="divide-y divide-line">
            {sites.map((s) => (
              <li key={s.id}>
                <Link href={`/app/sites/${s.id}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-paper/60">
                  <div><p className="font-medium text-sm">{s.name}</p><p className="text-xs text-ink-3">{hostOf(s.url)}</p></div>
                  <div className="flex items-center gap-4"><span className="num text-sm">{fmtUptime(s.uptime_30d)}</span><StatusLabel status={s.status} paused={s.paused} /></div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {can(ctx, "delete") && (
        <form action={deleteClient}>
          <input type="hidden" name="id" value={client.id} />
          <Button variant="danger" size="sm">Delete client</Button>
          <span className="text-xs text-ink-3 ml-3">Sites are kept and become unassigned.</span>
        </form>
      )}
    </>
  );
}
