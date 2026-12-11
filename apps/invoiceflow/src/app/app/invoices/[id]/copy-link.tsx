"use client";
import { useState } from "react";
export function CopyLink({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input readOnly value={value} aria-label="Client link" className="flex-1 min-w-0 h-9 rounded-md border border-line-2 px-2 text-xs num bg-paper" onFocus={(e) => e.target.select()} />
      <button type="button" className="text-sm rounded-md border border-line-2 px-3 hover:bg-paper" onClick={() => navigator.clipboard.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>{copied ? "Copied" : "Copy"}</button>
    </div>
  );
}
