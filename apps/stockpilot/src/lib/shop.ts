import type { Ctx } from "./session";

export const DEFAULT_TZ = "Africa/Kampala";
export const TIMEZONES = [
  "Africa/Kampala", "Africa/Nairobi", "Africa/Dar_es_Salaam", "Africa/Kigali", "Africa/Lagos", "Africa/Accra",
  "Africa/Johannesburg", "Africa/Cairo", "Europe/London", "Europe/Berlin", "America/New_York", "America/Chicago",
  "America/Los_Angeles", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Australia/Sydney", "UTC",
];
export const currencyOf = (ctx: Ctx) => ctx.org.settings?.currency || "UGX";
export const tzOf = (ctx: Ctx) => (TIMEZONES.includes(ctx.org.settings?.timezone ?? "") ? ctx.org.settings!.timezone! : DEFAULT_TZ);
