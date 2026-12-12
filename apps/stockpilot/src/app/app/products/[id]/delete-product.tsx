"use client";
import { useActionState } from "react";
import { deleteProduct } from "@/app/actions";
import { FormMessage } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function DeleteProduct({ id, name }: { id: string; name: string }) {
  const [state, action] = useActionState(deleteProduct, undefined);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(`Delete "${name}" and its stock history permanently? This cannot be undone.`)) e.preventDefault();
      }}
      className="mt-4 space-y-2"
    >
      <input type="hidden" name="id" value={id} />
      <FormMessage state={state} />
      <Submit variant="danger" pending="Deleting…">Delete product permanently</Submit>
    </form>
  );
}
