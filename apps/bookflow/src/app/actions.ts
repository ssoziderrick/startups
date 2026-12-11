"use server";

import { headers } from "next/headers";
import { LIMITS, limitByIp } from "@startups/platform/security";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@startups/platform/auth";
import { db } from "@/lib/db";
import { isAdmin, requireCtx } from "@/lib/session";
import { createBooking, ensurePage, notifyCustomer, pageBySlug } from "@/lib/booking";
import { hhmmToMin, validTimeZone } from "@/lib/time";
import { CURRENCIES } from "@/lib/plans";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const first = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";

/* ---------- Settings ---------- */

const settingsSchema = z.object({
  businessName: z.string().min(1, "Enter your business name.").max(100),
  slug: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/, "Link name: 3-50 lowercase letters, numbers and dashes."),
  timezone: z.string().refine(validTimeZone, "Choose a valid time zone."),
  currency: z.enum(CURRENCIES as [string, ...string[]]),
  intro: z.string().max(500),
  depositInstructions: z.string().max(1000),
  noticeHours: z.coerce.number().int().min(0).max(336),
  bufferMin: z.coerce.number().int().min(0).max(240),
  horizonDays: z.coerce.number().int().min(1).max(365),
});

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  if (!isAdmin(ctx)) return { error: "Only owners and admins can change settings." };
  await ensurePage(ctx.org.id, ctx.org.name);
  const p = settingsSchema.safeParse({
    businessName: s(fd, "businessName"), slug: s(fd, "slug").toLowerCase(), timezone: s(fd, "timezone"), currency: s(fd, "currency"),
    intro: s(fd, "intro"), depositInstructions: s(fd, "depositInstructions"), noticeHours: s(fd, "noticeHours"),
    bufferMin: s(fd, "bufferMin"), horizonDays: s(fd, "horizonDays"),
  });
  if (!p.success) return { error: first(p.error) };
  const v = p.data;
  const d = await db();
  const taken = await d.query(`SELECT 1 FROM booking_pages WHERE slug=$1 AND org_id<>$2`, [v.slug, ctx.org.id]);
  if (taken.length) return { error: "That link name is taken. Try another." };
  await d.query(
    `UPDATE booking_pages SET business_name=$2, slug=$3, timezone=$4, currency=$5, intro=$6, deposit_instructions=$7,
       notice_hours=$8, buffer_min=$9, horizon_days=$10, auto_confirm=$11 WHERE org_id=$1`,
    [ctx.org.id, v.businessName, v.slug, v.timezone, v.currency, v.intro, v.depositInstructions, v.noticeHours, v.bufferMin, v.horizonDays, fd.get("autoConfirm") === "on"],
  );
  await audit(d, { orgId: ctx.org.id, userId: ctx.user.id, action: "settings.updated" });
  revalidatePath("/app", "layout");
  return { ok: "Settings saved." };
}

/* ---------- Services ---------- */

const serviceSchema = z
  .object({
    name: z.string().min(1, "Name the service.").max(100),
    description: z.string().max(500),
    duration: z.coerce.number().int().min(5, "Duration must be at least 5 minutes.").max(600),
    price: z.coerce.number().min(0, "Price can't be negative.").max(100_000_000),
    deposit: z.coerce.number().min(0, "Deposit can't be negative.").max(100_000_000),
  })
  .refine((v) => v.deposit <= v.price || v.price === 0, { message: "The deposit can't be more than the price." });

export async function saveService(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const values = Object.fromEntries(["name", "description", "duration", "price", "deposit"].map((k) => [k, s(fd, k)]));
  const p = serviceSchema.safeParse({ ...values, price: values.price || 0, deposit: values.deposit || 0 });
  if (!p.success) return { error: first(p.error), values };
  const v = p.data;
  const id = s(fd, "id");
  const d = await db();
  if (id) {
    await d.query(`UPDATE services SET name=$3, description=$4, duration_min=$5, price=$6, deposit=$7 WHERE id=$1 AND org_id=$2`, [
      id, ctx.org.id, v.name, v.description, v.duration, v.price, v.deposit,
    ]);
  } else {
    await d.query(`INSERT INTO services (org_id, name, description, duration_min, price, deposit) VALUES ($1,$2,$3,$4,$5,$6)`, [
      ctx.org.id, v.name, v.description, v.duration, v.price, v.deposit,
    ]);
  }
  revalidatePath("/app/services");
  return { ok: id ? "Service updated." : "Service added." };
}

export async function toggleService(fd: FormData) {
  const ctx = await requireCtx();
  await (await db()).query(`UPDATE services SET active = NOT active WHERE id=$1 AND org_id=$2`, [s(fd, "id"), ctx.org.id]);
  revalidatePath("/app/services");
}

/* ---------- Availability ---------- */

export async function saveAvailability(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const rows: [number, number, number][] = [];
  for (let wd = 0; wd < 7; wd++) {
    if (fd.get(`open_${wd}`) !== "on") continue;
    for (const part of ["a", "b"]) {
      const from = s(fd, `from_${wd}_${part}`);
      const to = s(fd, `to_${wd}_${part}`);
      if (!from && !to) continue;
      const a = hhmmToMin(from);
      const b = hhmmToMin(to);
      if (a === null || b === null || b <= a) return { error: "Each opening time must be before its closing time (use 24h times like 09:00)." };
      rows.push([wd, a, b]);
    }
  }
  const d = await db();
  await d.transaction(async (tx) => {
    await tx.query(`DELETE FROM availability WHERE org_id=$1`, [ctx.org.id]);
    for (const [wd, a, b] of rows)
      await tx.query(`INSERT INTO availability (org_id, weekday, start_min, end_min) VALUES ($1,$2,$3,$4)`, [ctx.org.id, wd, a, b]);
  });
  revalidatePath("/app/availability");
  return { ok: "Opening hours saved." };
}

/* ---------- Bookings (owner) ---------- */

const STATUSES = ["confirmed", "cancelled", "completed", "no_show"] as const;

export async function setBookingStatus(fd: FormData) {
  const ctx = await requireCtx();
  const status = s(fd, "status");
  const id = s(fd, "id");
  if (!(STATUSES as readonly string[]).includes(status) || !z.uuid().safeParse(id).success) return;
  const rows = await (await db()).query<{ id: string }>(`UPDATE bookings SET status=$3 WHERE id=$1 AND org_id=$2 RETURNING id`, [id, ctx.org.id, status]);
  if (rows.length && (status === "confirmed" || status === "cancelled")) await notifyCustomer(ctx.org.id, id, status);
  revalidatePath("/app");
}

/** The owner records that they have checked their account and the deposit arrived. */
export async function markDeposit(fd: FormData) {
  const ctx = await requireCtx();
  const value = s(fd, "value") === "received" ? "received" : "due";
  await (await db()).query(`UPDATE bookings SET deposit_status=$3 WHERE id=$1 AND org_id=$2 AND deposit > 0`, [s(fd, "id"), ctx.org.id, value]);
  await audit(await db(), { orgId: ctx.org.id, userId: ctx.user.id, action: `deposit.${value}`, detail: { booking: s(fd, "id") } });
  revalidatePath("/app");
}

/* ---------- Public booking ---------- */

const bookingSchema = z.object({
  serviceId: z.uuid("Choose a service."),
  date: z.iso.date("Choose a date."),
  start: z.iso.datetime({ message: "Choose a time." }),
  name: z.string().min(1, "Enter your name.").max(100),
  email: z.email("Enter a valid email.").max(200),
  phone: z.string().max(40),
  notes: z.string().max(1000),
});

export async function bookAction(_: FormState, fd: FormData): Promise<FormState> {
  const values = Object.fromEntries(["serviceId", "date", "start", "name", "email", "phone", "notes"].map((k) => [k, s(fd, k)]));
  if (fd.get("consent") !== "on") return { error: "Please tick the box to agree before booking.", values };
  if (!(await limitByIp(await db(), LIMITS.public_form, await headers(), "book")))
    return { error: "Too many booking attempts from your network. Please try again later.", values };
  const page = await pageBySlug(s(fd, "slug"));
  if (!page || !page.open) return { error: "This business isn't taking online bookings right now.", values };
  const p = bookingSchema.safeParse(values);
  if (!p.success) return { error: first(p.error), values };
  const r = await createBooking(page, p.data);
  if ("error" in r) return { error: r.error, values };
  redirect(`/booking/${r.token}`);
}

export async function customerCancel(fd: FormData) {
  const token = s(fd, "token");
  const d = await db();
  const [b] = await d.query<{ id: string; org_id: string }>(
    `UPDATE bookings SET status='cancelled' WHERE token=$1 AND status IN ('pending','confirmed') AND starts_at > now() RETURNING id, org_id`,
    [token],
  );
  if (b) await notifyCustomer(b.org_id, b.id, "cancelled");
  revalidatePath(`/booking/${token}`);
}
