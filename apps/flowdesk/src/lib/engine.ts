import "server-only";
import { createHmac } from "node:crypto";
import { sendEmail } from "@startups/platform/email";
import { db } from "./db";
import { assertPublicHost, BlockedUrlError, normaliseUrl } from "./netguard";
import { FAIR_USE, RUNS_PER_HOUR_PER_WORKFLOW } from "./plans";
import { render, type Field, type Step } from "./workflow";

export type Workflow = {
  id: string; org_id: string; name: string; trigger: "form" | "webhook"; token: string; secret: string;
  fields: Field[]; steps: Step[]; thank_you: string; active: boolean;
};
export type LogEntry = { step: number; type: string; status: "ok" | "failed" | "skipped"; detail: string };
type Source = "form" | "webhook" | "test" | "retry";

const EMAIL_RE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const MAX_RECIPIENTS = 5;

/** Flattens an incoming payload into string values (max 50 keys, 5,000 chars each). */
export function cleanInput(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, 50)) {
    if (!/^[A-Za-z0-9_.-]{1,40}$/.test(k) || v == null) continue;
    out[k.toLowerCase()] = (typeof v === "object" ? JSON.stringify(v) : String(v)).slice(0, 5000);
  }
  return out;
}

/** Why a run can't start (monthly cap, hourly limit), or null if it can. */
export async function blockedReason(wf: Workflow, source: Source): Promise<string | null> {
  const d = await db();
  const [{ month, hour }] = await d.query<{ month: number; hour: number }>(
    `SELECT count(*) FILTER (WHERE created_at >= date_trunc('month', now()))::int AS month,
            count(*) FILTER (WHERE workflow_id=$2 AND created_at > now() - interval '1 hour')::int AS hour
     FROM runs WHERE org_id=$1 AND status <> 'skipped'`,
    [wf.org_id, wf.id],
  );
  if (month >= FAIR_USE.runsPerMonth) return "This month's run limit has been reached.";
  if (source !== "test" && hour >= RUNS_PER_HOUR_PER_WORKFLOW) return "Too many runs in the last hour.";
  return null;
}

async function postWebhook(wf: Workflow, rawUrl: string, payload: unknown) {
  const url = normaliseUrl(rawUrl);
  await assertPublicHost(url.hostname);
  const body = JSON.stringify(payload);
  const ts = Math.floor(Date.now() / 1000).toString();
  const sig = createHmac("sha256", wf.secret).update(`${ts}.${body}`).digest("hex");
  const res = await fetch(url, {
    method: "POST",
    redirect: "manual", // never follow: a redirect could point at a private address
    signal: AbortSignal.timeout(8000),
    headers: { "content-type": "application/json", "user-agent": "FlowDesk-Webhook/1.0", "x-flowdesk-timestamp": ts, "x-flowdesk-signature": `sha256=${sig}` },
    body,
  });
  if (res.status >= 300) throw new Error(`The endpoint answered HTTP ${res.status}.`);
  return `Delivered (HTTP ${res.status}).`;
}

async function runStep(wf: Workflow, step: Step, input: Record<string, string>, runId: number): Promise<string> {
  const d = await db();
  if (step.type === "email") {
    const to = render(step.to, input).split(/[,;\s]+/).filter(Boolean);
    if (!to.length) throw new Error("No recipient after filling in the template.");
    if (to.length > MAX_RECIPIENTS) throw new Error(`At most ${MAX_RECIPIENTS} recipients per email.`);
    const bad = to.find((t) => !EMAIL_RE.test(t));
    if (bad) throw new Error(`"${bad.slice(0, 60)}" isn't a valid email address.`);
    const subject = render(step.subject, input).replace(/[\r\n]+/g, " ").slice(0, 200);
    const text = render(step.body, input);
    const results = [];
    for (const addr of to) results.push(await sendEmail(d, { orgId: wf.org_id, to: addr, subject, text }));
    if (results.includes("failed")) throw new Error(`The email provider rejected the message to ${to.join(", ")}.`);
    return results.includes("logged_only") ? `Recorded for ${to.join(", ")} (email sending isn't configured, so it was not delivered).` : `Sent to ${to.join(", ")}.`;
  }
  if (step.type === "webhook") {
    return postWebhook(wf, step.url, { workflow: { id: wf.id, name: wf.name }, run: runId, data: input });
  }
  const title = render(step.title, input).slice(0, 200);
  await d.query(
    `INSERT INTO tasks (org_id, workflow_id, run_id, title, details, due_date) VALUES ($1,$2,$3,$4,$5, CASE WHEN $6::int IS NULL THEN NULL ELSE current_date + $6::int END)`,
    [wf.org_id, wf.id, runId, title, render(step.details, input).slice(0, 2000), step.dueInDays],
  );
  return `Task created: ${title}`;
}

/** Runs every step in order. A failed step is logged and the rest still run. */
export async function runWorkflow(wf: Workflow, input: Record<string, string>, source: Source) {
  const d = await db();
  const blocked = await blockedReason(wf, source);
  const [run] = await d.query<{ id: number }>(
    `INSERT INTO runs (org_id, workflow_id, source, input, status, log) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [wf.org_id, wf.id, source, JSON.stringify(input), blocked ? "skipped" : "running", JSON.stringify(blocked ? [{ step: 0, type: "limit", status: "skipped", detail: blocked }] : [])],
  );
  if (blocked) {
    await d.query(`UPDATE runs SET finished_at=now() WHERE id=$1`, [run.id]);
    return { runId: run.id, status: "skipped" as const, reason: blocked };
  }
  const log: LogEntry[] = [];
  for (const [i, step] of wf.steps.entries()) {
    if (step.when?.field && (input[step.when.field] ?? "").trim().toLowerCase() !== step.when.equals.trim().toLowerCase()) {
      log.push({ step: i + 1, type: step.type, status: "skipped", detail: `Condition not met: ${step.when.field} ≠ "${step.when.equals}".` });
      continue;
    }
    try {
      log.push({ step: i + 1, type: step.type, status: "ok", detail: await runStep(wf, step, input, run.id) });
    } catch (e) {
      const msg = e instanceof BlockedUrlError ? e.message : e instanceof Error ? (e.name === "TimeoutError" ? "Timed out after 8 seconds." : e.message) : "Unknown error";
      log.push({ step: i + 1, type: step.type, status: "failed", detail: msg.slice(0, 300) });
    }
  }
  const status = log.some((l) => l.status === "failed") ? "failed" : "succeeded";
  await d.query(`UPDATE runs SET status=$2, log=$3, finished_at=now() WHERE id=$1`, [run.id, status, JSON.stringify(log)]);
  return { runId: run.id, status, reason: null };
}

export async function workflowByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return null;
  const [wf] = await (await db()).query<Workflow>(`SELECT * FROM workflows WHERE token=$1`, [token]);
  return wf ?? null;
}
