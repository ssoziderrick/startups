import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { Card, Empty } from "@startups/ui/ui";

export const metadata = { title: "Leads" };

export default async function LeadsPage() {
  const ctx = await requireCtx();
  const leads = await (await db()).query<{ id: number; name: string; email: string; question: string; created_at: Date; assistant: string; conversation_id: string | null }>(
    `SELECT l.id, l.name, l.email, l.question, l.created_at, a.name AS assistant, l.conversation_id
     FROM leads l JOIN assistants a ON a.id = l.assistant_id WHERE l.org_id=$1 ORDER BY l.created_at DESC LIMIT 200`,
    [ctx.org.id],
  );
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">Visitors who asked for a human. Each one is also emailed to you.</p>
      <Card>
        {leads.length === 0 ? <Empty title="No leads yet" body="When the assistant can't answer, visitors can leave their email here." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead><tr className="text-left text-xs text-ink-3 border-b border-line">
                <th className="font-medium px-5 py-2.5">Visitor</th><th className="font-medium px-3 py-2.5">Question</th>
                <th className="font-medium px-3 py-2.5">Assistant</th><th className="font-medium px-5 py-2.5">When</th>
              </tr></thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.id} className="border-b border-line last:border-0 align-top">
                    <td className="px-5 py-3"><p className="font-medium">{l.name}</p><a href={`mailto:${l.email}`} className="text-xs text-brand">{l.email}</a></td>
                    <td className="px-3 py-3 text-ink-2">{l.question}{l.conversation_id && <> · <Link href={`/app/conversations/${l.conversation_id}`} className="text-xs underline">chat</Link></>}</td>
                    <td className="px-3 py-3 text-ink-2">{l.assistant}</td>
                    <td className="px-5 py-3 text-xs text-ink-3">{new Date(l.created_at).toLocaleDateString("en-GB", { timeZone: "UTC" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
