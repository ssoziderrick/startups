import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { logout } from "@/app/actions";
import { Logo } from "@startups/ui/ui";
import { MobileNav, NavLinks } from "./nav";

const ICON = "M5 13h3l2-5 3 9 2-4h4";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireCtx();
  return (
    <div className="flex-1 flex flex-col md:flex-row">
      <aside className="md:w-60 md:shrink-0 md:border-r border-b md:border-b-0 border-line bg-card md:min-h-screen md:sticky md:top-0 md:h-screen flex md:flex-col">
        <div className="flex items-center justify-between w-full md:block px-4 md:px-5 py-3 md:py-5">
          <Link href="/app"><Logo name="SiteCare" icon={ICON} /></Link>
          <p className="hidden md:block text-xs text-ink-3 mt-1 truncate">{ctx.org.name}</p>
          <form action={logout} className="md:hidden">
            <button className="text-sm text-ink-2 hover:text-ink">Log out</button>
          </form>
        </div>
        <NavLinks />
        <div className="hidden md:block mt-auto p-4 border-t border-line text-xs">
          <p className="font-medium text-ink truncate">{ctx.user.name}</p>
          <p className="text-ink-3 truncate">{ctx.user.email}</p>
          <form action={logout} className="mt-2">
            <button className="text-ink-2 hover:text-ink underline underline-offset-2">Log out</button>
          </form>
        </div>
      </aside>
      <main id="main" className="flex-1 min-w-0 px-4 sm:px-8 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto"><MobileNav />{children}</div>
      </main>
    </div>
  );
}
