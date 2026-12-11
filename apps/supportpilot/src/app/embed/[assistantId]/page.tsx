import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { Chat } from "./chat";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

export default async function EmbedPage({ params }: PageProps<"/embed/[assistantId]">) {
  const { assistantId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(assistantId)) notFound();
  const [a] = await (await db()).query<{ id: string; name: string; business_name: string; welcome_message: string; brand_color: string }>(
    `SELECT id, name, business_name, welcome_message, brand_color FROM assistants WHERE id=$1`,
    [assistantId],
  );
  if (!a) notFound();
  const color = /^#[0-9a-fA-F]{6}$/.test(a.brand_color) ? a.brand_color : "#3d4fd6";
  return <Chat assistantId={a.id} name={a.name} business={a.business_name} welcome={a.welcome_message} color={color} />;
}
