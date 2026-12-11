import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { BADGE, INVOICE_SELECT, statusLabel, type InvoiceRow } from "@/lib/invoices";
import { fmtDate, money } from "@/lib/format";
import { ButtonLink, Card, Empty } from "@startups/ui/ui";

export const metadata = { title: "Invoices" };
const FILTERS = ["all", "draft", "sent", "overdue", "paid"];

export default async function InvoicesPage({ searchParams }: PageProps<"/app/invoices">) {
  const ctx = await requireCtx();
  const f = String((await searchParams).status ?? "all");
  const filter = FILTERS.includes(f) ? f : "all";
  const where =
    filter === "all" ? "" : filter === "overdue" ? `AND i.status='sent' AND i.due_date < current_date AND i.amount_paid < i.total` : `AND i.status = $2`;
  const rows = await (await db()).query<InvoiceRow>(`${INVOICE_SELECT} WHERE i.org_id=$1 ${where} ORDER BY i.issue_date DESC, i.number DESC LIMIT 300`, where.includes("$2") ? [ctx.org.id, filter] : [ctx.org.id]);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
        <ButtonLink href="/app/invoices/new">New invoice</ButtonLink>
      </div>
      <div className="flex gap-1 mb-4">
        {FILTERS.map((x) => <ButtonLink key={x} size="sm" variant={x === filter ? "primary" : "secondary"} href={x === "all" ? "/app/invoices" : `/app/invoices?status=${x}`}>{x[0].toUpperCase() + x.slice(1)}</ButtonLink>)}
      </div>
      <Card>
        {rows.length === 0 ? <Empty title="No invoices here" body="Create an invoice, send it, and record payments as they arrive." /> : (
          <ul className="divide-y divide-line">
            {rows.map((i) => {
              const st = statusLabel(i);
              return (
                <li key={i.id}><Link href={`/app/invoices/${i.id}`} className="flex flex-wrap justify-between gap-3 px-5 py-3.5 hover:bg-paper/60">
                  <span><span className="font-medium num">{i.number}</span> · {i.client_name}<span className="block text-xs text-ink-3">Issued {fmtDate(i.issue_date)} · due {fmtDate(i.due_date)}</span></span>
                  <span className="text-right"><span className="num font-medium">{money(i.total, i.currency)}</span><span className={`block mt-1 text-xs rounded-full px-2 py-0.5 ${BADGE[st]}`}>{st}</span></span>
                </Link></li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
