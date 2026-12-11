"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/app", "Overview"],
  ["/app/products", "Products"],
  ["/app/sales", "Sales"],
  ["/app/movements", "Stock movements"],
  ["/app/suppliers", "Suppliers"],
  ["/app/reports", "Reports"],
  ["/app/team", "Team"],
] as const;

const isActive = (path: string, href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="hidden md:flex md:flex-col gap-0.5 px-3 md:w-full">
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(path, href) ? "page" : undefined}
          className={`rounded-md px-3 py-2 text-sm ${isActive(path, href) ? "bg-paper text-ink font-medium" : "text-ink-2 hover:text-ink hover:bg-paper"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="md:hidden -mx-4 px-4 mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className={`shrink-0 px-3 py-2.5 text-sm border-b-2 ${isActive(path, href) ? "border-ink text-ink font-medium" : "border-transparent text-ink-2"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
