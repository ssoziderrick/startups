import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { Card } from "@startups/ui/ui";

export default async function ConversationPage({ params }: PageProps<"/app/conversations/[id]">) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await db();
  const [c] = await d.query<{ id: string; assistant: string; assistant_id: string }>(
    `SELECT c.id, a.name AS assistant, a.id AS assistant_id FROM conversations c JOIN assistants a ON a.id=c.assistant_id WHERE c.id=$1 AND c.org_id=$2`,
    [id, ctx.org.id],
  );
  if (!c) notFound();
  const msgs = await d.query<{ id: number; role: string; content: string; answered: boolean | null; sources: { title: string }[] }>(
    `SELECT id, role, content, answered, sources FROM messages WHERE conversation_id=$1 ORDER BY id`,
    [id],
  );
  return (
    <>
      <Link href="/app/conversations" className="text-sm text-ink-2 hover:text-ink">← Conversations</Link>
      <h1 className="text-2xl font-semibold tracking-tight mt-2 mb-6">Conversation with {c.assistant}</h1>
      <Card className="p-5 space-y-3 max-w-3xl">
        {msgs.map((m) => (
          <div key={m.id} className={m.role === "visitor" ? "text-right" : ""}>
            <p className={`inline-block max-w-[85%] text-left rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap ${m.role === "visitor" ? "bg-ink text-white" : "bg-paper"}`}>{m.content}</p>
            {m.role === "assistant" && (
              <p className="text-xs text-ink-3 mt-1">
                {m.answered === false ? <span className="text-warn">Not answered: consider adding an article. </span> : null}
                {m.sources?.length ? `Sources: ${m.sources.map((s) => s.title).join(", ")}` : ""}
              </p>
            )}
          </div>
        ))}
      </Card>
      <Link href={`/app/assistants/${c.assistant_id}`} className="inline-block mt-4 text-sm text-brand underline">Add an article to the knowledge base</Link>
    </>
  );
}
