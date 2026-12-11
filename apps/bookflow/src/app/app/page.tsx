import { requireCtx } from "@/lib/session";
import { db } from "@/lib/db";
import { ensurePage } from "@/lib/booking";
import { fmtDate, fmtTime, money } from "@/lib/time";
import { markDeposit, setBookingStatus } from "@/app/actions";
import { ButtonLink, Card, CardHeader, Empty } from "@startups/ui/ui";

export const metadata = { title: "Bookings" };

type B = { id: string; service_name: string; customer_name: string; customer_email: string; customer_phone: string; notes: string; starts_at: Date; status: string; price: string; deposit: string; deposit_status: string; currency: string; future: boolean };

const BADGE: Record<string, string> = {
  pending: "bg-warn-soft text-warn", confirmed: "bg-up-soft text-up", cancelled: "bg-paper text-ink-3", completed: "bg-paper text-ink-2", no_show: "bg-down-soft text-down",
};

function Act({ id, status, label }: { id: string; status: string; label: string }) {
  return (
    <form action={setBookingStatus}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} />
      <button className="text-xs rounded-md border border-line px-2 py-1 hover:border-ink">{label}</button>
    </form>
  );
}

function Row({ b, tz }: { b: B; tz: string }) {
  const start = new Date(b.starts_at);
  const future = b.future;
  return (
    <li className="px-5 py-4 flex flex-wrap gap-4 justify-between">
      <div className="min-w-0">
        <p className="font-medium">{b.customer_name} <span className={`ml-1 text-xs rounded-full px-2 py-0.5 ${BADGE[b.status]}`}>{b.status.replace("_", "-")}</span></p>
        <p className="text-sm text-ink-2">{b.service_name} · {fmtDate(start, tz)} {fmtTime(start, tz)}</p>
        <p className="text-xs text-ink-3">{b.customer_email}{b.customer_phone && ` · ${b.customer_phone}`}{b.notes && ` · “${b.notes}”`}</p>
        {Number(b.deposit) > 0 && (
          <p className="text-xs mt-1">Deposit {money(b.deposit, b.currency)}: {b.deposit_status === "received" ? <span className="text-up">received</span> : <span className="text-warn">not yet received</span>}</p>
        )}
      </div>
      <div className="flex flex-wrap items-start gap-2">
        {b.status === "pending" && <Act id={b.id} status="confirmed" label="Confirm" />}
        {(b.status === "pending" || b.status === "confirmed") && future && <Act id={b.id} status="cancelled" label="Cancel" />}
        {b.status === "confirmed" && !future && <><Act id={b.id} status="completed" label="Completed" /><Act id={b.id} status="no_show" label="No-show" /></>}
        {Number(b.deposit) > 0 && b.status !== "cancelled" && (
          <form action={markDeposit}>
            <input type="hidden" name="id" value={b.id} /><input type="hidden" name="value" value={b.deposit_status === "received" ? "due" : "received"} />
            <button className="text-xs rounded-md border border-line px-2 py-1 hover:border-ink">{b.deposit_status === "received" ? "Undo deposit" : "Deposit received"}</button>
          </form>
        )}
      </div>
    </li>
  );
}

export default async function BookingsPage() {
  const ctx = await requireCtx();
  const page = await ensurePage(ctx.org.id, ctx.org.name);
  const d = await db();
  const upcoming = await d.query<B>(`SELECT *, starts_at > now() AS future FROM bookings WHERE org_id=$1 AND ends_at >= now() - interval '1 day' AND status <> 'cancelled' ORDER BY starts_at LIMIT 200`, [ctx.org.id]);
  const recent = await d.query<B>(`SELECT *, starts_at > now() AS future FROM bookings WHERE org_id=$1 AND (ends_at < now() - interval '1 day' OR status = 'cancelled') ORDER BY starts_at DESC LIMIT 30`, [ctx.org.id]);
  const [{ services }] = await d.query<{ services: number }>(`SELECT count(*)::int AS services FROM services WHERE org_id=$1`, [ctx.org.id]);
  const [{ hours }] = await d.query<{ hours: number }>(`SELECT count(*)::int AS hours FROM availability WHERE org_id=$1`, [ctx.org.id]);
  const pending = upcoming.filter((b) => b.status === "pending").length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
          <p className="text-sm text-ink-2 mt-1">{pending ? `${pending} waiting for your confirmation.` : "All caught up."}</p>
        </div>
        <ButtonLink href={`/b/${page.slug}`} target="_blank" variant="secondary">Open booking page</ButtonLink>
      </div>
      {(services === 0 || hours === 0) && (
        <Card className="mb-6 p-5">
          <p className="font-medium">Finish setting up</p>
          <ol className="text-sm text-ink-2 mt-2 space-y-1 list-decimal list-inside">
            <li className={services ? "line-through text-ink-3" : ""}><a href="/app/services" className="underline">Add a service</a> with its duration and price</li>
            <li className={hours ? "line-through text-ink-3" : ""}><a href="/app/availability" className="underline">Set your opening hours</a></li>
            <li>Share your booking link: <span className="num">/b/{page.slug}</span></li>
          </ol>
        </Card>
      )}
      <Card className="mb-6">
        <CardHeader title="Upcoming" sub={`Times in ${page.timezone}`} />
        {upcoming.length === 0 ? <Empty title="No upcoming bookings" body="Share your booking page link on WhatsApp, Instagram or your website." /> : (
          <ul className="divide-y divide-line">{upcoming.map((b) => <Row key={b.id} b={b} tz={page.timezone} />)}</ul>
        )}
      </Card>
      {recent.length > 0 && (
        <Card>
          <CardHeader title="Past and cancelled" />
          <ul className="divide-y divide-line">{recent.map((b) => <Row key={b.id} b={b} tz={page.timezone} />)}</ul>
        </Card>
      )}
    </>
  );
}
