"use server";

import { headers } from "next/headers";
import { LIMITS, limitByIp } from "@startups/platform/security";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@startups/platform/auth";
import { db } from "@/lib/db";
import { isAdmin, requireCtx } from "@/lib/session";
import { FAIR_USE } from "@/lib/plans";
import { cleanInput, runWorkflow, workflowByToken, type Workflow } from "@/lib/engine";
import { fieldSchema, stepSchema } from "@/lib/workflow";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const first = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";
const isUuid = (v: string) => z.uuid().safeParse(v).success;
const token = () => randomBytes(16).toString("base64url");

const STARTER_FIELDS = [
  { key: "name", label: "Your name", type: "text", required: true },
  { key: "email", label: "Email", type: "email", required: true },
  { key: "message", label: "Message", type: "textarea", required: false },
];

export async function createWorkflow(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const p = z.object({ name: z.string().min(1, "Give the workflow a name.").max(100), trigger: z.enum(["form", "webhook"]) }).safeParse({ name: s(fd, "name"), trigger: s(fd, "trigger") });
  if (!p.success) return { error: first(p.error), values: { name: s(fd, "name") } };
  const d = await db();
  const [{ n }] = await d.query<{ n: number }>(`SELECT count(*)::int AS n FROM workflows WHERE org_id=$1`, [ctx.org.id]);
  if (n >= FAIR_USE.workflows) return { error: `This server allows ${FAIR_USE.workflows} workflows per workspace. Self-host for more.`, values: { name: p.data.name } };
  const [wf] = await d.query<{ id: string }>(
    `INSERT INTO workflows (org_id, name, trigger, token, secret, fields, steps) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [ctx.org.id, p.data.name, p.data.trigger, token(), randomBytes(24).toString("hex"), JSON.stringify(p.data.trigger === "form" ? STARTER_FIELDS : []),
      JSON.stringify([{ type: "email", to: ctx.user.email, subject: `New submission: ${p.data.name}`, body: p.data.trigger === "form" ? "From {{name}} ({{email}}):\n\n{{message}}" : "New data received.", when: null }])],
  );
  redirect(`/app/workflows/${wf.id}`);
}

const saveSchema = z.object({
  name: z.string().trim().min(1, "Give the workflow a name.").max(100),
  thankYou: z.string().max(500),
  fields: z.array(fieldSchema).max(30),
  steps: z.array(stepSchema).min(1, "Add at least one step.").max(10, "Up to 10 steps per workflow."),
});

export async function saveWorkflow(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const id = s(fd, "id");
  if (!isUuid(id)) return { error: "Workflow not found." };
  let fields: unknown, steps: unknown;
  try {
    fields = JSON.parse(s(fd, "fields") || "[]");
    steps = JSON.parse(s(fd, "steps") || "[]");
  } catch {
    return { error: "Couldn't read the form. Reload and try again." };
  }
  const p = saveSchema.safeParse({ name: s(fd, "name"), thankYou: s(fd, "thankYou"), fields, steps });
  if (!p.success) return { error: first(p.error) };
  const keys = p.data.fields.map((f) => f.key);
  if (new Set(keys).size !== keys.length) return { error: "Two fields have the same key." };
  const rows = await (await db()).query(
    `UPDATE workflows SET name=$3, thank_you=$4, fields=$5, steps=$6, updated_at=now() WHERE id=$1 AND org_id=$2 RETURNING id`,
    [id, ctx.org.id, p.data.name, p.data.thankYou || "Thanks! We received your submission.", JSON.stringify(p.data.fields), JSON.stringify(p.data.steps)],
  );
  if (!rows.length) return { error: "Workflow not found." };
  revalidatePath(`/app/workflows/${id}`);
  return { ok: "Saved." };
}

export async function toggleWorkflow(fd: FormData) {
  const ctx = await requireCtx();
  const id = s(fd, "id");
  await (await db()).query(`UPDATE workflows SET active = NOT active WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  revalidatePath(`/app/workflows/${id}`);
}

export async function rotateToken(fd: FormData) {
  const ctx = await requireCtx();
  if (!isAdmin(ctx)) return;
  const id = s(fd, "id");
  const d = await db();
  await d.query(`UPDATE workflows SET token=$3, secret=$4 WHERE id=$1 AND org_id=$2`, [id, ctx.org.id, token(), randomBytes(24).toString("hex")]);
  await audit(d, { orgId: ctx.org.id, userId: ctx.user.id, action: "workflow.rotated", detail: { id } });
  revalidatePath(`/app/workflows/${id}`);
}

export async function deleteWorkflow(fd: FormData) {
  const ctx = await requireCtx();
  if (!isAdmin(ctx)) return;
  const d = await db();
  await d.query(`DELETE FROM workflows WHERE id=$1 AND org_id=$2`, [s(fd, "id"), ctx.org.id]);
  await audit(d, { orgId: ctx.org.id, userId: ctx.user.id, action: "workflow.deleted", detail: { id: s(fd, "id") } });
  redirect("/app");
}

async function ownWorkflow(orgId: string, id: string) {
  if (!isUuid(id)) return null;
  const [wf] = await (await db()).query<Workflow>(`SELECT * FROM workflows WHERE id=$1 AND org_id=$2`, [id, orgId]);
  return wf ?? null;
}

/** Runs the saved workflow now with sample data the user typed (key: value per line). */
export async function testRun(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const wf = await ownWorkflow(ctx.org.id, s(fd, "id"));
  if (!wf) return { error: "Workflow not found." };
  const sample: Record<string, string> = {};
  for (const line of s(fd, "sample").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
    if (m) sample[m[1]] = m[2];
  }
  const r = await runWorkflow(wf, cleanInput(sample), "test");
  revalidatePath(`/app/workflows/${wf.id}`);
  if (r.status === "skipped") return { error: r.reason ?? "Run skipped.", values: { sample: s(fd, "sample") } };
  redirect(`/app/runs/${r.runId}`);
}

export async function retryRun(fd: FormData) {
  const ctx = await requireCtx();
  const id = Number(s(fd, "id"));
  if (!Number.isInteger(id)) return;
  const d = await db();
  const [run] = await d.query<{ workflow_id: string; input: Record<string, string> }>(`SELECT workflow_id, input FROM runs WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  if (!run) return;
  const wf = await ownWorkflow(ctx.org.id, run.workflow_id);
  if (!wf) return;
  const r = await runWorkflow(wf, run.input, "retry");
  redirect(`/app/runs/${r.runId}`);
}

/* ---------- Tasks ---------- */

export async function addTask(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const p = z.object({ title: z.string().min(1, "Enter a task.").max(200), dueDate: z.union([z.literal(""), z.iso.date()]) }).safeParse({ title: s(fd, "title"), dueDate: s(fd, "dueDate") });
  if (!p.success) return { error: first(p.error) };
  await (await db()).query(`INSERT INTO tasks (org_id, title, due_date) VALUES ($1,$2,$3)`, [ctx.org.id, p.data.title, p.data.dueDate || null]);
  revalidatePath("/app/tasks");
  return { ok: "Task added." };
}

export async function toggleTask(fd: FormData) {
  const ctx = await requireCtx();
  await (await db()).query(
    `UPDATE tasks SET status = CASE WHEN status='open' THEN 'done' ELSE 'open' END, done_at = CASE WHEN status='open' THEN now() ELSE NULL END WHERE id=$1 AND org_id=$2`,
    [Number(s(fd, "id")) || 0, ctx.org.id],
  );
  revalidatePath("/app/tasks");
}

/* ---------- Public form ---------- */

export type PublicState = { error?: string; done?: string; values?: Record<string, string> } | undefined;

export async function submitForm(_: PublicState, fd: FormData): Promise<PublicState> {
  const wf = await workflowByToken(s(fd, "token"));
  if (!wf || wf.trigger !== "form" || !wf.active) return { error: "This form is no longer accepting submissions." };
  if (s(fd, "website")) return { done: wf.thank_you }; // honeypot: bots fill hidden fields
  const values: Record<string, string> = {};
  for (const f of wf.fields) {
    const v = s(fd, `f_${f.key}`).slice(0, f.type === "textarea" ? 5000 : 300);
    values[f.key] = v;
  }
  if (fd.get("consent") !== "on") return { error: "Please tick the box to agree before sending.", values };
  if (!(await limitByIp(await db(), LIMITS.public_form, await headers(), wf.id))) return { error: "Too many submissions from your network. Please try again later.", values };
  for (const f of wf.fields) {
    const v = values[f.key];
    if (f.required && !v) return { error: `Please fill in “${f.label}”.`, values };
    if (v && f.type === "email" && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(v)) return { error: `“${f.label}” must be a valid email.`, values };
    if (v && f.type === "number" && Number.isNaN(Number(v))) return { error: `“${f.label}” must be a number.`, values };
  }
  const r = await runWorkflow(wf, values, "form");
  if (r.status === "skipped") return { error: "This form can't accept submissions right now. Please try again later.", values };
  return { done: wf.thank_you };
}
