"use client";
import { useActionState } from "react";
import { saveSettings } from "@/app/actions";
import { Field, FormMessage, Input, Select, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { CURRENCIES } from "@/lib/plans";
import type { Page } from "@/lib/booking";

const ZONES = ["Africa/Kampala", "Africa/Nairobi", "Africa/Dar_es_Salaam", "Africa/Kigali", "Africa/Lagos", "Africa/Accra", "Africa/Johannesburg", "Africa/Cairo", "Europe/London", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Los_Angeles", "Asia/Dubai", "Asia/Kolkata", "Australia/Sydney", "UTC"];

export function SettingsForm({ page }: { page: Page }) {
  const [state, action] = useActionState(saveSettings, undefined);
  const zones = ZONES.includes(page.timezone) ? ZONES : [page.timezone, ...ZONES];
  return (
    <form action={action} className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Business name"><Input name="businessName" defaultValue={page.business_name} required maxLength={100} /></Field>
        <Field label="Booking link" hint={<>Your page: <span className="num">/b/&lt;link name&gt;</span></>}><Input name="slug" defaultValue={page.slug} required pattern="[a-z0-9-]{3,50}" className="num" /></Field>
        <Field label="Time zone"><Select name="timezone" defaultValue={page.timezone}>{zones.map((z) => <option key={z}>{z}</option>)}</Select></Field>
        <Field label="Currency"><Select name="currency" defaultValue={page.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Minimum notice (hours)"><Input name="noticeHours" type="number" min={0} max={336} defaultValue={page.notice_hours} /></Field>
        <Field label="Gap between bookings (minutes)"><Input name="bufferMin" type="number" min={0} max={240} defaultValue={page.buffer_min} /></Field>
        <Field label="Book up to (days ahead)"><Input name="horizonDays" type="number" min={1} max={365} defaultValue={page.horizon_days} /></Field>
      </div>
      <Field label="Intro on booking page (optional)"><Textarea name="intro" defaultValue={page.intro} maxLength={500} rows={2} /></Field>
      <Field label="Deposit payment instructions" hint="Shown to customers when a service has a deposit, e.g. your mobile money number or bank details. Online card payment is not connected yet.">
        <Textarea name="depositInstructions" defaultValue={page.deposit_instructions} maxLength={1000} rows={3} />
      </Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="autoConfirm" defaultChecked={page.auto_confirm} className="size-4 accent-brand" /> Confirm bookings automatically (otherwise you confirm each one)</label>
      <FormMessage state={state} />
      <Submit pending="Saving…">Save settings</Submit>
    </form>
  );
}
