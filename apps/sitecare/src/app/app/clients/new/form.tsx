"use client";
import { useActionState } from "react";
import { createClient } from "@/app/actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function ClientForm() {
  const [state, action] = useActionState(createClient, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Client name"><Input name="name" required maxLength={100} placeholder="Acme Bakery Ltd" /></Field>
      <Field label="Contact name (optional)"><Input name="contactName" maxLength={100} /></Field>
      <Field label="Contact email (optional)" hint="Used later for automatic monthly report delivery."><Input name="contactEmail" type="email" /></Field>
      <FormMessage state={state} />
      <Submit pending="Adding…">Add client</Submit>
    </form>
  );
}
