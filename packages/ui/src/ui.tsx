import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" }) {
  return <button className={cx(btn(variant, size), className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: "primary" | "secondary" | "ghost"; size?: "sm" | "md" }) {
  return <Link className={cx(btn(variant, size), className)} {...props} />;
}

function btn(variant: string, size: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
    size === "sm" ? "h-8 px-3 text-[13px]" : "h-10 px-4 text-sm",
    variant === "primary" && "bg-ink text-white hover:bg-black",
    variant === "secondary" && "bg-card text-ink border border-line-2 hover:bg-paper",
    variant === "ghost" && "text-ink-2 hover:text-ink hover:bg-black/5",
    variant === "danger" && "bg-card text-down border border-line-2 hover:bg-down-soft",
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium text-ink mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink-3 mt-1.5">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full h-10 rounded-md border border-line-2 bg-card px-3 text-sm text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10";

export const Input = (p: ComponentProps<"input">) => <input {...p} className={cx(inputCls, p.className)} />;
export const Select = (p: ComponentProps<"select">) => <select {...p} className={cx(inputCls, "pr-8", p.className)} />;
export const Textarea = (p: ComponentProps<"textarea">) => (
  <textarea {...p} className={cx(inputCls, "h-auto py-2 min-h-20", p.className)} />
);

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx("rounded-lg border border-line bg-card", className)}>{children}</section>;
}

export function CardHeader({ title, action, sub }: { title: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-line">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        {sub && <p className="text-xs text-ink-3 mt-0.5">{sub}</p>}
      </div>
      {action}
    </header>
  );
}

export function StatusDot({ status, paused }: { status: string; paused?: boolean }) {
  const color = paused ? "bg-ink-3" : status === "up" ? "bg-up" : status === "down" ? "bg-down" : "bg-warn";
  return (
    <span className="relative inline-flex h-2.5 w-2.5 shrink-0">
      {status === "down" && !paused && <span className="absolute inset-0 rounded-full bg-down/40 animate-ping" />}
      <span className={cx("relative inline-flex h-2.5 w-2.5 rounded-full", color)} />
    </span>
  );
}

export function StatusLabel({ status, paused }: { status: string; paused?: boolean }) {
  const label = paused ? "Paused" : status === "up" ? "Up" : status === "down" ? "Down" : "Checking";
  const cls = paused
    ? "bg-black/5 text-ink-2"
    : status === "up"
      ? "bg-up-soft text-up"
      : status === "down"
        ? "bg-down-soft text-down"
        : "bg-warn-soft text-warn";
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium", cls)}>
      <StatusDot status={status} paused={paused} />
      {label}
    </span>
  );
}

/** Colour-codes a "days remaining" value for SSL and domain expiry. */
export function DaysBadge({ days, error }: { days: number | null; error?: string | null }) {
  if (days == null)
    return (
      <span className="text-xs text-ink-3" title={error ?? undefined}>
        {error ? "Unavailable" : "-"}
      </span>
    );
  const cls = days < 0 ? "text-down font-semibold" : days <= 14 ? "text-down" : days <= 30 ? "text-warn" : "text-ink-2";
  return <span className={cx("num text-[13px]", cls)}>{days < 0 ? "Expired" : `${days}d`}</span>;
}

export function FormMessage({ state }: { state?: { error?: string; ok?: string } }) {
  if (!state) return null;
  if (state.error)
    return (
      <p role="alert" className="text-sm text-down bg-down-soft rounded-md px-3 py-2">
        {state.error}
      </p>
    );
  if (state.ok) return <p role="status" className="text-sm text-up">{state.ok}</p>;
  return null;
}

export function Empty({ title, body, action }: { title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm text-ink-2 mt-1.5 max-w-md mx-auto">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Product wordmark. `icon` is an SVG path drawn in white on the brand-coloured tile. */
export function Logo({ name, icon, className }: { name: string; icon: string; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="text-brand">
        <rect width="24" height="24" rx="6" fill="currentColor" />
        <path d={icon} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {name}
    </span>
  );
}
