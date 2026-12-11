import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import type { Workflow } from "@/lib/engine";
import { deleteWorkflow, rotateToken, toggleWorkflow } from "@/app/actions";
import { Button, Card, CardHeader } from "@startups/ui/ui";
import { WorkflowEditor } from "./workflow-editor";
import { TestForm } from "./test-form";
import { RUN_BADGE } from "../../runs/badge";

export const metadata = { title: "Workflow" };

export default async function WorkflowPage({ params }: PageProps<"/app/workflows/[id]">) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await db();
  const [wf] = await d.query<Workflow>(`SELECT * FROM workflows WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  if (!wf) notFound();
  const runs = await d.query<{ id: number; status: string; source: string; created_at: Date }>(
    `SELECT id, status, source, created_at FROM runs WHERE workflow_id=$1 ORDER BY id DESC LIMIT 10`,
    [id],
  );
  const h = await headers();
  const origin = process.env.APP_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const url = wf.trigger === "form" ? `${origin}/f/${wf.token}` : `${origin}/api/hook/${wf.token}`;
  const sample = wf.trigger === "form" ? wf.fields.map((f) => `${f.key}: ${f.type === "email" ? "test@example.com" : "Sample"}`).join("\n") : "name: Sample customer\nemail: test@example.com\norder: 1001";
  return (
    <>
      <Link href="/app" className="text-sm text-ink-2 hover:text-ink">← Workflows</Link>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-2 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">{wf.name} <span className={`align-middle text-xs rounded-full px-2 py-0.5 ${wf.active ? "bg-up-soft text-up" : "bg-paper text-ink-3"}`}>{wf.active ? "on" : "paused"}</span></h1>
        <form action={toggleWorkflow}><input type="hidden" name="id" value={id} /><Button size="sm" variant="secondary">{wf.active ? "Pause" : "Turn on"}</Button></form>
      </div>
      <Card className="mb-6">
        <CardHeader title={wf.trigger === "form" ? "Form link" : "Webhook URL"} sub={wf.trigger === "form" ? "Share it, or link to it from your website." : "POST JSON or form data here. Each field becomes {{field_name}}."} />
        <div className="p-5 space-y-3 text-sm">
          <input readOnly value={url} aria-label="Trigger URL" className="w-full h-10 rounded-md border border-line-2 px-3 num text-xs bg-paper" />
          {wf.trigger === "form" ? (
            <p className="text-ink-2">Embed on your site: <code className="text-xs bg-paper px-1.5 py-0.5 rounded">{`<iframe src="${url}" style="width:100%;height:620px;border:0"></iframe>`}</code> or <a href={url} target="_blank" className="underline">open the form</a>.</p>
          ) : (
            <pre className="text-xs bg-paper rounded-md p-3 overflow-x-auto">{`curl -X POST ${url} \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Ada","email":"ada@example.com"}'`}</pre>
          )}
          <details className="text-ink-2">
            <summary className="cursor-pointer">Security</summary>
            <p className="mt-2">Outgoing webhooks are signed: header <code>x-flowdesk-signature</code> = <code>sha256=HMAC(secret, timestamp + &quot;.&quot; + body)</code>, with <code>x-flowdesk-timestamp</code>. Signing secret: <code className="num break-all">{wf.secret}</code></p>
            <form action={rotateToken} className="mt-2"><input type="hidden" name="id" value={id} /><Button size="sm" variant="secondary">New URL and secret</Button></form>
            <p className="text-xs text-ink-3 mt-1">The old URL stops working immediately.</p>
          </details>
        </div>
      </Card>
      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-6 items-start">
        <Card><CardHeader title="Set up" /><div className="p-5"><WorkflowEditor wf={{ id, name: wf.name, trigger: wf.trigger, thankYou: wf.thank_you, fields: wf.fields, steps: wf.steps }} /></div></Card>
        <div className="space-y-6">
          <Card><CardHeader title="Test it" sub="Runs the saved version for real. One “key: value” per line." /><div className="p-5"><TestForm id={id} sample={sample} /></div></Card>
          <Card>
            <CardHeader title="Recent runs" />
            {runs.length === 0 ? <p className="px-5 py-4 text-sm text-ink-3">No runs yet.</p> : (
              <ul className="divide-y divide-line text-sm">
                {runs.map((r) => (
                  <li key={r.id}><Link href={`/app/runs/${r.id}`} className="flex justify-between px-5 py-2.5 hover:bg-paper/60">
                    <span className="num">#{r.id} <span className="text-ink-3">· {r.source} · {new Date(r.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></span>
                    <span className={`text-xs rounded-full px-2 py-0.5 ${RUN_BADGE[r.status]}`}>{r.status}</span>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
          <form action={deleteWorkflow}><input type="hidden" name="id" value={id} /><Button size="sm" variant="danger">Delete workflow</Button></form>
        </div>
      </div>
    </>
  );
}
