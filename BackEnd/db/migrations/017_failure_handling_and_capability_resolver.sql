-- 017_failure_handling_and_capability_resolver.sql
-- GAP 2: Failure handling (retry, timeout, fallback)
-- GAP 3: Capability→Skill resolution layer

-- ── GAP 2: Add failure handling columns to execution_steps ──

ALTER TABLE execution_steps
  DROP CONSTRAINT IF EXISTS execution_steps_status_check;

ALTER TABLE execution_steps
  ADD CONSTRAINT execution_steps_status_check
  CHECK (status IN ('pending','running','success','error','retrying'));

ALTER TABLE execution_steps
  ADD COLUMN IF NOT EXISTS retry_count   INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_retries   INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS timeout_ms    INTEGER,
  ADD COLUMN IF NOT EXISTS fallback_skill TEXT;

-- ── GAP 3: Capability→Skill mapping table ──

CREATE TABLE IF NOT EXISTS capability_skills (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_id UUID NOT NULL REFERENCES capabilities(id) ON DELETE CASCADE,
  skill_id      UUID NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  execution_order INTEGER DEFAULT 0,
  required      BOOLEAN DEFAULT true,
  config        JSONB DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(capability_id, skill_id)
);

CREATE INDEX idx_capability_skills_cap ON capability_skills(capability_id);
CREATE INDEX idx_capability_skills_skill ON capability_skills(skill_id);

-- Seed: connect existing capabilities to skills based on known relationships
INSERT INTO capability_skills (capability_id, skill_id, execution_order, required)
SELECT c.id, s.id, 1, true
FROM capabilities c, skills s
WHERE c.name = 'Epic Assessment' AND s.name = 'Risk Classifier'
ON CONFLICT DO NOTHING;

-- Add retry_policy to capabilities table
ALTER TABLE capabilities
  ADD COLUMN IF NOT EXISTS retry_policy JSONB DEFAULT '{"max_retries": 2, "timeout_ms": 30000}'::jsonb,
  ADD COLUMN IF NOT EXISTS fallback_capability_id UUID REFERENCES capabilities(id);
