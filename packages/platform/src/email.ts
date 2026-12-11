/**
 * Outbound email. Every message is written to email_outbox first, then sent by
 *  - SMTP (for example a Gmail app password) when SMTP_USER and SMTP_PASS are set, or
 *  - Resend's HTTP API when RESEND_API_KEY and EMAIL_FROM are set.
 * Without either, the message stays in the outbox as 'logged_only': nothing is
 * sent, and the UI must not claim otherwise.
 */
import type { Db } from "./db";

export type Email = { orgId?: string | null; to: string; subject: string; text: string };

const smtpConfigured = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
const resendConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export function emailConfigured() {
  return smtpConfigured() || resendConfigured();
}

async function deliverSmtp(msg: Email) {
  const { default: nodemailer } = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  await transport.sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_USER, to: msg.to, subject: msg.subject, text: msg.text });
}

async function deliverResend(msg: Email) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [msg.to], subject: msg.subject, text: msg.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export async function sendEmail(db: Db, msg: Email): Promise<"sent" | "failed" | "logged_only"> {
  const [row] = await db.query<{ id: number }>(
    `INSERT INTO email_outbox (org_id, to_address, subject, body) VALUES ($1, $2, $3, $4) RETURNING id`,
    [msg.orgId ?? null, msg.to, msg.subject, msg.text],
  );
  if (!emailConfigured()) {
    await db.query(`UPDATE email_outbox SET status = 'logged_only' WHERE id = $1`, [row.id]);
    console.info(`[email:logged_only] to=${msg.to} subject="${msg.subject}"`);
    // Local development only: print the body so links (reset, invite) can be followed without an email provider.
    if (process.env.NODE_ENV !== "production") console.info(`[email:body]\n${msg.text}`);
    return "logged_only";
  }
  try {
    await (smtpConfigured() ? deliverSmtp(msg) : deliverResend(msg));
    await db.query(`UPDATE email_outbox SET status = 'sent', sent_at = now() WHERE id = $1`, [row.id]);
    return "sent";
  } catch (err) {
    await db.query(`UPDATE email_outbox SET status = 'failed', error = $2 WHERE id = $1`, [row.id, String(err)]);
    console.error("[email:failed]", err);
    return "failed";
  }
}
