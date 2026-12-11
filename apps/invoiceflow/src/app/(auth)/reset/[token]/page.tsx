import Link from "next/link";
import { resetTokenValid } from "@startups/platform/recovery";
import { ResetForm } from "@startups/ui/account-forms";
import { db } from "@/lib/db";
import { resetAction } from "@/app/account-actions";

export const metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ok = await resetTokenValid(await db(), token);
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      {ok ? (
        <>
          <p className="text-sm text-ink-2 mt-1.5">You&apos;ll be signed out on every other device.</p>
          <ResetForm action={resetAction} token={token} />
        </>
      ) : (
        <p className="text-sm text-ink-2 mt-3">This link is invalid, already used or expired. <Link href="/forgot" className="text-brand underline underline-offset-2">Request a new one</Link>.</p>
      )}
    </>
  );
}
