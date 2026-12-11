/** SiteCare tables. Every row is scoped by org_id; queries must always filter by it. */
export const sitecareSchema = /* sql */ `
CREATE TABLE IF NOT EXISTS clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  contact_name text,
  contact_email text,
  report_token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clients_org_idx ON clients(org_id);

CREATE TABLE IF NOT EXISTS sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_id uuid REFERENCES clients(id) ON DELETE SET NULL,
  name text NOT NULL,
  url text NOT NULL,
  platform text NOT NULL DEFAULT 'other',
  paused boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending',
  consecutive_failures int NOT NULL DEFAULT 0,
  last_checked_at timestamptz,
  last_response_ms int,
  last_error text,
  ssl_expires_at timestamptz,
  ssl_issuer text,
  ssl_error text,
  ssl_checked_at timestamptz,
  ssl_alerted_for timestamptz,
  domain_expires_at timestamptz,
  domain_error text,
  domain_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sites_org_idx ON sites(org_id);
CREATE INDEX IF NOT EXISTS sites_due_idx ON sites(paused, last_checked_at);

CREATE TABLE IF NOT EXISTS checks (
  id bigserial PRIMARY KEY,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  checked_at timestamptz NOT NULL DEFAULT now(),
  ok boolean NOT NULL,
  status_code int,
  response_ms int,
  error text
);
CREATE INDEX IF NOT EXISTS checks_site_time_idx ON checks(site_id, checked_at DESC);

CREATE TABLE IF NOT EXISTS incidents (
  id bigserial PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  reason text
);
CREATE INDEX IF NOT EXISTS incidents_site_idx ON incidents(site_id, started_at DESC);

CREATE TABLE IF NOT EXISTS maintenance_logs (
  id bigserial PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  performed_on date NOT NULL,
  category text NOT NULL,
  note text NOT NULL,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS maintenance_site_idx ON maintenance_logs(site_id, performed_on DESC);
`;

/** Monthly report emails to each client's contact. */
export const sitecareReportEmails = /* sql */ `
ALTER TABLE clients ADD COLUMN IF NOT EXISTS report_emails boolean NOT NULL DEFAULT false;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS last_report_sent_at timestamptz;
`;
