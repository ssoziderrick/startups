import { fmtDate, money, round2 } from "@/lib/format";
import type { InvoiceRow, Settings } from "@/lib/invoices";

type Item = { description: string; qty: string; unit_price: string; tax_rate: string; line_total: string };

/** The invoice as the client sees it. Used in the app and on the public print page. */
export function InvoiceDoc({ inv, items, s, label }: { inv: InvoiceRow; items: Item[]; s: Settings; label: string }) {
  const balance = round2(Number(inv.total) - Number(inv.amount_paid));
  const cur = inv.currency;
  return (
    <article className="bg-white text-ink rounded-xl border border-line p-6 sm:p-10 print:border-0 print:p-0">
      <header className="flex flex-wrap justify-between gap-6">
        <div>
          <p className="text-xl font-semibold">{s.business_name}</p>
          <p className="text-sm text-ink-2 whitespace-pre-line mt-1">{[s.address, s.email, s.phone, s.tax_id && `Tax ID: ${s.tax_id}`].filter(Boolean).join("\n")}</p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-semibold tracking-tight">Invoice</p>
          <p className="num text-ink-2">{inv.number}</p>
          <p className="mt-2 inline-block text-xs uppercase tracking-wide rounded-full px-2.5 py-1 bg-paper">{label}</p>
        </div>
      </header>
      <section className="grid sm:grid-cols-2 gap-6 mt-10 text-sm">
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-3">Bill to</p>
          <p className="font-medium mt-1">{inv.client_name}</p>
          <p className="text-ink-2 whitespace-pre-line">{[inv.client_address, inv.client_email].filter(Boolean).join("\n")}</p>
        </div>
        <div className="sm:text-right space-y-0.5">
          <p><span className="text-ink-3">Issued:</span> {fmtDate(inv.issue_date)}</p>
          <p><span className="text-ink-3">Due:</span> {fmtDate(inv.due_date)}</p>
        </div>
      </section>
      <table className="w-full text-sm mt-10">
        <thead>
          <tr className="border-b border-ink text-left">
            <th className="py-2 font-medium">Description</th><th className="py-2 font-medium text-right w-16">Qty</th>
            <th className="py-2 font-medium text-right w-32">Unit price</th><th className="py-2 font-medium text-right w-16">Tax</th><th className="py-2 font-medium text-right w-32">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} className="border-b border-line align-top">
              <td className="py-2.5 pr-3 whitespace-pre-wrap">{it.description}</td>
              <td className="py-2.5 text-right num">{Number(it.qty)}</td>
              <td className="py-2.5 text-right num">{money(it.unit_price, cur)}</td>
              <td className="py-2.5 text-right num">{Number(it.tax_rate) ? `${Number(it.tax_rate)}%` : "—"}</td>
              <td className="py-2.5 text-right num">{money(it.line_total, cur)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-end mt-6">
        <dl className="w-full max-w-xs text-sm space-y-1.5 num">
          <div className="flex justify-between"><dt className="text-ink-2">Subtotal</dt><dd>{money(inv.subtotal, cur)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-2">Tax</dt><dd>{money(inv.tax_total, cur)}</dd></div>
          <div className="flex justify-between font-semibold border-t border-line pt-1.5"><dt>Total</dt><dd>{money(inv.total, cur)}</dd></div>
          {Number(inv.amount_paid) > 0 && <div className="flex justify-between text-ink-2"><dt>Paid</dt><dd>−{money(inv.amount_paid, cur)}</dd></div>}
          <div className="flex justify-between text-base font-semibold bg-paper rounded-md px-2 py-1.5"><dt>Balance due</dt><dd>{money(balance, cur)}</dd></div>
        </dl>
      </div>
      {(s.payment_instructions || inv.notes) && (
        <footer className="mt-10 grid sm:grid-cols-2 gap-6 text-sm">
          {s.payment_instructions && <div><p className="text-xs uppercase tracking-wide text-ink-3">How to pay</p><p className="whitespace-pre-wrap mt-1">{s.payment_instructions}</p></div>}
          {inv.notes && <div><p className="text-xs uppercase tracking-wide text-ink-3">Notes</p><p className="whitespace-pre-wrap mt-1">{inv.notes}</p></div>}
        </footer>
      )}
    </article>
  );
}
