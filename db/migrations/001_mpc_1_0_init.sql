CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE epic_stage AS ENUM (
  'IDEA',
  'STRUCTURE',
  'AI_ANALYSIS',
  'BUSINESS_CASE',
  'GOVERNANCE',
  'DECISION',
  'INITIATIVE_BOARD'
);

CREATE TYPE approval_status AS ENUM (
  'PENDING',
  'APPROVED',
  'REJECTED',
  'REQUEST_CHANGES'
);

CREATE TYPE decision_type AS ENUM (
  'APPROVED',
  'REJECTED',
  'REWORK'
);

CREATE TYPE artifact_type AS ENUM (
  'BUSINESS_CASE',
  'RISK_ASSESSMENT',
  'FINANCIAL_MODEL',
  'MARKET_ANALYSIS'
);

CREATE TYPE ai_domain AS ENUM (
  'REGULATORY',
  'FINANCIAL',
  'RISK',
  'MARKET',
  'STRATEGY'
);

CREATE TYPE finding_severity AS ENUM (
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL'
);

CREATE TYPE approval_department AS ENUM (
  'REGULATORY',
  'FINANCIAL',
  'COMPLIANCE',
  'PRODUCT'
);

CREATE TYPE initiative_status AS ENUM (
  'PLANNED',
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
  'CANCELLED'
);

CREATE TYPE collaboration_stage AS ENUM (
  'DISCOVERY',
  'SCOPING',
  'EXECUTION',
  'OPERATIONS'
);

CREATE TABLE epics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  market_opportunity TEXT,
  customer_problem TEXT,
  strategy_alignment TEXT,
  stage epic_stage NOT NULL DEFAULT 'IDEA',
  maturity_score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (maturity_score >= 0 AND maturity_score <= 100),
  created_by UUID NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE artifacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  epic_id UUID NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  type artifact_type NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_by_ai BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE approvals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  epic_id UUID NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  department approval_department NOT NULL,
  status approval_status NOT NULL DEFAULT 'PENDING',
  comments TEXT,
  approved_by UUID,
  approved_at TIMESTAMP,
  CONSTRAINT uq_approval_per_department UNIQUE (epic_id, department)
);

CREATE TABLE ai_assessments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  epic_id UUID NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  score NUMERIC(5,2) NOT NULL CHECK (score >= 0 AND score <= 100),
  summary TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE ai_findings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assessment_id UUID NOT NULL REFERENCES ai_assessments(id) ON DELETE CASCADE,
  domain ai_domain NOT NULL,
  finding TEXT NOT NULL,
  severity finding_severity NOT NULL
);

CREATE TABLE decisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  epic_id UUID NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  decision decision_type NOT NULL,
  comments TEXT,
  decided_by UUID NOT NULL,
  decided_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_one_decision_per_epic UNIQUE (epic_id)
);

CREATE TABLE initiatives (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  epic_id UUID NOT NULL REFERENCES epics(id) ON DELETE RESTRICT,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  status initiative_status NOT NULL DEFAULT 'PLANNED',
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_one_initiative_per_epic UNIQUE (epic_id)
);

CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  department VARCHAR(255) NOT NULL
);

CREATE TABLE participations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  initiative_id UUID NOT NULL REFERENCES initiatives(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  stage collaboration_stage NOT NULL,
  joined_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_team_per_initiative UNIQUE (initiative_id, team_id)
);

CREATE TABLE ai_feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assessment_id UUID NOT NULL REFERENCES ai_assessments(id) ON DELETE CASCADE,
  feedback_text TEXT NOT NULL,
  provided_by UUID NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE knowledge_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  source VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX idx_artifacts_epic_id ON artifacts(epic_id);
CREATE INDEX idx_approvals_epic_id ON approvals(epic_id);
CREATE INDEX idx_ai_assessments_epic_id ON ai_assessments(epic_id);
CREATE INDEX idx_ai_findings_assessment_id ON ai_findings(assessment_id);
CREATE INDEX idx_decisions_epic_id ON decisions(epic_id);
CREATE INDEX idx_initiatives_epic_id ON initiatives(epic_id);
CREATE INDEX idx_participations_initiative_id ON participations(initiative_id);
CREATE INDEX idx_participations_team_id ON participations(team_id);
CREATE INDEX idx_ai_feedback_assessment_id ON ai_feedback(assessment_id);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_epics_updated_at
BEFORE UPDATE ON epics
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
