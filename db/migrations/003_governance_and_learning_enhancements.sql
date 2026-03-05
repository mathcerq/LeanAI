ALTER TABLE ai_assessments
ADD COLUMN IF NOT EXISTS recommendations JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS gate_policies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stage epic_stage NOT NULL UNIQUE,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  min_maturity_score NUMERIC(5,2),
  required_approval_departments approval_department[] NOT NULL DEFAULT '{}'::approval_department[],
  require_assessment BOOLEAN NOT NULL DEFAULT FALSE,
  require_business_case_artifacts BOOLEAN NOT NULL DEFAULT FALSE,
  require_executive_decision BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_gate_policies_updated_at
BEFORE UPDATE ON gate_policies
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

INSERT INTO gate_policies (
  stage,
  is_enabled,
  min_maturity_score,
  required_approval_departments,
  require_assessment,
  require_business_case_artifacts,
  require_executive_decision
)
VALUES
  ('AI_ANALYSIS', TRUE, 0, '{}'::approval_department[], FALSE, FALSE, FALSE),
  ('BUSINESS_CASE', TRUE, 50, '{}'::approval_department[], TRUE, FALSE, FALSE),
  ('GOVERNANCE', TRUE, 60, '{REGULATORY,FINANCIAL}'::approval_department[], TRUE, TRUE, FALSE),
  ('DECISION', TRUE, 65, '{REGULATORY,FINANCIAL}'::approval_department[], TRUE, TRUE, FALSE),
  ('INITIATIVE_BOARD', TRUE, 70, '{REGULATORY,FINANCIAL}'::approval_department[], TRUE, TRUE, TRUE)
ON CONFLICT (stage) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_gate_policies_stage ON gate_policies(stage);
