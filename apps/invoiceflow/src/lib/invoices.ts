import "server-only";
import { randomBytes } from "node:crypto";
import { sendEmail } from "@startups/platform/email";
import { db } from "./db";
import { fmtDate, money, round2 } from "./format";

export type Settings = {
  org_id: string; business_name: string; address: string; email: string; phone: string; tax_id: string; currency: string;
  prefix: string; next_number: number; default_tax_rate: string; default_due_days: number; payment_instructions: string; reminders_enabled: boolean;
};
export type Line = { description: string; qty: number; unitPrice: number; taxRate: number };

export async function ensureSettings(orgId: string, orgName: string): Promise<Settings> {
  const d = await db();
  await d.query(`INSERT INTO invoice_settings (org_id, business_name) VALUES ($1,$2) ON CONFLICT (org_id) DO NOTHING`, [orgId, orgName]);
  const [s] = await d.query<Settings>(`SELECT * FROM invoice_settings WHERE org_id=$1`, [orgId]);
  return s;
}

export function totals(lines: Line[]) {
  const rows = lines.map((l) => {
    const net = round2(l.qty * l.unitPrice);
    return { ...l, net, tax: round2((net * l.taxRate) / 100) };
  });
  const subtotal = round2(rows.reduce((a, r) => a + r.net, 0));
  const tax = round2(rows.reduce((a, r) => a + r.tax, 0));
  return { rows, subtotal, tax, total: round2(subtotal + tax) };
}

export const newToken = () => randomBytes(18).toString("base64url");

export type InvoiceRow = {
  id: string; number: string; issue_date: Date; due_date: Date; currency: string; status: string; notes: string;
  subtotal: string; tax_total: string; total: string; amount_paid: string; token: string; sent_at: Date | null;
  client_id: string; client_name: string; client_email: string; client_address: string; overdue: boolean;
};

export const INVOICE_SELECT = `
  SELECT i.id, i.number, i.issue_date, i.due_date, i.currency, i.status, i.notes, i.subtotal, i.tax_total, i.total, i.amount_paid,
         i.token, i.sent_at, c.id AS client_id, c.name AS client_name, c.email AS client_email, c.address AS client_address,
         (i.status = 'sent' AND i.due_date < current_date AND i.amount_paid < i.total) AS overdue
  FROM invoices i JOIN invoice_clients c ON c.id = i.client_id`;

export function statusLabel(i: Pick<InvoiceRow, "status" | "overdue" | "amount_paid" | "total">) {
  if (i.status === "sent" && i.overdue) return "overdue";
  if (i.status === "sent" && Number(i.amount_paid) > 0) return "part-paid";
  return i.status;
}

/** Emails the client a link to the invoice. Returns false when the client has no email. */
export async function emailInvoice(orgId: string, invoiceId: string, kind: "invoice" | "reminder") {
  const d = await db();
  const [i] = await d.query<InvoiceRow>(`${INVOICE_SELECT} WHERE i.id=$1 AND i.org_id=$2`, [invoiceId, orgId]);
  const [s] = await d.query<Settings>(`SELECT * FROM invoice_settings WHERE org_id=$1`, [orgId]);
  if (!i || !s || !i.client_email) return false;
  const link = `${process.env.APP_URL || ""}/i/${i.token}`;
  const balance = money(round2(Number(i.total) - Number(i.amount_paid)), i.currency);
  await sendEmail(d, {
    orgId,
    to: i.client_email,
    subject: kind === "invoice" ? `Invoice ${i.number} from ${s.business_name}` : `Reminder: invoice ${i.number} from ${s.business_name} is due`,
    text:
      kind === "invoice"
        ? `Hello ${i.client_name},\n\nPlease find invoice ${i.number} for ${money(i.total, i.currency)}, due ${fmtDate(i.due_date)}.\n\nView and print it here: ${link}\n\n${s.payment_instructions ? `How to pay:\n${s.payment_instructions}\n\n` : ""}Thank you,\n${s.business_name}`
        : `Hello ${i.client_name},\n\nThis is a friendly reminder that invoice ${i.number} (balance ${balance}) was due on ${fmtDate(i.due_date)}.\n\nView it here: ${link}\n\nIf you've already paid, thank you, and please ignore this message.\n\n${s.business_name}`,
  });
  return true;
}

export const BADGE: Record<string, string> = {
  draft: "bg-paper text-ink-2", sent: "bg-brand-soft text-brand-ink", "part-paid": "bg-warn-soft text-warn",
  overdue: "bg-down-soft text-down", paid: "bg-up-soft text-up", void: "bg-paper text-ink-3 line-through",
};
