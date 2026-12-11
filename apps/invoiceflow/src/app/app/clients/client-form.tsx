"use client";
import { useActionState, useEffect, useRef } from "react";
import { saveClient } from "@/app/actions";
import { Field, FormMessage, Input, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function ClientForm() {
  const [state, action] = useActionState(saveClient, undefined);
  const v = state?.values;
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <Field label="Name or company"><Input name="name" required maxLength={150} defaultValue={v?.name} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Email" hint="Invoices and reminders go here."><Input name="email" type="email" defaultValue={v?.email} /></Field>
        <Field label="Phone"><Input name="phone" maxLength={40} defaultValue={v?.phone} /></Field>
      </div>
      <Field label="Billing address"><Textarea name="address" rows={2} maxLength={400} defaultValue={v?.address} /></Field>
      <FormMessage state={state} />
      <Submit pending="Saving…">Add client</Submit>
    </form>
  );
}
