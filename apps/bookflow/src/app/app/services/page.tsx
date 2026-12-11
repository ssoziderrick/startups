import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { ensurePage, type Service } from "@/lib/booking";
import { money } from "@/lib/time";
import { toggleService } from "@/app/actions";
import { Card, CardHeader, Empty } from "@startups/ui/ui";
import { ServiceForm } from "./service-form";

export const metadata = { title: "Services" };

export default async function ServicesPage() {
  const ctx = await requireCtx();
  const page = await ensurePage(ctx.org.id, ctx.org.name);
  const services = await (await db()).query<Service>(`SELECT * FROM services WHERE org_id=$1 ORDER BY active DESC, created_at`, [ctx.org.id]);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Services</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">What clients can book. Prices in {page.currency} (change it in Settings).</p>
      <div className="grid lg:grid-cols-[1.2fr_1fr] gap-6 items-start">
        <Card>
          {services.length === 0 ? <Empty title="No services yet" body="Add your first service, e.g. “Haircut, 45 minutes”." /> : (
            <ul className="divide-y divide-line">
              {services.map((s) => (
                <li key={s.id} className="px-5 py-4">
                  <details>
                    <summary className="cursor-pointer flex flex-wrap justify-between gap-3">
                      <span className={s.active ? "font-medium" : "font-medium text-ink-3 line-through"}>{s.name}</span>
                      <span className="text-sm text-ink-2 num">{s.duration_min} min · {money(s.price, page.currency)}{Number(s.deposit) > 0 && ` · ${money(s.deposit, page.currency)} deposit`}</span>
                    </summary>
                    <div className="mt-4"><ServiceForm s={s} /></div>
                    <form action={toggleService} className="mt-3">
                      <input type="hidden" name="id" value={s.id} />
                      <button className="text-xs text-ink-3 hover:text-ink underline">{s.active ? "Hide from booking page" : "Show on booking page"}</button>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Add a service" />
          <div className="p-5"><ServiceForm /></div>
        </Card>
      </div>
    </>
  );
}
