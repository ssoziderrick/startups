import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { toggleTask } from "@/app/actions";
import { Card, CardHeader, Empty } from "@startups/ui/ui";
import { TaskForm } from "./task-form";

export const metadata = { title: "Tasks" };

export default async function TasksPage({ searchParams }: PageProps<"/app/tasks">) {
  const ctx = await requireCtx();
  const done = (await searchParams).show === "done";
  const d = await db();
  const rows = await d.query<{ id: number; title: string; details: string; due_date: Date | null; overdue: boolean; run_id: number | null; name: string | null }>(
    `SELECT t.id, t.title, t.details, t.due_date, (t.due_date < current_date) AS overdue, t.run_id, w.name
     FROM tasks t LEFT JOIN workflows w ON w.id=t.workflow_id WHERE t.org_id=$1 AND t.status=$2
     ORDER BY ${done ? "t.done_at DESC" : "t.due_date NULLS LAST, t.id"} LIMIT 300`,
    [ctx.org.id, done ? "done" : "open"],
  );
  const [{ today }] = await d.query<{ today: string }>(`SELECT current_date::text AS today`);
  return (
    <>
      <div className="flex items-end justify-between mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <Link href={done ? "/app/tasks" : "/app/tasks?show=done"} className="text-sm underline">{done ? "Show open" : "Show done"}</Link>
      </div>
      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
        <Card>
          {rows.length === 0 ? <Empty title={done ? "Nothing done yet" : "All clear"} body="Workflows with a “Create a task” step add tasks here." /> : (
            <ul className="divide-y divide-line text-sm">
              {rows.map((t) => (
                <li key={t.id} className="px-5 py-3 flex gap-3 items-start">
                  <form action={toggleTask}><input type="hidden" name="id" value={t.id} />
                    <button aria-label={done ? "Reopen task" : "Mark done"} className={`mt-0.5 size-5 rounded border ${done ? "bg-brand border-brand text-white" : "border-line-2 hover:border-brand"} grid place-items-center text-xs`}>{done ? "✓" : ""}</button>
                  </form>
                  <div className="min-w-0">
                    <p className={done ? "line-through text-ink-3" : "font-medium"}>{t.title}</p>
                    {t.details && <p className="text-ink-2 break-words">{t.details}</p>}
                    <p className="text-xs text-ink-3">
                      {t.due_date && <span className={t.overdue && !done ? "text-down" : ""}>Due {new Date(t.due_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</span>}
                      {t.name && <> · from {t.run_id ? <Link className="underline" href={`/app/runs/${t.run_id}`}>{t.name}</Link> : t.name}</>}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card><CardHeader title="Add a task" /><div className="p-5"><TaskForm today={today} /></div></Card>
      </div>
    </>
  );
}
