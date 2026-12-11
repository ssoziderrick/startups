import "server-only";
import { sendEmail } from "@startups/platform/email";
import { db } from "./db";

type Row = { id: string; org_id: string; name: string; contact_name: string | null; contact_email: string; report_token: string; agency: string };

/** Emails one client the link to last month's report. Returns the email status. */
async function send(c: Row, origin: string) {
  const now = new Date();
  const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const key = last.toISOString().slice(0, 7);
  const label = last.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  return sendEmail(await db(), {
    orgId: c.org_id,
    to: c.contact_email,
    subject: `Your website report for ${label} from ${c.agency}`,
    text: `Hello${c.contact_name ? ` ${c.contact_name}` : ""},\n\nYour website care report for ${label} is ready: uptime, response times, security certificate and domain status, and the maintenance work done.\n\n${origin}/r/${c.report_token}?month=${key}\n\nBest regards,\n${c.agency}`,
  });
}

const SELECT = `SELECT c.id, c.org_id, c.name, c.contact_name, c.contact_email, c.report_token, o.name AS agency
  FROM clients c JOIN organizations o ON o.id = c.org_id`;

/**
 * Sends last month's report to every opted-in client that hasn't had one this month.
 * Each client is claimed with an UPDATE first, so overlapping runs never send twice.
 */
export async function sendDueReports(origin: string) {
  const d = await db();
  const due = await d.query<Row>(
    `WITH claimed AS (
       UPDATE clients c SET last_report_sent_at = now()
       FROM organizations o
       WHERE o.id = c.org_id AND c.report_emails AND coalesce(c.contact_email, '') <> ''
         AND (c.last_report_sent_at IS NULL OR c.last_report_sent_at < date_trunc('month', now()))
         AND EXISTS (SELECT 1 FROM sites s WHERE s.client_id = c.id)
       RETURNING c.id)
     ${SELECT} WHERE c.id IN (SELECT id FROM claimed)`,
  );
  const counts = { due: due.length, delivered: 0, recorded_only: 0, failed: 0 };
  for (const c of due) {
    const r = await send(c, origin);
    if (r === "sent") counts.delivered++;
    else if (r === "logged_only") counts.recorded_only++;
    else counts.failed++;
  }
  return counts;
}

/** Sends one client's report now (the "Email report now" button). */
export async function sendReportNow(orgId: string, clientId: string, origin: string) {
  const d = await db();
  const [c] = await d.query<Row>(`${SELECT} WHERE c.id=$1 AND c.org_id=$2 AND coalesce(c.contact_email,'') <> ''`, [clientId, orgId]);
  if (!c) return null;
  const status = await send(c, origin);
  await d.query(`UPDATE clients SET last_report_sent_at = now() WHERE id=$1`, [c.id]);
  return status;
}
