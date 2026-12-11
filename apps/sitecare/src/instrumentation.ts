/**
 * In-process scheduler for local development and single-server hosting.
 * Enable with ENABLE_INPROCESS_SCHEDULER=1. On serverless hosting (Vercel), leave
 * it off and call /api/cron/checks from an external scheduler instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.ENABLE_INPROCESS_SCHEDULER !== "1") return;
  const { runDueChecks } = await import("./lib/monitor");
  const tick = () =>
    runDueChecks()
      .then((r) => r.checked && console.info(`[scheduler] checked ${r.checked} site(s)`))
      .catch((e) => console.error("[scheduler]", e));
  setTimeout(tick, 5_000);
  setInterval(tick, 60_000);
  console.info("[scheduler] in-process monitoring enabled (every 60s)");
}
