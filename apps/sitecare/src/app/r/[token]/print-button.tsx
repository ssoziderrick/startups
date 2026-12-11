"use client";
export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="h-9 px-4 rounded-md border border-line-2 text-sm hover:bg-paper">
      Save as PDF / Print
    </button>
  );
}
