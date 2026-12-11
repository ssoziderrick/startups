import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireCtx } from "@/lib/session";
import { getSite, hourlySeries, listClients, listIncidents, listMaintenance, recentChecks } from "@/lib/data";
import { checkNow, deleteMaintenance, deleteSite, togglePause } from "@/app/actions";
import { Button, Card, CardHeader, DaysBadge, Empty, StatusLabel } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { daysUntil, fmtDate, fmtDateTime, fmtDuration, fmtUptime, timeAgo } from "@/lib/format";
import { PLATFORMS } from "@/lib/plans";
import { ResponseChart } from "./chart";
import { MaintenanceForm } from "./maintenance-form";
import { SiteForm } from "../site-form";
import { AutoRefresh } from "@startups/ui/auto-refresh";

const platformName = Object.fromEntries(PLATFORMS);

export default async function SitePage({ params }: PageProps<"/app/sites/[id]">) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const site = await getSite(ctx.org.id, id);
  if (!site) notFound();
  const [series, checks, incidents, maintenance, clients] = await Promise.all([
    hourlySeries(site.id, 48),
    recentChecks(site.id, 12),
    listIncidents(ctx.org.id, { siteId: site.id, limit: 10 }),
    listMaintenance(ctx.org.id, { siteId: site.id, limit: 20 }),
    listClients(ctx.org.id),
  ]);
  const sslDays = daysUntil(site.ssl_expires_at);
  const domainDays = daysUntil(site.domain_expires_at);

  return (
    <>
      <AutoRefresh seconds={60} />
      <Link href="/app" className="text-sm text-ink-2 hover:text-ink">← Sites</Link>
      <div className="flex flex-wrap items-start justify-between gap-4 mt-2 mb-6">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight truncate">{site.name}</h1>
            <StatusLabel status={site.status} paused={site.paused} />
          </div>
          <p className="text-sm text-ink-2 mt-1">
            <a href={site.url} target="_blank" rel="noopener noreferrer" className="hover:underline underline-offset-2">{site.url}</a>
            {" · "}{platformName[site.platform] ?? site.platform}
            {site.client_name && <> · <Link className="hover:underline" href={`/app/clients/${site.client_id}`}>{site.client_name}</Link></>}
          </p>
          {site.last_error && site.status !== "up" && <p className="text-sm text-down mt-2">Last error: {site.last_error}</p>}
        </div>
        <div className="flex gap-2">
          <form action={checkNow}><input type="hidden" name="id" value={site.id} /><Submit variant="secondary" size="sm" pending="Checking…">Check now</Submit></form>
          <form action={togglePause}><input type="hidden" name="id" value={site.id} /><Button variant="secondary" size="sm">{site.paused ? "Resume" : "Pause"}</Button></form>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Metric label="Uptime, 30 days" value={fmtUptime(site.uptime_30d)} />
        <Metric label="Avg response, 30 days" value={site.avg_ms_30d != null ? `${site.avg_ms_30d} ms` : "-"} sub={`Last check ${timeAgo(site.last_checked_at)}`} />
        <Metric label="SSL certificate" value={<DaysBadge days={sslDays} error={site.ssl_error} />} sub={site.ssl_error ?? (site.ssl_expires_at ? `${site.ssl_issuer ?? "Unknown issuer"} · ${fmtDate(site.ssl_expires_at)}` : "Not checked yet")} />
        <Metric label="Domain registration" value={<DaysBadge days={domainDays} error={site.domain_error} />} sub={site.domain_error ?? (site.domain_expires_at ? `Expires ${fmtDate(site.domain_expires_at)}` : "Not checked yet")} />
      </div>

      <Card className="mb-6">
        <CardHeader title="Response time, last 48 hours" sub="Hourly average of successful checks. Red marks hours with failed checks." />
        <div className="p-4"><ResponseChart data={series.map((p) => ({ t: new Date(p.hour).toISOString(), ms: p.avg_ms, fails: p.fails }))} /></div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader title="Maintenance log" sub="Shown to your client in their monthly report." />
          <div className="p-5 border-b border-line"><MaintenanceForm siteId={site.id} /></div>
          {maintenance.length === 0 ? (
            <p className="px-5 py-6 text-sm text-ink-3">Nothing logged yet. Record updates, backups and fixes as you do them.</p>
          ) : (
            <ul className="divide-y divide-line">
              {maintenance.map((m) => (
                <li key={m.id} className="px-5 py-3 flex gap-3 text-sm">
                  <span className="num text-xs text-ink-3 w-20 shrink-0 pt-0.5">{m.performed_on}</span>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-medium rounded bg-paper px-1.5 py-0.5 mr-2">{m.category}</span>
                    {m.note}
                  </div>
                  <form action={deleteMaintenance}>
                    <input type="hidden" name="id" value={m.id} /><input type="hidden" name="siteId" value={site.id} />
                    <button className="text-xs text-ink-3 hover:text-down" aria-label="Delete entry">Remove</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Incidents" />
            {incidents.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-3">No downtime recorded.</p>
            ) : (
              <ul className="divide-y divide-line">
                {incidents.map((i) => (
                  <li key={i.id} className="px-5 py-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <span>{fmtDateTime(i.started_at)}</span>
                      <span className={i.resolved_at ? "text-ink-2" : "text-down font-medium"}>
                        {i.resolved_at ? fmtDuration(Math.max(1, Math.round((+new Date(i.resolved_at) - +new Date(i.started_at)) / 60000))) : "Ongoing"}
                      </span>
                    </div>
                    {i.reason && <p className="text-xs text-ink-3 mt-0.5">{i.reason}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Latest checks" />
            {checks.length === 0 ? <Empty title="No checks yet" body="The first check runs within a few minutes." /> : (
              <table className="w-full text-sm">
                <tbody>
                  {checks.map((c, idx) => (
                    <tr key={idx} className="border-b border-line last:border-0">
                      <td className="px-5 py-2 text-xs text-ink-3">{fmtDateTime(c.checked_at)}</td>
                      <td className={`px-3 py-2 text-xs ${c.ok ? "text-up" : "text-down"}`}>{c.ok ? `OK ${c.status_code}` : c.error}</td>
                      <td className="px-5 py-2 text-right num text-xs text-ink-2">{c.response_ms} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      </div>

      <Card className="mb-6">
        <CardHeader title="Site settings" />
        <div className="p-5"><SiteForm site={site} clients={clients} /></div>
      </Card>

      {can(ctx, "delete") && (
        <Card className="border-down/30">
          <div className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold">Delete this site</h2>
              <p className="text-sm text-ink-2">Removes the site and all of its check history, incidents and maintenance entries.</p>
            </div>
            <form action={deleteSite}><input type="hidden" name="id" value={site.id} /><Button variant="danger" size="sm">Delete site</Button></form>
          </div>
        </Card>
      )}
    </>
  );
}

function Metric({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-lg border border-line bg-card px-4 py-3.5 min-w-0">
      <p className="text-xs text-ink-3">{label}</p>
      <div className="num text-xl font-semibold mt-1">{value}</div>
      {sub && <p className="text-xs text-ink-3 mt-0.5 truncate" title={sub}>{sub}</p>}
    </div>
  );
}
