"use client";
import { useActionState } from "react";
import { createWorkflow } from "@/app/actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function CreateForm() {
  const [state, action] = useActionState(createWorkflow, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Name"><Input name="name" required maxLength={100} placeholder="Website contact form" defaultValue={state?.values?.name} /></Field>
      <fieldset className="space-y-2 text-sm">
        <legend className="text-sm font-medium mb-1">Starts when…</legend>
        <label className="flex gap-2 items-start"><input type="radio" name="trigger" value="form" defaultChecked className="mt-1 accent-brand" /><span>Someone fills in a form<span className="block text-xs text-ink-3">We host the form; share the link or put it on your site.</span></span></label>
        <label className="flex gap-2 items-start"><input type="radio" name="trigger" value="webhook" className="mt-1 accent-brand" /><span>Another app sends data<span className="block text-xs text-ink-3">A webhook URL for Zapier, your shop, your website code…</span></span></label>
      </fieldset>
      <FormMessage state={state} />
      <Submit pending="Creating…">Create workflow</Submit>
    </form>
  );
}
