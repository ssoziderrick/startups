import "server-only";
import type { Db } from "@startups/platform/db";

type Q = Pick<Db, "query">;
export type Product = { id: string; sku: string; name: string; unit: string; cost: string; price: string; reorder_level: string; on_hand: string; supplier_id: string | null; active: boolean };

export class StockError extends Error {}

/**
 * Applies a stock change inside a transaction. `delta` is signed. Sales and stock-outs may not take
 * stock below zero; adjustments (stock counts) may set any level.
 */
export async function applyMovement(
  tx: Q,
  m: { orgId: string; productId: string; kind: "in" | "out" | "adjust" | "sale"; delta: number; unitCost?: number; unitPrice?: number; note?: string; saleId?: string; userId: string },
) {
  const [p] = await tx.query<{ name: string; on_hand: string; cost: string }>(
    `SELECT name, on_hand, cost FROM products WHERE id=$1 AND org_id=$2 FOR UPDATE`,
    [m.productId, m.orgId],
  );
  if (!p) throw new StockError("Product not found.");
  const after = Number(p.on_hand) + m.delta;
  if ((m.kind === "sale" || m.kind === "out") && after < 0)
    throw new StockError(`Not enough ${p.name} in stock (have ${Number(p.on_hand)}).`);
  // Receiving stock at a new cost updates the product's cost using a weighted average.
  if (m.kind === "in" && m.unitCost !== undefined && m.unitCost > 0) {
    const have = Math.max(0, Number(p.on_hand));
    const newCost = have + m.delta > 0 ? (have * Number(p.cost) + m.delta * m.unitCost) / (have + m.delta) : m.unitCost;
    await tx.query(`UPDATE products SET cost=$3 WHERE id=$1 AND org_id=$2`, [m.productId, m.orgId, newCost.toFixed(2)]);
  }
  await tx.query(`UPDATE products SET on_hand = on_hand + $3 WHERE id=$1 AND org_id=$2`, [m.productId, m.orgId, m.delta]);
  await tx.query(
    `INSERT INTO movements (org_id, product_id, kind, qty, unit_cost, unit_price, note, sale_id, user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [m.orgId, m.productId, m.kind, m.delta, m.unitCost ?? Number(p.cost), m.unitPrice ?? 0, m.note ?? "", m.saleId ?? null, m.userId],
  );
}
