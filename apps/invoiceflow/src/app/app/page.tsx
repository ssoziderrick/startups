import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { BADGE, INVOICE_SELECT, ensureSettings, statusLabel, type InvoiceRow } from "@/lib/invoices";
import { fmtDate, money } from "@/lib/format";
import { ButtonLink, Card, CardHeader, Empty } from "@startups/ui/ui";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const ctx = await requireCtx();
  const s = await ensureSettings(ctx.org.id, ctx.org.name);
  const cur = s.currency;
  const d = await db();
  // Headline figures are in the default currency; other currencies are shown separately below.
  const [k] = await d.query<{ outstanding: string; overdue: string; overdue_n: number; paid_month: string; expenses_month: string }>(
    `SELECT
       coalesce((SELECT sum(total - amount_paid) FROM invoices WHERE org_id=$1 AND currency=$2 AND status='sent'),0) AS outstanding,
       coalesce((SELECT sum(total - amount_paid) FROM invoices WHERE org_id=$1 AND currency=$2 AND status='sent' AND due_date < current_date),0) AS overdue,
       (SELECT count(*)::int FROM invoices WHERE org_id=$1 AND status='sent' AND due_date < current_date AND amount_paid < total) AS overdue_n,
       coalesce((SELECT sum(p.amount) FROM invoice_payments p JOIN invoices i ON i.id=p.invoice_id WHERE p.org_id=$1 AND i.currency=$2 AND p.paid_on >= date_trunc('month', current_date)),0) AS paid_month,
       coalesce((SELECT sum(amount) FROM invoice_expenses WHERE org_id=$1 AND spent_on >= date_trunc('month', current_date)),0) AS expenses_month`,
    [ctx.org.id, cur],
  );
  const months = await d.query<{ m: string; income: string; spent: string }>(
    `SELECT to_char(m, 'Mon') AS m,
       coalesce((SELECT sum(p.amount) FROM invoice_payments p JOIN invoices i ON i.id=p.invoice_id WHERE p.org_id=$1 AND i.currency=$2 AND date_trunc('month', p.paid_on)=m),0) AS income,
       coalesce((SELECT sum(amount) FROM invoice_expenses WHERE org_id=$1 AND date_trunc('month', spent_on)=m),0) AS spent
     FROM generate_series(date_trunc('month', current_date) - interval '5 months', date_trunc('month', current_date), interval '1 month') AS m ORDER BY m`,
    [ctx.org.id, cur],
  );
  // Other currencies can't be added to the default one without an exchange rate, so they get their own rows.
  const others = await d.query<{ currency: string; outstanding: string; overdue: string; paid_month: string }>(
    `SELECT c.currency,
       coalesce((SELECT sum(total - amount_paid) FROM invoices WHERE org_id=$1 AND currency=c.currency AND status='sent'),0) AS outstanding,
       coalesce((SELECT sum(total - amount_paid) FROM invoices WHERE org_id=$1 AND currency=c.currency AND status='sent' AND due_date < current_date),0) AS overdue,
       coalesce((SELECT sum(p.amount) FROM invoice_payments p JOIN invoices i ON i.id=p.invoice_id WHERE p.org_id=$1 AND i.currency=c.currency AND p.paid_on >= date_trunc('month', current_date)),0) AS paid_month
     FROM (SELECT DISTINCT currency FROM invoices WHERE org_id=$1 AND currency <> $2 AND status IN ('sent','paid')) c ORDER BY c.currency`,
    [ctx.org.id, cur],
  );
  const recent = await d.query<InvoiceRow>(`${INVOICE_SELECT} WHERE i.org_id=$1 ORDER BY i.created_at DESC LIMIT 8`, [ctx.org.id]);
  const max = Math.max(1, ...months.flatMap((m) => [Number(m.income), Number(m.spent)]));
  const profit = Number(k.paid_month) - Number(k.expenses_month);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <ButtonLink href="/app/invoices/new">New invoice</ButtonLink>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          ["Outstanding", money(k.outstanding, cur), ""],
          [`Overdue (${k.overdue_n})`, money(k.overdue, cur), Number(k.overdue) > 0 ? "text-down" : ""],
          ["Received this month", money(k.paid_month, cur), "text-up"],
          ["Profit this month", money(profit, cur), profit < 0 ? "text-down" : ""],
        ].map(([l, v, c]) => (
          <div key={l} className="rounded-lg border border-line bg-card px-4 py-3.5"><p className="text-xs text-ink-3">{l}</p><p className={`text-xl font-semibold num mt-1 ${c}`}>{v}</p></div>
        ))}
      </div>
      {others.length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Other currencies" sub={`Not included in the ${cur} figures above.`} />
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-ink-3"><th className="px-5 py-2 font-normal">Currency</th><th className="px-5 py-2 font-normal text-right">Outstanding</th><th className="px-5 py-2 font-normal text-right">Overdue</th><th className="px-5 py-2 font-normal text-right">Received this month</th></tr></thead>
            <tbody className="divide-y divide-line num">
              {others.map((o) => (
                <tr key={o.currency}><td className="px-5 py-2.5">{o.currency}</td><td className="px-5 py-2.5 text-right">{money(o.outstanding, o.currency)}</td>
                  <td className={`px-5 py-2.5 text-right ${Number(o.overdue) > 0 ? "text-down" : ""}`}>{money(o.overdue, o.currency)}</td><td className="px-5 py-2.5 text-right text-up">{money(o.paid_month, o.currency)}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Card className="mb-6">
        <CardHeader title="Last 6 months" sub={`Money received vs expenses, in ${cur}.`} />
        <div className="px-5 py-5 flex items-end gap-4 h-48" role="img" aria-label="Income and expenses by month">
          {months.map((m) => (
            <div key={m.m} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <div className="flex items-end gap-1 h-full w-full justify-center">
                <div className="w-1/3 max-w-6 bg-brand rounded-t" style={{ height: `${(Number(m.income) / max) * 100}%` }} title={`Received ${money(m.income, cur)}`} />
                <div className="w-1/3 max-w-6 bg-line-2 rounded-t" style={{ height: `${(Number(m.spent) / max) * 100}%` }} title={`Spent ${money(m.spent, cur)}`} />
              </div>
              <span className="text-xs text-ink-3">{m.m}</span>
            </div>
          ))}
        </div>
        <p className="px-5 pb-4 text-xs text-ink-3"><span className="inline-block size-2 bg-brand rounded-sm mr-1" />Received <span className="inline-block size-2 bg-line-2 rounded-sm ml-3 mr-1" />Expenses</p>
      </Card>
      <Card>
        <CardHeader title="Recent invoices" />
        {recent.length === 0 ? <Empty title="No invoices yet" body="Add a client, then create your first invoice." action={<ButtonLink href="/app/clients" size="sm">Add a client</ButtonLink>} /> : (
          <ul className="divide-y divide-line">
            {recent.map((i) => { const st = statusLabel(i); return (
              <li key={i.id}><Link href={`/app/invoices/${i.id}`} className="flex justify-between gap-3 px-5 py-3 hover:bg-paper/60">
                <span><span className="num font-medium">{i.number}</span> · {i.client_name} <span className="text-xs text-ink-3">due {fmtDate(i.due_date)}</span></span>
                <span className="flex items-center gap-2"><span className="num">{money(i.total, i.currency)}</span><span className={`text-xs rounded-full px-2 py-0.5 ${BADGE[st]}`}>{st}</span></span>
              </Link></li>
            ); })}
          </ul>
        )}
      </Card>
    </>
  );
}
