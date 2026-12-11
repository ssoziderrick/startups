"use client";
import { useActionState } from "react";
import { saveSettings } from "@/app/actions";
import { Field, FormMessage, Input, Select, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { CURRENCIES } from "@/lib/plans";
import type { Settings } from "@/lib/invoices";

export function SettingsForm({ s }: { s: Settings }) {
  const [state, action] = useActionState(saveSettings, undefined);
  const v = state?.values;
  return (
    <form action={action} className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Business name"><Input name="businessName" required maxLength={120} defaultValue={v?.businessName ?? s.business_name} /></Field>
        <Field label="Email on invoices"><Input name="email" type="email" defaultValue={v?.email ?? s.email} /></Field>
        <Field label="Phone"><Input name="phone" maxLength={40} defaultValue={v?.phone ?? s.phone} /></Field>
        <Field label="Tax / VAT number (optional)"><Input name="taxId" maxLength={60} defaultValue={v?.taxId ?? s.tax_id} /></Field>
      </div>
      <Field label="Address"><Textarea name="address" rows={2} maxLength={400} defaultValue={v?.address ?? s.address} /></Field>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Default currency"><Select name="currency" defaultValue={v?.currency ?? s.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Default tax %"><Input name="taxRate" type="number" min={0} max={100} step="any" defaultValue={v?.taxRate ?? Number(s.default_tax_rate)} /></Field>
        <Field label="Payment due after (days)"><Input name="dueDays" type="number" min={0} max={365} defaultValue={v?.dueDays ?? s.default_due_days} /></Field>
        <Field label="Number prefix"><Input name="prefix" maxLength={12} defaultValue={v?.prefix ?? s.prefix} className="num" /></Field>
        <Field label="Next number"><Input name="nextNumber" type="number" min={1} defaultValue={v?.nextNumber ?? s.next_number} className="num" /></Field>
      </div>
      <Field label="How clients should pay you" hint="Bank details, mobile money number or payment link. Shown on invoices and in emails.">
        <Textarea name="paymentInstructions" rows={3} maxLength={1000} defaultValue={v?.paymentInstructions ?? s.payment_instructions} />
      </Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="reminders" defaultChecked={s.reminders_enabled} className="size-4 accent-brand" /> Email overdue clients automatically (every 7 days, up to 3 times)</label>
      <FormMessage state={state} />
      <Submit pending="Saving…">Save settings</Submit>
    </form>
  );
}
