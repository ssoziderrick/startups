import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { INVOICE_SELECT, statusLabel, type InvoiceRow, type Settings } from "@/lib/invoices";
import { InvoiceDoc } from "@/components/invoice-doc";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };

export default async function PublicInvoice({ params }: PageProps<"/i/[token]">) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) notFound();
  const d = await db();
  const [inv] = await d.query<InvoiceRow & { org_id: string }>(`${INVOICE_SELECT.replace("SELECT i.id", "SELECT i.org_id, i.id")} WHERE i.token=$1 AND i.status <> 'draft'`, [token]);
  if (!inv) notFound();
  const [s] = await d.query<Settings>(`SELECT * FROM invoice_settings WHERE org_id=$1`, [inv.org_id]);
  const items = await d.query<{ description: string; qty: string; unit_price: string; tax_rate: string; line_total: string }>(
    `SELECT description, qty, unit_price, tax_rate, line_total FROM invoice_items WHERE invoice_id=$1 ORDER BY position`,
    [inv.id],
  );
  return (
    <main id="main" className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 print:p-0">
      <div className="flex justify-end mb-4"><PrintButton /></div>
      <InvoiceDoc inv={inv} items={items} s={s} label={statusLabel(inv)} />
    </main>
  );
}
