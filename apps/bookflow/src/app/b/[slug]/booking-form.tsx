"use client";
import { useActionState, useEffect, useState } from "react";
import { bookAction } from "@/app/actions";
import { Field, FormMessage, Input, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { DataConsent } from "@startups/ui/consent";

type S = { id: string; name: string; description: string; duration: number; price: string; deposit: string };
type Slot = { start: string; label: string };

export function BookingForm({ slug, business, timezone, days, services }: { slug: string; business: string; timezone: string; days: { value: string; label: string }[]; services: S[] }) {
  const [state, action] = useActionState(bookAction, undefined);
  const v = state?.values;
  const [serviceId, setServiceId] = useState(v?.serviceId || services[0].id);
  const [date, setDate] = useState(v?.date || days[0].value);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [start, setStart] = useState(v?.start || "");

  useEffect(() => {
    let alive = true;
    fetch(`/api/slots?slug=${slug}&service=${serviceId}&date=${date}`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setSlots(d.slots ?? []);
        setStart((cur) => ((d.slots ?? []).some((s: Slot) => s.start === cur) ? cur : ""));
      })
      .catch(() => alive && setSlots([]));
    return () => {
      alive = false;
    };
  }, [slug, serviceId, date, state]);

  const svc = services.find((s) => s.id === serviceId)!;
  return (
    <form action={action} className="mt-8 space-y-8">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="start" value={start} />

      <section>
        <h2 className="font-semibold mb-3">1. Choose a service</h2>
        <div className="grid gap-2">
          {services.map((s) => (
            <button type="button" key={s.id} onClick={() => setServiceId(s.id)} aria-pressed={s.id === serviceId}
              className={`text-left rounded-lg border px-4 py-3 bg-card ${s.id === serviceId ? "border-brand ring-2 ring-brand/20" : "border-line hover:border-line-2"}`}>
              <div className="flex justify-between gap-4"><span className="font-medium">{s.name}</span><span className="text-sm num">{s.price}</span></div>
              <p className="text-xs text-ink-3 mt-0.5">{s.duration} min{s.deposit && ` · ${s.deposit} deposit`}{s.description && ` · ${s.description}`}</p>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-semibold mb-3">2. Pick a day and time</h2>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {days.map((d) => (
            <button type="button" key={d.value} onClick={() => setDate(d.value)} aria-pressed={d.value === date}
              className={`shrink-0 rounded-md border px-3 py-2 text-sm ${d.value === date ? "bg-ink text-white border-ink" : "bg-card border-line"}`}>{d.label}</button>
          ))}
        </div>
        <div className="mt-3 min-h-12" aria-live="polite">
          {slots === null ? <p className="text-sm text-ink-3">Loading times…</p> : slots.length === 0 ? (
            <p className="text-sm text-ink-3">No free times on this day. Try another day.</p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {slots.map((s) => (
                <button type="button" key={s.start} onClick={() => setStart(s.start)} aria-pressed={s.start === start}
                  className={`rounded-md border py-2 text-sm num ${s.start === start ? "bg-brand text-white border-brand" : "bg-card border-line hover:border-brand"}`}>{s.label}</button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-semibold mb-3">3. Your details</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Name"><Input name="name" required maxLength={100} defaultValue={v?.name} autoComplete="name" /></Field>
          <Field label="Email"><Input name="email" type="email" required maxLength={200} defaultValue={v?.email} autoComplete="email" /></Field>
          <Field label="Phone (optional)"><Input name="phone" maxLength={40} defaultValue={v?.phone} autoComplete="tel" /></Field>
        </div>
        <div className="mt-4"><Field label="Notes (optional)"><Textarea name="notes" maxLength={1000} defaultValue={v?.notes} rows={2} /></Field></div>
      </section>

      <DataConsent business={business} product="BookFlow" use="to manage and confirm this booking and contact me about it" />
      <FormMessage state={state} />
      <Submit disabled={!start} pending="Booking…">{start ? `Book ${svc.name}` : "Choose a time first"}</Submit>
      <p className="text-xs text-ink-3">Times are in {timezone.replace(/_/g, " ")}.{svc.deposit && ` A ${svc.deposit} deposit secures this booking; payment details follow by email.`}</p>
    </form>
  );
}
