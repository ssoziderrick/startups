import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { ensureSettings } from "@/lib/invoices";
import { fmtDate, money } from "@/lib/format";
import { deleteExpense } from "@/app/actions";
import { Card, CardHeader, Empty } from "@startups/ui/ui";
import { ExpenseForm } from "./expense-form";

export const metadata = { title: "Expenses" };

export default async function ExpensesPage() {
  const ctx = await requireCtx();
  const s = await ensureSettings(ctx.org.id, ctx.org.name);
  const d = await db();
  const rows = await d.query<{ id: number; spent_on: Date; category: string; description: string; amount: string }>(
    `SELECT id, spent_on, category, description, amount FROM invoice_expenses WHERE org_id=$1 ORDER BY spent_on DESC, id DESC LIMIT 300`,
    [ctx.org.id],
  );
  const byCat = await d.query<{ category: string; total: string }>(
    `SELECT category, sum(amount) AS total FROM invoice_expenses WHERE org_id=$1 AND spent_on >= date_trunc('year', current_date) GROUP BY 1 ORDER BY 2 DESC`,
    [ctx.org.id],
  );
  const [{ today }] = await d.query<{ today: string }>(`SELECT current_date::text AS today`);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Expenses</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">Business costs in {s.currency}, so your profit is real.</p>
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
        <Card>
          {rows.length === 0 ? <Empty title="No expenses yet" body="Record software, rent, equipment and other costs." /> : (
            <ul className="divide-y divide-line text-sm">
              {rows.map((e) => (
                <li key={e.id} className="px-5 py-3 flex justify-between gap-3">
                  <span><span className="font-medium">{e.category}</span>{e.description && <span className="text-ink-2"> · {e.description}</span>}<span className="block text-xs text-ink-3">{fmtDate(e.spent_on)}</span></span>
                  <span className="flex items-center gap-3"><span className="num">{money(e.amount, s.currency)}</span>
                    <form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><button className="text-xs text-ink-3 hover:text-down" aria-label="Delete expense">✕</button></form></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div className="space-y-6">
          <Card><CardHeader title="Add an expense" /><div className="p-5"><ExpenseForm today={today} /></div></Card>
          {byCat.length > 0 && (
            <Card><CardHeader title="This year by category" />
              <ul className="divide-y divide-line text-sm">{byCat.map((c) => <li key={c.category} className="px-5 py-2.5 flex justify-between"><span>{c.category}</span><span className="num">{money(c.total, s.currency)}</span></li>)}</ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
