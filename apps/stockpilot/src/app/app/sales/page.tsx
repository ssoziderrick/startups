import { requireCtx, isAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { currencyOf, tzOf } from "@/lib/shop";
import { money, when } from "@/lib/format";
import { voidSale } from "@/app/actions";
import { ButtonLink, Card, Empty } from "@startups/ui/ui";

export const metadata = { title: "Sales" };

export default async function SalesPage({ searchParams }: PageProps<"/app/sales">) {
  const ctx = await requireCtx();
  const tz = tzOf(ctx);
  const cur = currencyOf(ctx);
  const recorded = (await searchParams).recorded === "1";
  const d = await db();
  const sales = await d.query<{ id: string; number: number; customer: string; payment_method: string; total: string; cost_total: string; created_at: Date; items: string }>(
    `SELECT s.id, s.number, s.customer, s.payment_method, s.total, s.cost_total, s.created_at,
       string_agg(p.name || ' × ' || trim(to_char(-m.qty, 'FM999999990.###')), ', ' ORDER BY m.id) AS items
     FROM sales s JOIN movements m ON m.sale_id=s.id JOIN products p ON p.id=m.product_id
     WHERE s.org_id=$1 GROUP BY s.id ORDER BY s.created_at DESC LIMIT 100`,
    [ctx.org.id],
  );
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Sales</h1>
        <div className="flex gap-2">
          <ButtonLink href="/api/export/sales" variant="secondary">Export CSV</ButtonLink>
          <ButtonLink href="/app/sales/new">Record a sale</ButtonLink>
        </div>
      </div>
      {recorded && <p role="status" className="mb-4 text-sm rounded-md bg-up-soft text-up px-4 py-2.5">Sale recorded and stock updated.</p>}
      <Card>
        {sales.length === 0 ? <Empty title="No sales yet" body="Record a sale and stock is deducted automatically." /> : (
          <ul className="divide-y divide-line">
            {sales.map((s) => (
              <li key={s.id} className="px-5 py-3.5 flex flex-wrap justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">#{s.number} · {money(s.total, cur)} <span className="text-xs text-up num font-normal">{money(Number(s.total) - Number(s.cost_total), cur)} profit</span></p>
                  <p className="text-sm text-ink-2 truncate">{s.items}</p>
                  <p className="text-xs text-ink-3">{when(s.created_at, tz)} · {s.payment_method}{s.customer && ` · ${s.customer}`}</p>
                </div>
                {isAdmin(ctx) && (
                  <form action={voidSale}>
                    <input type="hidden" name="id" value={s.id} />
                    <button className="text-xs text-ink-3 hover:text-down underline" title="Returns the items to stock">Void</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="text-xs text-ink-3 mt-3">Voiding a sale returns its items to stock.</p>
    </>
  );
}
