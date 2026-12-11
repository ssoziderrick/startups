import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { workflowByToken } from "@/lib/engine";
import { db } from "@/lib/db";
import { PublicForm } from "./public-form";

export const metadata: Metadata = { title: "Form", robots: { index: false } };

export default async function FormPage({ params }: PageProps<"/f/[token]">) {
  const { token } = await params;
  const wf = await workflowByToken(token);
  if (!wf || wf.trigger !== "form") notFound();
  const [org] = await (await db()).query<{ name: string }>(`SELECT name FROM organizations WHERE id=$1`, [wf.org_id]);
  return (
    <main id="main" className="flex-1 w-full max-w-lg mx-auto px-4 py-12">
      <div className="rounded-xl border border-line bg-card p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight mb-6">{wf.name}</h1>
        {wf.active ? <PublicForm token={token} fields={wf.fields} business={org?.name ?? "the owner of this form"} /> : <p className="text-sm text-ink-2">This form isn&apos;t accepting submissions right now.</p>}
      </div>
    </main>
  );
}
