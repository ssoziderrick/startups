import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { ensureSettings } from "@/lib/invoices";
import { ymd } from "@/lib/format";
import { Card } from "@startups/ui/ui";
import { InvoiceEditor } from "../../invoice-editor";

export default async function EditInvoicePage({ params }: PageProps<"/app/invoices/[id]/edit">) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await ensureSettings(ctx.org.id, ctx.org.name);
  const d = await db();
  const [inv] = await d.query<{ id: string; number: string; client_id: string; issue_date: Date; due_date: Date; currency: string; notes: string; status: string }>(
    `SELECT id, number, client_id, issue_date, due_date, currency, notes, status FROM invoices WHERE id=$1 AND org_id=$2`,
    [id, ctx.org.id],
  );
  if (!inv) notFound();
  if (inv.status !== "draft") redirect(`/app/invoices/${id}`);
  const items = await d.query<{ description: string; qty: string; unit_price: string; tax_rate: string }>(`SELECT description, qty, unit_price, tax_rate FROM invoice_items WHERE invoice_id=$1 ORDER BY position`, [id]);
  const clients = await d.query<{ id: string; name: string }>(`SELECT id, name FROM invoice_clients WHERE org_id=$1 ORDER BY name`, [ctx.org.id]);
  return (
    <>
      <Link href={`/app/invoices/${id}`} className="text-sm text-ink-2 hover:text-ink">← {inv.number}</Link>
      <h1 className="text-2xl font-semibold tracking-tight mt-2 mb-6">Edit {inv.number}</h1>
      <Card className="p-5 sm:p-6">
        <InvoiceEditor clients={clients} defaultTax={Number(s.default_tax_rate)} init={{
          id, clientId: inv.client_id, issueDate: ymd(inv.issue_date), dueDate: ymd(inv.due_date), currency: inv.currency, notes: inv.notes,
          lines: items.map((i) => ({ description: i.description, qty: Number(i.qty), unitPrice: Number(i.unit_price), taxRate: Number(i.tax_rate) })),
        }} />
      </Card>
    </>
  );
}
