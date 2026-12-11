import { z } from "zod";
import { db } from "@/lib/db";
import { sendEmail } from "@startups/platform/email";
import { LIMITS, limitByIp } from "@startups/platform/security";

const body = z.object({
  conversationId: z.uuid().nullish(),
  visitorId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  name: z.string().trim().min(1).max(100),
  email: z.email().max(200),
  question: z.string().trim().min(1).max(2000),
  consent: z.literal(true),
});

export async function POST(req: Request, ctx: RouteContext<"/api/lead/[assistantId]">) {
  const { assistantId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(assistantId)) return Response.json({ error: "not_found" }, { status: 404 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Please enter your name, a valid email and your question, and tick the box to agree." }, { status: 400 });
  const { name, email, question, visitorId } = parsed.data;
  const d = await db();
  if (!(await limitByIp(d, LIMITS.public_form, req.headers, assistantId))) return Response.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  const [a] = await d.query<{ org_id: string; name: string; business_name: string; handover_email: string | null }>(
    `SELECT org_id, name, business_name, handover_email FROM assistants WHERE id=$1`,
    [assistantId],
  );
  if (!a) return Response.json({ error: "not_found" }, { status: 404 });

  // Only link the conversation if it belongs to this visitor.
  let conversationId = parsed.data.conversationId ?? null;
  if (conversationId) {
    const ok = await d.query(`SELECT 1 FROM conversations WHERE id=$1 AND assistant_id=$2 AND visitor_id=$3`, [conversationId, assistantId, visitorId]);
    conversationId = ok.length ? conversationId : null;
  }
  // Basic abuse guard: at most 5 leads per visitor per day.
  const [recent] = await d.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM leads l LEFT JOIN conversations c ON c.id = l.conversation_id
     WHERE l.assistant_id=$1 AND l.email=$2 AND l.created_at > now() - interval '1 day'`,
    [assistantId, email],
  );
  if (recent.n >= 5) return Response.json({ ok: true });

  await d.query(`INSERT INTO leads (org_id, assistant_id, conversation_id, name, email, question) VALUES ($1,$2,$3,$4,$5,$6)`, [
    a.org_id, assistantId, conversationId, name, email, question,
  ]);
  if (conversationId) await d.query(`UPDATE conversations SET status='handover' WHERE id=$1`, [conversationId]);

  const owners = await d.query<{ email: string }>(
    `SELECT u.email FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.org_id=$1 AND m.role IN ('owner','admin')`,
    [a.org_id],
  );
  const to = new Set([a.handover_email, ...owners.map((o) => o.email)].filter(Boolean) as string[]);
  for (const addr of to)
    await sendEmail(d, {
      orgId: a.org_id,
      to: addr,
      subject: `New question for ${a.business_name} from ${name}`,
      text: `${name} <${email}> asked via the ${a.name} chat:\n\n${question}\n\nReply to them directly at ${email}.\n\n- SupportPilot`,
    });
  return Response.json({ ok: true });
}
