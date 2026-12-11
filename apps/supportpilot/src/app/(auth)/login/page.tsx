import Link from "next/link";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/session";
import { LoginForm } from "./form";

export const metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await getCtx()) redirect("/app");
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
      <p className="text-sm text-ink-2 mt-1.5">
        New to SupportPilot? <Link href="/signup" className="text-brand underline underline-offset-2">Create an account</Link>
      </p>
      <LoginForm />
      <p className="mt-4 text-sm"><Link href="/forgot" className="text-ink-2 underline underline-offset-2 hover:text-ink">Forgot your password?</Link></p>
    </>
  );
}
