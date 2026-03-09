-- 014: Agent Orchestrator Layer
-- Tables: agent_sessions, agent_tasks, execution_plans

CREATE TYPE agent_session_status AS ENUM ('running', 'completed', 'failed', 'cancelled');
CREATE TYPE agent_task_status AS ENUM ('pending', 'running', 'completed', 'failed', 'skipped');
CREATE TYPE execution_plan_status AS ENUM ('pending', 'executing', 'completed', 'failed');

CREATE TABLE IF NOT EXISTS agent_sessions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  goal          TEXT NOT NULL,
  context       JSONB NOT NULL DEFAULT '{}',
  status        agent_session_status NOT NULL DEFAULT 'running',
  result        JSONB,
  error_message TEXT,
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent_tasks (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id    UUID NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
  task_type     TEXT NOT NULL,
  description   TEXT,
  input_payload JSONB NOT NULL DEFAULT '{}',
  output_payload JSONB,
  status        agent_task_status NOT NULL DEFAULT 'pending',
  depends_on    UUID[] DEFAULT '{}',
  step_order    INT NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at    TIMESTAMPTZ,
  completed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS execution_plans (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id         UUID NOT NULL REFERENCES agent_tasks(id) ON DELETE CASCADE,
  plan_definition JSONB NOT NULL,
  capabilities_used TEXT[] DEFAULT '{}',
  skills_used     TEXT[] DEFAULT '{}',
  status          execution_plan_status NOT NULL DEFAULT 'pending',
  execution_log   JSONB[] DEFAULT '{}',
  started_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_sessions_user ON agent_sessions(user_id);
CREATE INDEX idx_agent_sessions_status ON agent_sessions(status);
CREATE INDEX idx_agent_tasks_session ON agent_tasks(session_id);
CREATE INDEX idx_agent_tasks_status ON agent_tasks(status);
CREATE INDEX idx_execution_plans_task ON execution_plans(task_id);
