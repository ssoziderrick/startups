"use client";
import { useActionState } from "react";
import { createSite, updateSite } from "@/app/actions";
import { Field, FormMessage, Input, Select } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";
import { PLATFORMS } from "@/lib/plans";

type Site = { id: string; name: string; url: string; platform: string; client_id: string | null };

export function SiteForm({ site, clients }: { site?: Site; clients: { id: string; name: string }[] }) {
  const [state, action] = useActionState(site ? updateSite : createSite, undefined);
  const v = (k: string, fallback?: string | null) => state?.values?.[k] ?? fallback ?? undefined;
  return (
    <form action={action} className="space-y-4">
      {site && <input type="hidden" name="id" value={site.id} />}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Site name"><Input name="name" defaultValue={v("name", site?.name)} placeholder="Acme Bakery" required maxLength={80} /></Field>
        <Field label="Website address" hint="The page we'll check, usually the homepage.">
          <Input name="url" defaultValue={v("url", site?.url)} placeholder="https://acmebakery.com" required inputMode="url" />
        </Field>
        <Field label="Platform">
          <Select name="platform" defaultValue={v("platform", site?.platform ?? "wordpress")}>
            {PLATFORMS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </Select>
        </Field>
        <Field label="Client" hint={clients.length === 0 ? "Add clients on the Clients page to group sites into reports." : undefined}>
          <Select name="clientId" defaultValue={v("clientId", site?.client_id ?? "")}>
            <option value="">No client</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
      </div>
      <FormMessage state={state} />
      <Submit pending={site ? "Saving…" : "Adding and running first check…"}>{site ? "Save changes" : "Add site"}</Submit>
    </form>
  );
}
