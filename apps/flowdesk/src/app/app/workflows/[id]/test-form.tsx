"use client";
import { useActionState } from "react";
import { testRun } from "@/app/actions";
import { FormMessage, Textarea } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function TestForm({ id, sample }: { id: string; sample: string }) {
  const [state, action] = useActionState(testRun, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Textarea name="sample" rows={5} aria-label="Sample data" className="num text-xs" defaultValue={state?.values?.sample ?? sample} />
      <FormMessage state={state} />
      <Submit size="sm" variant="secondary" pending="Running…">Run test</Submit>
    </form>
  );
}
