"use client";
import { useActionState, useState } from "react";
import { recordSale } from "@/app/actions";
import { Field, FormMessage, Input, Select } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { PAYMENT_METHODS } from "@/lib/plans";
import { money } from "@/lib/format";

type P = { id: string; name: string; price: number; onHand: number; unit: string };
type Line = { productId: string; qty: number; price: number };

export function SaleForm({ products, currency }: { products: P[]; currency: string }) {
  const [state, action] = useActionState(recordSale, undefined);
  const [lines, setLines] = useState<Line[]>([{ productId: products[0].id, qty: 1, price: products[0].price }]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((a, l) => a + (l.qty || 0) * (l.price || 0), 0);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <div className="space-y-2">
        {lines.map((l, i) => {
          const p = byId.get(l.productId)!;
          return (
            <div key={i} className="grid grid-cols-[1fr_5rem_7rem_auto] gap-2 items-end">
              <Field label={i === 0 ? "Item" : ""}>
                <Select value={l.productId} aria-label="Item" onChange={(e) => set(i, { productId: e.target.value, price: byId.get(e.target.value)!.price })}>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.onHand} {p.unit})</option>)}
                </Select>
              </Field>
              <Field label={i === 0 ? "Qty" : ""}><Input type="number" min={0} step="any" aria-label="Quantity" value={l.qty} onChange={(e) => set(i, { qty: Number(e.target.value) })} className={l.qty > p.onHand ? "border-down" : ""} /></Field>
              <Field label={i === 0 ? "Unit price" : ""}><Input type="number" min={0} step="0.01" aria-label="Unit price" value={l.price} onChange={(e) => set(i, { price: Number(e.target.value) })} /></Field>
              <button type="button" aria-label="Remove item" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="h-10 px-2 text-ink-3 hover:text-down disabled:opacity-30">✕</button>
            </div>
          );
        })}
        <button type="button" onClick={() => setLines((ls) => [...ls, { productId: products[0].id, qty: 1, price: products[0].price }])} className="text-sm text-brand underline">+ Add item</button>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Payment method"><Select name="paymentMethod" defaultValue="cash">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</Select></Field>
        <Field label="Customer (optional)"><Input name="customer" maxLength={120} /></Field>
      </div>
      <p className="text-lg font-semibold num">Total: {money(total, currency)}</p>
      <FormMessage state={state} />
      <Submit pending="Saving…">Record sale</Submit>
    </form>
  );
}
