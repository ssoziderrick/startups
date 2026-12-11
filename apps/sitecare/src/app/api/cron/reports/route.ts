import { cronAuthorized } from "@startups/platform/cron";
import { sendDueReports } from "@/lib/report-mail";

/**
 * Call daily with `Authorization: Bearer <CRON_SECRET>`. On the first run of each month,
 * opted-in clients get an email linking to last month's report; later runs that month send nothing.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const origin = process.env.APP_URL?.replace(/\/+$/, "");
  if (!origin) return Response.json({ error: "APP_URL is not set" }, { status: 500 });
  return Response.json(await sendDueReports(origin));
}
