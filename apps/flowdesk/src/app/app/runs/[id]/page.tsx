import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import type { LogEntry } from "@/lib/engine";
import { retryRun } from "@/app/actions";
import { Button, Card, CardHeader } from "@startups/ui/ui";
import { RUN_BADGE } from "../badge";

const STEP_BADGE: Record<string, string> = { ok: "text-up", failed: "text-down", skipped: "text-ink-3" };

export const metadata = { title: "Run" };

export default async function RunPage({ params }: PageProps<"/app/runs/[id]">) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^\d{1,15}$/.test(id)) notFound();
  const [run] = await (await db()).query<{ id: number; status: string; source: string; input: Record<string, string>; log: LogEntry[]; created_at: Date; workflow_id: string; name: string }>(
    `SELECT r.id, r.status, r.source, r.input, r.log, r.created_at, r.workflow_id, w.name FROM runs r JOIN workflows w ON w.id=r.workflow_id WHERE r.id=$1 AND r.org_id=$2`,
    [Number(id), ctx.org.id],
  );
  if (!run) notFound();
  return (
    <>
      <Link href={`/app/workflows/${run.workflow_id}`} className="text-sm text-ink-2 hover:text-ink">← {run.name}</Link>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-2 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Run <span className="num">#{run.id}</span> <span className={`align-middle text-xs rounded-full px-2 py-0.5 ${RUN_BADGE[run.status]}`}>{run.status}</span></h1>
        {run.status !== "running" && <form action={retryRun}><input type="hidden" name="id" value={run.id} /><Button size="sm" variant="secondary">Run again with the same data</Button></form>}
      </div>
      <p className="text-sm text-ink-2 mb-6">Started by {run.source} · {new Date(run.created_at).toLocaleString("en-GB")}</p>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <Card>
          <CardHeader title="Steps" />
          <ol className="divide-y divide-line text-sm">
            {run.log.map((l, i) => (
              <li key={i} className="px-5 py-3"><span className={`font-medium ${STEP_BADGE[l.status]}`}>{l.step ? `${l.step}. ` : ""}{l.type} · {l.status}</span><p className="text-ink-2 mt-0.5 break-words">{l.detail}</p></li>
            ))}
          </ol>
        </Card>
        <Card>
          <CardHeader title="Data received" />
          <dl className="divide-y divide-line text-sm">
            {Object.entries(run.input).map(([k, v]) => (
              <div key={k} className="px-5 py-2.5 grid grid-cols-[8rem_1fr] gap-3"><dt className="num text-ink-3">{k}</dt><dd className="whitespace-pre-wrap break-words">{v}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
    </>
  );
}
