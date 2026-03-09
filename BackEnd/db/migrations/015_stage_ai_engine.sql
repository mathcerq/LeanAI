-- 015: Stage AI Engine
-- Maps capabilities and skills to workflow stages for automatic AI execution

CREATE TABLE IF NOT EXISTS stage_capabilities (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stage_code      VARCHAR(50)  NOT NULL,
  capability_id   UUID         NOT NULL REFERENCES capabilities(id) ON DELETE CASCADE,
  execution_mode  VARCHAR(20)  NOT NULL DEFAULT 'automatic' CHECK (execution_mode IN ('automatic', 'manual')),
  priority        INT          NOT NULL DEFAULT 0,
  config          JSONB        NOT NULL DEFAULT '{}',
  enabled         BOOLEAN      NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  UNIQUE (stage_code, capability_id)
);

CREATE TABLE IF NOT EXISTS stage_skill_matrix (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stage_code      VARCHAR(50)  NOT NULL,
  skill_id        UUID         NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  execution_order INT          NOT NULL DEFAULT 0,
  execution_mode  VARCHAR(20)  NOT NULL DEFAULT 'automatic' CHECK (execution_mode IN ('automatic', 'manual')),
  config          JSONB        NOT NULL DEFAULT '{}',
  enabled         BOOLEAN      NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  UNIQUE (stage_code, skill_id)
);

-- Audit log for stage AI executions
CREATE TABLE IF NOT EXISTS stage_ai_executions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  epic_id         UUID         NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  stage_code      VARCHAR(50)  NOT NULL,
  trigger_event   VARCHAR(100) NOT NULL,
  session_id      UUID         REFERENCES agent_sessions(id) ON DELETE SET NULL,
  capabilities_run TEXT[]       DEFAULT '{}',
  skills_run      TEXT[]       DEFAULT '{}',
  status          VARCHAR(20)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  result          JSONB,
  error_message   TEXT,
  duration_ms     INT,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  completed_at    TIMESTAMPTZ
);

CREATE INDEX idx_stage_capabilities_stage ON stage_capabilities(stage_code);
CREATE INDEX idx_stage_skill_matrix_stage ON stage_skill_matrix(stage_code);
CREATE INDEX idx_stage_ai_executions_epic ON stage_ai_executions(epic_id);
CREATE INDEX idx_stage_ai_executions_stage ON stage_ai_executions(stage_code);

-- Seed default mappings: connect existing capabilities and skills to stages
-- Epic Assessment capability → AI_ANALYSIS stage
INSERT INTO stage_capabilities (stage_code, capability_id, execution_mode, priority)
SELECT 'AI_ANALYSIS', id, 'automatic', 10
FROM capabilities WHERE name = 'Epic Assessment'
ON CONFLICT DO NOTHING;

-- Business Case Generation capability → BUSINESS_CASE stage
INSERT INTO stage_capabilities (stage_code, capability_id, execution_mode, priority)
SELECT 'BUSINESS_CASE', id, 'automatic', 10
FROM capabilities WHERE name = 'Business Case Generation'
ON CONFLICT DO NOTHING;

-- Risk Classifier skill → AI_ANALYSIS stage
INSERT INTO stage_skill_matrix (stage_code, skill_id, execution_order, execution_mode)
SELECT 'AI_ANALYSIS', id, 1, 'automatic'
FROM skills WHERE name = 'Risk Classifier'
ON CONFLICT DO NOTHING;

-- Document Summarizer skill → STRUCTURE stage
INSERT INTO stage_skill_matrix (stage_code, skill_id, execution_order, execution_mode)
SELECT 'STRUCTURE', id, 1, 'automatic'
FROM skills WHERE name = 'Document Summarizer'
ON CONFLICT DO NOTHING;

-- Data Extractor skill → BUSINESS_CASE stage
INSERT INTO stage_skill_matrix (stage_code, skill_id, execution_order, execution_mode)
SELECT 'BUSINESS_CASE', id, 1, 'automatic'
FROM skills WHERE name = 'Data Extractor'
ON CONFLICT DO NOTHING;
