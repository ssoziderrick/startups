"use client";
import { useActionState, useEffect, useRef } from "react";
import { saveExpense } from "@/app/actions";
import { Field, FormMessage, Input, Select } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { EXPENSE_CATEGORIES } from "@/lib/plans";

export function ExpenseForm({ today }: { today: string }) {
  const [state, action] = useActionState(saveExpense, undefined);
  const v = state?.values;
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date"><Input name="spentOn" type="date" defaultValue={v?.spentOn ?? today} required /></Field>
        <Field label="Amount"><Input name="amount" type="number" min={0} step="0.01" defaultValue={v?.amount} required /></Field>
      </div>
      <Field label="Category"><Select name="category" defaultValue={v?.category ?? "Software"}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
      <Field label="Description (optional)"><Input name="description" maxLength={300} defaultValue={v?.description} /></Field>
      <FormMessage state={state} />
      <Submit pending="Saving…">Add expense</Submit>
    </form>
  );
}
