import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { reportData } from "@/lib/data";
import { fmtDate, fmtDateTime, fmtDuration, fmtUptime, daysUntil, hostOf } from "@/lib/format";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Website care report", robots: { index: false, follow: false } };

function monthParam(m: string | string[] | undefined) {
  if (typeof m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return m;
  return new Date().toISOString().slice(0, 7);
}

export default async function ReportPage({ params, searchParams }: PageProps<"/r/[token]">) {
  const { token } = await params;
  const month = monthParam((await searchParams).month);
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) notFound();
  const data = await reportData(token, month);
  if (!data) notFound();
  const { client, sites, maintenance, incidents } = data;
  const brand = /^#[0-9a-fA-F]{6}$/.test(client.settings.brandColor ?? "") ? client.settings.brandColor : "#0f6b4f";
  const monthLabel = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const measured = sites.filter((s) => s.uptime != null);
  const overall = measured.length ? measured.reduce((a, s) => a + (s.uptime ?? 0), 0) / measured.length : null;
  const totalDowntime = sites.reduce((a, s) => a + s.downtime_min, 0);

  return (
    <main id="main" className="bg-white flex-1">
      <div className="max-w-3xl mx-auto px-6 py-10 sm:py-14">
        <div className="no-print flex justify-end mb-6"><PrintButton /></div>
        <header className="border-b-4 pb-6" style={{ borderColor: brand }}>
          <p className="text-sm font-semibold" style={{ color: brand }}>{client.org_name}</p>
          <h1 className="text-3xl font-semibold tracking-tight mt-2">Website care report</h1>
          <p className="text-ink-2 mt-1">{client.name} · {monthLabel}</p>
        </header>

        <section className="grid grid-cols-3 gap-4 py-8 border-b border-line">
          <Kpi label="Average uptime" value={fmtUptime(overall)} />
          <Kpi label="Total downtime" value={totalDowntime ? fmtDuration(totalDowntime) : "None"} />
          <Kpi label="Maintenance tasks" value={String(maintenance.length)} />
        </section>

        <section className="py-8 border-b border-line">
          <h2 className="font-semibold mb-4">Websites</h2>
          {sites.length === 0 ? <p className="text-sm text-ink-3">No websites are assigned to this client yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[520px]">
                <thead><tr className="text-left text-xs text-ink-3 border-b border-line">
                  <th className="font-medium py-2">Website</th><th className="font-medium py-2 text-right">Uptime</th>
                  <th className="font-medium py-2 text-right">Avg response</th><th className="font-medium py-2 text-right">SSL renews</th>
                  <th className="font-medium py-2 text-right">Domain renews</th>
                </tr></thead>
                <tbody>
                  {sites.map((s) => {
                    const ssl = daysUntil(s.ssl_expires_at);
                    return (
                      <tr key={s.id} className="border-b border-line last:border-0">
                        <td className="py-3"><p className="font-medium">{s.name}</p><p className="text-xs text-ink-3">{hostOf(s.url)}</p></td>
                        <td className="py-3 text-right num">{s.checks ? fmtUptime(s.uptime) : "Not monitored"}</td>
                        <td className="py-3 text-right num">{s.avg_ms != null ? `${s.avg_ms} ms` : "-"}</td>
                        <td className={`py-3 text-right ${ssl != null && ssl <= 14 ? "text-down" : ""}`}>{fmtDate(s.ssl_expires_at)}</td>
                        <td className="py-3 text-right">{fmtDate(s.domain_expires_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-ink-3 mt-3">Uptime is measured by checking each website every 5 minutes from our monitoring server.</p>
        </section>

        <section className="py-8 border-b border-line">
          <h2 className="font-semibold mb-4">Work carried out</h2>
          {maintenance.length === 0 ? <p className="text-sm text-ink-3">No maintenance was logged this month.</p> : (
            <ul className="space-y-3">
              {maintenance.map((m) => (
                <li key={m.id} className="flex gap-4 text-sm">
                  <span className="num text-xs text-ink-3 w-20 shrink-0 pt-0.5">{m.performed_on}</span>
                  <div><span className="font-medium">{m.category}</span> <span className="text-ink-3">· {m.site_name}</span><p className="text-ink-2">{m.note}</p></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="py-8 border-b border-line">
          <h2 className="font-semibold mb-4">Incidents</h2>
          {incidents.length === 0 ? <p className="text-sm text-ink-3">No outages were detected this month.</p> : (
            <ul className="space-y-2 text-sm">
              {incidents.map((i) => (
                <li key={i.id}>
                  <span className="font-medium">{i.site_name}</span>: down at {fmtDateTime(i.started_at)},{" "}
                  {i.resolved_at ? `resolved after ${fmtDuration(Math.max(1, Math.round((+new Date(i.resolved_at) - +new Date(i.started_at)) / 60000)))}` : "still ongoing"}
                  {i.reason && <span className="text-ink-3"> ({i.reason})</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="pt-8 text-sm text-ink-2 space-y-1">
          {client.settings.reportFooter && <p className="whitespace-pre-line">{client.settings.reportFooter}</p>}
          {client.settings.agencyWebsite && <p><a href={client.settings.agencyWebsite} className="underline" style={{ color: brand }}>{client.settings.agencyWebsite}</a></p>}
          <p className="text-xs text-ink-3 pt-4">Report generated {fmtDate(new Date())}. Monitoring by SiteCare.</p>
        </footer>
      </div>
    </main>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-ink-3">{label}</p><p className="num text-2xl font-semibold mt-1">{value}</p></div>;
}
