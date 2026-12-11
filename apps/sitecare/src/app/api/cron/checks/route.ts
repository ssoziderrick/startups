import { timingSafeEqual } from "node:crypto";
import { runDueChecks } from "@/lib/monitor";

/**
 * Called by an external scheduler (Vercel Cron, Supabase pg_cron, cron-job.org…)
 * with `Authorization: Bearer <CRON_SECRET>`. Runs all checks that are due.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret)))
    return Response.json({ error: "unauthorized" }, { status: 401 });
  const started = Date.now();
  const result = await runDueChecks();
  return Response.json({ ...result, ms: Date.now() - started });
}
