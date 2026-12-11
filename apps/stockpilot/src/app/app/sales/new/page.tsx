import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { currencyOf } from "@/lib/shop";
import { Card } from "@startups/ui/ui";
import { SaleForm } from "./sale-form";

export const metadata = { title: "Record a sale" };

export default async function NewSalePage() {
  const ctx = await requireCtx();
  const products = await (await db()).query<{ id: string; name: string; price: string; on_hand: string; unit: string }>(
    `SELECT id, name, price, on_hand, unit FROM products WHERE org_id=$1 AND active ORDER BY name`,
    [ctx.org.id],
  );
  return (
    <>
      <Link href="/app/sales" className="text-sm text-ink-2 hover:text-ink">← Sales</Link>
      <h1 className="text-2xl font-semibold tracking-tight mt-2 mb-6">Record a sale</h1>
      <Card className="p-5 max-w-3xl">
        {products.length === 0 ? <p className="text-sm text-ink-2">Add products first.</p> : (
          <SaleForm currency={currencyOf(ctx)} products={products.map((p) => ({ id: p.id, name: p.name, price: Number(p.price), onHand: Number(p.on_hand), unit: p.unit }))} />
        )}
      </Card>
    </>
  );
}
