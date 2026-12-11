import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { ensurePage } from "@/lib/booking";
import { fmtDate } from "@/lib/time";
import { Card, Empty } from "@startups/ui/ui";

export const metadata = { title: "Customers" };

export default async function CustomersPage() {
  const ctx = await requireCtx();
  const page = await ensurePage(ctx.org.id, ctx.org.name);
  const rows = await (await db()).query<{ email: string; name: string; phone: string; bookings: number; no_shows: number; last: Date }>(
    `SELECT lower(customer_email) AS email, max(customer_name) AS name, max(customer_phone) AS phone,
       count(*) FILTER (WHERE status <> 'cancelled')::int AS bookings, count(*) FILTER (WHERE status='no_show')::int AS no_shows, max(starts_at) AS last
     FROM bookings WHERE org_id=$1 GROUP BY lower(customer_email) ORDER BY max(starts_at) DESC LIMIT 500`,
    [ctx.org.id],
  );
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">Everyone who has booked, grouped by email.</p>
      <Card>
        {rows.length === 0 ? <Empty title="No customers yet" body="Customers appear here after their first booking." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead><tr className="text-left text-xs text-ink-3 border-b border-line">
                <th className="font-medium px-5 py-2.5">Customer</th><th className="font-medium px-3 py-2.5">Bookings</th><th className="font-medium px-3 py-2.5">No-shows</th><th className="font-medium px-5 py-2.5">Last visit</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.email} className="border-b border-line last:border-0">
                    <td className="px-5 py-3"><p className="font-medium">{r.name}</p><p className="text-xs text-ink-3">{r.email}{r.phone && ` · ${r.phone}`}</p></td>
                    <td className="px-3 py-3 num">{r.bookings}</td>
                    <td className={`px-3 py-3 num ${r.no_shows ? "text-down" : ""}`}>{r.no_shows}</td>
                    <td className="px-5 py-3 text-ink-2">{fmtDate(new Date(r.last), page.timezone)}</td>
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
