import { tzOf } from "@/lib/shop";
import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { qty, when } from "@/lib/format";
import { Card, Empty } from "@startups/ui/ui";

export const metadata = { title: "Stock movements" };
const KIND: Record<string, string> = { in: "Received", out: "Removed", adjust: "Stock count", sale: "Sold" };

export default async function MovementsPage() {
  const ctx = await requireCtx();
  const tz = tzOf(ctx);
  const rows = await (await db()).query<{ id: number; kind: string; qty: string; note: string; created_at: Date; product: string; product_id: string; by: string | null }>(
    `SELECT m.id, m.kind, m.qty, m.note, m.created_at, p.name AS product, p.id AS product_id, u.name AS by
     FROM movements m JOIN products p ON p.id=m.product_id LEFT JOIN users u ON u.id=m.user_id
     WHERE m.org_id=$1 ORDER BY m.id DESC LIMIT 300`,
    [ctx.org.id],
  );
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Stock movements</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">Every change to stock, newest first, with who made it.</p>
      <Card>
        {rows.length === 0 ? <Empty title="No movements yet" body="Receiving stock, sales and stock counts all appear here." /> : (
          <ul className="divide-y divide-line text-sm">
            {rows.map((m) => (
              <li key={m.id} className="px-5 py-2.5 flex flex-wrap justify-between gap-3">
                <span><Link href={`/app/products/${m.product_id}`} className="font-medium hover:underline">{m.product}</Link> · {KIND[m.kind]}{m.note && <span className="text-ink-3"> · {m.note}</span>}</span>
                <span className="num"><span className={Number(m.qty) < 0 ? "text-down" : "text-up"}>{Number(m.qty) > 0 ? "+" : ""}{qty(m.qty)}</span> <span className="text-xs text-ink-3">{when(m.created_at, tz)}{m.by && ` · ${m.by}`}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
