"use client";
import { useActionState, useState } from "react";
import { saveInvoice } from "@/app/actions";
import { Field, FormMessage, Input, Select, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { money, round2 } from "@/lib/format";
import { CURRENCIES } from "@/lib/plans";

type Line = { description: string; qty: number; unitPrice: number; taxRate: number };
export type EditorInit = { id?: string; clientId: string; issueDate: string; dueDate: string; currency: string; notes: string; lines: Line[] };

export function InvoiceEditor({ init, clients, defaultTax }: { init: EditorInit; clients: { id: string; name: string }[]; defaultTax: number }) {
  const [state, action] = useActionState(saveInvoice, undefined);
  const [lines, setLines] = useState<Line[]>(init.lines);
  const [currency, setCurrency] = useState(init.currency);
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const sub = round2(lines.reduce((a, l) => a + round2((l.qty || 0) * (l.unitPrice || 0)), 0));
  const tax = round2(lines.reduce((a, l) => a + round2((round2((l.qty || 0) * (l.unitPrice || 0)) * (l.taxRate || 0)) / 100), 0));
  const v = state?.values;
  return (
    <form action={action} className="space-y-6">
      {init.id && <input type="hidden" name="id" value={init.id} />}
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <div className="grid sm:grid-cols-4 gap-4">
        <div className="sm:col-span-2">
          <Field label="Client">
            <Select name="clientId" defaultValue={v?.clientId ?? init.clientId} required>
              <option value="">Choose a client…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Issue date"><Input type="date" name="issueDate" defaultValue={v?.issueDate ?? init.issueDate} required /></Field>
        <Field label="Due date"><Input type="date" name="dueDate" defaultValue={v?.dueDate ?? init.dueDate} required /></Field>
        <Field label="Currency"><Select name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
      </div>
      <div className="space-y-2">
        <div className="hidden sm:grid grid-cols-[1fr_5rem_8rem_5rem_7rem_2rem] gap-2 text-xs text-ink-3"><span>Description</span><span>Qty</span><span>Unit price</span><span>Tax %</span><span className="text-right">Amount</span><span /></div>
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_5rem_8rem_5rem_7rem_2rem] gap-2 items-center">
            <Textarea aria-label="Description" rows={1} value={l.description} onChange={(e) => set(i, { description: e.target.value })} className="col-span-2 sm:col-span-1 min-h-10" placeholder="Website design, phase 1" />
            <Input aria-label="Quantity" type="number" min={0} step="any" value={l.qty} onChange={(e) => set(i, { qty: Number(e.target.value) })} />
            <Input aria-label="Unit price" type="number" min={0} step="0.01" value={l.unitPrice} onChange={(e) => set(i, { unitPrice: Number(e.target.value) })} />
            <Input aria-label="Tax percent" type="number" min={0} max={100} step="any" value={l.taxRate} onChange={(e) => set(i, { taxRate: Number(e.target.value) })} />
            <span className="text-right num text-sm">{money(round2((l.qty || 0) * (l.unitPrice || 0)), currency)}</span>
            <button type="button" aria-label="Remove line" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="text-ink-3 hover:text-down disabled:opacity-30">✕</button>
          </div>
        ))}
        <button type="button" onClick={() => setLines((ls) => [...ls, { description: "", qty: 1, unitPrice: 0, taxRate: defaultTax }])} className="text-sm text-brand underline">+ Add line</button>
      </div>
      <dl className="ml-auto max-w-xs text-sm space-y-1 num">
        <div className="flex justify-between"><dt className="text-ink-2">Subtotal</dt><dd>{money(sub, currency)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-2">Tax</dt><dd>{money(tax, currency)}</dd></div>
        <div className="flex justify-between font-semibold text-base"><dt>Total</dt><dd>{money(round2(sub + tax), currency)}</dd></div>
      </dl>
      <Field label="Notes for the client (optional)"><Textarea name="notes" defaultValue={v?.notes ?? init.notes} maxLength={2000} rows={2} /></Field>
      <FormMessage state={state} />
      <Submit pending="Saving…">{init.id ? "Save draft" : "Create invoice"}</Submit>
    </form>
  );
}
