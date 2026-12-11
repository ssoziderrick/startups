import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { pageBySlug, type Service } from "@/lib/booking";
import { addDays, fmtDay, money, todayIn } from "@/lib/time";
import { BookingForm } from "./booking-form";

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const page = await pageBySlug((await params).slug);
  return { title: page ? `Book with ${page.business_name}` : "Booking" };
}

export default async function PublicBookingPage({ params }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,50}$/.test(slug)) notFound();
  const page = await pageBySlug(slug);
  if (!page) notFound();
  const services = await (await db()).query<Service>(
    `SELECT id, name, description, duration_min, price, deposit, active FROM services WHERE org_id=$1 AND active ORDER BY created_at`,
    [page.org_id],
  );
  const today = todayIn(page.timezone);
  const days = Array.from({ length: Math.min(page.horizon_days, 21) + 1 }, (_, i) => addDays(today, i)).map((d) => ({ value: d, label: fmtDay(d) }));

  return (
    <main id="main" className="flex-1 max-w-2xl w-full mx-auto px-5 py-10">
      <p className="text-sm text-ink-3">Book online</p>
      <h1 className="text-3xl font-semibold tracking-tight mt-1">{page.business_name}</h1>
      {page.intro && <p className="text-ink-2 mt-3 whitespace-pre-wrap">{page.intro}</p>}
      {!page.open ? (
        <p className="mt-8 rounded-lg border border-line bg-card px-5 py-6 text-ink-2">Online booking is not available right now. Please contact the business directly.</p>
      ) : services.length === 0 ? (
        <p className="mt-8 rounded-lg border border-line bg-card px-5 py-6 text-ink-2">No services are open for booking yet.</p>
      ) : (
        <BookingForm
          slug={page.slug}
          business={page.business_name}
          timezone={page.timezone}
          days={days}
          services={services.map((s) => ({
            id: s.id, name: s.name, description: s.description, duration: s.duration_min,
            price: Number(s.price) > 0 ? money(s.price, page.currency) : "", deposit: Number(s.deposit) > 0 ? money(s.deposit, page.currency) : "",
          }))}
        />
      )}
      <p className="text-xs text-ink-3 mt-10">Times shown in {page.timezone.replace(/_/g, " ")}. Booking by BookFlow.</p>
    </main>
  );
}
