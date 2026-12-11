import { cleanInput, runWorkflow, workflowByToken } from "@/lib/engine";

const MAX_BYTES = 64 * 1024;

/** Incoming webhook: POST JSON or form data to start a workflow. */
export async function POST(req: Request, ctx: RouteContext<"/api/hook/[token]">) {
  const { token } = await ctx.params;
  const wf = await workflowByToken(token);
  if (!wf || wf.trigger !== "webhook") return Response.json({ error: "not_found" }, { status: 404 });
  if (!wf.active) return Response.json({ error: "workflow_paused" }, { status: 409 });
  const text = await req.text();
  if (text.length > MAX_BYTES) return Response.json({ error: "payload_too_large" }, { status: 413 });
  let raw: unknown = {};
  const type = req.headers.get("content-type") ?? "";
  try {
    raw = type.includes("application/x-www-form-urlencoded") ? Object.fromEntries(new URLSearchParams(text)) : text ? JSON.parse(text) : {};
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return Response.json({ error: "expected_object" }, { status: 400 });
  const r = await runWorkflow(wf, cleanInput(raw), "webhook");
  if (r.status === "skipped") return Response.json({ error: "limit", message: r.reason }, { status: 429 });
  return Response.json({ ok: true, run: r.runId, status: r.status }, { status: 202 });
}
