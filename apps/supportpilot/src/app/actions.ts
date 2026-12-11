"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@startups/platform/auth";
import { db } from "@/lib/db";
import { isAdmin, requireCtx } from "@/lib/session";
import { FAIR_USE } from "@/lib/plans";

export type FormState = { error?: string; ok?: string } | undefined;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const first = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";
const uuid = z.uuid();

const assistantSchema = z.object({
  name: z.string().min(1, "Name the assistant.").max(60),
  businessName: z.string().min(1, "Enter the business name.").max(100),
  welcome: z.string().min(1, "Add a welcome message.").max(300),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a hex value like #3D4FD6."),
  handoverEmail: z.union([z.literal(""), z.email("Enter a valid handover email.")]),
  extra: z.string().max(2000),
});

const readAssistant = (fd: FormData) =>
  assistantSchema.safeParse({
    name: s(fd, "name"),
    businessName: s(fd, "businessName"),
    welcome: s(fd, "welcome") || "Hi! How can I help you today?",
    color: s(fd, "color") || "#3d4fd6",
    handoverEmail: s(fd, "handoverEmail"),
    extra: s(fd, "extra"),
  });

export async function createAssistant(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const p = readAssistant(fd);
  if (!p.success) return { error: first(p.error) };
  const d = await db();
  const [{ n }] = await d.query<{ n: number }>(`SELECT count(*)::int AS n FROM assistants WHERE org_id=$1`, [ctx.org.id]);
  const limit = FAIR_USE.assistants;
  if (n >= limit) return { error: `This server allows ${limit} assistant${limit === 1 ? "" : "s"} per workspace. Self-host for more.` };
  const v = p.data;
  const [a] = await d.query<{ id: string }>(
    `INSERT INTO assistants (org_id, name, business_name, welcome_message, brand_color, handover_email, extra_instructions)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [ctx.org.id, v.name, v.businessName, v.welcome, v.color, v.handoverEmail || null, v.extra],
  );
  await audit(d, { orgId: ctx.org.id, userId: ctx.user.id, action: "assistant.created", detail: { id: a.id } });
  redirect(`/app/assistants/${a.id}`);
}

export async function updateAssistant(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const id = uuid.safeParse(s(fd, "id"));
  const p = readAssistant(fd);
  if (!id.success) return { error: "Assistant not found." };
  if (!p.success) return { error: first(p.error) };
  const v = p.data;
  await (await db()).query(
    `UPDATE assistants SET name=$3, business_name=$4, welcome_message=$5, brand_color=$6, handover_email=$7, extra_instructions=$8
     WHERE id=$1 AND org_id=$2`,
    [id.data, ctx.org.id, v.name, v.businessName, v.welcome, v.color, v.handoverEmail || null, v.extra],
  );
  revalidatePath(`/app/assistants/${id.data}`);
  return { ok: "Saved." };
}

export async function deleteAssistant(fd: FormData) {
  const ctx = await requireCtx();
  if (!isAdmin(ctx)) throw new Error("Only owners and admins can delete assistants.");
  await (await db()).query(`DELETE FROM assistants WHERE id=$1 AND org_id=$2`, [s(fd, "id"), ctx.org.id]);
  redirect("/app");
}

const articleSchema = z.object({
  assistantId: z.uuid(),
  title: z.string().min(2, "Give the article a title, e.g. the question it answers.").max(200),
  content: z.string().min(10, "Write the answer (at least a sentence).").max(20000),
});

export async function saveArticle(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const p = articleSchema.safeParse({ assistantId: s(fd, "assistantId"), title: s(fd, "title"), content: s(fd, "content") });
  if (!p.success) return { error: first(p.error) };
  const articleId = s(fd, "articleId");
  const d = await db();
  if (articleId) {
    await d.query(`UPDATE kb_articles SET title=$3, content=$4, updated_at=now() WHERE id=$1 AND org_id=$2`, [
      articleId, ctx.org.id, p.data.title, p.data.content,
    ]);
  } else {
    const rows = await d.query(
      `INSERT INTO kb_articles (org_id, assistant_id, title, content)
       SELECT $1, a.id, $3, $4 FROM assistants a WHERE a.id=$2 AND a.org_id=$1 RETURNING id`,
      [ctx.org.id, p.data.assistantId, p.data.title, p.data.content],
    );
    if (!rows.length) return { error: "Assistant not found." };
  }
  revalidatePath(`/app/assistants/${p.data.assistantId}`);
  return { ok: articleId ? "Article updated." : "Article added." };
}

export async function deleteArticle(fd: FormData) {
  const ctx = await requireCtx();
  await (await db()).query(`DELETE FROM kb_articles WHERE id=$1 AND org_id=$2`, [s(fd, "id"), ctx.org.id]);
  revalidatePath(`/app/assistants/${s(fd, "assistantId")}`);
}
