import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Wakes the database. No data is read or returned. */
export async function GET() {
  try {
    await (await db()).query("SELECT 1");
  } catch {
    // Warming is best-effort; the real request will retry.
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
