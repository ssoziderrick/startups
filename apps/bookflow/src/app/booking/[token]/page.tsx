import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { customerCancel } from "@/app/actions";
import { fmtDate, fmtTime, money } from "@/lib/time";
import { Button } from "@startups/ui/ui";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

const LABEL: Record<string, string> = { pending: "Waiting for confirmation", confirmed: "Confirmed", cancelled: "Cancelled", completed: "Completed", no_show: "Missed" };

export default async function BookingStatusPage({ params }: PageProps<"/booking/[token]">) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) notFound();
  const [b] = await (await db()).query<{ service_name: string; customer_name: string; starts_at: Date; status: string; deposit: string; deposit_status: string; currency: string; business_name: string; timezone: string; deposit_instructions: string; slug: string; future: boolean }>(
    `SELECT b.service_name, b.customer_name, b.starts_at, b.status, b.deposit, b.deposit_status, b.currency, p.business_name, p.timezone, p.deposit_instructions, p.slug, b.starts_at > now() AS future
     FROM bookings b JOIN booking_pages p ON p.org_id=b.org_id WHERE b.token=$1`,
    [token],
  );
  if (!b) notFound();
  const start = new Date(b.starts_at);
  const upcoming = b.future && (b.status === "pending" || b.status === "confirmed");
  return (
    <main id="main" className="flex-1 max-w-lg w-full mx-auto px-5 py-12">
      <p className="text-sm text-ink-3">{b.business_name}</p>
      <h1 className="text-2xl font-semibold tracking-tight mt-1">{b.status === "cancelled" ? "Booking cancelled" : `Thanks, ${b.customer_name.split(" ")[0]}!`}</h1>
      <div className="mt-6 rounded-xl border border-line bg-card p-5 space-y-2 text-sm">
        <p><span className="text-ink-3">Service:</span> {b.service_name}</p>
        <p><span className="text-ink-3">When:</span> {fmtDate(start, b.timezone)} at {fmtTime(start, b.timezone)} <span className="text-ink-3">({b.timezone.replace(/_/g, " ")})</span></p>
        <p><span className="text-ink-3">Status:</span> <span className="font-medium">{LABEL[b.status] ?? b.status}</span></p>
        {Number(b.deposit) > 0 && (
          <p><span className="text-ink-3">Deposit:</span> {money(b.deposit, b.currency)} · {b.deposit_status === "received" ? "received" : "not yet recorded as received"}</p>
        )}
      </div>
      {Number(b.deposit) > 0 && b.deposit_status !== "received" && b.status !== "cancelled" && (
        <div className="mt-4 rounded-xl bg-brand-soft p-5 text-sm">
          <p className="font-medium">How to pay your deposit</p>
          <p className="mt-1 whitespace-pre-wrap">{b.deposit_instructions || "The business will contact you with payment details."}</p>
        </div>
      )}
      {upcoming && (
        <form action={customerCancel} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <Button variant="secondary" size="sm">Cancel this booking</Button>
        </form>
      )}
      <a href={`/b/${b.slug}`} className="inline-block mt-6 text-sm text-brand underline">Make another booking</a>
    </main>
  );
}
