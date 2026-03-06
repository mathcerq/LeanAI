DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'capability_status') THEN
    CREATE TYPE capability_status AS ENUM ('DRAFT', 'ACTIVE', 'DEPRECATED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'skill_runtime') THEN
    CREATE TYPE skill_runtime AS ENUM ('SQL', 'HTTP', 'TERRAFORM', 'SCRIPT', 'LLM', 'WORKFLOW');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'skill_status') THEN
    CREATE TYPE skill_status AS ENUM ('DRAFT', 'ACTIVE', 'DEPRECATED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'journey_run_status') THEN
    CREATE TYPE journey_run_status AS ENUM ('RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'step_run_status') THEN
    CREATE TYPE step_run_status AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'decision_recommendation') THEN
    CREATE TYPE decision_recommendation AS ENUM ('APPROVE', 'REJECT', 'REWORK', 'ESCALATE');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'governance_ai_result') THEN
    CREATE TYPE governance_ai_result AS ENUM ('APPROVED', 'REJECTED', 'REVIEW_REQUIRED', 'BLOCKED');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS journey_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS journey_template_steps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  template_id UUID NOT NULL REFERENCES journey_templates(id) ON DELETE CASCADE,
  step_key VARCHAR(120) NOT NULL,
  step_name VARCHAR(255) NOT NULL,
  sequence INTEGER NOT NULL,
  capability_key VARCHAR(120) NOT NULL,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_template_step_key UNIQUE (template_id, step_key),
  CONSTRAINT uq_template_step_sequence UNIQUE (template_id, sequence)
);

CREATE TABLE IF NOT EXISTS journey_runs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  template_id UUID NOT NULL REFERENCES journey_templates(id) ON DELETE RESTRICT,
  epic_id UUID REFERENCES epics(id) ON DELETE SET NULL,
  status journey_run_status NOT NULL DEFAULT 'RUNNING',
  context JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMP NOT NULL DEFAULT now(),
  finished_at TIMESTAMP,
  created_by UUID NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS journey_step_runs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journey_run_id UUID NOT NULL REFERENCES journey_runs(id) ON DELETE CASCADE,
  template_step_id UUID REFERENCES journey_template_steps(id) ON DELETE SET NULL,
  step_key VARCHAR(120) NOT NULL,
  status step_run_status NOT NULL DEFAULT 'PENDING',
  route_decision_id UUID,
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  started_at TIMESTAMP,
  finished_at TIMESTAMP,
  attempt INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS capabilities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  capability_key VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  domain VARCHAR(100) NOT NULL,
  owner_team VARCHAR(120),
  status capability_status NOT NULL DEFAULT 'DRAFT',
  risk_level prism_risk_level NOT NULL DEFAULT 'MEDIUM',
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS capability_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  capability_id UUID NOT NULL REFERENCES capabilities(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  contract JSONB NOT NULL DEFAULT '{}'::jsonb,
  policy_ref VARCHAR(255),
  release_notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_capability_version UNIQUE (capability_id, version)
);

CREATE TABLE IF NOT EXISTS skills (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  skill_key VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  runtime skill_runtime NOT NULL,
  owner_team VARCHAR(120),
  status skill_status NOT NULL DEFAULT 'DRAFT',
  config_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skill_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  implementation_ref TEXT NOT NULL,
  execution_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_skill_version UNIQUE (skill_id, version)
);

CREATE TABLE IF NOT EXISTS capability_skill_bindings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  capability_id UUID NOT NULL REFERENCES capabilities(id) ON DELETE CASCADE,
  capability_version_id UUID NOT NULL REFERENCES capability_versions(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  skill_version_id UUID NOT NULL REFERENCES skill_versions(id) ON DELETE RESTRICT,
  order_index INTEGER NOT NULL,
  required BOOLEAN NOT NULL DEFAULT TRUE,
  condition_expr TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_capability_skill_chain UNIQUE (capability_version_id, order_index, skill_version_id)
);

CREATE TABLE IF NOT EXISTS agent_route_decisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journey_run_id UUID NOT NULL REFERENCES journey_runs(id) ON DELETE CASCADE,
  journey_step_run_id UUID REFERENCES journey_step_runs(id) ON DELETE SET NULL,
  capability_id UUID NOT NULL REFERENCES capabilities(id) ON DELETE RESTRICT,
  capability_version_id UUID NOT NULL REFERENCES capability_versions(id) ON DELETE RESTRICT,
  selected_skill_chain JSONB NOT NULL DEFAULT '[]'::jsonb,
  reasoning TEXT NOT NULL,
  confidence NUMERIC(5,2) NOT NULL CHECK (confidence >= 0 AND confidence <= 100),
  policy_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  estimated_cost NUMERIC(12,4),
  estimated_latency_ms INTEGER,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skill_runs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journey_step_run_id UUID NOT NULL REFERENCES journey_step_runs(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  skill_version_id UUID NOT NULL REFERENCES skill_versions(id) ON DELETE RESTRICT,
  status step_run_status NOT NULL DEFAULT 'PENDING',
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  started_at TIMESTAMP,
  finished_at TIMESTAMP,
  duration_ms INTEGER,
  execution_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS decision_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journey_run_id UUID REFERENCES journey_runs(id) ON DELETE CASCADE,
  epic_id UUID REFERENCES epics(id) ON DELETE SET NULL,
  step_key VARCHAR(120),
  recommendation decision_recommendation NOT NULL,
  score NUMERIC(5,2) CHECK (score >= 0 AND score <= 100),
  confidence NUMERIC(5,2) CHECK (confidence >= 0 AND confidence <= 100),
  rationale TEXT NOT NULL,
  factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  alternatives JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by VARCHAR(120) NOT NULL DEFAULT 'decision-intelligence-engine',
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS governance_policies_ai (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  policy_key VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  rule_type VARCHAR(80) NOT NULL,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS governance_checks_ai (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journey_run_id UUID REFERENCES journey_runs(id) ON DELETE CASCADE,
  step_run_id UUID REFERENCES journey_step_runs(id) ON DELETE CASCADE,
  decision_record_id UUID REFERENCES decision_records(id) ON DELETE SET NULL,
  policy_id UUID NOT NULL REFERENCES governance_policies_ai(id) ON DELETE RESTRICT,
  result governance_ai_result NOT NULL,
  findings JSONB NOT NULL DEFAULT '[]'::jsonb,
  requires_human_approval BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by UUID,
  approved_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS knowledge_nodes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  node_type VARCHAR(80) NOT NULL,
  node_key VARCHAR(255) NOT NULL UNIQUE,
  title VARCHAR(255),
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  source VARCHAR(255),
  confidence NUMERIC(5,2),
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS knowledge_edges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_node_id UUID NOT NULL REFERENCES knowledge_nodes(id) ON DELETE CASCADE,
  to_node_id UUID NOT NULL REFERENCES knowledge_nodes(id) ON DELETE CASCADE,
  edge_type VARCHAR(80) NOT NULL,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  weight NUMERIC(5,2),
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_knowledge_edge UNIQUE (from_node_id, to_node_id, edge_type)
);

CREATE INDEX IF NOT EXISTS idx_journey_runs_status ON journey_runs(status);
CREATE INDEX IF NOT EXISTS idx_journey_runs_epic_id ON journey_runs(epic_id);
CREATE INDEX IF NOT EXISTS idx_journey_step_runs_journey_run_id ON journey_step_runs(journey_run_id);
CREATE INDEX IF NOT EXISTS idx_capabilities_domain_status ON capabilities(domain, status);
CREATE INDEX IF NOT EXISTS idx_capability_versions_active ON capability_versions(capability_id, is_active);
CREATE INDEX IF NOT EXISTS idx_skills_runtime_status ON skills(runtime, status);
CREATE INDEX IF NOT EXISTS idx_skill_runs_step_status ON skill_runs(journey_step_run_id, status);
CREATE INDEX IF NOT EXISTS idx_route_decisions_journey ON agent_route_decisions(journey_run_id, created_at);
CREATE INDEX IF NOT EXISTS idx_decision_records_journey ON decision_records(journey_run_id, created_at);
CREATE INDEX IF NOT EXISTS idx_governance_checks_journey ON governance_checks_ai(journey_run_id, created_at);
CREATE INDEX IF NOT EXISTS idx_knowledge_nodes_type ON knowledge_nodes(node_type);
CREATE INDEX IF NOT EXISTS idx_knowledge_edges_from_to ON knowledge_edges(from_node_id, to_node_id);

CREATE TRIGGER trg_journey_templates_updated_at
BEFORE UPDATE ON journey_templates
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_journey_runs_updated_at
BEFORE UPDATE ON journey_runs
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_capabilities_updated_at
BEFORE UPDATE ON capabilities
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_skills_updated_at
BEFORE UPDATE ON skills
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_governance_policies_ai_updated_at
BEFORE UPDATE ON governance_policies_ai
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_knowledge_nodes_updated_at
BEFORE UPDATE ON knowledge_nodes
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
