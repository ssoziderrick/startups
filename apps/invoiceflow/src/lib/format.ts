export function money(amount: number | string, currency: string) {
  const n = Number(amount);
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: ["UGX", "RWF", "TZS"].includes(currency) ? 0 : 2 }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}
export const fmtDate = (d: Date | string) =>
  new Date(typeof d === "string" ? d + (d.length === 10 ? "T00:00:00Z" : "") : d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** Postgres `date` columns arrive as Date at UTC midnight; turn them back into YYYY-MM-DD. */
export const ymd = (d: Date | string) => (typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10));
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
