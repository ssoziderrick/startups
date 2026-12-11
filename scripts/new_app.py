"""Scaffold a product app on the shared platform.

usage: python scripts/new_app.py <id> "<Name>" <brand> <brand-ink> <brand-soft> "<icon svg path>" <port> "<tagline>" "<pitch>" "<b1|b2|b3>" "<nav: href=Label;...>"
Copies tooling config from apps/sitecare and writes the shared shell (auth pages, app layout, session, db).
Product-specific files (schema, pages, actions, landing page) are written by hand afterwards.
"""
import json, os, shutil, sys

(_, app_id, name, brand, brand_ink, brand_soft, icon, port, tagline, pitch, bullets, nav) = sys.argv
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src_app = os.path.join(root, "apps", "sitecare")
dst = os.path.join(root, "apps", app_id)
if os.path.exists(os.path.join(dst, "package.json")):
    sys.exit(f"{dst} already exists")

def w(rel, text):
    p = os.path.join(dst, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(text.lstrip("\n"))

for f in ["next.config.ts", "tsconfig.json", "eslint.config.mjs", ".gitignore", "AGENTS.md"]:
    os.makedirs(dst, exist_ok=True)
    shutil.copy(os.path.join(src_app, f), os.path.join(dst, f))

pkg = json.load(open(os.path.join(src_app, "package.json"), encoding="utf-8"))
pkg["name"] = app_id
pkg["scripts"]["dev"] = f"next dev --port {port}"
pkg["scripts"]["start"] = f"next start --port {port}"
pkg["dependencies"]["zod"] = "^4.0.0"
w("package.json", json.dumps(pkg, indent=2) + "\n")

shutil.copy(os.path.join(src_app, ".env.example"), os.path.join(dst, ".env.example"))
b1, b2, b3 = bullets.split("|")
links = [tuple(x.split("=", 1)) for x in nav.split(";")]

w("src/lib/brand.ts", f'''
export const NAME = {json.dumps(name)};
export const ICON = {json.dumps(icon)};
export const TAGLINE = {json.dumps(tagline)};
''')

w("src/app/globals.css", f'''
@import "tailwindcss";
@import "../../../../packages/ui/src/theme.css";
@source "../../../../packages/ui/src";

@theme inline {{
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}}

@theme {{
  --color-brand: {brand};
  --color-brand-ink: {brand_ink};
  --color-brand-soft: {brand_soft};
}}
''')

w("src/app/layout.tsx", f'''
import type {{ Metadata }} from "next";
import {{ Geist, Geist_Mono }} from "next/font/google";
import "./globals.css";

const geistSans = Geist({{ variable: "--font-geist-sans", subsets: ["latin"] }});
const geistMono = Geist_Mono({{ variable: "--font-geist-mono", subsets: ["latin"] }});

export const metadata: Metadata = {{
  title: {{ default: {json.dumps(name + ": " + tagline)}, template: "%s · {name}" }},
  description: {json.dumps(pitch)},
}};

export default function RootLayout({{ children }}: {{ children: React.ReactNode }}) {{
  return (
    <html lang="en" className={{`${{geistSans.variable}} ${{geistMono.variable}} h-full antialiased`}}>
      <body className="min-h-full flex flex-col">{{children}}</body>
    </html>
  );
}}
''')

w("src/lib/session.ts", f'''
import "server-only";
import {{ createSessionKit, isAdmin, type Ctx as BaseCtx }} from "@startups/platform/next-session";
import {{ db }} from "./db";

export const PRODUCT = "{app_id}";
export type OrgSettings = Record<string, string | undefined>;
export type Ctx = BaseCtx<OrgSettings>;

export const {{ startSession, endSession, getCtx, requireCtx }} = createSessionKit<OrgSettings>(PRODUCT, db);
export {{ isAdmin }};
''')

w("src/lib/db.ts", f'''
import "server-only";
import {{ getDb }} from "@startups/platform/db";
import {{ coreMigrations }} from "@startups/platform/schema";
import {{ productSchema }} from "./schema";

export const db = () => getDb([...coreMigrations, {{ id: "{app_id}-001", sql: productSchema }}]);
''')

w("src/app/auth-actions.ts", '''
"use server";

import { redirect } from "next/navigation";
import { loginWithForm, signupWithForm } from "@startups/platform/accounts";
import { db } from "@/lib/db";
import { endSession, PRODUCT, startSession } from "@/lib/session";

export type AuthState = { error?: string; values?: Record<string, string> } | undefined;

export async function signup(_: AuthState, fd: FormData): Promise<AuthState> {
  const r = await signupWithForm(await db(), PRODUCT, fd);
  if ("error" in r) return r;
  await startSession(r.userId);
  redirect("/app");
}

export async function login(_: AuthState, fd: FormData): Promise<AuthState> {
  const r = await loginWithForm(await db(), PRODUCT, fd);
  if ("error" in r) return r;
  await startSession(r.userId);
  redirect("/app");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
''')

w("src/app/(auth)/layout.tsx", f'''
import Link from "next/link";
import {{ Logo }} from "@startups/ui/ui";
import {{ ICON, NAME }} from "@/lib/brand";

export default function AuthLayout({{ children }}: {{ children: React.ReactNode }}) {{
  return (
    <div className="flex-1 grid lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" aria-label={{`${{NAME}} home`}}><Logo name={{NAME}} icon={{ICON}} /></Link>
        <div className="flex-1 flex items-center">
          <div className="w-full max-w-sm mx-auto py-10">{{children}}</div>
        </div>
      </div>
      <aside className="hidden lg:flex flex-col justify-end bg-ink text-white p-12">
        <p className="text-2xl leading-snug font-medium max-w-md">{{{json.dumps(pitch)}}}</p>
        <ul className="mt-8 space-y-2 text-sm text-white/70">
          <li>{b1}</li>
          <li>{b2}</li>
          <li>{b3}</li>
        </ul>
      </aside>
    </div>
  );
}}
''')

w("src/app/(auth)/login/page.tsx", f'''
import Link from "next/link";
import {{ redirect }} from "next/navigation";
import {{ getCtx }} from "@/lib/session";
import {{ LoginForm }} from "./form";

export const metadata = {{ title: "Log in" }};

export default async function LoginPage() {{
  if (await getCtx()) redirect("/app");
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
      <p className="text-sm text-ink-2 mt-1.5">
        New to {name}? <Link href="/signup" className="text-brand underline underline-offset-2">Start a free trial</Link>
      </p>
      <LoginForm />
    </>
  );
}}
''')

w("src/app/(auth)/login/form.tsx", '''
"use client";
import { useActionState } from "react";
import { login } from "@/app/auth-actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function LoginForm() {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="mt-8 space-y-4">
      <Field label="Email"><Input name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} required /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      <FormMessage state={state} />
      <Submit className="w-full" pending="Logging in…">Log in</Submit>
    </form>
  );
}
''')

w("src/app/(auth)/signup/page.tsx", '''
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/session";
import { SignupForm } from "./form";

export const metadata = { title: "Start your free trial" };

export default async function SignupPage() {
  if (await getCtx()) redirect("/app");
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Start your 14-day trial</h1>
      <p className="text-sm text-ink-2 mt-1.5">
        No card required. Already have an account? <Link href="/login" className="text-brand underline underline-offset-2">Log in</Link>
      </p>
      <SignupForm />
    </>
  );
}
''')

w("src/app/(auth)/signup/form.tsx", '''
"use client";
import { useActionState } from "react";
import { signup } from "@/app/auth-actions";
import { Field, FormMessage, Input } from "@startups/ui/ui";
import { Submit } from "@startups/ui/submit";

export function SignupForm() {
  const [state, action] = useActionState(signup, undefined);
  const v = state?.values;
  return (
    <form action={action} className="mt-8 space-y-4">
      <Field label="Your name"><Input name="name" autoComplete="name" defaultValue={v?.name} required /></Field>
      <Field label="Business name"><Input name="org" autoComplete="organization" defaultValue={v?.org} required /></Field>
      <Field label="Work email"><Input name="email" type="email" autoComplete="email" defaultValue={v?.email} required /></Field>
      <Field label="Password" hint="At least 10 characters.">
        <Input name="password" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <FormMessage state={state} />
      <Submit className="w-full" pending="Creating account…">Create account</Submit>
    </form>
  );
}
''')

links_ts = ",\n  ".join(f'["{h}", "{l}"]' for h, l in links)
w("src/app/app/nav.tsx", f'''
"use client";
import Link from "next/link";
import {{ usePathname }} from "next/navigation";

const LINKS = [
  {links_ts},
] as const;

const isActive = (path: string, href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

export function NavLinks() {{
  const path = usePathname();
  return (
    <nav aria-label="Main" className="hidden md:flex md:flex-col gap-0.5 px-3 md:w-full">
      {{LINKS.map(([href, label]) => (
        <Link
          key={{href}}
          href={{href}}
          aria-current={{isActive(path, href) ? "page" : undefined}}
          className={{`rounded-md px-3 py-2 text-sm ${{isActive(path, href) ? "bg-paper text-ink font-medium" : "text-ink-2 hover:text-ink hover:bg-paper"}}`}}
        >
          {{label}}
        </Link>
      ))}}
    </nav>
  );
}}

export function MobileNav() {{
  const path = usePathname();
  return (
    <nav aria-label="Main" className="md:hidden -mx-4 px-4 mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {{LINKS.map(([href, label]) => (
        <Link key={{href}} href={{href}} className={{`shrink-0 px-3 py-2.5 text-sm border-b-2 ${{isActive(path, href) ? "border-ink text-ink font-medium" : "border-transparent text-ink-2"}}`}}>
          {{label}}
        </Link>
      ))}}
    </nav>
  );
}}
''')

w("src/app/app/layout.tsx", '''
import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { logout } from "@/app/auth-actions";
import { Logo } from "@startups/ui/ui";
import { ICON, NAME } from "@/lib/brand";
import { MobileNav, NavLinks } from "./nav";

function trialDaysLeft(d: Date) {
  return Math.ceil((new Date(d).getTime() - Date.now()) / 86_400_000);
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireCtx();
  const trialDays = ctx.org.plan === "trial" ? trialDaysLeft(ctx.org.trial_ends_at) : null;
  return (
    <div className="flex-1 flex flex-col md:flex-row">
      <aside className="md:w-60 md:shrink-0 md:border-r border-b md:border-b-0 border-line bg-card md:sticky md:top-0 md:h-screen flex md:flex-col">
        <div className="flex items-center justify-between w-full md:block px-4 md:px-5 py-3 md:py-5">
          <Link href="/app"><Logo name={NAME} icon={ICON} /></Link>
          <p className="hidden md:block text-xs text-ink-3 mt-1 truncate">{ctx.org.name}</p>
          <form action={logout} className="md:hidden"><button className="text-sm text-ink-2 hover:text-ink">Log out</button></form>
        </div>
        <NavLinks />
        <div className="hidden md:block mt-auto p-4 border-t border-line text-xs">
          {trialDays != null && (
            <p className="mb-3 rounded-md bg-brand-soft text-brand-ink px-3 py-2">
              {trialDays >= 0 ? `Trial: ${trialDays} days left` : "Trial ended"}
            </p>
          )}
          <p className="font-medium text-ink truncate">{ctx.user.name}</p>
          <p className="text-ink-3 truncate">{ctx.user.email}</p>
          <form action={logout} className="mt-2"><button className="text-ink-2 hover:text-ink underline underline-offset-2">Log out</button></form>
        </div>
      </aside>
      <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto"><MobileNav />{children}</div>
      </main>
    </div>
  );
}
''')
print("created", dst)

# Password reset, team invites and workspace switching.
import subprocess
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), "add_accounts.py"), app_id, name], check=True)
