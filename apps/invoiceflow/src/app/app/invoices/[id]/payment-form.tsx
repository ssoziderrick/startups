"use client";
import { useActionState } from "react";
import { recordPayment } from "@/app/actions";
import { Field, FormMessage, Input, Select } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { PAYMENT_METHODS } from "@/lib/plans";

export function PaymentForm({ invoiceId, balance, today }: { invoiceId: string; balance: number; today: string }) {
  const [state, action] = useActionState(recordPayment, undefined);
  const v = state?.values;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <div className="grid grid-cols-2 gap-2">
        <Field label="Amount"><Input name="amount" type="number" min={0} step="0.01" defaultValue={v?.amount ?? balance.toFixed(2)} required /></Field>
        <Field label="Date received"><Input name="paidOn" type="date" defaultValue={v?.paidOn ?? today} required /></Field>
      </div>
      <Field label="Method"><Select name="method" defaultValue={v?.method ?? "Bank transfer"}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</Select></Field>
      <Field label="Reference (optional)"><Input name="reference" maxLength={120} defaultValue={v?.reference} /></Field>
      <FormMessage state={state} />
      <Submit size="sm" pending="Saving…">Record payment</Submit>
    </form>
  );
}
