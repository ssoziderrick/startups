"use client";
import { useActionState, useRef, useEffect } from "react";
import { addMaintenance } from "@/app/actions";
import { FormMessage, Input, Select } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { MAINTENANCE_CATEGORIES } from "@/lib/plans";

export function MaintenanceForm({ siteId }: { siteId: string }) {
  const [state, action] = useActionState(addMaintenance, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="siteId" value={siteId} />
      <div className="grid grid-cols-2 gap-3">
        <Input type="date" name="performedOn" defaultValue={today} aria-label="Date" required />
        <Select name="category" aria-label="Category" defaultValue="Updates">
          {MAINTENANCE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </div>
      <div className="flex gap-2">
        <Input name="note" placeholder="e.g. Updated WordPress core to 6.9 and 4 plugins" aria-label="What was done" required maxLength={1000} />
        <Submit variant="secondary" pending="Saving…">Log</Submit>
      </div>
      <FormMessage state={state?.error ? state : undefined} />
    </form>
  );
}
