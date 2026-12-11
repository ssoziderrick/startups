"use client";
import { useActionState } from "react";
import { createAssistant, updateAssistant } from "@/app/actions";
import { Field, FormMessage, Input, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

type A = { id: string; name: string; business_name: string; welcome_message: string; brand_color: string; handover_email: string | null; extra_instructions: string };

export function AssistantForm({ a }: { a?: A }) {
  const [state, action] = useActionState(a ? updateAssistant : createAssistant, undefined);
  return (
    <form action={action} className="space-y-4">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Assistant name"><Input name="name" defaultValue={a?.name ?? "Ava"} required maxLength={60} /></Field>
        <Field label="Business name"><Input name="businessName" defaultValue={a?.business_name} required maxLength={100} placeholder="Acme Bakery" /></Field>
        <Field label="Welcome message"><Input name="welcome" defaultValue={a?.welcome_message ?? "Hi! How can I help you today?"} maxLength={300} /></Field>
        <Field label="Brand colour"><Input name="color" defaultValue={a?.brand_color ?? "#3d4fd6"} pattern="#[0-9a-fA-F]{6}" className="num" /></Field>
        <Field label="Handover email (optional)" hint="Where visitor questions are sent when the assistant can't answer.">
          <Input name="handoverEmail" type="email" defaultValue={a?.handover_email ?? ""} />
        </Field>
      </div>
      <Field label="Extra instructions (optional)" hint="Tone, things to always mention, topics to avoid.">
        <Textarea name="extra" defaultValue={a?.extra_instructions} maxLength={2000} />
      </Field>
      <FormMessage state={state} />
      <Submit pending="Saving…">{a ? "Save settings" : "Create assistant"}</Submit>
    </form>
  );
}
