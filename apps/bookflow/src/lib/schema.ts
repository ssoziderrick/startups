/** BookFlow tables. Every row carries org_id; every query filters by it. */
export const productSchema = /* sql */ `
CREATE TABLE IF NOT EXISTS booking_pages (
  org_id uuid PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  business_name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Africa/Kampala',
  currency text NOT NULL DEFAULT 'USD',
  intro text NOT NULL DEFAULT '',
  deposit_instructions text NOT NULL DEFAULT '',
  auto_confirm boolean NOT NULL DEFAULT false,
  notice_hours int NOT NULL DEFAULT 2,
  buffer_min int NOT NULL DEFAULT 0,
  horizon_days int NOT NULL DEFAULT 30
);

CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  duration_min int NOT NULL CHECK (duration_min BETWEEN 5 AND 600),
  price numeric(12,2) NOT NULL DEFAULT 0,
  deposit numeric(12,2) NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS services_org_idx ON services(org_id);

-- Weekly opening hours in the business's local wall time (minutes from midnight).
CREATE TABLE IF NOT EXISTS availability (
  id bigserial PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  weekday int NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_min int NOT NULL CHECK (start_min BETWEEN 0 AND 1439),
  end_min int NOT NULL CHECK (end_min BETWEEN 1 AND 1440),
  CHECK (end_min > start_min)
);
CREATE INDEX IF NOT EXISTS availability_org_idx ON availability(org_id, weekday);

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  service_id uuid REFERENCES services(id) ON DELETE SET NULL,
  service_name text NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','cancelled','completed','no_show')),
  price numeric(12,2) NOT NULL DEFAULT 0,
  deposit numeric(12,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  -- Recorded by the business owner after checking their account. Never set automatically.
  deposit_status text NOT NULL DEFAULT 'none' CHECK (deposit_status IN ('none','due','received')),
  token text NOT NULL UNIQUE,
  reminded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bookings_org_time_idx ON bookings(org_id, starts_at);
`;
