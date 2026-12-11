import Link from "next/link";
import { Card } from "@startups/ui/ui";
import { ClientForm } from "./form";

export const metadata = { title: "Add client" };

export default function NewClientPage() {
  return (
    <>
      <Link href="/app/clients" className="text-sm text-ink-2 hover:text-ink">← Clients</Link>
      <h1 className="text-2xl font-semibold tracking-tight mt-2 mb-6">Add a client</h1>
      <Card className="p-5 sm:p-6 max-w-xl"><ClientForm /></Card>
    </>
  );
}
