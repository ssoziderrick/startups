/** FlowDesk tables. Every row carries org_id; every query filters by it. */
export const productSchema = /* sql */ `
CREATE TABLE IF NOT EXISTS workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  trigger text NOT NULL CHECK (trigger IN ('form','webhook')),
  token text NOT NULL UNIQUE,          -- public id used in the form / webhook URL
  secret text NOT NULL,                -- signs outgoing webhooks (HMAC-SHA256)
  fields jsonb NOT NULL DEFAULT '[]',  -- form fields: [{key,label,type,required}]
  steps jsonb NOT NULL DEFAULT '[]',   -- actions, run in order
  thank_you text NOT NULL DEFAULT 'Thanks! We received your submission.',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS workflows_org_idx ON workflows(org_id, created_at DESC);

CREATE TABLE IF NOT EXISTS runs (
  id bigserial PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('form','webhook','test','retry')),
  input jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('running','succeeded','failed','skipped')),
  log jsonb NOT NULL DEFAULT '[]',     -- one entry per step: {step,type,status,detail}
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS runs_org_idx ON runs(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS runs_workflow_idx ON runs(workflow_id, created_at DESC);

CREATE TABLE IF NOT EXISTS tasks (
  id bigserial PRIMARY KEY,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workflow_id uuid REFERENCES workflows(id) ON DELETE SET NULL,
  run_id bigint REFERENCES runs(id) ON DELETE SET NULL,
  title text NOT NULL,
  details text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','done')),
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  done_at timestamptz
);
CREATE INDEX IF NOT EXISTS tasks_org_idx ON tasks(org_id, status, created_at DESC);
`;
