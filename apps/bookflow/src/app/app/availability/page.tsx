import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { ensurePage } from "@/lib/booking";
import { Card } from "@startups/ui/ui";
import { HoursForm } from "./hours-form";

export const metadata = { title: "Availability" };

export default async function AvailabilityPage() {
  const ctx = await requireCtx();
  const page = await ensurePage(ctx.org.id, ctx.org.name);
  const rows = await (await db()).query<{ weekday: number; start_min: number; end_min: number }>(
    `SELECT weekday, start_min, end_min FROM availability WHERE org_id=$1 ORDER BY weekday, start_min`,
    [ctx.org.id],
  );
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Availability</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">Your weekly opening hours in {page.timezone.replace(/_/g, " ")}. Add a second range for a lunch break.</p>
      <Card className="p-5 max-w-3xl"><HoursForm rows={rows} /></Card>
    </>
  );
}
