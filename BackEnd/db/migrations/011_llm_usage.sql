-- Migration 011: LLM Usage Tracking & Pricing Configuration
-- Tracks token usage per LLM call and allows configuring cost per model

CREATE TABLE IF NOT EXISTS llm_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature VARCHAR(100) NOT NULL,
  model VARCHAR(100) NOT NULL,
  provider VARCHAR(50) NOT NULL DEFAULT 'OpenAI',
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd NUMERIC(12, 6) DEFAULT 0,
  epic_id UUID,
  document_id UUID,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_llm_usage_feature ON llm_usage_logs (feature);
CREATE INDEX IF NOT EXISTS idx_llm_usage_model ON llm_usage_logs (model);
CREATE INDEX IF NOT EXISTS idx_llm_usage_created ON llm_usage_logs (created_at);

CREATE TABLE IF NOT EXISTS llm_pricing_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_name VARCHAR(100) NOT NULL UNIQUE,
  provider VARCHAR(50) NOT NULL DEFAULT 'OpenAI',
  input_cost_per_1k NUMERIC(10, 6) NOT NULL DEFAULT 0,
  output_cost_per_1k NUMERIC(10, 6) NOT NULL DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed default pricing for known models
INSERT INTO llm_pricing_config (id, model_name, provider, input_cost_per_1k, output_cost_per_1k)
VALUES
  (gen_random_uuid(), 'gpt-4o', 'OpenAI', 0.0025, 0.0100),
  (gen_random_uuid(), 'gpt-4.1-mini', 'OpenAI', 0.0004, 0.0016),
  (gen_random_uuid(), 'text-embedding-3-small', 'OpenAI', 0.00002, 0.0)
ON CONFLICT (model_name) DO NOTHING;
