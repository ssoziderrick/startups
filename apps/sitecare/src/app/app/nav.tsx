"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/app", "Sites"],
  ["/app/clients", "Clients & reports"],
  ["/app/incidents", "Incidents"],
  ["/app/team", "Team"],
  ["/app/settings", "Settings"],
] as const;

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="hidden md:flex md:flex-col gap-0.5 px-3 md:w-full">
      {LINKS.map(([href, label]) => {
        const active = href === "/app" ? path === "/app" || path.startsWith("/app/sites") : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-2 text-sm ${active ? "bg-paper text-ink font-medium" : "text-ink-2 hover:text-ink hover:bg-paper"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Horizontal nav for small screens. */
export function MobileNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="md:hidden -mx-4 px-4 mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {LINKS.map(([href, label]) => {
        const active = href === "/app" ? path === "/app" || path.startsWith("/app/sites") : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`shrink-0 px-3 py-2.5 text-sm border-b-2 ${active ? "border-ink text-ink font-medium" : "border-transparent text-ink-2"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
