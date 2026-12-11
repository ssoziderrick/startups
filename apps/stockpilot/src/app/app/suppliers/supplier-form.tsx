"use client";
import { useActionState, useEffect, useRef } from "react";
import { saveSupplier } from "@/app/actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function SupplierForm() {
  const [state, action] = useActionState(saveSupplier, undefined);
  const v = state?.values;
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <Field label="Name"><Input name="name" required maxLength={120} defaultValue={v?.name} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone"><Input name="phone" maxLength={40} defaultValue={v?.phone} /></Field>
        <Field label="Email"><Input name="email" type="email" defaultValue={v?.email} /></Field>
      </div>
      <Field label="Notes"><Input name="notes" maxLength={500} defaultValue={v?.notes} /></Field>
      <FormMessage state={state} />
      <Submit pending="Saving…">Add supplier</Submit>
    </form>
  );
}
