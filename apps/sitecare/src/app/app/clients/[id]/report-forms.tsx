"use client";
import { useActionState } from "react";
import { emailReportNow, updateClientContact } from "@/app/actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function ContactForm({ id, name, email, reportEmails }: { id: string; name: string; email: string; reportEmails: boolean }) {
  const [state, action] = useActionState(updateClientContact, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Contact name"><Input name="contactName" maxLength={120} defaultValue={name} /></Field>
        <Field label="Contact email"><Input name="contactEmail" type="email" defaultValue={email} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="reportEmails" defaultChecked={reportEmails} className="size-4 accent-brand" /> Email this client last month&apos;s report on the 1st of every month</label>
      <FormMessage state={state} />
      <Submit size="sm" variant="secondary" pending="Saving…">Save</Submit>
    </form>
  );
}

export function SendNowForm({ id }: { id: string }) {
  const [state, action] = useActionState(emailReportNow, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Submit size="sm" variant="secondary" pending="Sending…">Email last month&apos;s report now</Submit>
      <FormMessage state={state} />
    </form>
  );
}
