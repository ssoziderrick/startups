"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@startups/platform/auth";
import { loginWithForm, signupWithForm } from "@startups/platform/accounts";
import { callerKey } from "@startups/platform/next-request";
import { db } from "@/lib/db";
import { can, endSession, PRODUCT, requireCtx, startSession } from "@/lib/session";
import { BlockedUrlError, normaliseUrl } from "@/lib/netguard";
import { checkSiteById } from "@/lib/monitor";
import { countSites } from "@/lib/data";
import { sendReportNow } from "@/lib/report-mail";
import { appOrigin } from "@startups/platform/origin";
import { MAINTENANCE_CATEGORIES, PLATFORMS, SITE_LIMIT } from "@/lib/plans";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

/** Echo non-secret fields back on error so the form keeps what the user typed. */
const keep = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, str(fd, k)]));

const first = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/* ---------- Auth ---------- */

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  const r = await signupWithForm(await db(), PRODUCT, fd, await callerKey());
  if ("error" in r) return r;
  await startSession(r.userId);
  redirect("/app");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const r = await loginWithForm(await db(), PRODUCT, fd, await callerKey());
  if ("error" in r) return r;
  await startSession(r.userId);
  redirect("/app");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

/* ---------- Sites ---------- */

const platformIds = PLATFORMS.map(([id]) => id) as [string, ...string[]];
const siteSchema = z.object({
  name: z.string().min(1, "Give the site a name.").max(80),
  url: z.string().min(3, "Enter the website address.").max(500),
  platform: z.enum(platformIds),
  clientId: z.uuid().nullable(),
});

function readSite(fd: FormData) {
  return siteSchema.safeParse({
    name: str(fd, "name"),
    url: str(fd, "url"),
    platform: str(fd, "platform") || "other",
    clientId: str(fd, "clientId") || null,
  });
}

async function assertClientInOrg(orgId: string, clientId: string | null) {
  if (!clientId) return;
  const rows = await (await db()).query(`SELECT 1 FROM clients WHERE id=$1 AND org_id=$2`, [clientId, orgId]);
  if (!rows.length) throw new Error("Client not found");
}

export async function createSite(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const parsed = readSite(fd);
  const values = keep(fd, ["name", "url", "platform", "clientId"]);
  if (!parsed.success) return { error: first(parsed.error), values };
  let url: URL;
  try {
    url = normaliseUrl(parsed.data.url);
  } catch (e) {
    if (e instanceof BlockedUrlError) return { error: e.message, values };
    throw e;
  }
  const limit = SITE_LIMIT;
  if ((await countSites(ctx.org.id)) >= limit)
    return { error: `This server allows ${limit} sites per workspace. Self-host SiteCare for more.`, values };
  await assertClientInOrg(ctx.org.id, parsed.data.clientId);
  const d = await db();
  const [site] = await d.query<{ id: string }>(
    `INSERT INTO sites (org_id, client_id, name, url, platform) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [ctx.org.id, parsed.data.clientId, parsed.data.name, url.toString(), parsed.data.platform],
  );
  await audit(d, { orgId: ctx.org.id, userId: ctx.user.id, action: "site.created", detail: { siteId: site.id } });
  // Run the first check immediately so the user sees a result. Failures here are recorded, not thrown.
  await checkSiteById(site.id, ctx.org.id).catch((e) => console.error("[first-check]", e));
  redirect(`/app/sites/${site.id}`);
}

export async function updateSite(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const id = str(fd, "id");
  const parsed = readSite(fd);
  const values = keep(fd, ["name", "url", "platform", "clientId"]);
  if (!parsed.success) return { error: first(parsed.error), values };
  let url: URL;
  try {
    url = normaliseUrl(parsed.data.url);
  } catch (e) {
    if (e instanceof BlockedUrlError) return { error: e.message, values };
    throw e;
  }
  await assertClientInOrg(ctx.org.id, parsed.data.clientId);
  const d = await db();
  const [prev] = await d.query<{ url: string }>(`SELECT url FROM sites WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  if (!prev) return { error: "Site not found." };
  const urlChanged = prev.url !== url.toString();
  await d.query(
    `UPDATE sites SET name=$3, url=$4, platform=$5, client_id=$6
       ${urlChanged ? ", ssl_checked_at=NULL, domain_checked_at=NULL, status='pending', consecutive_failures=0" : ""}
     WHERE id=$1 AND org_id=$2`,
    [id, ctx.org.id, parsed.data.name, url.toString(), parsed.data.platform, parsed.data.clientId],
  );
  revalidatePath(`/app/sites/${id}`);
  return { ok: "Saved." };
}

export async function togglePause(fd: FormData) {
  const ctx = await requireCtx();
  const id = str(fd, "id");
  await (await db()).query(`UPDATE sites SET paused = NOT paused WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  revalidatePath(`/app/sites/${id}`);
  revalidatePath("/app");
}

export async function checkNow(fd: FormData) {
  const ctx = await requireCtx();
  const id = str(fd, "id");
  await checkSiteById(id, ctx.org.id);
  revalidatePath(`/app/sites/${id}`);
}

export async function deleteSite(fd: FormData) {
  const ctx = await requireCtx();
  if (!can(ctx, "delete")) throw new Error("Only owners and admins can delete sites.");
  const id = str(fd, "id");
  const d = await db();
  await d.query(`DELETE FROM sites WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  await audit(d, { orgId: ctx.org.id, userId: ctx.user.id, action: "site.deleted", detail: { siteId: id } });
  redirect("/app");
}

/* ---------- Maintenance log ---------- */

const maintSchema = z.object({
  siteId: z.uuid(),
  performedOn: z.iso.date("Pick a date."),
  category: z.enum(MAINTENANCE_CATEGORIES),
  note: z.string().min(3, "Describe what was done.").max(1000),
});

export async function addMaintenance(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const parsed = maintSchema.safeParse({
    siteId: str(fd, "siteId"),
    performedOn: str(fd, "performedOn"),
    category: str(fd, "category"),
    note: str(fd, "note"),
  });
  if (!parsed.success) return { error: first(parsed.error) };
  const d = await db();
  const rows = await d.query(
    `INSERT INTO maintenance_logs (org_id, site_id, performed_on, category, note, created_by)
     SELECT $1, s.id, $3, $4, $5, $6 FROM sites s WHERE s.id = $2 AND s.org_id = $1 RETURNING id`,
    [ctx.org.id, parsed.data.siteId, parsed.data.performedOn, parsed.data.category, parsed.data.note, ctx.user.id],
  );
  if (!rows.length) return { error: "Site not found." };
  revalidatePath(`/app/sites/${parsed.data.siteId}`);
  return { ok: "Logged." };
}

export async function deleteMaintenance(fd: FormData) {
  const ctx = await requireCtx();
  const id = Number(str(fd, "id"));
  const siteId = str(fd, "siteId");
  await (await db()).query(`DELETE FROM maintenance_logs WHERE id=$1 AND org_id=$2`, [id, ctx.org.id]);
  revalidatePath(`/app/sites/${siteId}`);
}

/* ---------- Clients ---------- */

const clientSchema = z.object({
  name: z.string().min(1, "Enter the client's name.").max(100),
  contactName: z.string().max(100).optional(),
  contactEmail: z.union([z.literal(""), z.email("Enter a valid contact email.")]).optional(),
});

export async function createClient(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const parsed = clientSchema.safeParse({
    name: str(fd, "name"),
    contactName: str(fd, "contactName"),
    contactEmail: str(fd, "contactEmail"),
  });
  if (!parsed.success) return { error: first(parsed.error) };
  const d = await db();
  const [c] = await d.query<{ id: string }>(
    `INSERT INTO clients (org_id, name, contact_name, contact_email, report_token) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [ctx.org.id, parsed.data.name, parsed.data.contactName || null, parsed.data.contactEmail || null, randomBytes(18).toString("base64url")],
  );
  redirect(`/app/clients/${c.id}`);
}

export async function rotateReportLink(fd: FormData) {
  const ctx = await requireCtx();
  const id = str(fd, "id");
  await (await db()).query(`UPDATE clients SET report_token=$3 WHERE id=$1 AND org_id=$2`, [
    id, ctx.org.id, randomBytes(18).toString("base64url"),
  ]);
  revalidatePath(`/app/clients/${id}`);
}

const clientContactSchema = z.object({
  contactName: z.string().max(120),
  contactEmail: z.union([z.literal(""), z.email("Enter a valid email address.")]),
});

export async function updateClientContact(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const id = str(fd, "id");
  const p = clientContactSchema.safeParse({ contactName: str(fd, "contactName"), contactEmail: str(fd, "contactEmail").toLowerCase() });
  if (!p.success) return { error: p.error.issues[0]?.message };
  const wants = fd.get("reportEmails") === "on";
  if (wants && !p.data.contactEmail) return { error: "Add the client's email to send them reports." };
  await (await db()).query(`UPDATE clients SET contact_name=$3, contact_email=$4, report_emails=$5 WHERE id=$1 AND org_id=$2`, [
    id, ctx.org.id, p.data.contactName || null, p.data.contactEmail || null, wants,
  ]);
  revalidatePath(`/app/clients/${id}`);
  return { ok: "Saved." };
}

export async function emailReportNow(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const status = await sendReportNow(ctx.org.id, str(fd, "id"), await appOrigin());
  revalidatePath(`/app/clients/${str(fd, "id")}`);
  if (!status) return { error: "Add the client's email first." };
  if (status === "failed") return { error: "The email provider rejected the message. Try again later." };
  return { ok: status === "sent" ? "Report emailed." : "Recorded, but email sending isn't set up yet, so it was not delivered." };
}

export async function deleteClient(fd: FormData) {
  const ctx = await requireCtx();
  if (!can(ctx, "delete")) throw new Error("Only owners and admins can delete clients.");
  await (await db()).query(`DELETE FROM clients WHERE id=$1 AND org_id=$2`, [str(fd, "id"), ctx.org.id]);
  redirect("/app/clients");
}

/* ---------- Settings ---------- */

const settingsSchema = z.object({
  name: z.string().min(2, "Enter your agency name.").max(80),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Brand colour must be a hex value like #0F6B4F."),
  agencyWebsite: z.union([z.literal(""), z.url("Enter a full website address, e.g. https://youragency.com")]),
  reportFooter: z.string().max(400),
});

export async function updateSettings(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  if (!can(ctx, "manage_org")) return { error: "Only owners and admins can change settings." };
  const parsed = settingsSchema.safeParse({
    name: str(fd, "name"),
    brandColor: str(fd, "brandColor"),
    agencyWebsite: str(fd, "agencyWebsite"),
    reportFooter: str(fd, "reportFooter"),
  });
  if (!parsed.success) return { error: first(parsed.error) };
  const { name, ...settings } = parsed.data;
  await (await db()).query(`UPDATE organizations SET name=$2, settings=$3 WHERE id=$1`, [ctx.org.id, name, JSON.stringify(settings)]);
  revalidatePath("/app", "layout");
  return { ok: "Settings saved." };
}
