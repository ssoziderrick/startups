import { cronAuthorized } from "@startups/platform/cron";
import { db } from "@/lib/db";
import { emailInvoice } from "@/lib/invoices";

/**
 * Emails overdue clients: at most every 7 days and 3 times per invoice, only for businesses that
 * have reminders turned on. Call daily with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const d = await db();
  const due = await d.query<{ id: string; org_id: string }>(
    `UPDATE invoices i SET reminders_sent = reminders_sent + 1, last_reminder_at = now()
     FROM invoice_settings s, clients c
     WHERE s.org_id = i.org_id AND c.id = i.client_id AND s.reminders_enabled AND c.email <> ''
       AND i.status = 'sent' AND i.due_date < current_date AND i.amount_paid < i.total AND i.reminders_sent < 3
       AND (i.last_reminder_at IS NULL OR i.last_reminder_at < now() - interval '7 days')
     RETURNING i.id, i.org_id`,
  );
  for (const i of due) await emailInvoice(i.org_id, i.id, "reminder");
  return Response.json({ reminded: due.length });
}
