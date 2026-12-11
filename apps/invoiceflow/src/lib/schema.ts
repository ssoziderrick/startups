/** InvoiceFlow tables. Every row carries org_id (directly or via its invoice); every query filters by it. */
export const productSchema = /* sql */ `
CREATE TABLE IF NOT EXISTS invoice_settings (
  org_id uuid PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  business_name text NOT NULL,
  address text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  tax_id text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT 'USD',
  prefix text NOT NULL DEFAULT 'INV-',
  next_number int NOT NULL DEFAULT 1,
  default_tax_rate numeric(6,3) NOT NULL DEFAULT 0,
  default_due_days int NOT NULL DEFAULT 14,
  payment_instructions text NOT NULL DEFAULT '',
  reminders_enabled boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS invoice_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoice_clients_org_idx ON invoice_clients(org_id, name);

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES invoice_clients(id) ON DELETE RESTRICT,
  number text NOT NULL,
  issue_date date NOT NULL,
  due_date date NOT NULL,
  currency text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','paid','void')),
  notes text NOT NULL DEFAULT '',
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  tax_total numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  amount_paid numeric(14,2) NOT NULL DEFAULT 0,
  token text NOT NULL UNIQUE,
  sent_at timestamptz,
  reminders_sent int NOT NULL DEFAULT 0,
  last_reminder_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, number)
);
CREATE INDEX IF NOT EXISTS invoices_org_idx ON invoices(org_id, issue_date DESC);

CREATE TABLE IF NOT EXISTS invoice_items (
  id bigserial PRIMARY KEY,
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  position int NOT NULL,
  description text NOT NULL,
  qty numeric(14,3) NOT NULL,
  unit_price numeric(14,2) NOT NULL,
  tax_rate numeric(6,3) NOT NULL DEFAULT 0,
  line_total numeric(14,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS invoice_items_idx ON invoice_items(invoice_id, position);

-- Payments are recorded by the user after they have checked the money arrived.
CREATE TABLE IF NOT EXISTS invoice_payments (
  id bigserial PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  paid_on date NOT NULL,
  method text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoice_payments_org_idx ON invoice_payments(org_id, paid_on DESC);

CREATE TABLE IF NOT EXISTS invoice_expenses (
  id bigserial PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  spent_on date NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoice_expenses_org_idx ON invoice_expenses(org_id, spent_on DESC);
`;
