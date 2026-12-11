import { cronAuthorized } from "@startups/platform/cron";
import { sendEmail } from "@startups/platform/email";
import { db } from "@/lib/db";
import { fmtDate, fmtTime } from "@/lib/time";

/**
 * Sends one reminder per booking starting in the next 24 hours. Call hourly from a scheduler
 * with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const d = await db();
  const due = await d.query<{ id: string; org_id: string; customer_name: string; customer_email: string; service_name: string; starts_at: Date; token: string; business_name: string; timezone: string }>(
    `UPDATE bookings b SET reminded_at = now() FROM booking_pages p
     WHERE p.org_id = b.org_id AND b.status IN ('pending','confirmed') AND b.reminded_at IS NULL
       AND b.starts_at > now() AND b.starts_at <= now() + interval '24 hours'
     RETURNING b.id, b.org_id, b.customer_name, b.customer_email, b.service_name, b.starts_at, b.token, p.business_name, p.timezone`,
  );
  for (const b of due) {
    const start = new Date(b.starts_at);
    await sendEmail(d, {
      orgId: b.org_id,
      to: b.customer_email,
      subject: `Reminder: ${b.service_name} on ${fmtDate(start, b.timezone)} at ${fmtTime(start, b.timezone)}`,
      text: `Hi ${b.customer_name},\n\nA reminder of your booking with ${b.business_name}: ${b.service_name}, ${fmtDate(start, b.timezone)} at ${fmtTime(start, b.timezone)}.\n\nNeed to cancel? ${process.env.APP_URL || ""}/booking/${b.token}\n\n${b.business_name}`,
    });
  }
  return Response.json({ reminded: due.length });
}
