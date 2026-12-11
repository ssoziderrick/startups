import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { FAIR_USE } from "@/lib/plans";
import { Card, CardHeader, Empty } from "@startups/ui/ui";
import { CreateForm } from "./create-form";

export const metadata = { title: "Workflows" };

export default async function WorkflowsPage() {
  const ctx = await requireCtx();
  const d = await db();
  const rows = await d.query<{ id: string; name: string; trigger: string; active: boolean; runs: number; failed: number; last: Date | null }>(
    `SELECT w.id, w.name, w.trigger, w.active,
       count(r.id) FILTER (WHERE r.created_at > now() - interval '30 days')::int AS runs,
       count(r.id) FILTER (WHERE r.created_at > now() - interval '30 days' AND r.status='failed')::int AS failed,
       max(r.created_at) AS last
     FROM workflows w LEFT JOIN runs r ON r.workflow_id = w.id WHERE w.org_id=$1 GROUP BY w.id ORDER BY w.created_at DESC`,
    [ctx.org.id],
  );
  const [{ month, open }] = await d.query<{ month: number; open: number }>(
    `SELECT (SELECT count(*)::int FROM runs WHERE org_id=$1 AND status <> 'skipped' AND created_at >= date_trunc('month', now())) AS month,
            (SELECT count(*)::int FROM tasks WHERE org_id=$1 AND status='open') AS open`,
    [ctx.org.id],
  );
  const plan = FAIR_USE;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Workflows</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">
        <span className="num">{month.toLocaleString()}</span> of {plan.runsPerMonth.toLocaleString()} runs this month · <Link href="/app/tasks" className="underline">{open} open tasks</Link>
      </p>
      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
        <Card>
          {rows.length === 0 ? <Empty title="No workflows yet" body="Create one: a contact form that emails you and adds a follow-up task takes two minutes." /> : (
            <ul className="divide-y divide-line">
              {rows.map((w) => (
                <li key={w.id}><Link href={`/app/workflows/${w.id}`} className="flex flex-wrap justify-between gap-3 px-5 py-4 hover:bg-paper/60">
                  <span><span className="font-medium">{w.name}</span>
                    <span className="block text-xs text-ink-3">{w.trigger === "form" ? "Web form" : "Webhook"} · {w.active ? "On" : "Paused"}{w.last && ` · last run ${new Date(w.last).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}</span></span>
                  <span className="text-sm text-ink-2 num">{w.runs} runs (30 days){w.failed > 0 && <span className="text-down"> · {w.failed} failed</span>}</span>
                </Link></li>
              ))}
            </ul>
          )}
        </Card>
        <Card><CardHeader title="New workflow" sub={`Up to ${plan.workflows} workflows.`} /><div className="p-5"><CreateForm /></div></Card>
      </div>
    </>
  );
}
