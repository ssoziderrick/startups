import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { repliesThisMonth, aiConfigured } from "@/lib/answer";
import { FAIR_USE } from "@/lib/plans";
import { Card, CardHeader, Empty } from "@startups/ui/ui";
import { AssistantForm } from "./assistant-form";

export const metadata = { title: "Assistants" };

export default async function AssistantsPage() {
  const ctx = await requireCtx();
  const d = await db();
  const assistants = await d.query<{ id: string; name: string; business_name: string; articles: number; conversations: number; leads: number }>(
    `SELECT a.id, a.name, a.business_name,
       (SELECT count(*)::int FROM kb_articles k WHERE k.assistant_id = a.id) AS articles,
       (SELECT count(*)::int FROM conversations c WHERE c.assistant_id = a.id AND c.started_at > now() - interval '30 days') AS conversations,
       (SELECT count(*)::int FROM leads l WHERE l.assistant_id = a.id AND l.created_at > now() - interval '30 days') AS leads
     FROM assistants a WHERE a.org_id = $1 ORDER BY a.created_at`,
    [ctx.org.id],
  );
  const used = await repliesThisMonth(ctx.org.id);
  const plan = FAIR_USE;
  const pct = Math.min(100, Math.round((used / plan.repliesPerMonth) * 100));

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Assistants</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">One assistant per website or client. Each answers only from its own knowledge base.</p>

      {!aiConfigured() && (
        <p className="mb-6 text-sm rounded-md bg-warn-soft text-warn px-4 py-3">
          AI answers are not configured on this server (no GEMINI_API_KEY or ANTHROPIC_API_KEY). Chats will show the best-matching article instead of a written answer.
        </p>
      )}

      <div className="rounded-lg border border-line bg-card px-4 py-3.5 mb-6 max-w-md">
        <div className="flex justify-between text-xs text-ink-3"><span>AI replies this month</span><span className="num">{used} / {plan.repliesPerMonth}</span></div>
        <div className="h-1.5 rounded-full bg-paper mt-2 overflow-hidden"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
      </div>

      <Card className="mb-6">
        {assistants.length === 0 ? (
          <Empty title="Create your first assistant" body="Give it a name, add a few help articles, then paste one line of code on the website." />
        ) : (
          <ul className="divide-y divide-line">
            {assistants.map((a) => (
              <li key={a.id}>
                <Link href={`/app/assistants/${a.id}`} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-paper/60">
                  <div>
                    <p className="font-medium">{a.name}</p>
                    <p className="text-xs text-ink-3">{a.business_name}</p>
                  </div>
                  <div className="flex gap-6 text-sm text-ink-2">
                    <span><span className="num text-ink">{a.articles}</span> articles</span>
                    <span><span className="num text-ink">{a.conversations}</span> chats (30d)</span>
                    <span><span className="num text-ink">{a.leads}</span> leads (30d)</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="max-w-3xl">
        <CardHeader title="New assistant" />
        <div className="p-5"><AssistantForm /></div>
      </Card>
    </>
  );
}
