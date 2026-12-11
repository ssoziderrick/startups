import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { currencyOf } from "@/lib/shop";
import { money, qty } from "@/lib/format";
import { ButtonLink, Card, CardHeader, Empty } from "@startups/ui/ui";

export const metadata = { title: "Reports" };
const RANGES = [7, 30, 90, 365];

export default async function ReportsPage({ searchParams }: PageProps<"/app/reports">) {
  const ctx = await requireCtx();
  const cur = currencyOf(ctx);
  const days = RANGES.includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const d = await db();
  const [t] = await d.query<{ revenue: string; cost: string; n: number }>(
    `SELECT coalesce(sum(total),0) AS revenue, coalesce(sum(cost_total),0) AS cost, count(*)::int AS n FROM sales WHERE org_id=$1 AND created_at >= now() - make_interval(days => $2)`,
    [ctx.org.id, days],
  );
  const top = await d.query<{ name: string; unit: string; sold: string; revenue: string; profit: string }>(
    `SELECT p.name, p.unit, sum(-m.qty) AS sold, sum(-m.qty*m.unit_price) AS revenue, sum(-m.qty*(m.unit_price-m.unit_cost)) AS profit
     FROM movements m JOIN products p ON p.id=m.product_id
     WHERE m.org_id=$1 AND m.kind='sale' AND m.created_at >= now() - make_interval(days => $2)
     GROUP BY p.id ORDER BY revenue DESC LIMIT 50`,
    [ctx.org.id, days],
  );
  const methods = await d.query<{ payment_method: string; total: string; n: number }>(
    `SELECT payment_method, sum(total) AS total, count(*)::int AS n FROM sales WHERE org_id=$1 AND created_at >= now() - make_interval(days => $2) GROUP BY 1 ORDER BY 2 DESC`,
    [ctx.org.id, days],
  );
  const profit = Number(t.revenue) - Number(t.cost);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <div className="flex gap-1">
          {RANGES.map((r) => <ButtonLink key={r} href={`/app/reports?days=${r}`} size="sm" variant={r === days ? "primary" : "secondary"}>{r === 365 ? "1 year" : `${r} days`}</ButtonLink>)}
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[["Sales", String(t.n)], ["Revenue", money(t.revenue, cur)], ["Cost of goods", money(t.cost, cur)], ["Gross profit", money(profit, cur)]].map(([l, v]) => (
          <div key={l} className="rounded-lg border border-line bg-card px-4 py-3.5"><p className="text-xs text-ink-3">{l}</p><p className="text-xl font-semibold num mt-1">{v}</p></div>
        ))}
      </div>
      <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
        <Card>
          <CardHeader title="Best sellers" />
          {top.length === 0 ? <Empty title="No sales in this period" body="Pick a longer range or record some sales." /> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-ink-3 border-b border-line"><th className="font-medium px-5 py-2">Product</th><th className="font-medium px-3 py-2 text-right">Sold</th><th className="font-medium px-3 py-2 text-right">Revenue</th><th className="font-medium px-5 py-2 text-right">Profit</th></tr></thead>
              <tbody>{top.map((r) => (
                <tr key={r.name} className="border-b border-line last:border-0"><td className="px-5 py-2.5">{r.name}</td><td className="px-3 py-2.5 text-right num">{qty(r.sold)} {r.unit}</td><td className="px-3 py-2.5 text-right num">{money(r.revenue, cur)}</td><td className="px-5 py-2.5 text-right num text-up">{money(r.profit, cur)}</td></tr>
              ))}</tbody>
            </table>
          )}
        </Card>
        <Card>
          <CardHeader title="By payment method" />
          {methods.length === 0 ? <p className="px-5 py-6 text-sm text-ink-3">No sales in this period.</p> : (
            <ul className="divide-y divide-line text-sm">{methods.map((m) => <li key={m.payment_method} className="px-5 py-2.5 flex justify-between"><span className="capitalize">{m.payment_method} <span className="text-ink-3">({m.n})</span></span><span className="num">{money(m.total, cur)}</span></li>)}</ul>
          )}
        </Card>
      </div>
    </>
  );
}
