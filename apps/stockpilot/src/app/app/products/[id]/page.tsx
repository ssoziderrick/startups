import Link from "next/link";
import { notFound } from "next/navigation";
import { isAdmin, requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { currencyOf, tzOf } from "@/lib/shop";
import { money, qty, when } from "@/lib/format";
import { toggleProduct } from "@/app/actions";
import type { Product } from "@/lib/inventory";
import { Card, CardHeader } from "@startups/ui/ui";
import { ProductForm } from "../product-form";
import { MovementForm } from "./movement-form";
import { DeleteProduct } from "./delete-product";

const KIND: Record<string, string> = { in: "Received", out: "Removed", adjust: "Stock count", sale: "Sold" };

export default async function ProductPage({ params }: PageProps<"/app/products/[id]">) {
  const { id } = await params;
  const ctx = await requireCtx();
  const tz = tzOf(ctx);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const cur = currencyOf(ctx);
  const d = await db();
  const [p] = await d.query<Product>(`SELECT * FROM products WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  if (!p) notFound();
  const suppliers = await d.query<{ id: string; name: string }>(`SELECT id, name FROM suppliers WHERE org_id=$1 ORDER BY name`, [ctx.org.id]);
  const moves = await d.query<{ id: number; kind: string; qty: string; unit_price: string; note: string; created_at: Date; sale_number: number | null }>(
    `SELECT m.id, m.kind, m.qty, m.unit_price, m.note, m.created_at, s.number AS sale_number FROM movements m LEFT JOIN sales s ON s.id=m.sale_id
     WHERE m.product_id=$1 AND m.org_id=$2 ORDER BY m.id DESC LIMIT 100`,
    [id, ctx.org.id],
  );
  const margin = Number(p.price) > 0 ? Math.round(((Number(p.price) - Number(p.cost)) / Number(p.price)) * 100) : null;
  return (
    <>
      <Link href="/app/products" className="text-sm text-ink-2 hover:text-ink">← Products</Link>
      <h1 className="text-2xl font-semibold tracking-tight mt-2">{p.name}</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6 num">
        In stock: <span className="font-semibold text-ink">{qty(p.on_hand)} {p.unit}</span> · sells at {money(p.price, cur)} · cost {money(p.cost, cur)}{margin !== null && ` · ${margin}% margin`}
      </p>
      <div className="grid lg:grid-cols-2 gap-6 items-start mb-6">
        <Card><CardHeader title="Update stock" /><div className="p-5"><MovementForm productId={p.id} unit={p.unit} /></div></Card>
        <Card><CardHeader title="Product details" /><div className="p-5"><ProductForm p={p} suppliers={suppliers} /></div></Card>
      </div>
      <Card className="mb-6">
        <CardHeader title="History" />
        {moves.length === 0 ? <p className="px-5 py-6 text-sm text-ink-3">No stock movements yet.</p> : (
          <ul className="divide-y divide-line text-sm">
            {moves.map((m) => (
              <li key={m.id} className="px-5 py-2.5 flex justify-between gap-4">
                <span>{KIND[m.kind]}{m.sale_number ? ` · sale #${m.sale_number}` : ""}{m.note && <span className="text-ink-3"> · {m.note}</span>}</span>
                <span className="num"><span className={Number(m.qty) < 0 ? "text-down" : "text-up"}>{Number(m.qty) > 0 ? "+" : ""}{qty(m.qty)}</span> <span className="text-ink-3 text-xs">{when(m.created_at, tz)}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <form action={toggleProduct}>
        <input type="hidden" name="id" value={p.id} />
        <button className="text-sm text-ink-3 underline hover:text-ink">{p.active ? "Archive product (hide from sales)" : "Restore product"}</button>
      </form>
      {isAdmin(ctx) && <DeleteProduct id={p.id} name={p.name} />}
    </>
  );
}
