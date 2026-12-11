"use client";
import { useActionState, useEffect, useRef } from "react";
import { addTask } from "@/app/actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function TaskForm({ today }: { today: string }) {
  const [state, action] = useActionState(addTask, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <Field label="Task"><Input name="title" required maxLength={200} /></Field>
      <Field label="Due (optional)"><Input name="dueDate" type="date" min={today} /></Field>
      <FormMessage state={state} />
      <Submit pending="Adding…">Add task</Submit>
    </form>
  );
}
