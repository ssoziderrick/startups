import "server-only";
import { headers } from "next/headers";

/**
 * Base URL for links in emails. In production APP_URL is required: building links from the
 * Host header would let an attacker point password-reset links at their own domain.
 */
export async function appOrigin(): Promise<string> {
  const fixed = process.env.APP_URL?.replace(/\/+$/, "");
  if (fixed) return fixed;
  if (process.env.NODE_ENV === "production") throw new Error("APP_URL must be set in production.");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost"}`;
}
