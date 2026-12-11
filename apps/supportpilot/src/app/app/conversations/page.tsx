import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { Card, Empty } from "@startups/ui/ui";

export const metadata = { title: "Conversations" };

const fmt = (d: Date) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";

export default async function ConversationsPage() {
  const ctx = await requireCtx();
  const rows = await (await db()).query<{ id: string; assistant: string; status: string; last_message_at: Date; first: string | null; n: number; unanswered: number }>(
    `SELECT c.id, a.name AS assistant, c.status, c.last_message_at,
       (SELECT content FROM messages m WHERE m.conversation_id = c.id AND m.role='visitor' ORDER BY id LIMIT 1) AS first,
       (SELECT count(*)::int FROM messages m WHERE m.conversation_id = c.id) AS n,
       (SELECT count(*)::int FROM messages m WHERE m.conversation_id = c.id AND m.role='assistant' AND m.answered = false) AS unanswered
     FROM conversations c JOIN assistants a ON a.id = c.assistant_id
     WHERE c.org_id = $1 ORDER BY c.last_message_at DESC LIMIT 100`,
    [ctx.org.id],
  );
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Conversations</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">Unanswered questions show you which help articles to write next.</p>
      <Card>
        {rows.length === 0 ? <Empty title="No conversations yet" body="Install the widget or use “Test the chat” on an assistant." /> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/app/conversations/${r.id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-paper/60">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{r.first ?? "(no message)"}</p>
                    <p className="text-xs text-ink-3">{r.assistant} · {r.n} messages · {fmt(r.last_message_at)}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {r.unanswered > 0 && <span className="text-xs rounded-full bg-warn-soft text-warn px-2 py-0.5">{r.unanswered} unanswered</span>}
                    {r.status === "handover" && <span className="text-xs rounded-full bg-brand-soft text-brand-ink px-2 py-0.5">Handed over</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
