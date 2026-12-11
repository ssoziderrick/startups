"use client";
import { useState } from "react";
import { Button, Input } from "@startups/ui/ui";

export function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <Input readOnly value={value} aria-label="Report link" onFocus={(e) => e.currentTarget.select()} className="num text-xs" />
      <Button type="button" variant="secondary" onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
