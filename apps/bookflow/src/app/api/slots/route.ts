import { db } from "@/lib/db";
import { freeSlots, pageBySlug, type Service } from "@/lib/booking";
import { fmtTime, validYmd } from "@/lib/time";

/** GET /api/slots?slug=..&service=..&date=YYYY-MM-DD → free start times for the public booking page. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const slug = u.searchParams.get("slug") ?? "";
  const serviceId = u.searchParams.get("service") ?? "";
  const date = u.searchParams.get("date") ?? "";
  if (!/^[a-z0-9-]{3,50}$/.test(slug) || !/^[0-9a-f-]{36}$/i.test(serviceId) || !validYmd(date))
    return Response.json({ error: "invalid_request" }, { status: 400 });
  const page = await pageBySlug(slug);
  if (!page || !page.open) return Response.json({ slots: [] });
  const [service] = await (await db()).query<Service>(`SELECT * FROM services WHERE id=$1 AND org_id=$2 AND active`, [serviceId, page.org_id]);
  if (!service) return Response.json({ slots: [] });
  const slots = await freeSlots(page, service, date);
  return Response.json({ slots: slots.map((s) => ({ start: s.toISOString(), label: fmtTime(s, page.timezone) })) }, { headers: { "Cache-Control": "no-store" } });
}
