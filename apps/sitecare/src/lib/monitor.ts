import "server-only";
import tls from "node:tls";
import { sendEmail } from "@startups/platform/email";
import { db } from "./db";
import { assertPublicHost, BlockedUrlError } from "./netguard";

const HTTP_TIMEOUT_MS = 15_000;
const CHECK_EVERY_MIN = 5;
const SSL_EVERY_H = 12;
const DOMAIN_EVERY_H = 24;
const FAILURES_BEFORE_DOWN = 2; // avoids alerting on a single blip
const SSL_WARN_DAYS = 14;
const MAX_REDIRECTS = 5;

export type HttpResult = { ok: boolean; status: number | null; ms: number; error: string | null };

/** GET the URL, following redirects manually so every hop passes the SSRF guard. */
export async function checkHttp(rawUrl: string): Promise<HttpResult> {
  const started = performance.now();
  let url = new URL(rawUrl);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicHost(url.hostname);
      const res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
        headers: { "User-Agent": "SiteCareMonitor/1.0 (+uptime check)", Accept: "text/html,*/*" },
        cache: "no-store",
      });
      await res.body?.cancel();
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        url = new URL(location, url);
        if (!["http:", "https:"].includes(url.protocol)) throw new BlockedUrlError("Redirect to a non-web address");
        continue;
      }
      const ms = Math.round(performance.now() - started);
      const ok = res.status < 400;
      return { ok, status: res.status, ms, error: ok ? null : `HTTP ${res.status}` };
    }
    return { ok: false, status: null, ms: Math.round(performance.now() - started), error: "Too many redirects" };
  } catch (err) {
    const e = err as Error & { cause?: { code?: string } };
    const msg =
      e.name === "TimeoutError" ? `No response within ${HTTP_TIMEOUT_MS / 1000}s` : e.cause?.code ?? e.message;
    return { ok: false, status: null, ms: Math.round(performance.now() - started), error: msg };
  }
}

export type SslResult = { expiresAt: Date | null; issuer: string | null; error: string | null };

export async function checkSsl(hostname: string): Promise<SslResult> {
  try {
    await assertPublicHost(hostname);
  } catch (e) {
    return { expiresAt: null, issuer: null, error: (e as Error).message };
  }
  return new Promise((resolve) => {
    const socket = tls.connect({ host: hostname, port: 443, servername: hostname, timeout: 10_000 }, () => {
      const cert = socket.getPeerCertificate();
      const authorized = socket.authorized;
      socket.end();
      if (!cert?.valid_to) return resolve({ expiresAt: null, issuer: null, error: "No certificate presented" });
      const issuer = (cert.issuer?.O ?? cert.issuer?.CN ?? null) as string | null;
      resolve({
        expiresAt: new Date(cert.valid_to),
        issuer,
        error: authorized ? null : `Certificate not trusted: ${socket.authorizationError}`,
      });
    });
    socket.on("timeout", () => {
      socket.destroy();
      resolve({ expiresAt: null, issuer: null, error: "TLS connection timed out" });
    });
    socket.on("error", (err) => resolve({ expiresAt: null, issuer: null, error: err.message }));
  });
}

// Common two-label public suffixes. Not exhaustive: unknown ones fall back to the last two labels.
const TWO_LEVEL = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk", "co.ug", "or.ug", "ac.ug", "go.ug", "co.ke", "or.ke",
  "co.za", "org.za", "com.au", "net.au", "org.au", "co.nz", "com.br", "com.ng", "co.in", "com.mx",
  "co.tz", "com.gh", "co.jp", "com.sg", "com.my", "com.ph",
]);

export function registrableDomain(hostname: string) {
  const parts = hostname.toLowerCase().replace(/\.$/, "").split(".");
  const lastTwo = parts.slice(-2).join(".");
  return TWO_LEVEL.has(lastTwo) ? parts.slice(-3).join(".") : lastTwo;
}

let bootstrap: { at: number; map: Map<string, string> } | null = null;

/** IANA's official list of which RDAP server answers for each TLD, cached for 24h. */
async function rdapServerFor(tld: string): Promise<string | null> {
  if (!bootstrap || Date.now() - bootstrap.at > 86_400_000) {
    const res = await fetch("https://data.iana.org/rdap/dns.json", { signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!res.ok) throw new Error(`IANA RDAP bootstrap ${res.status}`);
    const data = (await res.json()) as { services: [string[], string[]][] };
    const map = new Map<string, string>();
    for (const [tlds, urls] of data.services) for (const t of tlds) map.set(t, urls.find((u) => u.startsWith("https")) ?? urls[0]);
    bootstrap = { at: Date.now(), map };
  }
  return bootstrap.map.get(tld) ?? null;
}

/** Domain expiry via RDAP (the modern WHOIS). Some registries (many ccTLDs, e.g. .ug) don't offer RDAP. */
export async function checkDomain(hostname: string): Promise<{ expiresAt: Date | null; error: string | null }> {
  const domain = registrableDomain(hostname);
  const tld = domain.split(".").pop()!;
  try {
    const server = await rdapServerFor(tld);
    if (!server) return { expiresAt: null, error: `The .${tld} registry does not offer RDAP lookups` };
    const res = await fetch(`${server.replace(/\/?$/, "/")}domain/${encodeURIComponent(domain)}`, {
      signal: AbortSignal.timeout(15_000),
      headers: { Accept: "application/rdap+json", "User-Agent": "SiteCareMonitor/1.0" },
      cache: "no-store",
    });
    if (!res.ok) return { expiresAt: null, error: `Registry lookup failed (${res.status})` };
    const data = (await res.json()) as { events?: { eventAction: string; eventDate: string }[] };
    const exp = data.events?.find((e) => e.eventAction === "expiration");
    return exp ? { expiresAt: new Date(exp.eventDate), error: null } : { expiresAt: null, error: "Registry does not publish an expiry date" };
  } catch (e) {
    return { expiresAt: null, error: (e as Error).message };
  }
}

type DueSite = {
  id: string;
  org_id: string;
  name: string;
  url: string;
  status: string;
  consecutive_failures: number;
  ssl_checked_at: Date | null;
  domain_checked_at: Date | null;
  ssl_alerted_for: Date | null;
};

async function ownerEmails(orgId: string) {
  const d = await db();
  const rows = await d.query<{ email: string }>(
    `SELECT u.email FROM memberships m JOIN users u ON u.id = m.user_id
     WHERE m.org_id = $1 AND m.role IN ('owner','admin')`,
    [orgId],
  );
  return rows.map((r) => r.email);
}

async function notify(orgId: string, subject: string, text: string) {
  const d = await db();
  for (const to of await ownerEmails(orgId)) await sendEmail(d, { orgId, to, subject, text });
}

const hoursSince = (d: Date | null) => (d ? (Date.now() - new Date(d).getTime()) / 3_600_000 : Infinity);

/** Runs every check for one site and records results, incidents and alerts. */
export async function checkSite(site: DueSite, opts: { force?: boolean } = {}) {
  const d = await db();
  const url = new URL(site.url);
  const http = await checkHttp(site.url);
  await d.query(`INSERT INTO checks (site_id, ok, status_code, response_ms, error) VALUES ($1,$2,$3,$4,$5)`, [
    site.id, http.ok, http.status, http.ms, http.error,
  ]);

  const failures = http.ok ? 0 : site.consecutive_failures + 1;
  let status = site.status;
  if (http.ok) status = "up";
  else if (failures >= FAILURES_BEFORE_DOWN) status = "down";
  else if (site.status === "pending") status = "pending";

  await d.query(
    `UPDATE sites SET status=$2, consecutive_failures=$3, last_checked_at=now(), last_response_ms=$4, last_error=$5 WHERE id=$1`,
    [site.id, status, failures, http.ms, http.error],
  );

  if (status === "down" && site.status !== "down") {
    await d.query(`INSERT INTO incidents (org_id, site_id, reason) VALUES ($1,$2,$3)`, [site.org_id, site.id, http.error]);
    await notify(site.org_id, `DOWN: ${site.name}`, `${site.name} (${site.url}) is not responding.\nReason: ${http.error}\nWe'll email you again when it recovers.\n\n- SiteCare`);
  }
  if (status === "up" && site.status === "down") {
    const [inc] = await d.query<{ started_at: Date }>(
      `UPDATE incidents SET resolved_at = now() WHERE site_id=$1 AND resolved_at IS NULL RETURNING started_at`,
      [site.id],
    );
    const mins = inc ? Math.max(1, Math.round((Date.now() - new Date(inc.started_at).getTime()) / 60000)) : null;
    await notify(site.org_id, `RECOVERED: ${site.name}`, `${site.name} (${site.url}) is responding again${mins ? ` after about ${mins} min of downtime` : ""}.\n\n- SiteCare`);
  }

  if (url.protocol === "https:" && (opts.force || hoursSince(site.ssl_checked_at) >= SSL_EVERY_H)) {
    const ssl = await checkSsl(url.hostname);
    await d.query(`UPDATE sites SET ssl_expires_at=$2, ssl_issuer=$3, ssl_error=$4, ssl_checked_at=now() WHERE id=$1`, [
      site.id, ssl.expiresAt, ssl.issuer, ssl.error,
    ]);
    if (ssl.expiresAt) {
      const days = (ssl.expiresAt.getTime() - Date.now()) / 86_400_000;
      const alreadyAlerted = site.ssl_alerted_for && new Date(site.ssl_alerted_for).getTime() === ssl.expiresAt.getTime();
      if (days <= SSL_WARN_DAYS && !alreadyAlerted) {
        await d.query(`UPDATE sites SET ssl_alerted_for=$2 WHERE id=$1`, [site.id, ssl.expiresAt]);
        await notify(site.org_id, `SSL expiring: ${site.name}`, `The SSL certificate for ${url.hostname} expires on ${ssl.expiresAt.toUTCString()} (${Math.floor(days)} days).\n\n- SiteCare`);
      }
    }
  }

  if (opts.force || hoursSince(site.domain_checked_at) >= DOMAIN_EVERY_H) {
    const dom = await checkDomain(url.hostname);
    await d.query(`UPDATE sites SET domain_expires_at=$2, domain_error=$3, domain_checked_at=now() WHERE id=$1`, [
      site.id, dom.expiresAt, dom.error,
    ]);
  }
  return http;
}

const SITE_COLS = `id, org_id, name, url, status, consecutive_failures, ssl_checked_at, domain_checked_at, ssl_alerted_for`;

export async function checkSiteById(siteId: string, orgId: string) {
  const d = await db();
  const [site] = await d.query<DueSite>(`SELECT ${SITE_COLS} FROM sites WHERE id=$1 AND org_id=$2`, [siteId, orgId]);
  if (!site) throw new Error("Site not found");
  return checkSite(site, { force: true });
}

let running = false;

/** Picks up sites that are due and checks them with limited concurrency. */
export async function runDueChecks(limit = 100): Promise<{ checked: number; skipped?: string }> {
  if (running) return { checked: 0, skipped: "previous run still in progress" };
  running = true;
  try {
    const d = await db();
    const due = await d.query<DueSite>(
      `SELECT ${SITE_COLS} FROM sites
       WHERE NOT paused AND (last_checked_at IS NULL OR last_checked_at < now() - ($1 || ' minutes')::interval)
       ORDER BY last_checked_at NULLS FIRST LIMIT $2`,
      [String(CHECK_EVERY_MIN - 0.5), limit],
    );
    const queue = [...due];
    const workers = Array.from({ length: 8 }, async () => {
      for (let s = queue.shift(); s; s = queue.shift()) {
        try {
          await checkSite(s);
        } catch (err) {
          console.error(`[monitor] ${s.id} failed`, err);
        }
      }
    });
    await Promise.all(workers);
    // Retention: keep 120 days of raw checks.
    await d.query(`DELETE FROM checks WHERE checked_at < now() - interval '120 days'`);
    return { checked: due.length };
  } finally {
    running = false;
  }
}
