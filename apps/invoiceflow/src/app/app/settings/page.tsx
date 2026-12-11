import { requireCtx } from "@/lib/session";
import { ensureSettings } from "@/lib/invoices";
import { Card } from "@startups/ui/ui";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const ctx = await requireCtx();
  const s = await ensureSettings(ctx.org.id, ctx.org.name);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="text-sm text-ink-2 mt-1 mb-6">Shown on every invoice.</p>
      <Card className="p-5 max-w-3xl"><SettingsForm s={s} /></Card>
    </>
  );
}
