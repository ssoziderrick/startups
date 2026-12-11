import Link from "next/link";
import { ForgotForm } from "@startups/ui/account-forms";
import { forgotAction } from "@/app/account-actions";

export const metadata = { title: "Reset your password" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="text-sm text-ink-2 mt-1.5">Enter your email and we&apos;ll send you a link. <Link href="/login" className="text-brand underline underline-offset-2">Back to log in</Link></p>
      <ForgotForm action={forgotAction} />
    </>
  );
}
