import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { listClients } from "@/lib/data";
import { Card } from "@startups/ui/ui";
import { SiteForm } from "../site-form";

export const metadata = { title: "Add site" };

export default async function NewSitePage() {
  const ctx = await requireCtx();
  const clients = await listClients(ctx.org.id);
  return (
    <>
      <Link href="/app" className="text-sm text-ink-2 hover:text-ink">← Sites</Link>
      <h1 className="text-2xl font-semibold tracking-tight mt-2 mb-6">Add a site</h1>
      <Card className="p-5 sm:p-6 max-w-3xl"><SiteForm clients={clients} /></Card>
    </>
  );
}
