import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { listIncidents } from "@/lib/data";
import { Card, Empty } from "@startups/ui/ui";
import { fmtDateTime, fmtDuration } from "@/lib/format";

export const metadata = { title: "Incidents" };

export default async function IncidentsPage() {
  const ctx = await requireCtx();
  const incidents = await listIncidents(ctx.org.id, { limit: 100 });
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight mb-1">Incidents</h1>
      <p className="text-sm text-ink-2 mb-6">A site is marked down after two failed checks in a row. Owners and admins get an email when it goes down and when it recovers.</p>
      <Card>
        {incidents.length === 0 ? <Empty title="No incidents" body="When a site goes down, it will be listed here with its duration and cause." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead><tr className="text-left text-xs text-ink-3 border-b border-line">
                <th className="font-medium px-5 py-2.5">Site</th><th className="font-medium px-3 py-2.5">Started</th>
                <th className="font-medium px-3 py-2.5">Duration</th><th className="font-medium px-5 py-2.5">Cause</th>
              </tr></thead>
              <tbody>
                {incidents.map((i) => (
                  <tr key={i.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3"><Link href={`/app/sites/${i.site_id}`} className="font-medium hover:underline">{i.site_name}</Link></td>
                    <td className="px-3 py-3 text-ink-2">{fmtDateTime(i.started_at)}</td>
                    <td className={`px-3 py-3 ${i.resolved_at ? "" : "text-down font-medium"}`}>
                      {i.resolved_at ? fmtDuration(Math.max(1, Math.round((+new Date(i.resolved_at) - +new Date(i.started_at)) / 60000))) : "Ongoing"}
                    </td>
                    <td className="px-5 py-3 text-ink-2">{i.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
