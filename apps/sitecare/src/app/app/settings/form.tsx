"use client";
import { useActionState } from "react";
import { updateSettings } from "@/app/actions";
import { Field, FormMessage, Input, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

type V = { name: string; brandColor: string; agencyWebsite: string; reportFooter: string };

export function SettingsForm({ values, disabled }: { values: V; disabled: boolean }) {
  const [state, action] = useActionState(updateSettings, undefined);
  return (
    <form action={action} className="space-y-4">
      <fieldset disabled={disabled} className="space-y-4">
        <Field label="Agency name"><Input name="name" defaultValue={values.name} required /></Field>
        <Field label="Brand colour" hint="Hex value, e.g. #0F6B4F. Used for report headings.">
          <div className="flex gap-2">
            <Input name="brandColor" defaultValue={values.brandColor} pattern="#[0-9a-fA-F]{6}" required className="num" />
          </div>
        </Field>
        <Field label="Agency website (optional)"><Input name="agencyWebsite" type="url" defaultValue={values.agencyWebsite} placeholder="https://youragency.com" /></Field>
        <Field label="Report footer (optional)" hint="e.g. how to reach you for support.">
          <Textarea name="reportFooter" defaultValue={values.reportFooter} maxLength={400} />
        </Field>
      </fieldset>
      <FormMessage state={state} />
      {!disabled && <Submit pending="Saving…">Save settings</Submit>}
    </form>
  );
}
