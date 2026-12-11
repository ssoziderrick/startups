import { getCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { csvResponse, toCsv } from "@/lib/csv";

export async function GET() {
  const ctx = await getCtx();
  if (!ctx) return new Response("Unauthorized", { status: 401 });
  const rows = await (await db()).query<Record<string, unknown>>(
    `SELECT s.number AS sale, to_char(s.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS date_utc, p.name AS product, -m.qty AS quantity,
       m.unit_price, -m.qty*m.unit_price AS line_total, -m.qty*m.unit_cost AS line_cost, s.payment_method, s.customer
     FROM sales s JOIN movements m ON m.sale_id=s.id JOIN products p ON p.id=m.product_id WHERE s.org_id=$1 ORDER BY s.number, m.id`,
    [ctx.org.id],
  );
  const cols = ["sale", "date_utc", "product", "quantity", "unit_price", "line_total", "line_cost", "payment_method", "customer"];
  return csvResponse("sales.csv", toCsv(cols, rows.map((r) => cols.map((c) => r[c]))));
}
