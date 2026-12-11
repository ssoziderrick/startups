"use client";
import { TermsConsent } from "./consent";
import { useActionState, useEffect, useRef } from "react";
import { Field, FormMessage, Input, Select } from "./ui";
import { Submit } from "./submit";

export type AccountState = { error?: string; ok?: string; link?: string; values?: Record<string, string> } | undefined;
type Action = (s: AccountState, fd: FormData) => Promise<AccountState>;

export function ForgotForm({ action }: { action: Action }) {
  const [state, run] = useActionState(action, undefined);
  if (state?.ok) return <p role="status" className="mt-8 text-sm rounded-md bg-up-soft text-up px-3 py-2">{state.ok}</p>;
  return (
    <form action={run} className="mt-8 space-y-4">
      <Field label="Email"><Input name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} /></Field>
      <FormMessage state={state} />
      <Submit className="w-full" pending="Sending…">Send reset link</Submit>
    </form>
  );
}

export function ResetForm({ action, token }: { action: Action; token: string }) {
  const [state, run] = useActionState(action, undefined);
  return (
    <form action={run} className="mt-8 space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" hint="At least 10 characters."><Input name="password" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <Field label="Repeat new password"><Input name="confirm" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <FormMessage state={state} />
      <Submit className="w-full" pending="Saving…">Set new password</Submit>
    </form>
  );
}

export function AcceptInviteForm({ action, token, mode }: { action: Action; token: string; mode: "signed-in" | "password" | "new" }) {
  const [state, run] = useActionState(action, undefined);
  return (
    <form action={run} className="mt-8 space-y-4">
      <input type="hidden" name="token" value={token} />
      {mode === "new" && <Field label="Your name"><Input name="name" autoComplete="name" required maxLength={80} defaultValue={state?.values?.name} /></Field>}
      {mode !== "signed-in" && (
        <Field label={mode === "new" ? "Choose a password" : "Your password"} hint={mode === "new" ? "At least 10 characters." : undefined}>
          <Input name="password" type="password" autoComplete={mode === "new" ? "new-password" : "current-password"} required />
        </Field>
      )}
      {mode === "new" && <TermsConsent />}
      <FormMessage state={state} />
      <Submit className="w-full" pending="Joining…">Join the team</Submit>
    </form>
  );
}

export function InviteForm({ action, canInviteAdmins }: { action: Action; canInviteAdmins: boolean }) {
  const [state, run] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={run} className="space-y-4">
      <Field label="Email"><Input name="email" type="email" required defaultValue={state?.error ? state?.values?.email : undefined} /></Field>
      <Field label="Role">
        <Select name="role" defaultValue="member">
          <option value="member">Member: can use everything except team settings</option>
          {canInviteAdmins && <option value="admin">Admin: can also manage the team and settings</option>}
        </Select>
      </Field>
      <FormMessage state={state} />
      {state?.link && (
        <input readOnly value={state.link} aria-label="Invitation link" onFocus={(e) => e.target.select()} className="w-full h-9 rounded-md border border-line-2 bg-paper px-2 text-xs num" />
      )}
      <Submit pending="Inviting…">Send invitation</Submit>
    </form>
  );
}
