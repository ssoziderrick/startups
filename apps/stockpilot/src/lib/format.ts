export function money(amount: number | string, currency: string) {
  const n = Number(amount);
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
  } catch {
    return `${currency} ${n.toLocaleString()}`;
  }
}
export const qty = (n: number | string) => Number(n).toLocaleString("en", { maximumFractionDigits: 3 });
export const when = (d: Date, timeZone: string) =>
  new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone });
