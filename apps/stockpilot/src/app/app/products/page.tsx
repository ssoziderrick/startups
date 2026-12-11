import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { currencyOf } from "@/lib/shop";
import { money, qty } from "@/lib/format";
import { ButtonLink, Card, CardHeader, Empty } from "@startups/ui/ui";
import { ProductForm } from "./product-form";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/app/products">) {
  const ctx = await requireCtx();
  const cur = currencyOf(ctx);
  const q = String((await searchParams).q ?? "").trim().slice(0, 80);
  const d = await db();
  const products = await d.query<{ id: string; name: string; sku: string; unit: string; price: string; on_hand: string; reorder_level: string; active: boolean }>(
    `SELECT id, name, sku, unit, price, on_hand, reorder_level, active FROM products
     WHERE org_id=$1 AND ($2 = '' OR name ILIKE '%' || $2 || '%' OR sku ILIKE '%' || $2 || '%') ORDER BY active DESC, name LIMIT 500`,
    [ctx.org.id, q.replace(/[%_\\]/g, "")],
  );
  const suppliers = await d.query<{ id: string; name: string }>(`SELECT id, name FROM suppliers WHERE org_id=$1 ORDER BY name`, [ctx.org.id]);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <ButtonLink href="/api/export/products" variant="secondary">Export CSV</ButtonLink>
      </div>
      <div className="grid xl:grid-cols-[1.4fr_1fr] gap-6 items-start">
        <Card>
          <form className="p-3 border-b border-line"><input name="q" defaultValue={q} placeholder="Search by name or SKU" aria-label="Search products" className="w-full h-9 rounded-md border border-line-2 px-3 text-sm" /></form>
          {products.length === 0 ? <Empty title={q ? "No matches" : "No products yet"} body="Add products with their cost, selling price and opening stock." /> : (
            <ul className="divide-y divide-line">
              {products.map((p) => {
                const low = Number(p.reorder_level) > 0 && Number(p.on_hand) <= Number(p.reorder_level);
                return (
                  <li key={p.id}><Link href={`/app/products/${p.id}`} className={`flex justify-between gap-4 px-5 py-3 hover:bg-paper/60 ${p.active ? "" : "opacity-50"}`}>
                    <span><span className="font-medium">{p.name}</span>{p.sku && <span className="text-xs text-ink-3 num"> · {p.sku}</span>}</span>
                    <span className="text-sm num text-right"><span className={low ? "text-warn font-medium" : ""}>{qty(p.on_hand)} {p.unit}</span><span className="text-ink-3"> · {money(p.price, cur)}</span></span>
                  </Link></li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Add a product" />
          <div className="p-5"><ProductForm suppliers={suppliers} /></div>
        </Card>
      </div>
    </>
  );
}
