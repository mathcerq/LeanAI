-- 016_execution_steps.sql
-- Structured execution step logging for observability, debug, and explainability

CREATE TABLE IF NOT EXISTS execution_steps (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id       UUID NOT NULL REFERENCES execution_plans(id) ON DELETE CASCADE,
  step_index    INTEGER NOT NULL,
  skill_name    TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('pending','running','success','error')),
  input_payload JSONB DEFAULT '{}',
  output_payload JSONB,
  error_message TEXT,
  duration_ms   INTEGER DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_execution_steps_plan ON execution_steps(plan_id);
CREATE INDEX idx_execution_steps_status ON execution_steps(status);
