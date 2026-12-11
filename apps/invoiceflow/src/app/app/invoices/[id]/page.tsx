import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { BADGE, INVOICE_SELECT, ensureSettings, statusLabel, type InvoiceRow } from "@/lib/invoices";
import { fmtDate, money } from "@/lib/format";
import { deleteDraft, deletePayment, duplicateInvoice, remindInvoice, sendInvoice, voidInvoice } from "@/app/actions";
import { Button, ButtonLink, Card, CardHeader } from "@startups/ui/ui";
import { InvoiceDoc } from "@/components/invoice-doc";
import { PrintButton } from "@/components/print-button";
import { CopyLink } from "./copy-link";
import { PaymentForm } from "./payment-form";

function Act({ action, id, label, variant = "secondary", extra }: { action: (fd: FormData) => Promise<void>; id: string; label: string; variant?: "primary" | "secondary" | "danger"; extra?: Record<string, string> }) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Button variant={variant} size="sm">{label}</Button>
    </form>
  );
}

export default async function InvoicePage({ params }: PageProps<"/app/invoices/[id]">) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await ensureSettings(ctx.org.id, ctx.org.name);
  const d = await db();
  const [inv] = await d.query<InvoiceRow & { reminders_sent: number; last_reminder_at: Date | null }>(
    `${INVOICE_SELECT.replace("SELECT i.id", "SELECT i.reminders_sent, i.last_reminder_at, i.id")} WHERE i.id=$1 AND i.org_id=$2`,
    [id, ctx.org.id],
  );
  if (!inv) notFound();
  const items = await d.query<{ description: string; qty: string; unit_price: string; tax_rate: string; line_total: string }>(
    `SELECT description, qty, unit_price, tax_rate, line_total FROM invoice_items WHERE invoice_id=$1 ORDER BY position`,
    [id],
  );
  const payments = await d.query<{ id: number; amount: string; paid_on: Date; method: string; reference: string }>(
    `SELECT id, amount, paid_on, method, reference FROM invoice_payments WHERE invoice_id=$1 AND org_id=$2 ORDER BY paid_on, id`,
    [id, ctx.org.id],
  );
  const [{ today }] = await d.query<{ today: string }>(`SELECT current_date::text AS today`);
  const st = statusLabel(inv);
  const balance = Number(inv.total) - Number(inv.amount_paid);
  const h = await headers();
  const origin = process.env.APP_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const link = `${origin}/i/${inv.token}`;
  return (
    <>
      <Link href="/app/invoices" className="text-sm text-ink-2 hover:text-ink print:hidden">← Invoices</Link>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-2 mb-6 print:hidden">
        <h1 className="text-2xl font-semibold tracking-tight">{inv.number} <span className={`align-middle text-xs rounded-full px-2 py-0.5 ${BADGE[st]}`}>{st}</span></h1>
        <div className="flex flex-wrap gap-2">
          {inv.status === "draft" && <ButtonLink href={`/app/invoices/${id}/edit`} size="sm" variant="secondary">Edit</ButtonLink>}
          {inv.status === "draft" && inv.client_email && <Act action={sendInvoice} id={id} label="Send by email" variant="primary" extra={{ email: "1" }} />}
          {inv.status === "draft" && <Act action={sendInvoice} id={id} label={inv.client_email ? "Mark as sent" : "Mark as sent (no client email)"} />}
          {inv.status === "sent" && inv.client_email && <Act action={remindInvoice} id={id} label="Send reminder" />}
          <Act action={duplicateInvoice} id={id} label="Duplicate" />
          <PrintButton className="h-8! px-3!" />
        </div>
      </div>
      <div className="grid xl:grid-cols-[1fr_20rem] gap-6 items-start">
        <InvoiceDoc inv={inv} items={items} s={s} label={st} />
        <div className="space-y-6 print:hidden">
          {inv.status !== "draft" && (
            <Card><CardHeader title="Client link" sub="Anyone with this link can view and print the invoice." /><div className="p-4"><CopyLink value={link} /></div></Card>
          )}
          {inv.status !== "void" && balance > 0 && (
            <Card><CardHeader title="Record a payment" sub="After you've checked the money arrived." /><div className="p-4"><PaymentForm invoiceId={id} balance={balance} today={today} /></div></Card>
          )}
          <Card>
            <CardHeader title="Payments" />
            {payments.length === 0 ? <p className="px-4 py-4 text-sm text-ink-3">None recorded yet.</p> : (
              <ul className="divide-y divide-line text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="px-4 py-2.5 flex justify-between gap-2">
                    <span>{fmtDate(p.paid_on)} · {p.method}{p.reference && <span className="text-ink-3"> · {p.reference}</span>}</span>
                    <span className="flex gap-2 items-center"><span className="num">{money(p.amount, inv.currency)}</span>
                      <form action={deletePayment}><input type="hidden" name="id" value={p.id} /><button className="text-xs text-ink-3 hover:text-down" aria-label="Delete payment">✕</button></form></span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {inv.sent_at && <p className="text-xs text-ink-3">Sent {fmtDate(inv.sent_at)}{inv.reminders_sent > 0 && ` · ${inv.reminders_sent} reminder${inv.reminders_sent > 1 ? "s" : ""} sent`}</p>}
          <div className="flex gap-3">
            {inv.status === "draft" && <Act action={deleteDraft} id={id} label="Delete draft" variant="danger" />}
            {(inv.status === "sent") && <Act action={voidInvoice} id={id} label="Void invoice" variant="danger" />}
          </div>
        </div>
      </div>
    </>
  );
}
