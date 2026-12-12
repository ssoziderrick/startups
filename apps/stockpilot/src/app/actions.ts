"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@startups/platform/auth";
import { db } from "@/lib/db";
import { TIMEZONES } from "@/lib/shop";
import { isAdmin, requireCtx } from "@/lib/session";
import { applyMovement, StockError } from "@/lib/inventory";
import { CURRENCIES, PAYMENT_METHODS } from "@/lib/plans";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const first = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";
const num = (label: string) => z.coerce.number({ message: `${label} must be a number.` }).min(0, `${label} can't be negative.`).max(1e12);

/* ---------- Settings ---------- */

/** Shop-wide settings: currency and time zone. Owners and admins only. */
export async function saveShopSettings(fd: FormData) {
  const ctx = await requireCtx();
  if (!isAdmin(ctx)) return;
  const c = s(fd, "currency");
  const tz = s(fd, "timezone");
  if (!CURRENCIES.includes(c) || !TIMEZONES.includes(tz)) return;
  await (await db()).query(
    `UPDATE organizations SET settings = settings || jsonb_build_object('currency', $2::text, 'timezone', $3::text) WHERE id=$1`,
    [ctx.org.id, c, tz],
  );
  revalidatePath("/app", "layout");
}

/* ---------- Suppliers ---------- */

const supplierSchema = z.object({
  name: z.string().min(1, "Enter the supplier's name.").max(120),
  phone: z.string().max(40),
  email: z.union([z.literal(""), z.email("Enter a valid email.")]),
  notes: z.string().max(500),
});

export async function saveSupplier(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const values = Object.fromEntries(["name", "phone", "email", "notes"].map((k) => [k, s(fd, k)]));
  const p = supplierSchema.safeParse(values);
  if (!p.success) return { error: first(p.error), values };
  await (await db()).query(`INSERT INTO suppliers (org_id, name, phone, email, notes) VALUES ($1,$2,$3,$4,$5)`, [
    ctx.org.id, p.data.name, p.data.phone, p.data.email, p.data.notes,
  ]);
  revalidatePath("/app/suppliers");
  return { ok: "Supplier added." };
}

export async function deleteSupplier(fd: FormData) {
  const ctx = await requireCtx();
  await (await db()).query(`DELETE FROM suppliers WHERE id=$1 AND org_id=$2`, [s(fd, "id"), ctx.org.id]);
  revalidatePath("/app/suppliers");
}

/* ---------- Products ---------- */

const productSchema = z.object({
  name: z.string().min(1, "Enter the product name.").max(150),
  sku: z.string().max(60),
  unit: z.string().min(1).max(20),
  cost: num("Cost"),
  price: num("Selling price"),
  reorder: num("Reorder level"),
  supplierId: z.union([z.literal(""), z.uuid()]),
});

const productFields = ["name", "sku", "unit", "cost", "price", "reorder", "supplierId", "opening"];

export async function saveProduct(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const values = Object.fromEntries(productFields.map((k) => [k, s(fd, k)]));
  const p = productSchema.safeParse({ ...values, unit: values.unit || "pcs", cost: values.cost || 0, price: values.price || 0, reorder: values.reorder || 0 });
  if (!p.success) return { error: first(p.error), values };
  const v = p.data;
  const id = s(fd, "id");
  const d = await db();
  if (v.supplierId) {
    const ok = await d.query(`SELECT 1 FROM suppliers WHERE id=$1 AND org_id=$2`, [v.supplierId, ctx.org.id]);
    if (!ok.length) return { error: "Supplier not found.", values };
  }
  if (id) {
    await d.query(
      `UPDATE products SET name=$3, sku=$4, unit=$5, cost=$6, price=$7, reorder_level=$8, supplier_id=$9 WHERE id=$1 AND org_id=$2`,
      [id, ctx.org.id, v.name, v.sku, v.unit, v.cost, v.price, v.reorder, v.supplierId || null],
    );
    revalidatePath(`/app/products/${id}`);
    return { ok: "Product saved." };
  }
  const opening = Number(values.opening || 0);
  if (!Number.isFinite(opening) || opening < 0) return { error: "Opening stock must be zero or more.", values };
  await d.transaction(async (tx) => {
    const [row] = await tx.query<{ id: string }>(
      `INSERT INTO products (org_id, name, sku, unit, cost, price, reorder_level, supplier_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [ctx.org.id, v.name, v.sku, v.unit, v.cost, v.price, v.reorder, v.supplierId || null],
    );
    if (opening > 0) await applyMovement(tx, { orgId: ctx.org.id, productId: row.id, kind: "adjust", delta: opening, note: "Opening stock", userId: ctx.user.id });
  });
  revalidatePath("/app/products");
  return { ok: "Product added." };
}

export async function toggleProduct(fd: FormData) {
  const ctx = await requireCtx();
  await (await db()).query(`UPDATE products SET active = NOT active WHERE id=$1 AND org_id=$2`, [s(fd, "id"), ctx.org.id]);
  revalidatePath(`/app/products/${s(fd, "id")}`);
}

/**
 * Permanently deletes a product and its stock history. Refused when the product appears on a sale,
 * because deleting it would remove lines from past sales and change your profit figures: archive it instead.
 */
export async function deleteProduct(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  if (!isAdmin(ctx)) return { error: "Only owners and admins can delete products." };
  const parsed = z.uuid().safeParse(s(fd, "id"));
  if (!parsed.success) return { error: "That product no longer exists." };
  const id = parsed.data;
  const d = await db();
  const result = await d.transaction(async (tx) => {
    const [p] = await tx.query<{ name: string }>(`SELECT name FROM products WHERE id=$1 AND org_id=$2 FOR UPDATE`, [id, ctx.org.id]);
    if (!p) return "missing" as const;
    const [sold] = await tx.query<{ n: number }>(`SELECT count(*)::int AS n FROM movements WHERE product_id=$1 AND org_id=$2 AND kind='sale'`, [id, ctx.org.id]);
    if (sold.n > 0) return "sold" as const;
    await tx.query(`DELETE FROM products WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
    return p.name;
  });
  if (result === "missing") return { error: "That product no longer exists." };
  if (result === "sold") return { error: "This product is on past sales, so deleting it would change your sales history and profit. Archive it instead to hide it from new sales." };
  await audit(d, { orgId: ctx.org.id, userId: ctx.user.id, action: "product.deleted", detail: { name: result } });
  revalidatePath("/app/products");
  redirect("/app/products");
}

/* ---------- Stock movements ---------- */

const movementSchema = z.object({
  productId: z.uuid(),
  kind: z.enum(["in", "out", "adjust"]),
  qty: z.coerce.number({ message: "Quantity must be a number." }).min(0, "Quantity can't be negative.").max(1e9),
  unitCost: z.union([z.literal(""), z.coerce.number().min(0)]),
  note: z.string().max(300),
});

export async function recordMovement(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const values = Object.fromEntries(["productId", "kind", "qty", "unitCost", "note"].map((k) => [k, s(fd, k)]));
  const p = movementSchema.safeParse(values);
  if (!p.success) return { error: first(p.error), values };
  const v = p.data;
  if (v.kind !== "adjust" && v.qty === 0) return { error: "Enter a quantity above zero.", values };
  try {
    await (await db()).transaction(async (tx) => {
      let delta = v.kind === "in" ? v.qty : -v.qty;
      if (v.kind === "adjust") {
        // A stock count: record the difference between the counted and the recorded quantity.
        const [cur] = await tx.query<{ on_hand: string }>(`SELECT on_hand FROM products WHERE id=$1 AND org_id=$2`, [v.productId, ctx.org.id]);
        if (!cur) throw new StockError("Product not found.");
        delta = v.qty - Number(cur.on_hand);
      }
      await applyMovement(tx, {
        orgId: ctx.org.id, productId: v.productId, kind: v.kind, delta,
        unitCost: v.kind === "in" && v.unitCost !== "" ? v.unitCost : undefined,
        note: v.note || (v.kind === "adjust" ? "Stock count" : ""), userId: ctx.user.id,
      });
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message, values };
    throw e;
  }
  revalidatePath(`/app/products/${v.productId}`);
  return { ok: v.kind === "in" ? "Stock received." : v.kind === "out" ? "Stock removed." : "Stock count saved." };
}

/* ---------- Sales ---------- */

const saleSchema = z.object({
  customer: z.string().max(120),
  paymentMethod: z.enum(PAYMENT_METHODS as [string, ...string[]]),
  lines: z
    .array(z.object({ productId: z.uuid(), qty: z.number().positive("Quantities must be above zero.").max(1e9), price: z.number().min(0).max(1e12) }))
    .min(1, "Add at least one item."),
});

export async function recordSale(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  let lines: unknown;
  try {
    lines = JSON.parse(s(fd, "lines") || "[]");
  } catch {
    return { error: "Add at least one item." };
  }
  const p = saleSchema.safeParse({ customer: s(fd, "customer"), paymentMethod: s(fd, "paymentMethod") || "cash", lines });
  if (!p.success) return { error: first(p.error) };
  const v = p.data;
  let saleId = "";
  try {
    await (await db()).transaction(async (tx) => {
      const ids = v.lines.map((l) => l.productId);
      const costs = await tx.query<{ id: string; cost: string }>(`SELECT id, cost FROM products WHERE org_id=$1 AND id = ANY($2::uuid[])`, [ctx.org.id, ids]);
      const costOf = new Map(costs.map((c) => [c.id, Number(c.cost)]));
      if (costOf.size !== new Set(ids).size) throw new StockError("One of the products no longer exists.");
      const total = v.lines.reduce((a, l) => a + l.qty * l.price, 0);
      const costTotal = v.lines.reduce((a, l) => a + l.qty * costOf.get(l.productId)!, 0);
      // Per-shop sequential sale numbers; the advisory lock keeps them unique under concurrent sales.
      await tx.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [ctx.org.id]);
      const [{ n }] = await tx.query<{ n: number }>(`SELECT coalesce(max(number),0)+1 AS n FROM sales WHERE org_id=$1`, [ctx.org.id]);
      const [sale] = await tx.query<{ id: string }>(
        `INSERT INTO sales (org_id, number, customer, payment_method, total, cost_total, user_id) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [ctx.org.id, n, v.customer, v.paymentMethod, total.toFixed(2), costTotal.toFixed(2), ctx.user.id],
      );
      saleId = sale.id;
      for (const l of v.lines)
        await applyMovement(tx, { orgId: ctx.org.id, productId: l.productId, kind: "sale", delta: -l.qty, unitPrice: l.price, saleId: sale.id, userId: ctx.user.id });
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    throw e;
  }
  await audit(await db(), { orgId: ctx.org.id, userId: ctx.user.id, action: "sale.recorded", detail: { sale: saleId } });
  redirect(`/app/sales?recorded=1`);
}

/** Voids a sale: returns its items to stock and removes it from reports. Owners and admins only. */
export async function voidSale(fd: FormData) {
  const ctx = await requireCtx();
  if (ctx.role !== "owner" && ctx.role !== "admin") return;
  const id = s(fd, "id");
  await (await db()).transaction(async (tx) => {
    const lines = await tx.query<{ product_id: string; qty: string }>(`SELECT product_id, qty FROM movements WHERE sale_id=$1 AND org_id=$2`, [id, ctx.org.id]);
    for (const l of lines) await tx.query(`UPDATE products SET on_hand = on_hand - $3 WHERE id=$1 AND org_id=$2`, [l.product_id, ctx.org.id, l.qty]);
    await tx.query(`DELETE FROM sales WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  });
  await audit(await db(), { orgId: ctx.org.id, userId: ctx.user.id, action: "sale.voided", detail: { sale: id } });
  revalidatePath("/app/sales");
}
