import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { listClients } from "@/lib/data";
import { ButtonLink, Card, Empty } from "@startups/ui/ui";

export const metadata = { title: "Clients & reports" };

export default async function ClientsPage() {
  const ctx = await requireCtx();
  const clients = await listClients(ctx.org.id);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clients & reports</h1>
          <p className="text-sm text-ink-2 mt-1">Each client gets a private, branded monthly report covering their sites.</p>
        </div>
        <ButtonLink href="/app/clients/new">Add client</ButtonLink>
      </div>
      <Card>
        {clients.length === 0 ? (
          <Empty title="No clients yet" body="Add a client, assign their sites, and share a report link that updates every month." action={<ButtonLink href="/app/clients/new">Add client</ButtonLink>} />
        ) : (
          <ul className="divide-y divide-line">
            {clients.map((c) => (
              <li key={c.id}>
                <Link href={`/app/clients/${c.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-paper/60">
                  <div className="min-w-0">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-ink-3 mt-0.5">{c.contact_email ?? "No contact email"}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p>{c.site_count} {c.site_count === 1 ? "site" : "sites"}</p>
                    {c.down_count > 0 && <p className="text-xs text-down">{c.down_count} down</p>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
