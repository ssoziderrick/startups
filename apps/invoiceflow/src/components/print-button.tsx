"use client";
export function PrintButton({ className = "" }: { className?: string }) {
  return <button type="button" onClick={() => window.print()} className={`print:hidden rounded-md border border-line-2 bg-card px-4 h-10 text-sm font-medium hover:bg-paper ${className}`}>Print or save as PDF</button>;
}
