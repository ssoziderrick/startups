/**
 * HTTP security headers for every app's next.config. Plain .mjs so next.config.ts can import it.
 * @param {{ frameablePrefix?: string }} [opts] frameablePrefix: a top-level path (e.g. "embed", "f") designed to be shown inside an iframe on other sites.
 */
export function securityHeaders(opts = {}) {
  const prod = process.env.NODE_ENV === "production";
  const csp = (frameAncestors) =>
    [
      "default-src 'self'",
      // Next.js writes small inline scripts and styles, so 'unsafe-inline' is needed without per-request nonces.
      `script-src 'self' 'unsafe-inline'${prod ? "" : " 'unsafe-eval'"}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      `connect-src 'self'${prod ? "" : " ws: wss:"}`,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      `frame-ancestors ${frameAncestors}`,
      ...(prod ? ["upgrade-insecure-requests"] : []),
    ].join("; ");
  const common = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
    ...(prod ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
  ];
  const strict = [...common, { key: "X-Frame-Options", value: "DENY" }, { key: "Content-Security-Policy", value: csp("'none'") }];
  if (!opts.frameablePrefix) return [{ source: "/:path*", headers: strict }];
  const p = opts.frameablePrefix;
  return [
    { source: `/((?!${p}/).*)`, headers: strict },
    { source: `/${p}/:path*`, headers: [...common, { key: "Content-Security-Policy", value: csp("*") }] },
  ];
}
