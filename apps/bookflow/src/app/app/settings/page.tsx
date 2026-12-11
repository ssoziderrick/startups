import { requireCtx } from "@/lib/session";
import { ensurePage } from "@/lib/booking";
import { Card } from "@startups/ui/ui";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const ctx = await requireCtx();
  const page = await ensurePage(ctx.org.id, ctx.org.name);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">Your booking page, time zone and deposit instructions.</p>
      <Card className="p-5 max-w-3xl"><SettingsForm page={page} /></Card>
    </>
  );
}
