-- Taxonomy items (covers domains, categories, tags, markets, regulations, risk_types, business_units, products)
CREATE TABLE taxonomy_items (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type        VARCHAR(50)  NOT NULL,
  name        VARCHAR(200) NOT NULL,
  description TEXT         DEFAULT '',
  parent_id   UUID         REFERENCES taxonomy_items(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  UNIQUE(type, name)
);

-- Skills
CREATE TABLE skills (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(200) NOT NULL,
  type          VARCHAR(100) NOT NULL DEFAULT 'GENERAL',
  description   TEXT         DEFAULT '',
  input_schema  JSONB        DEFAULT '{}',
  output_schema JSONB        DEFAULT '{}',
  policies      JSONB        DEFAULT '{}',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Skill types
CREATE TABLE skill_types (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(200) NOT NULL UNIQUE,
  description TEXT         DEFAULT '',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Capabilities
CREATE TABLE capabilities (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(200) NOT NULL,
  description   TEXT         DEFAULT '',
  input_schema  JSONB        DEFAULT '{}',
  output_schema JSONB        DEFAULT '{}',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Workflow transitions
CREATE TABLE workflow_transitions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_stage  VARCHAR(50)  NOT NULL,
  to_stage    VARCHAR(50)  NOT NULL,
  condition   TEXT         DEFAULT '',
  auto        BOOLEAN      NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Workflow stage artifacts
CREATE TABLE workflow_stage_artifacts (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stage         VARCHAR(50)  NOT NULL,
  artifact_type VARCHAR(100) NOT NULL,
  required      BOOLEAN      NOT NULL DEFAULT true,
  description   TEXT         DEFAULT '',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Compliance rules
CREATE TABLE compliance_rules (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(200) NOT NULL,
  description TEXT         DEFAULT '',
  severity    VARCHAR(20)  NOT NULL DEFAULT 'MEDIUM',
  enabled     BOOLEAN      NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Knowledge documents
CREATE TABLE knowledge_documents (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title       VARCHAR(300) NOT NULL,
  status      VARCHAR(50)  NOT NULL DEFAULT 'UPLOADED',
  file_size   INTEGER      DEFAULT 0,
  source      VARCHAR(500) DEFAULT '',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Seed taxonomy items
INSERT INTO taxonomy_items (type, name, description) VALUES
  ('domain', 'Digital Products', 'Digital product portfolio'),
  ('domain', 'Financial Services', 'Banking and finance'),
  ('domain', 'Healthcare', 'Health and wellness'),
  ('category', 'AI/ML', 'Artificial intelligence and machine learning'),
  ('category', 'Platform', 'Platform engineering'),
  ('category', 'Security', 'Cybersecurity and compliance'),
  ('tag', 'high-priority', 'High priority items'),
  ('tag', 'innovation', 'Innovation-driven'),
  ('tag', 'cost-reduction', 'Cost reduction focus'),
  ('market', 'North America', 'US and Canada'),
  ('market', 'LATAM', 'Latin America'),
  ('market', 'EMEA', 'Europe, Middle East, Africa'),
  ('regulation', 'LGPD', 'Brazilian data protection law'),
  ('regulation', 'GDPR', 'EU General Data Protection Regulation'),
  ('regulation', 'SOX', 'Sarbanes-Oxley Act'),
  ('risk_type', 'Operational', 'Operational risk'),
  ('risk_type', 'Regulatory', 'Regulatory compliance risk'),
  ('risk_type', 'Technology', 'Technology and cyber risk'),
  ('business_unit', 'Engineering', 'Product engineering'),
  ('business_unit', 'Commercial', 'Sales and marketing'),
  ('business_unit', 'Operations', 'Business operations'),
  ('product', 'LeanAI Platform', 'Core governance platform'),
  ('product', 'PRiSM Gateway', 'Resource access governance'),
  ('product', 'Knowledge Hub', 'AI knowledge management')
ON CONFLICT (type, name) DO NOTHING;

-- Seed skill types
INSERT INTO skill_types (name, description) VALUES
  ('NLP', 'Natural language processing skills'),
  ('VISION', 'Computer vision and image analysis'),
  ('REASONING', 'Logical reasoning and decision-making'),
  ('DATA', 'Data extraction and transformation')
ON CONFLICT (name) DO NOTHING;

-- Seed skills
INSERT INTO skills (name, type, description) VALUES
  ('Document Summarizer', 'NLP', 'Summarizes long documents into concise insights'),
  ('Risk Classifier', 'REASONING', 'Classifies risk level of business proposals'),
  ('Data Extractor', 'DATA', 'Extracts structured data from unstructured sources')
ON CONFLICT (name) DO NOTHING;

-- Seed capabilities
INSERT INTO capabilities (name, description, input_schema, output_schema) VALUES
  ('Epic Assessment', 'Assesses epic readiness and maturity', '{"type":"object","properties":{"epicId":{"type":"string"}}}', '{"type":"object","properties":{"score":{"type":"number"},"summary":{"type":"string"}}}'),
  ('Business Case Generation', 'Generates financial business case artifacts', '{"type":"object","properties":{"epicId":{"type":"string"}}}', '{"type":"object","properties":{"artifacts":{"type":"array"}}}')
ON CONFLICT (name) DO NOTHING;

-- Add unique constraints for idempotent seeding
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_transitions_from_to_uq') THEN
    ALTER TABLE workflow_transitions ADD CONSTRAINT workflow_transitions_from_to_uq UNIQUE (from_stage, to_stage);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_stage_artifacts_stage_type_uq') THEN
    ALTER TABLE workflow_stage_artifacts ADD CONSTRAINT workflow_stage_artifacts_stage_type_uq UNIQUE (stage, artifact_type);
  END IF;
END $$;

-- Seed workflow transitions
INSERT INTO workflow_transitions (from_stage, to_stage, condition, auto) VALUES
  ('IDEA', 'STRUCTURE', 'Epic submitted with title and description', false),
  ('STRUCTURE', 'AI_ANALYSIS', 'Market opportunity and customer problem defined', true),
  ('AI_ANALYSIS', 'BUSINESS_CASE', 'AI assessment completed with score >= 50', true),
  ('BUSINESS_CASE', 'GOVERNANCE', 'Business case artifacts generated', false),
  ('GOVERNANCE', 'DECISION', 'All required approvals collected', false),
  ('DECISION', 'INITIATIVE_BOARD', 'Executive decision: APPROVED', true)
ON CONFLICT (from_stage, to_stage) DO NOTHING;

-- Seed workflow stage artifacts
INSERT INTO workflow_stage_artifacts (stage, artifact_type, required, description) VALUES
  ('STRUCTURE', 'MARKET_ANALYSIS', true, 'Market opportunity and competitive landscape'),
  ('AI_ANALYSIS', 'RISK_ASSESSMENT', true, 'AI-generated risk findings'),
  ('BUSINESS_CASE', 'FINANCIAL_MODEL', true, 'Financial projections and ROI'),
  ('BUSINESS_CASE', 'BUSINESS_CASE', true, 'Complete business case document'),
  ('GOVERNANCE', 'REGULATORY', false, 'Regulatory compliance assessment'),
  ('GOVERNANCE', 'FINANCIAL', true, 'Financial department approval')
ON CONFLICT (stage, artifact_type) DO NOTHING;

-- Add unique constraint for compliance rules idempotent seeding
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'compliance_rules_name_uq') THEN
    ALTER TABLE compliance_rules ADD CONSTRAINT compliance_rules_name_uq UNIQUE (name);
  END IF;
END $$;

-- Seed compliance rules
INSERT INTO compliance_rules (name, description, severity, enabled) VALUES
  ('Data residency check', 'Verify data storage complies with regional requirements', 'HIGH', true),
  ('PII handling policy', 'Ensure personal data is processed according to LGPD/GDPR', 'CRITICAL', true),
  ('Vendor risk assessment', 'Third-party vendors must pass security review', 'MEDIUM', true),
  ('Change management approval', 'All production changes require CAB approval', 'HIGH', true)
ON CONFLICT (name) DO NOTHING;
