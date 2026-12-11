"use client";
import { useActionState } from "react";
import { saveAvailability } from "@/app/actions";
import { FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { WEEKDAYS, minToHHMM } from "@/lib/time";

const ORDER = [1, 2, 3, 4, 5, 6, 0];

export function HoursForm({ rows }: { rows: { weekday: number; start_min: number; end_min: number }[] }) {
  const [state, action] = useActionState(saveAvailability, undefined);
  const fresh = rows.length === 0;
  return (
    <form action={action} className="space-y-3">
      {ORDER.map((wd) => {
        const day = rows.filter((r) => r.weekday === wd);
        const open = fresh ? wd >= 1 && wd <= 5 : day.length > 0;
        const a = day[0] ?? (fresh ? { start_min: 540, end_min: 1020 } : undefined);
        const b = day[1];
        return (
          <div key={wd} className="flex flex-wrap items-center gap-3">
            <label className="w-32 flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name={`open_${wd}`} defaultChecked={open} className="size-4 accent-brand" /> {WEEKDAYS[wd]}
            </label>
            <Input name={`from_${wd}_a`} aria-label={`${WEEKDAYS[wd]} opens`} defaultValue={a ? minToHHMM(a.start_min) : ""} placeholder="09:00" className="w-24 num" />
            <span className="text-ink-3">to</span>
            <Input name={`to_${wd}_a`} aria-label={`${WEEKDAYS[wd]} closes`} defaultValue={a ? minToHHMM(a.end_min) : ""} placeholder="17:00" className="w-24 num" />
            <span className="text-ink-3 text-sm">and</span>
            <Input name={`from_${wd}_b`} aria-label={`${WEEKDAYS[wd]} second range opens`} defaultValue={b ? minToHHMM(b.start_min) : ""} placeholder="—" className="w-24 num" />
            <span className="text-ink-3">to</span>
            <Input name={`to_${wd}_b`} aria-label={`${WEEKDAYS[wd]} second range closes`} defaultValue={b ? minToHHMM(b.end_min) : ""} placeholder="—" className="w-24 num" />
          </div>
        );
      })}
      <div className="pt-3 space-y-3">
        <FormMessage state={state} />
        <Submit pending="Saving…">Save opening hours</Submit>
      </div>
    </form>
  );
}
