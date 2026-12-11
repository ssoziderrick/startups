"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@startups/platform/auth";
import type { Db } from "@startups/platform/db";
import { db } from "@/lib/db";
import { isAdmin, requireCtx } from "@/lib/session";
import { emailInvoice, ensureSettings, newToken, totals, type Line } from "@/lib/invoices";
import { money, round2 } from "@/lib/format";
import { CURRENCIES, EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/plans";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const first = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";
const uuid = z.uuid();

/* ---------- Settings ---------- */

const settingsSchema = z.object({
  businessName: z.string().min(1, "Enter your business name.").max(120),
  address: z.string().max(400),
  email: z.union([z.literal(""), z.email("Enter a valid email.")]),
  phone: z.string().max(40),
  taxId: z.string().max(60),
  currency: z.enum(CURRENCIES as [string, ...string[]]),
  prefix: z.string().max(12).regex(/^[A-Za-z0-9/_-]*$/, "Prefix may use letters, numbers, - / _ only."),
  nextNumber: z.coerce.number().int().min(1).max(10_000_000),
  taxRate: z.coerce.number().min(0).max(100),
  dueDays: z.coerce.number().int().min(0).max(365),
  paymentInstructions: z.string().max(1000),
});

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  if (!isAdmin(ctx)) return { error: "Only owners and admins can change settings." };
  await ensureSettings(ctx.org.id, ctx.org.name);
  const keys = ["businessName", "address", "email", "phone", "taxId", "currency", "prefix", "nextNumber", "taxRate", "dueDays", "paymentInstructions"];
  const values = Object.fromEntries(keys.map((k) => [k, s(fd, k)]));
  const p = settingsSchema.safeParse(values);
  if (!p.success) return { error: first(p.error), values };
  const v = p.data;
  await (await db()).query(
    `UPDATE invoice_settings SET business_name=$2, address=$3, email=$4, phone=$5, tax_id=$6, currency=$7, prefix=$8, next_number=$9,
       default_tax_rate=$10, default_due_days=$11, payment_instructions=$12, reminders_enabled=$13 WHERE org_id=$1`,
    [ctx.org.id, v.businessName, v.address, v.email, v.phone, v.taxId, v.currency, v.prefix, v.nextNumber, v.taxRate, v.dueDays, v.paymentInstructions, fd.get("reminders") === "on"],
  );
  revalidatePath("/app", "layout");
  return { ok: "Settings saved." };
}

/* ---------- Clients ---------- */

const clientSchema = z.object({
  name: z.string().min(1, "Enter the client's name.").max(150),
  email: z.union([z.literal(""), z.email("Enter a valid email.")]),
  phone: z.string().max(40),
  address: z.string().max(400),
});

export async function saveClient(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const values = Object.fromEntries(["name", "email", "phone", "address"].map((k) => [k, s(fd, k)]));
  const p = clientSchema.safeParse(values);
  if (!p.success) return { error: first(p.error), values };
  const id = s(fd, "id");
  const d = await db();
  if (id) await d.query(`UPDATE invoice_clients SET name=$3, email=$4, phone=$5, address=$6 WHERE id=$1 AND org_id=$2`, [id, ctx.org.id, p.data.name, p.data.email, p.data.phone, p.data.address]);
  else await d.query(`INSERT INTO invoice_clients (org_id, name, email, phone, address) VALUES ($1,$2,$3,$4,$5)`, [ctx.org.id, p.data.name, p.data.email, p.data.phone, p.data.address]);
  revalidatePath("/app/clients");
  return { ok: id ? "Client saved." : "Client added." };
}

/* ---------- Invoices ---------- */

/** Takes the next invoice number under a row lock, so two invoices never share one. */
async function takeNumber(tx: Pick<Db, "query">, orgId: string) {
  const [n] = await tx.query<{ prefix: string; next_number: number }>(`SELECT prefix, next_number FROM invoice_settings WHERE org_id=$1 FOR UPDATE`, [orgId]);
  let num = n.next_number;
  const fmt = (k: number) => `${n.prefix}${String(k).padStart(4, "0")}`;
  while ((await tx.query(`SELECT 1 FROM invoices WHERE org_id=$1 AND number=$2`, [orgId, fmt(num)])).length) num++;
  await tx.query(`UPDATE invoice_settings SET next_number=$2 WHERE org_id=$1`, [orgId, num + 1]);
  return fmt(num);
}

const invoiceSchema = z
  .object({
    clientId: z.uuid("Choose a client."),
    issueDate: z.iso.date("Enter the issue date."),
    dueDate: z.iso.date("Enter the due date."),
    currency: z.enum(CURRENCIES as [string, ...string[]]),
    notes: z.string().max(2000),
    lines: z
      .array(z.object({
        description: z.string().trim().min(1, "Every line needs a description.").max(500),
        qty: z.number().positive("Quantities must be above zero.").max(1e9),
        unitPrice: z.number().min(0, "Prices can't be negative.").max(1e12),
        taxRate: z.number().min(0).max(100),
      }))
      .min(1, "Add at least one line.")
      .max(100),
  })
  .refine((v) => v.dueDate >= v.issueDate, { message: "The due date can't be before the issue date." });

export async function saveInvoice(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  await ensureSettings(ctx.org.id, ctx.org.name);
  let lines: unknown = [];
  try {
    lines = JSON.parse(s(fd, "lines") || "[]");
  } catch {}
  const values = Object.fromEntries(["clientId", "issueDate", "dueDate", "currency", "notes"].map((k) => [k, s(fd, k)]));
  const p = invoiceSchema.safeParse({ ...values, lines });
  if (!p.success) return { error: first(p.error), values: { ...values, lines: s(fd, "lines") } };
  const v = p.data;
  const t = totals(v.lines as Line[]);
  const d = await db();
  const owns = await d.query(`SELECT 1 FROM invoice_clients WHERE id=$1 AND org_id=$2`, [v.clientId, ctx.org.id]);
  if (!owns.length) return { error: "Client not found.", values };
  const editId = s(fd, "id");

  const id = await d.transaction(async (tx) => {
    let invoiceId = editId;
    if (editId) {
      const rows = await tx.query<{ id: string }>(
        `UPDATE invoices SET client_id=$3, issue_date=$4, due_date=$5, currency=$6, notes=$7, subtotal=$8, tax_total=$9, total=$10
         WHERE id=$1 AND org_id=$2 AND status='draft' RETURNING id`,
        [editId, ctx.org.id, v.clientId, v.issueDate, v.dueDate, v.currency, v.notes, t.subtotal, t.tax, t.total],
      );
      if (!rows.length) return null;
      await tx.query(`DELETE FROM invoice_items WHERE invoice_id=$1`, [editId]);
    } else {
      const number = await takeNumber(tx, ctx.org.id);
      const [row] = await tx.query<{ id: string }>(
        `INSERT INTO invoices (org_id, client_id, number, issue_date, due_date, currency, notes, subtotal, tax_total, total, token)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [ctx.org.id, v.clientId, number, v.issueDate, v.dueDate, v.currency, v.notes, t.subtotal, t.tax, t.total, newToken()],
      );
      invoiceId = row.id;
    }
    for (const [pos, r] of t.rows.entries())
      await tx.query(`INSERT INTO invoice_items (invoice_id, position, description, qty, unit_price, tax_rate, line_total) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [
        invoiceId, pos, r.description, r.qty, r.unitPrice, r.taxRate, r.net,
      ]);
    return invoiceId;
  });
  if (!id) return { error: "Only draft invoices can be edited.", values };
  redirect(`/app/invoices/${id}`);
}

/** Marks the invoice as sent and emails the client (when they have an email). */
export async function sendInvoice(fd: FormData) {
  const ctx = await requireCtx();
  const id = s(fd, "id");
  if (!uuid.safeParse(id).success) return;
  const d = await db();
  const rows = await d.query(`UPDATE invoices SET status='sent', sent_at=coalesce(sent_at, now()) WHERE id=$1 AND org_id=$2 AND status IN ('draft','sent') RETURNING id`, [id, ctx.org.id]);
  if (rows.length && fd.get("email") === "1") await emailInvoice(ctx.org.id, id, "invoice");
  await audit(d, { orgId: ctx.org.id, userId: ctx.user.id, action: "invoice.sent", detail: { id } });
  revalidatePath(`/app/invoices/${id}`);
}

export async function remindInvoice(fd: FormData) {
  const ctx = await requireCtx();
  const id = s(fd, "id");
  const d = await db();
  const rows = await d.query(`UPDATE invoices SET reminders_sent=reminders_sent+1, last_reminder_at=now() WHERE id=$1 AND org_id=$2 AND status='sent' RETURNING id`, [id, ctx.org.id]);
  if (rows.length) await emailInvoice(ctx.org.id, id, "reminder");
  revalidatePath(`/app/invoices/${id}`);
}

export async function voidInvoice(fd: FormData) {
  const ctx = await requireCtx();
  const id = s(fd, "id");
  await (await db()).query(`UPDATE invoices SET status='void' WHERE id=$1 AND org_id=$2 AND status <> 'paid'`, [id, ctx.org.id]);
  await audit(await db(), { orgId: ctx.org.id, userId: ctx.user.id, action: "invoice.voided", detail: { id } });
  revalidatePath(`/app/invoices/${id}`);
}

export async function deleteDraft(fd: FormData) {
  const ctx = await requireCtx();
  await (await db()).query(`DELETE FROM invoices WHERE id=$1 AND org_id=$2 AND status='draft'`, [s(fd, "id"), ctx.org.id]);
  redirect("/app/invoices");
}

/** Copies an invoice into a new draft dated today: the stand-in for recurring invoices. */
export async function duplicateInvoice(fd: FormData) {
  const ctx = await requireCtx();
  const src = s(fd, "id");
  const d = await db();
  const [inv] = await d.query<{ client_id: string; currency: string; notes: string; days: number }>(
    `SELECT client_id, currency, notes, (due_date - issue_date) AS days FROM invoices WHERE id=$1 AND org_id=$2`,
    [src, ctx.org.id],
  );
  if (!inv) return;
  const items = await d.query<{ description: string; qty: string; unit_price: string; tax_rate: string }>(
    `SELECT description, qty, unit_price, tax_rate FROM invoice_items WHERE invoice_id=$1 ORDER BY position`,
    [src],
  );
  const t = totals(items.map((i) => ({ description: i.description, qty: Number(i.qty), unitPrice: Number(i.unit_price), taxRate: Number(i.tax_rate) })));
  const id = await d.transaction(async (tx) => {
    const number = await takeNumber(tx, ctx.org.id);
    const [row] = await tx.query<{ id: string }>(
      `INSERT INTO invoices (org_id, client_id, number, issue_date, due_date, currency, notes, subtotal, tax_total, total, token)
       VALUES ($1,$2,$3,current_date,current_date + $4::int,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [ctx.org.id, inv.client_id, number, inv.days, inv.currency, inv.notes, t.subtotal, t.tax, t.total, newToken()],
    );
    for (const [pos, r] of t.rows.entries())
      await tx.query(`INSERT INTO invoice_items (invoice_id, position, description, qty, unit_price, tax_rate, line_total) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [
        row.id, pos, r.description, r.qty, r.unitPrice, r.taxRate, r.net,
      ]);
    return row.id;
  });
  redirect(`/app/invoices/${id}`);
}

/* ---------- Payments ---------- */

const paymentSchema = z.object({
  invoiceId: z.uuid(),
  amount: z.coerce.number({ message: "Enter the amount received." }).positive("Enter the amount received.").max(1e12),
  paidOn: z.iso.date("Enter the date it arrived."),
  method: z.enum(PAYMENT_METHODS as [string, ...string[]]),
  reference: z.string().max(120),
});

export async function recordPayment(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const values = Object.fromEntries(["invoiceId", "amount", "paidOn", "method", "reference"].map((k) => [k, s(fd, k)]));
  const p = paymentSchema.safeParse(values);
  if (!p.success) return { error: first(p.error), values };
  const v = p.data;
  const err = await (await db()).transaction(async (tx) => {
    const [inv] = await tx.query<{ total: string; amount_paid: string; status: string; currency: string }>(
      `SELECT total, amount_paid, status, currency FROM invoices WHERE id=$1 AND org_id=$2 FOR UPDATE`,
      [v.invoiceId, ctx.org.id],
    );
    if (!inv) return "Invoice not found.";
    if (inv.status === "void") return "This invoice is void.";
    const balance = round2(Number(inv.total) - Number(inv.amount_paid));
    if (v.amount > balance + 0.001) return `That's more than the balance due (${money(balance, inv.currency)}).`;
    await tx.query(`INSERT INTO invoice_payments (org_id, invoice_id, amount, paid_on, method, reference) VALUES ($1,$2,$3,$4,$5,$6)`, [
      ctx.org.id, v.invoiceId, v.amount, v.paidOn, v.method, v.reference,
    ]);
    const paid = round2(Number(inv.amount_paid) + v.amount);
    await tx.query(`UPDATE invoices SET amount_paid=$3, status = CASE WHEN $3 >= total THEN 'paid' ELSE (CASE WHEN status='draft' THEN 'sent' ELSE status END) END WHERE id=$1 AND org_id=$2`, [
      v.invoiceId, ctx.org.id, paid,
    ]);
    return null;
  });
  if (err) return { error: err, values };
  await audit(await db(), { orgId: ctx.org.id, userId: ctx.user.id, action: "payment.recorded", detail: { invoice: v.invoiceId, amount: v.amount } });
  revalidatePath(`/app/invoices/${v.invoiceId}`);
  return { ok: "Payment recorded." };
}

export async function deletePayment(fd: FormData) {
  const ctx = await requireCtx();
  const id = s(fd, "id");
  await (await db()).transaction(async (tx) => {
    const [p] = await tx.query<{ invoice_id: string; amount: string }>(`DELETE FROM invoice_payments WHERE id=$1 AND org_id=$2 RETURNING invoice_id, amount`, [id, ctx.org.id]);
    if (!p) return;
    await tx.query(
      `UPDATE invoices SET amount_paid = amount_paid - $3, status = CASE WHEN status='paid' THEN 'sent' ELSE status END WHERE id=$1 AND org_id=$2`,
      [p.invoice_id, ctx.org.id, p.amount],
    );
  });
  revalidatePath("/app/invoices");
}

/* ---------- Expenses ---------- */

const expenseSchema = z.object({
  spentOn: z.iso.date("Enter the date."),
  category: z.enum(EXPENSE_CATEGORIES as [string, ...string[]]),
  description: z.string().max(300),
  amount: z.coerce.number({ message: "Enter the amount." }).positive("Enter the amount.").max(1e12),
});

export async function saveExpense(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const values = Object.fromEntries(["spentOn", "category", "description", "amount"].map((k) => [k, s(fd, k)]));
  const p = expenseSchema.safeParse(values);
  if (!p.success) return { error: first(p.error), values };
  await (await db()).query(`INSERT INTO invoice_expenses (org_id, spent_on, category, description, amount) VALUES ($1,$2,$3,$4,$5)`, [
    ctx.org.id, p.data.spentOn, p.data.category, p.data.description, p.data.amount,
  ]);
  revalidatePath("/app/expenses");
  return { ok: "Expense added." };
}

export async function deleteExpense(fd: FormData) {
  const ctx = await requireCtx();
  await (await db()).query(`DELETE FROM invoice_expenses WHERE id=$1 AND org_id=$2`, [s(fd, "id"), ctx.org.id]);
  revalidatePath("/app/expenses");
}
