import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { Card, Empty } from "@startups/ui/ui";
import { RUN_BADGE } from "./badge";

export const metadata = { title: "Runs" };

export default async function RunsPage({ searchParams }: PageProps<"/app/runs">) {
  const ctx = await requireCtx();
  const failedOnly = (await searchParams).status === "failed";
  const rows = await (await db()).query<{ id: number; status: string; source: string; created_at: Date; name: string }>(
    `SELECT r.id, r.status, r.source, r.created_at, w.name FROM runs r JOIN workflows w ON w.id=r.workflow_id
     WHERE r.org_id=$1 ${failedOnly ? "AND r.status='failed'" : ""} ORDER BY r.id DESC LIMIT 200`,
    [ctx.org.id],
  );
  return (
    <>
      <div className="flex items-end justify-between mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Runs</h1>
        <Link href={failedOnly ? "/app/runs" : "/app/runs?status=failed"} className="text-sm underline">{failedOnly ? "Show all" : "Show failed only"}</Link>
      </div>
      <Card>
        {rows.length === 0 ? <Empty title="No runs" body="Every time a workflow starts, its run and each step's result show up here." /> : (
          <ul className="divide-y divide-line text-sm">
            {rows.map((r) => (
              <li key={r.id}><Link href={`/app/runs/${r.id}`} className="flex justify-between gap-3 px-5 py-3 hover:bg-paper/60">
                <span><span className="num text-ink-3">#{r.id}</span> {r.name} <span className="text-ink-3">· {r.source} · {new Date(r.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></span>
                <span className={`text-xs rounded-full px-2 py-0.5 ${RUN_BADGE[r.status]}`}>{r.status}</span>
              </Link></li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
