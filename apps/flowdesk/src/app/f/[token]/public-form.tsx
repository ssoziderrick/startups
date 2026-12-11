"use client";
import { useActionState } from "react";
import { submitForm } from "@/app/actions";
import { Field, Input, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { DataConsent } from "@startups/ui/consent";
import type { Field as F } from "@/lib/workflow";

export function PublicForm({ token, fields, business }: { token: string; fields: F[]; business: string }) {
  const [state, action] = useActionState(submitForm, undefined);
  if (state?.done) return <p role="status" className="rounded-md bg-up-soft text-up px-4 py-3 text-sm">{state.done}</p>;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {fields.map((f) => (
        <Field key={f.key} label={f.label + (f.required ? "" : " (optional)")}>
          {f.type === "textarea" ? (
            <Textarea name={`f_${f.key}`} required={f.required} maxLength={5000} rows={4} defaultValue={state?.values?.[f.key]} />
          ) : (
            <Input name={`f_${f.key}`} required={f.required} maxLength={300} defaultValue={state?.values?.[f.key]}
              type={f.type === "email" ? "email" : f.type === "number" ? "number" : f.type === "phone" ? "tel" : "text"} />
          )}
        </Field>
      ))}
      <DataConsent business={business} product="FlowDesk" use="to deal with my request and contact me about it" />
      {state?.error && <p role="alert" className="text-sm text-down">{state.error}</p>}
      <Submit pending="Sending…">Send</Submit>
    </form>
  );
}
