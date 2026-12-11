"use client";
import { useActionState } from "react";
import { signup } from "@/app/actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { TermsConsent } from "@startups/ui/consent";

export function SignupForm() {
  const [state, action] = useActionState(signup, undefined);
  return (
    <form action={action} className="mt-8 space-y-4">
      <Field label="Your name"><Input name="name" defaultValue={state?.values?.name} autoComplete="name" required /></Field>
      <Field label="Agency or business name"><Input name="org" defaultValue={state?.values?.org} autoComplete="organization" required /></Field>
      <Field label="Work email"><Input name="email" defaultValue={state?.values?.email} type="email" autoComplete="email" required /></Field>
      <Field label="Password" hint="At least 10 characters.">
        <Input name="password" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <TermsConsent />
      <FormMessage state={state} />
      <Submit className="w-full" pending="Creating account…">Create account</Submit>
    </form>
  );
}
