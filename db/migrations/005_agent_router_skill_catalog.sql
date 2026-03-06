DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'skill_status') THEN
    BEGIN
      ALTER TYPE skill_status ADD VALUE IF NOT EXISTS 'DISABLED';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'skill_runtime') THEN
    BEGIN
      ALTER TYPE skill_runtime ADD VALUE IF NOT EXISTS 'VECTOR_SEARCH';
      ALTER TYPE skill_runtime ADD VALUE IF NOT EXISTS 'GRAPH_QUERY';
      ALTER TYPE skill_runtime ADD VALUE IF NOT EXISTS 'SQL_QUERY';
      ALTER TYPE skill_runtime ADD VALUE IF NOT EXISTS 'HTTP_API';
      ALTER TYPE skill_runtime ADD VALUE IF NOT EXISTS 'WEBHOOK';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'agent_session_status') THEN
    CREATE TYPE agent_session_status AS ENUM ('ACTIVE', 'CLOSED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'agent_task_status') THEN
    CREATE TYPE agent_task_status AS ENUM ('PLANNED', 'RUNNING', 'COMPLETED', 'FAILED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'execution_step_status') THEN
    CREATE TYPE execution_step_status AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'skill_execution_status') THEN
    CREATE TYPE skill_execution_status AS ENUM ('SUCCESS', 'FAILURE');
  END IF;
END $$;

ALTER TABLE capabilities
  ADD COLUMN IF NOT EXISTS input_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS output_schema JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE skills
  ADD COLUMN IF NOT EXISTS resource_id UUID REFERENCES resources(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS input_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS output_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS timeout_seconds INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS type VARCHAR(32);

UPDATE skills
SET type = CASE runtime::text
  WHEN 'LLM' THEN 'LLM'
  WHEN 'HTTP' THEN 'HTTP_API'
  WHEN 'SQL' THEN 'SQL_QUERY'
  WHEN 'HTTP_API' THEN 'HTTP_API'
  WHEN 'SQL_QUERY' THEN 'SQL_QUERY'
  WHEN 'VECTOR_SEARCH' THEN 'VECTOR_SEARCH'
  WHEN 'GRAPH_QUERY' THEN 'GRAPH_QUERY'
  WHEN 'WORKFLOW' THEN 'WEBHOOK'
  WHEN 'SCRIPT' THEN 'WEBHOOK'
  WHEN 'TERRAFORM' THEN 'WEBHOOK'
  WHEN 'WEBHOOK' THEN 'WEBHOOK'
  ELSE 'WEBHOOK'
END
WHERE type IS NULL;

ALTER TABLE skills
  ALTER COLUMN type SET DEFAULT 'WEBHOOK';

UPDATE skills
SET type = 'WEBHOOK'
WHERE type IS NULL;

ALTER TABLE skills
  ALTER COLUMN type SET NOT NULL;

CREATE TABLE IF NOT EXISTS capability_skill_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  capability_id UUID NOT NULL REFERENCES capabilities(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  execution_order INTEGER NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_capability_skill_mapping UNIQUE (capability_id, skill_id),
  CONSTRAINT uq_capability_skill_order UNIQUE (capability_id, execution_order)
);

CREATE TABLE IF NOT EXISTS agent_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  context_type VARCHAR(100) NOT NULL,
  context_id UUID NOT NULL,
  started_at TIMESTAMP NOT NULL DEFAULT now(),
  last_activity TIMESTAMP NOT NULL DEFAULT now(),
  status agent_session_status NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE IF NOT EXISTS agent_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
  intent VARCHAR(255) NOT NULL,
  capability_id UUID NOT NULL REFERENCES capabilities(id) ON DELETE RESTRICT,
  status agent_task_status NOT NULL DEFAULT 'PLANNED',
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  completed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS execution_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id UUID NOT NULL UNIQUE REFERENCES agent_tasks(id) ON DELETE CASCADE,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS execution_steps (
  step_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  plan_id UUID NOT NULL REFERENCES execution_plans(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  order_index INTEGER NOT NULL,
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status execution_step_status NOT NULL DEFAULT 'PENDING',
  result_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  CONSTRAINT uq_execution_step_order UNIQUE (plan_id, order_index)
);

CREATE TABLE IF NOT EXISTS skill_execution_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  execution_step_id UUID NOT NULL REFERENCES execution_steps(step_id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  resource_id UUID REFERENCES resources(id) ON DELETE SET NULL,
  status skill_execution_status NOT NULL,
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMP NOT NULL DEFAULT now(),
  completed_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_skills_resource_id ON skills(resource_id);
CREATE INDEX IF NOT EXISTS idx_capability_skill_mappings_capability ON capability_skill_mappings(capability_id, execution_order);
CREATE INDEX IF NOT EXISTS idx_agent_sessions_user_status ON agent_sessions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_agent_tasks_session_status ON agent_tasks(session_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_execution_steps_plan_status ON execution_steps(plan_id, status, order_index);
CREATE INDEX IF NOT EXISTS idx_skill_execution_logs_step ON skill_execution_logs(execution_step_id, status, started_at);
