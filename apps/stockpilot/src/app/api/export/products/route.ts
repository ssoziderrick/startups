import { getCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { csvResponse, toCsv } from "@/lib/csv";

export async function GET() {
  const ctx = await getCtx();
  if (!ctx) return new Response("Unauthorized", { status: 401 });
  const rows = await (await db()).query<Record<string, unknown>>(
    `SELECT p.name, p.sku, p.unit, p.on_hand, p.cost, p.price, p.reorder_level, s.name AS supplier, p.active
     FROM products p LEFT JOIN suppliers s ON s.id=p.supplier_id WHERE p.org_id=$1 ORDER BY p.name`,
    [ctx.org.id],
  );
  const cols = ["name", "sku", "unit", "on_hand", "cost", "price", "reorder_level", "supplier", "active"];
  return csvResponse("products.csv", toCsv(cols, rows.map((r) => cols.map((c) => r[c]))));
}
