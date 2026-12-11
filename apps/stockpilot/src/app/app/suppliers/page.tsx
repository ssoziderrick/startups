import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { deleteSupplier } from "@/app/actions";
import { Card, CardHeader, Empty } from "@startups/ui/ui";
import { SupplierForm } from "./supplier-form";

export const metadata = { title: "Suppliers" };

export default async function SuppliersPage() {
  const ctx = await requireCtx();
  const rows = await (await db()).query<{ id: string; name: string; phone: string; email: string; notes: string; products: number; low: number }>(
    `SELECT s.*, (SELECT count(*)::int FROM products p WHERE p.supplier_id=s.id) AS products,
       (SELECT count(*)::int FROM products p WHERE p.supplier_id=s.id AND p.active AND p.reorder_level > 0 AND p.on_hand <= p.reorder_level) AS low
     FROM suppliers s WHERE s.org_id=$1 ORDER BY s.name`,
    [ctx.org.id],
  );
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight mb-6">Suppliers</h1>
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6 items-start">
        <Card>
          {rows.length === 0 ? <Empty title="No suppliers yet" body="Add who you buy from, then link products to them." /> : (
            <ul className="divide-y divide-line">
              {rows.map((s) => (
                <li key={s.id} className="px-5 py-3.5 flex justify-between gap-4">
                  <div>
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-ink-3">{[s.phone, s.email].filter(Boolean).join(" · ")}{s.notes && ` · ${s.notes}`}</p>
                    <p className="text-xs text-ink-2 mt-0.5">{s.products} products{s.low > 0 && <span className="text-warn"> · {s.low} to reorder</span>}</p>
                  </div>
                  <form action={deleteSupplier}><input type="hidden" name="id" value={s.id} /><button className="text-xs text-ink-3 hover:text-down">Delete</button></form>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card><CardHeader title="Add a supplier" /><div className="p-5"><SupplierForm /></div></Card>
      </div>
    </>
  );
}
