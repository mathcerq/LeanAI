-- 018_decision_intelligence.sql
-- Phase 3: Decision Intelligence Engine
-- Generates viability, risk, market, technical, and confidence scores

CREATE TABLE IF NOT EXISTS initiative_scores (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  epic_id               UUID NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  viability_score       NUMERIC(5,2) DEFAULT 0 CHECK (viability_score BETWEEN 0 AND 100),
  risk_score            NUMERIC(5,2) DEFAULT 0 CHECK (risk_score BETWEEN 0 AND 100),
  market_score          NUMERIC(5,2) DEFAULT 0 CHECK (market_score BETWEEN 0 AND 100),
  technical_complexity  NUMERIC(5,2) DEFAULT 0 CHECK (technical_complexity BETWEEN 0 AND 100),
  confidence_score      NUMERIC(5,2) DEFAULT 0 CHECK (confidence_score BETWEEN 0 AND 100),
  overall_score         NUMERIC(5,2) GENERATED ALWAYS AS (
    (viability_score * 0.30 + (100 - risk_score) * 0.20 + market_score * 0.25 + (100 - technical_complexity) * 0.10 + confidence_score * 0.15)
  ) STORED,
  scoring_metadata      JSONB DEFAULT '{}',
  calculated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_initiative_scores_epic ON initiative_scores(epic_id);
CREATE INDEX idx_initiative_scores_date ON initiative_scores(calculated_at DESC);

CREATE TABLE IF NOT EXISTS initiative_insights (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  epic_id       UUID NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  insight_type  VARCHAR(50) NOT NULL CHECK (insight_type IN ('risk','opportunity','recommendation','warning')),
  title         VARCHAR(300) NOT NULL,
  content       TEXT NOT NULL,
  confidence    NUMERIC(5,2) DEFAULT 0 CHECK (confidence BETWEEN 0 AND 100),
  source        VARCHAR(100) DEFAULT 'ai',
  metadata      JSONB DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_initiative_insights_epic ON initiative_insights(epic_id);
CREATE INDEX idx_initiative_insights_type ON initiative_insights(insight_type);

CREATE TABLE IF NOT EXISTS initiative_analysis_runs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  epic_id           UUID NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  agent_session_id  UUID REFERENCES agent_sessions(id),
  analysis_type     VARCHAR(50) NOT NULL CHECK (analysis_type IN ('full','market','risk','technical','roi')),
  status            VARCHAR(20) NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','failed')),
  scores_id         UUID REFERENCES initiative_scores(id),
  insights_count    INTEGER DEFAULT 0,
  error_message     TEXT,
  started_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at       TIMESTAMPTZ
);

CREATE INDEX idx_analysis_runs_epic ON initiative_analysis_runs(epic_id);
CREATE INDEX idx_analysis_runs_status ON initiative_analysis_runs(status);
