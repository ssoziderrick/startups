"use client";
import { useFormStatus } from "react-dom";
import { Button } from "./ui";
import type { ComponentProps } from "react";

export function Submit({ children, pending: pendingText, ...props }: ComponentProps<typeof Button> & { pending?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" {...props} disabled={pending || props.disabled} aria-busy={pending}>
      {pending ? pendingText ?? "Working…" : children}
    </Button>
  );
}
