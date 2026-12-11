import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { ensureSettings } from "@/lib/invoices";
import { money } from "@/lib/format";
import { ButtonLink, Card, CardHeader, Empty } from "@startups/ui/ui";
import { ClientForm } from "./client-form";

export const metadata = { title: "Clients" };

export default async function ClientsPage() {
  const ctx = await requireCtx();
  const s = await ensureSettings(ctx.org.id, ctx.org.name);
  const rows = await (await db()).query<{ id: string; name: string; email: string; phone: string; invoices: number; owed: string }>(
    `SELECT c.id, c.name, c.email, c.phone, count(i.id)::int AS invoices,
       coalesce(sum(i.total - i.amount_paid) FILTER (WHERE i.status='sent' AND i.currency=$2),0) AS owed
     FROM invoice_clients c LEFT JOIN invoices i ON i.client_id=c.id WHERE c.org_id=$1 GROUP BY c.id ORDER BY c.name`,
    [ctx.org.id, s.currency],
  );
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight mb-6">Clients</h1>
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
        <Card>
          {rows.length === 0 ? <Empty title="No clients yet" body="Add the people and companies you bill." /> : (
            <ul className="divide-y divide-line">
              {rows.map((c) => (
                <li key={c.id} className="px-5 py-3.5 flex flex-wrap justify-between gap-3">
                  <div><p className="font-medium">{c.name}</p><p className="text-xs text-ink-3">{[c.email, c.phone].filter(Boolean).join(" · ") || "No contact details"}</p></div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-ink-2">{c.invoices} invoices{Number(c.owed) > 0 && <> · <span className="text-warn num">{money(c.owed, s.currency)} owed</span></>}</span>
                    <ButtonLink href={`/app/invoices/new?client=${c.id}`} size="sm" variant="secondary">Invoice</ButtonLink>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card><CardHeader title="Add a client" /><div className="p-5"><ClientForm /></div></Card>
      </div>
    </>
  );
}
