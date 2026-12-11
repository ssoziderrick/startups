import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { requireCtx, isAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { deleteArticle, deleteAssistant } from "@/app/actions";
import { Button, ButtonLink, Card, CardHeader } from "@startups/ui/ui";
import { AssistantForm } from "../../assistant-form";
import { ArticleForm } from "./article-form";

export default async function AssistantPage({ params }: PageProps<"/app/assistants/[id]">) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await db();
  const [a] = await d.query<{ id: string; name: string; business_name: string; welcome_message: string; brand_color: string; handover_email: string | null; extra_instructions: string }>(
    `SELECT id, name, business_name, welcome_message, brand_color, handover_email, extra_instructions FROM assistants WHERE id=$1 AND org_id=$2`,
    [id, ctx.org.id],
  );
  if (!a) notFound();
  const articles = await d.query<{ id: string; title: string; content: string }>(
    `SELECT id, title, content FROM kb_articles WHERE assistant_id=$1 AND org_id=$2 ORDER BY updated_at DESC`,
    [id, ctx.org.id],
  );
  const h = await headers();
  const origin = process.env.APP_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const snippet = `<script src="${origin}/widget.js" data-assistant="${a.id}" data-color="${a.brand_color}" defer></script>`;

  return (
    <>
      <Link href="/app" className="text-sm text-ink-2 hover:text-ink">← Assistants</Link>
      <div className="flex flex-wrap items-end justify-between gap-4 mt-2 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{a.name}</h1>
          <p className="text-sm text-ink-2">{a.business_name}</p>
        </div>
        <ButtonLink href={`/embed/${a.id}`} target="_blank" variant="secondary">Test the chat</ButtonLink>
      </div>

      <Card className="mb-6">
        <CardHeader title="Install on a website" sub="Paste this before </body>. Works on WordPress, Webflow, Shopify, Wix and custom sites." />
        <pre className="m-5 p-4 rounded-md bg-ink text-white text-xs overflow-x-auto num">{snippet}</pre>
      </Card>

      <div className="grid lg:grid-cols-[1fr_1.1fr] gap-6 mb-6">
        <Card>
          <CardHeader title="Add a help article" sub="Write it as a question and its answer. The assistant uses only these." />
          <div className="p-5"><ArticleForm assistantId={a.id} /></div>
        </Card>
        <Card>
          <CardHeader title={`Knowledge base (${articles.length})`} />
          {articles.length === 0 ? (
            <p className="px-5 py-6 text-sm text-ink-3">No articles yet. Start with opening hours, prices, delivery, returns and contact details.</p>
          ) : (
            <ul className="divide-y divide-line max-h-[520px] overflow-y-auto">
              {articles.map((k) => (
                <li key={k.id} className="px-5 py-3">
                  <details>
                    <summary className="cursor-pointer text-sm font-medium">{k.title}</summary>
                    <p className="text-sm text-ink-2 mt-2 whitespace-pre-wrap">{k.content}</p>
                    <div className="mt-3"><ArticleForm assistantId={a.id} article={k} /></div>
                    <form action={deleteArticle} className="mt-2">
                      <input type="hidden" name="id" value={k.id} /><input type="hidden" name="assistantId" value={a.id} />
                      <button className="text-xs text-ink-3 hover:text-down">Delete article</button>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Assistant settings" />
        <div className="p-5"><AssistantForm a={a} /></div>
      </Card>

      {isAdmin(ctx) && (
        <form action={deleteAssistant}>
          <input type="hidden" name="id" value={a.id} />
          <Button variant="danger" size="sm">Delete assistant</Button>
          <span className="text-xs text-ink-3 ml-3">Removes its articles, conversations and leads.</span>
        </form>
      )}
    </>
  );
}
