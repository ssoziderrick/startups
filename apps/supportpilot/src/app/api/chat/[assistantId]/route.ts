import { z } from "zod";
import { db } from "@/lib/db";
import { answer, repliesThisMonth, type Assistant } from "@/lib/answer";
import { FAIR_USE } from "@/lib/plans";
import { LIMITS, limitByIp } from "@startups/platform/security";

const body = z.object({
  conversationId: z.uuid().nullish(),
  visitorId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  message: z.string().trim().min(1).max(1000),
});

const MAX_MESSAGES_PER_CONVERSATION = 40;

export async function POST(req: Request, ctx: RouteContext<"/api/chat/[assistantId]">) {
  const { assistantId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(assistantId)) return Response.json({ error: "not_found" }, { status: 404 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });
  const { visitorId, message } = parsed.data;
  const d = await db();
  if (!(await limitByIp(d, LIMITS.chat, req.headers, assistantId)))
    return Response.json({ reply: "You're sending messages very quickly. Please wait a little and try again.", answered: false, handover: false }, { status: 429 });

  const [assistant] = await d.query<Assistant>(
    `SELECT a.id, a.org_id, a.name, a.business_name, a.extra_instructions
     FROM assistants a JOIN organizations o ON o.id = a.org_id WHERE a.id = $1`,
    [assistantId],
  );
  if (!assistant) return Response.json({ error: "not_found" }, { status: 404 });

  if ((await repliesThisMonth(assistant.org_id)) >= FAIR_USE.repliesPerMonth) {
    return Response.json({
      reply: "Our assistant is unavailable right now. Please leave your email and the team will get back to you.",
      answered: false,
      handover: true,
    });
  }

  // Find or start the conversation; a visitor can only continue their own conversation.
  let conversationId = parsed.data.conversationId ?? null;
  if (conversationId) {
    const rows = await d.query(`SELECT 1 FROM conversations WHERE id=$1 AND assistant_id=$2 AND visitor_id=$3`, [
      conversationId, assistantId, visitorId,
    ]);
    if (!rows.length) conversationId = null;
  }
  if (!conversationId) {
    const [c] = await d.query<{ id: string }>(
      `INSERT INTO conversations (org_id, assistant_id, visitor_id) VALUES ($1,$2,$3) RETURNING id`,
      [assistant.org_id, assistantId, visitorId],
    );
    conversationId = c.id;
  }

  const history = await d.query<{ role: "visitor" | "assistant"; content: string }>(
    `SELECT role, content FROM messages WHERE conversation_id=$1 ORDER BY id`,
    [conversationId],
  );
  if (history.length >= MAX_MESSAGES_PER_CONVERSATION)
    return Response.json({ conversationId, reply: "This chat has reached its limit. Please leave your email and the team will follow up.", answered: false, handover: true });

  await d.query(`INSERT INTO messages (conversation_id, role, content) VALUES ($1,'visitor',$2)`, [conversationId, message]);
  const result = await answer(assistant, history, message);
  await d.query(
    `INSERT INTO messages (conversation_id, role, content, answered, sources) VALUES ($1,'assistant',$2,$3,$4)`,
    [conversationId, result.text, result.answered, JSON.stringify(result.sources)],
  );
  await d.query(`UPDATE conversations SET last_message_at = now() WHERE id=$1`, [conversationId]);

  return Response.json({ conversationId, reply: result.text, answered: result.answered, handover: !result.answered });
}
