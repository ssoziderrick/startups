import "server-only";
import { db } from "./db";

export type SiteRow = {
  id: string;
  name: string;
  url: string;
  platform: string;
  paused: boolean;
  status: "pending" | "up" | "down";
  client_id: string | null;
  client_name: string | null;
  last_checked_at: Date | null;
  last_response_ms: number | null;
  last_error: string | null;
  ssl_expires_at: Date | null;
  ssl_issuer: string | null;
  ssl_error: string | null;
  domain_expires_at: Date | null;
  domain_error: string | null;
  uptime_30d: number | null;
  avg_ms_30d: number | null;
  created_at: Date;
};

const SITE_SELECT = `
  SELECT s.id, s.name, s.url, s.platform, s.paused, s.status, s.client_id, c.name AS client_name,
         s.last_checked_at, s.last_response_ms, s.last_error, s.ssl_expires_at, s.ssl_issuer, s.ssl_error,
         s.domain_expires_at, s.domain_error, s.created_at,
         st.uptime_30d, st.avg_ms_30d
  FROM sites s
  LEFT JOIN clients c ON c.id = s.client_id
  LEFT JOIN LATERAL (
    SELECT round(100.0 * avg(CASE WHEN ok THEN 1 ELSE 0 END), 3)::float AS uptime_30d,
           round(avg(response_ms) FILTER (WHERE ok))::int AS avg_ms_30d
    FROM checks WHERE site_id = s.id AND checked_at > now() - interval '30 days'
  ) st ON true`;

export async function listSites(orgId: string) {
  return (await db()).query<SiteRow>(`${SITE_SELECT} WHERE s.org_id = $1 ORDER BY s.status = 'down' DESC, s.name`, [orgId]);
}

export async function getSite(orgId: string, id: string) {
  const [row] = await (await db()).query<SiteRow>(`${SITE_SELECT} WHERE s.org_id = $1 AND s.id = $2`, [orgId, id]);
  return row ?? null;
}

export async function countSites(orgId: string) {
  const [r] = await (await db()).query<{ n: number }>(`SELECT count(*)::int AS n FROM sites WHERE org_id=$1`, [orgId]);
  return r.n;
}

export type CheckRow = { checked_at: Date; ok: boolean; status_code: number | null; response_ms: number | null; error: string | null };

/** Hourly buckets for the response-time chart. */
export async function hourlySeries(siteId: string, hours = 48) {
  return (await db()).query<{ hour: Date; avg_ms: number | null; fails: number; total: number }>(
    `SELECT date_trunc('hour', checked_at) AS hour,
            round(avg(response_ms) FILTER (WHERE ok))::int AS avg_ms,
            count(*) FILTER (WHERE NOT ok)::int AS fails, count(*)::int AS total
     FROM checks WHERE site_id = $1 AND checked_at > now() - ($2 || ' hours')::interval
     GROUP BY 1 ORDER BY 1`,
    [siteId, String(hours)],
  );
}

export async function recentChecks(siteId: string, limit = 15) {
  return (await db()).query<CheckRow>(
    `SELECT checked_at, ok, status_code, response_ms, error FROM checks WHERE site_id=$1 ORDER BY checked_at DESC LIMIT $2`,
    [siteId, limit],
  );
}

export type IncidentRow = { id: number; site_id: string; site_name: string; started_at: Date; resolved_at: Date | null; reason: string | null };

export async function listIncidents(orgId: string, opts: { siteId?: string; limit?: number } = {}) {
  return (await db()).query<IncidentRow>(
    `SELECT i.id, i.site_id, s.name AS site_name, i.started_at, i.resolved_at, i.reason
     FROM incidents i JOIN sites s ON s.id = i.site_id
     WHERE i.org_id = $1 AND ($2::uuid IS NULL OR i.site_id = $2)
     ORDER BY i.started_at DESC LIMIT $3`,
    [orgId, opts.siteId ?? null, opts.limit ?? 20],
  );
}

export type MaintenanceRow = { id: number; site_id: string; site_name: string; performed_on: string; category: string; note: string; author: string | null };

export async function listMaintenance(orgId: string, opts: { siteId?: string; limit?: number } = {}) {
  return (await db()).query<MaintenanceRow>(
    `SELECT m.id, m.site_id, s.name AS site_name, to_char(m.performed_on, 'YYYY-MM-DD') AS performed_on,
            m.category, m.note, u.name AS author
     FROM maintenance_logs m JOIN sites s ON s.id = m.site_id LEFT JOIN users u ON u.id = m.created_by
     WHERE m.org_id = $1 AND ($2::uuid IS NULL OR m.site_id = $2)
     ORDER BY m.performed_on DESC, m.id DESC LIMIT $3`,
    [orgId, opts.siteId ?? null, opts.limit ?? 50],
  );
}

export type ClientRow = { id: string; name: string; contact_name: string | null; contact_email: string | null; report_token: string; site_count: number; down_count: number };

export async function listClients(orgId: string) {
  return (await db()).query<ClientRow>(
    `SELECT c.id, c.name, c.contact_name, c.contact_email, c.report_token,
            count(s.id)::int AS site_count, count(s.id) FILTER (WHERE s.status = 'down')::int AS down_count
     FROM clients c LEFT JOIN sites s ON s.client_id = c.id
     WHERE c.org_id = $1 GROUP BY c.id ORDER BY c.name`,
    [orgId],
  );
}

export async function getClient(orgId: string, id: string) {
  const [c] = await (await db()).query<ClientRow & { report_emails: boolean; last_report_sent_at: Date | null }>(
    `SELECT c.id, c.name, c.contact_name, c.contact_email, c.report_token, c.report_emails, c.last_report_sent_at, 0 AS site_count, 0 AS down_count
     FROM clients c WHERE c.org_id=$1 AND c.id=$2`,
    [orgId, id],
  );
  return c ?? null;
}

export type ReportSite = {
  id: string;
  name: string;
  url: string;
  platform: string;
  uptime: number | null;
  avg_ms: number | null;
  checks: number;
  incidents: number;
  downtime_min: number;
  ssl_expires_at: Date | null;
  domain_expires_at: Date | null;
};

/** Everything needed for one client's monthly report. month = 'YYYY-MM'. */
export async function reportData(token: string, month: string) {
  const d = await db();
  const [client] = await d.query<{ id: string; name: string; org_id: string; org_name: string; settings: Record<string, string> }>(
    `SELECT c.id, c.name, c.org_id, o.name AS org_name, o.settings FROM clients c JOIN organizations o ON o.id = c.org_id
     WHERE c.report_token = $1`,
    [token],
  );
  if (!client) return null;
  const start = `${month}-01`;
  const sites = await d.query<ReportSite>(
    `WITH bounds AS (SELECT $2::date AS a, ($2::date + interval '1 month') AS b)
     SELECT s.id, s.name, s.url, s.platform, s.ssl_expires_at, s.domain_expires_at,
       (SELECT round(100.0 * avg(CASE WHEN ok THEN 1 ELSE 0 END), 3)::float FROM checks, bounds
          WHERE site_id = s.id AND checked_at >= a AND checked_at < b) AS uptime,
       (SELECT round(avg(response_ms) FILTER (WHERE ok))::int FROM checks, bounds
          WHERE site_id = s.id AND checked_at >= a AND checked_at < b) AS avg_ms,
       (SELECT count(*)::int FROM checks, bounds WHERE site_id = s.id AND checked_at >= a AND checked_at < b) AS checks,
       (SELECT count(*)::int FROM incidents, bounds WHERE site_id = s.id AND started_at >= a AND started_at < b) AS incidents,
       (SELECT coalesce(round(sum(extract(epoch FROM (least(coalesce(resolved_at, now()), b) - greatest(started_at, a))) / 60)), 0)::int
          FROM incidents, bounds WHERE site_id = s.id AND started_at < b AND coalesce(resolved_at, now()) > a) AS downtime_min
     FROM sites s WHERE s.client_id = $1 ORDER BY s.name`,
    [client.id, start],
  );
  const maintenance = await d.query<MaintenanceRow>(
    `SELECT m.id, m.site_id, s.name AS site_name, to_char(m.performed_on, 'YYYY-MM-DD') AS performed_on, m.category, m.note, NULL AS author
     FROM maintenance_logs m JOIN sites s ON s.id = m.site_id
     WHERE s.client_id = $1 AND m.performed_on >= $2::date AND m.performed_on < ($2::date + interval '1 month')
     ORDER BY m.performed_on, m.id`,
    [client.id, start],
  );
  const incidents = await d.query<IncidentRow>(
    `SELECT i.id, i.site_id, s.name AS site_name, i.started_at, i.resolved_at, i.reason
     FROM incidents i JOIN sites s ON s.id = i.site_id
     WHERE s.client_id = $1 AND i.started_at >= $2::date AND i.started_at < ($2::date + interval '1 month')
     ORDER BY i.started_at`,
    [client.id, start],
  );
  return { client, sites, maintenance, incidents };
}
