import Link from "next/link";
import { isAdmin, requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { currencyOf, TIMEZONES, tzOf } from "@/lib/shop";
import { money, qty } from "@/lib/format";
import { saveShopSettings } from "@/app/actions";
import { CURRENCIES } from "@/lib/plans";
import { ButtonLink, Card, CardHeader, Empty, Select } from "@startups/ui/ui";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const ctx = await requireCtx();
  const cur = currencyOf(ctx);
  const tz = tzOf(ctx);
  const d = await db();
  const [k] = await d.query<{ products: number; value: string; retail: string; low: number }>(
    `SELECT count(*)::int AS products, coalesce(sum(greatest(on_hand,0)*cost),0) AS value, coalesce(sum(greatest(on_hand,0)*price),0) AS retail,
       count(*) FILTER (WHERE on_hand <= reorder_level AND reorder_level > 0)::int AS low
     FROM products WHERE org_id=$1 AND active`,
    [ctx.org.id],
  );
  const periods = await d.query<{ label: string; revenue: string; profit: string; n: number }>(
    `SELECT p.label, coalesce(sum(s.total),0) AS revenue, coalesce(sum(s.total - s.cost_total),0) AS profit, count(s.id)::int AS n
     FROM (VALUES ('Today', 0, 1), ('Last 7 days', 6, 2), ('Last 30 days', 29, 3)) AS p(label, days, ord)
     LEFT JOIN sales s ON s.org_id=$1 AND s.created_at >= date_trunc('day', now() AT TIME ZONE $2) AT TIME ZONE $2 - make_interval(days => p.days)
     GROUP BY p.label, p.ord ORDER BY p.ord`,
    [ctx.org.id, tz],
  );
  const low = await d.query<{ id: string; name: string; on_hand: string; reorder_level: string; unit: string; supplier: string | null }>(
    `SELECT p.id, p.name, p.on_hand, p.reorder_level, p.unit, s.name AS supplier FROM products p LEFT JOIN suppliers s ON s.id=p.supplier_id
     WHERE p.org_id=$1 AND p.active AND p.reorder_level > 0 AND p.on_hand <= p.reorder_level ORDER BY p.on_hand - p.reorder_level LIMIT 50`,
    [ctx.org.id],
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <ButtonLink href="/app/sales/new">Record a sale</ButtonLink>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          ["Products", String(k.products)],
          ["Stock value (cost)", money(k.value, cur)],
          ["Stock value (selling)", money(k.retail, cur)],
          ["Low stock", String(k.low)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg border border-line bg-card px-4 py-3.5">
            <p className="text-xs text-ink-3">{l}</p><p className="text-xl font-semibold num mt-1">{v}</p>
          </div>
        ))}
      </div>
      <Card className="mb-6">
        <CardHeader title="Sales" sub="Gross profit = sales minus the cost of items sold." />
        <div className="grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line">
          {periods.map((p) => (
            <div key={p.label} className="px-5 py-4">
              <p className="text-xs text-ink-3">{p.label} · {p.n} sales</p>
              <p className="text-lg font-semibold num mt-1">{money(p.revenue, cur)}</p>
              <p className="text-xs text-up num">{money(p.profit, cur)} profit</p>
            </div>
          ))}
        </div>
      </Card>
      <Card className="mb-6">
        <CardHeader title="Reorder soon" sub="Products at or below their reorder level." />
        {low.length === 0 ? <Empty title="Nothing to reorder" body="Set a reorder level on products to get alerts here." /> : (
          <ul className="divide-y divide-line">
            {low.map((p) => (
              <li key={p.id}><Link href={`/app/products/${p.id}`} className="flex justify-between gap-4 px-5 py-3 hover:bg-paper/60">
                <span><span className="font-medium">{p.name}</span>{p.supplier && <span className="text-xs text-ink-3"> · {p.supplier}</span>}</span>
                <span className={`text-sm num ${Number(p.on_hand) <= 0 ? "text-down" : "text-warn"}`}>{qty(p.on_hand)} {p.unit} left (reorder at {qty(p.reorder_level)})</span>
              </Link></li>
            ))}
          </ul>
        )}
      </Card>
      {isAdmin(ctx) && (
        <form action={saveShopSettings} className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
          <label htmlFor="currency">Currency</label>
          <Select id="currency" name="currency" defaultValue={cur} className="w-28">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
          <label htmlFor="timezone" className="ml-2">Time zone</label>
          <Select id="timezone" name="timezone" defaultValue={tz} className="w-52">{TIMEZONES.map((z) => <option key={z}>{z}</option>)}</Select>
          <button className="rounded-md border border-line px-3 h-9 hover:border-ink">Save</button>
        </form>
      )}
    </>
  );
}
