import Link from "next/link";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/session";
import { SignupForm } from "./form";

export const metadata = { title: "Create your account" };

export default async function SignupPage() {
  if (await getCtx()) redirect("/app");
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="text-sm text-ink-2 mt-1.5">
        Free to use. Already have an account? <Link href="/login" className="text-brand underline underline-offset-2">Log in</Link>
      </p>
      <SignupForm />
    </>
  );
}
