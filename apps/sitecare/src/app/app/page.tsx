import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { listSites } from "@/lib/data";
import { ButtonLink, Card, DaysBadge, Empty, StatusDot, StatusLabel } from "@startups/ui/ui";
import { daysUntil, fmtUptime, hostOf, timeAgo } from "@/lib/format";
import { PLATFORMS } from "@/lib/plans";
import { AutoRefresh } from "@startups/ui/auto-refresh";

export const metadata = { title: "Sites" };
const platformName = Object.fromEntries(PLATFORMS);

export default async function SitesPage() {
  const ctx = await requireCtx();
  const sites = await listSites(ctx.org.id);
  const active = sites.filter((s) => !s.paused);
  const down = active.filter((s) => s.status === "down").length;
  const sslSoon = sites.filter((s) => { const d = daysUntil(s.ssl_expires_at); return d != null && d <= 30; }).length;
  const domainSoon = sites.filter((s) => { const d = daysUntil(s.domain_expires_at); return d != null && d <= 30; }).length;
  const withUptime = active.filter((s) => s.uptime_30d != null);
  const avgUptime = withUptime.length ? withUptime.reduce((a, s) => a + (s.uptime_30d ?? 0), 0) / withUptime.length : null;

  return (
    <>
      <AutoRefresh seconds={60} />
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sites</h1>
          <p className="text-sm text-ink-2 mt-1">Checked every 5 minutes. SSL every 12 hours, domains daily.</p>
        </div>
        <ButtonLink href="/app/sites/new">Add site</ButtonLink>
      </div>

      {sites.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <Stat label="Down now" value={String(down)} tone={down ? "down" : "up"} sub={`of ${active.length} monitored`} />
          <Stat label="Avg uptime, 30 days" value={fmtUptime(avgUptime)} />
          <Stat label="SSL expiring ≤ 30d" value={String(sslSoon)} tone={sslSoon ? "warn" : undefined} />
          <Stat label="Domains expiring ≤ 30d" value={String(domainSoon)} tone={domainSoon ? "warn" : undefined} />
        </div>
      )}

      <Card>
        {sites.length === 0 ? (
          <Empty
            title="Add your first site"
            body="Paste any public website address: WordPress, Webflow, Shopify or a custom build. We'll check it straight away."
            action={<ButtonLink href="/app/sites/new">Add site</ButtonLink>}
          />
        ) : (
          <>
            <table className="hidden md:table w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-3 border-b border-line">
                  <th className="font-medium px-5 py-2.5">Site</th>
                  <th className="font-medium px-3 py-2.5">Status</th>
                  <th className="font-medium px-3 py-2.5 text-right">Uptime 30d</th>
                  <th className="font-medium px-3 py-2.5 text-right">Response</th>
                  <th className="font-medium px-3 py-2.5 text-right">SSL</th>
                  <th className="font-medium px-3 py-2.5 text-right">Domain</th>
                  <th className="font-medium px-5 py-2.5 text-right">Checked</th>
                </tr>
              </thead>
              <tbody>
                {sites.map((s) => (
                  <tr key={s.id} className="border-b border-line last:border-0 hover:bg-paper/60">
                    <td className="px-5 py-3">
                      <Link href={`/app/sites/${s.id}`} className="font-medium hover:underline underline-offset-2">{s.name}</Link>
                      <div className="text-xs text-ink-3 mt-0.5">
                        {hostOf(s.url)} · {platformName[s.platform] ?? s.platform}
                        {s.client_name && <> · {s.client_name}</>}
                      </div>
                    </td>
                    <td className="px-3 py-3"><StatusLabel status={s.status} paused={s.paused} /></td>
                    <td className="px-3 py-3 text-right num">{fmtUptime(s.uptime_30d)}</td>
                    <td className="px-3 py-3 text-right num text-ink-2">{s.last_response_ms != null ? `${s.last_response_ms} ms` : "-"}</td>
                    <td className="px-3 py-3 text-right"><DaysBadge days={daysUntil(s.ssl_expires_at)} error={s.ssl_error} /></td>
                    <td className="px-3 py-3 text-right"><DaysBadge days={daysUntil(s.domain_expires_at)} error={s.domain_error} /></td>
                    <td className="px-5 py-3 text-right text-xs text-ink-3">{timeAgo(s.last_checked_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="md:hidden divide-y divide-line">
              {sites.map((s) => (
                <li key={s.id}>
                  <Link href={`/app/sites/${s.id}`} className="flex items-center gap-3 px-4 py-3.5">
                    <StatusDot status={s.status} paused={s.paused} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{s.name}</p>
                      <p className="text-xs text-ink-3 truncate">{hostOf(s.url)}</p>
                    </div>
                    <div className="text-right">
                      <p className="num text-sm">{fmtUptime(s.uptime_30d)}</p>
                      <p className="text-xs text-ink-3">SSL <DaysBadge days={daysUntil(s.ssl_expires_at)} error={s.ssl_error} /></p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "up" | "down" | "warn" }) {
  const color = tone === "down" ? "text-down" : tone === "warn" ? "text-warn" : tone === "up" ? "text-up" : "text-ink";
  return (
    <div className="rounded-lg border border-line bg-card px-4 py-3.5">
      <p className="text-xs text-ink-3">{label}</p>
      <p className={`num text-2xl font-semibold mt-1 ${color}`}>{value}</p>
      {sub && <p className="text-xs text-ink-3 mt-0.5">{sub}</p>}
    </div>
  );
}
