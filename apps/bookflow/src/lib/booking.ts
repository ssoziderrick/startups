import "server-only";
import { randomBytes } from "node:crypto";
import { sendEmail } from "@startups/platform/email";
import type { Db } from "@startups/platform/db";
import { db } from "./db";
import { addDays, fmtDate, fmtTime, money, todayIn, validYmd, weekdayOf, zonedToUtc } from "./time";

export type Page = {
  org_id: string;
  slug: string;
  business_name: string;
  timezone: string;
  currency: string;
  intro: string;
  deposit_instructions: string;
  auto_confirm: boolean;
  notice_hours: number;
  buffer_min: number;
  horizon_days: number;
};
export type Service = { id: string; name: string; description: string; duration_min: number; price: string; deposit: string; active: boolean };

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "booking";

/** Returns the org's booking page settings, creating defaults on first use. */
export async function ensurePage(orgId: string, orgName: string): Promise<Page> {
  const d = await db();
  const [existing] = await d.query<Page>(`SELECT * FROM booking_pages WHERE org_id=$1`, [orgId]);
  if (existing) return existing;
  const slug = `${slugify(orgName)}-${randomBytes(2).toString("hex")}`;
  await d.query(`INSERT INTO booking_pages (org_id, slug, business_name) VALUES ($1,$2,$3) ON CONFLICT (org_id) DO NOTHING`, [orgId, slug, orgName]);
  const [page] = await d.query<Page>(`SELECT * FROM booking_pages WHERE org_id=$1`, [orgId]);
  return page;
}

/** Public booking page by slug. `open` is kept for the page components; it is always true. */
export async function pageBySlug(slug: string) {
  const [p] = await (await db()).query<Page>(
    `SELECT b.* FROM booking_pages b WHERE b.slug=$1`,
    [slug],
  );
  if (!p) return null;
  return { ...p, open: true };
}

/** Free start times (UTC) for a service on a local date, honouring hours, notice, buffer and existing bookings. */
export async function freeSlots(page: Page, service: Service, ymd: string, q?: Pick<Db, "query">, now = new Date()): Promise<Date[]> {
  const today = todayIn(page.timezone, now);
  if (!validYmd(ymd) || ymd < today || ymd > addDays(today, page.horizon_days)) return [];
  const d = q ?? (await db());
  const windows = await d.query<{ start_min: number; end_min: number }>(
    `SELECT start_min, end_min FROM availability WHERE org_id=$1 AND weekday=$2 ORDER BY start_min`,
    [page.org_id, weekdayOf(ymd)],
  );
  if (!windows.length) return [];
  const dayStart = zonedToUtc(ymd, 0, page.timezone);
  const dayEnd = zonedToUtc(addDays(ymd, 1), 0, page.timezone);
  const busy = await d.query<{ starts_at: Date; ends_at: Date }>(
    `SELECT starts_at, ends_at FROM bookings WHERE org_id=$1 AND status IN ('pending','confirmed') AND starts_at < $3 AND ends_at > $2`,
    [page.org_id, dayStart, dayEnd],
  );
  const earliest = now.getTime() + page.notice_hours * 3600_000;
  const buffer = page.buffer_min * 60_000;
  const step = Math.min(service.duration_min, 30);
  const slots: Date[] = [];
  for (const w of windows) {
    for (let m = w.start_min; m + service.duration_min <= w.end_min; m += step) {
      const start = zonedToUtc(ymd, m, page.timezone);
      const end = new Date(start.getTime() + service.duration_min * 60_000);
      if (start.getTime() < earliest) continue;
      const clash = busy.some((b) => start.getTime() < new Date(b.ends_at).getTime() + buffer && end.getTime() + buffer > new Date(b.starts_at).getTime());
      if (!clash) slots.push(start);
    }
  }
  return slots;
}

export type BookingInput = { serviceId: string; date: string; start: string; name: string; email: string; phone: string; notes: string };

/** Creates a booking after re-checking the slot inside a transaction, so two visitors can't take the same time. */
export async function createBooking(page: Page, input: BookingInput): Promise<{ token: string } | { error: string }> {
  const d = await db();
  const [service] = await d.query<Service>(`SELECT * FROM services WHERE id=$1 AND org_id=$2 AND active`, [input.serviceId, page.org_id]);
  if (!service) return { error: "That service is no longer available." };
  const start = new Date(input.start);
  if (Number.isNaN(start.getTime())) return { error: "Please pick a time." };
  const token = randomBytes(18).toString("base64url");
  const deposit = Number(service.deposit);
  const status = page.auto_confirm ? "confirmed" : "pending";

  const ok = await d.transaction(async (tx) => {
    // Serialise bookings per business so the availability check and the insert can't interleave.
    await tx.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [page.org_id]);
    const slots = await freeSlots(page, service, input.date, tx);
    if (!slots.some((s) => s.getTime() === start.getTime())) return false;
    await tx.query(
      `INSERT INTO bookings (org_id, service_id, service_name, customer_name, customer_email, customer_phone, notes, starts_at, ends_at, status, price, deposit, currency, deposit_status, token)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [page.org_id, service.id, service.name, input.name, input.email, input.phone, input.notes, start,
       new Date(start.getTime() + service.duration_min * 60_000), status, service.price, deposit, page.currency,
       deposit > 0 ? "due" : "none", token],
    );
    return true;
  });
  if (!ok) return { error: "Sorry, that time was just taken. Please choose another." };

  const when = `${fmtDate(start, page.timezone)} at ${fmtTime(start, page.timezone)} (${page.timezone})`;
  const link = `${process.env.APP_URL || ""}/booking/${token}`;
  const depositText =
    deposit > 0
      ? `\nA deposit of ${money(deposit, page.currency)} secures your booking.\n${page.deposit_instructions || "The business will tell you how to pay it."}\n`
      : "";
  await sendEmail(d, {
    orgId: page.org_id,
    to: input.email,
    subject: `${status === "confirmed" ? "Booking confirmed" : "Booking request received"}: ${service.name} with ${page.business_name}`,
    text: `Hi ${input.name},\n\n${status === "confirmed" ? "Your booking is confirmed" : "We've received your booking request. You'll get another email once it's confirmed"}.\n\n${service.name}\n${when}\n${depositText}\nView or cancel your booking: ${link}\n\n${page.business_name}`,
  });
  const owners = await d.query<{ email: string }>(
    `SELECT u.email FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.org_id=$1 AND m.role IN ('owner','admin')`,
    [page.org_id],
  );
  for (const o of owners)
    await sendEmail(d, {
      orgId: page.org_id,
      to: o.email,
      subject: `New booking: ${service.name}, ${when}`,
      text: `${input.name} (${input.email}${input.phone ? ", " + input.phone : ""}) booked ${service.name} for ${when}.\nStatus: ${status}.${input.notes ? `\nNotes: ${input.notes}` : ""}\n\nManage bookings in BookFlow.`,
    });
  return { token };
}

export async function notifyCustomer(orgId: string, bookingId: string, kind: "confirmed" | "cancelled") {
  const d = await db();
  const [b] = await d.query<{ customer_name: string; customer_email: string; service_name: string; starts_at: Date; token: string; business_name: string; timezone: string }>(
    `SELECT b.customer_name, b.customer_email, b.service_name, b.starts_at, b.token, p.business_name, p.timezone
     FROM bookings b JOIN booking_pages p ON p.org_id=b.org_id WHERE b.id=$1 AND b.org_id=$2`,
    [bookingId, orgId],
  );
  if (!b) return;
  const when = `${fmtDate(new Date(b.starts_at), b.timezone)} at ${fmtTime(new Date(b.starts_at), b.timezone)}`;
  await sendEmail(d, {
    orgId,
    to: b.customer_email,
    subject: kind === "confirmed" ? `Confirmed: ${b.service_name}, ${when}` : `Cancelled: ${b.service_name}, ${when}`,
    text:
      kind === "confirmed"
        ? `Hi ${b.customer_name},\n\nYour booking for ${b.service_name} on ${when} is confirmed.\n\nDetails: ${process.env.APP_URL || ""}/booking/${b.token}\n\n${b.business_name}`
        : `Hi ${b.customer_name},\n\nYour booking for ${b.service_name} on ${when} has been cancelled. Please get in touch or book another time.\n\n${b.business_name}`,
  });
}
