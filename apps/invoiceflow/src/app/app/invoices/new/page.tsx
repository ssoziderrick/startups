import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { ensureSettings } from "@/lib/invoices";
import { ButtonLink, Card } from "@startups/ui/ui";
import { InvoiceEditor } from "../invoice-editor";

export const metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: PageProps<"/app/invoices/new">) {
  const ctx = await requireCtx();
  const s = await ensureSettings(ctx.org.id, ctx.org.name);
  const d = await db();
  const clients = await d.query<{ id: string; name: string }>(`SELECT id, name FROM invoice_clients WHERE org_id=$1 ORDER BY name`, [ctx.org.id]);
  const [{ today, due }] = await d.query<{ today: string; due: string }>(`SELECT current_date::text AS today, (current_date + $1::int)::text AS due`, [s.default_due_days]);
  const client = String((await searchParams).client ?? "");
  return (
    <>
      <Link href="/app/invoices" className="text-sm text-ink-2 hover:text-ink">← Invoices</Link>
      <h1 className="text-2xl font-semibold tracking-tight mt-2 mb-6">New invoice</h1>
      {clients.length === 0 ? (
        <Card className="p-6"><p className="text-sm text-ink-2 mb-4">Add a client first, then create their invoice.</p><ButtonLink href="/app/clients">Add a client</ButtonLink></Card>
      ) : (
        <Card className="p-5 sm:p-6">
          <InvoiceEditor
            clients={clients}
            defaultTax={Number(s.default_tax_rate)}
            init={{ clientId: clients.some((c) => c.id === client) ? client : "", issueDate: today, dueDate: due, currency: s.currency, notes: "",
              lines: [{ description: "", qty: 1, unitPrice: 0, taxRate: Number(s.default_tax_rate) }] }}
          />
        </Card>
      )}
    </>
  );
}
