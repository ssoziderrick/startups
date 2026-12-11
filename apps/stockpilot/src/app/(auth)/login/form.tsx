"use client";
import { useActionState } from "react";
import { login } from "@/app/auth-actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function LoginForm() {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="mt-8 space-y-4">
      <Field label="Email"><Input name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} required /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      <FormMessage state={state} />
      <Submit className="w-full" pending="Logging in…">Log in</Submit>
    </form>
  );
}
