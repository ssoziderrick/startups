"use client";
import { useActionState, useEffect, useRef } from "react";
import { saveService } from "@/app/actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import type { Service } from "@/lib/booking";

export function ServiceForm({ s }: { s?: Service }) {
  const [state, action] = useActionState(saveService, undefined);
  const v = state?.values;
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && !s) ref.current?.reset();
  }, [state, s]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      {s && <input type="hidden" name="id" value={s.id} />}
      <Field label="Name"><Input name="name" required maxLength={100} defaultValue={v?.name ?? s?.name} placeholder="Haircut & beard trim" /></Field>
      <Field label="Short description (optional)"><Input name="description" maxLength={500} defaultValue={v?.description ?? s?.description} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Minutes"><Input name="duration" type="number" min={5} max={600} required defaultValue={v?.duration ?? s?.duration_min ?? 60} /></Field>
        <Field label="Price"><Input name="price" type="number" min={0} step="0.01" defaultValue={v?.price ?? (s ? Number(s.price) : "")} /></Field>
        <Field label="Deposit"><Input name="deposit" type="number" min={0} step="0.01" defaultValue={v?.deposit ?? (s ? Number(s.deposit) : "")} /></Field>
      </div>
      <FormMessage state={state} />
      <Submit size={s ? "sm" : "md"} variant={s ? "secondary" : "primary"} pending="Saving…">{s ? "Save changes" : "Add service"}</Submit>
    </form>
  );
}
