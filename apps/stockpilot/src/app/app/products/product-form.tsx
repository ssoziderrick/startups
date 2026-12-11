"use client";
import { useActionState, useEffect, useRef } from "react";
import { saveProduct } from "@/app/actions";
import { Field, FormMessage, Input, Select } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

type P = { id: string; name: string; sku: string; unit: string; cost: string; price: string; reorder_level: string; supplier_id: string | null };

export function ProductForm({ p, suppliers }: { p?: P; suppliers: { id: string; name: string }[] }) {
  const [state, action] = useActionState(saveProduct, undefined);
  const v = state?.values;
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && !p) ref.current?.reset();
  }, [state, p]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Name"><Input name="name" required maxLength={150} defaultValue={v?.name ?? p?.name} placeholder="Sugar 1kg" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="SKU / code (optional)"><Input name="sku" maxLength={60} defaultValue={v?.sku ?? p?.sku} /></Field>
        <Field label="Unit"><Input name="unit" maxLength={20} defaultValue={v?.unit ?? p?.unit ?? "pcs"} /></Field>
        <Field label="Cost price"><Input name="cost" type="number" min={0} step="0.01" defaultValue={v?.cost ?? (p ? Number(p.cost) : "")} /></Field>
        <Field label="Selling price"><Input name="price" type="number" min={0} step="0.01" defaultValue={v?.price ?? (p ? Number(p.price) : "")} /></Field>
        <Field label="Reorder level"><Input name="reorder" type="number" min={0} step="any" defaultValue={v?.reorder ?? (p ? Number(p.reorder_level) : "")} /></Field>
        {!p && <Field label="Opening stock"><Input name="opening" type="number" min={0} step="any" defaultValue={v?.opening ?? ""} /></Field>}
      </div>
      <Field label="Supplier (optional)">
        <Select name="supplierId" defaultValue={v?.supplierId ?? p?.supplier_id ?? ""}>
          <option value="">None</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
      <FormMessage state={state} />
      <Submit pending="Saving…">{p ? "Save product" : "Add product"}</Submit>
    </form>
  );
}
