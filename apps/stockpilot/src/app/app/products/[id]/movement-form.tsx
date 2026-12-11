"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { recordMovement } from "@/app/actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

const KINDS = [
  ["in", "Receive stock", "Quantity received"],
  ["out", "Remove (damaged, used, lost)", "Quantity removed"],
  ["adjust", "Stock count", "Counted quantity"],
] as const;

export function MovementForm({ productId, unit }: { productId: string; unit: string }) {
  const [state, action] = useActionState(recordMovement, undefined);
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("in");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type of change">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={`text-sm rounded-md border px-3 py-1.5 ${kind === k ? "bg-ink text-white border-ink" : "border-line"}`}>{label}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`${KINDS.find((k) => k[0] === kind)![2]} (${unit})`}><Input name="qty" type="number" min={0} step="any" required /></Field>
        {kind === "in" && <Field label="Cost per unit (optional)"><Input name="unitCost" type="number" min={0} step="0.01" /></Field>}
      </div>
      <Field label="Note (optional)"><Input name="note" maxLength={300} placeholder={kind === "in" ? "Invoice number, supplier…" : ""} /></Field>
      <FormMessage state={state} />
      <Submit pending="Saving…">Save</Submit>
    </form>
  );
}
