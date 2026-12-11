import { requireCtx, can } from "@/lib/session";
import { Card, CardHeader } from "@startups/ui/ui";
import { SettingsForm } from "./form";
import { emailConfigured } from "@startups/platform/email";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const ctx = await requireCtx();
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight mb-6">Settings</h1>
      <Card className="max-w-2xl mb-6">
        <CardHeader title="Agency branding" sub="Used on the client reports you share." />
        <div className="p-5">
          <SettingsForm
            disabled={!can(ctx, "manage_org")}
            values={{
              name: ctx.org.name,
              brandColor: ctx.org.settings.brandColor ?? "#0f6b4f",
              agencyWebsite: ctx.org.settings.agencyWebsite ?? "",
              reportFooter: ctx.org.settings.reportFooter ?? "",
            }}
          />
        </div>
      </Card>
      <Card className="max-w-2xl">
        <CardHeader title="Alert emails" />
        <div className="p-5 text-sm text-ink-2">
          {emailConfigured() ? (
            <p>Alerts are sent to owners and admins ({ctx.user.email}).</p>
          ) : (
            <p className="text-warn">
              Email delivery is not configured on this server (RESEND_API_KEY and EMAIL_FROM are missing). Alerts are recorded but not sent.
            </p>
          )}
        </div>
      </Card>
    </>
  );
}
