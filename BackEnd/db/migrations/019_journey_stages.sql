-- Journey Stages: configurable pipeline stages
CREATE TABLE IF NOT EXISTS journey_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT DEFAULT '',
  stage_order INTEGER NOT NULL DEFAULT 0,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  color TEXT DEFAULT '#71717A',
  icon TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Seed with default stages (only if table is empty)
INSERT INTO journey_stages (name, display_name, description, stage_order, color)
SELECT name, display_name, description, stage_order, color
FROM (VALUES
  ('IDEA',              'Idea',              'Initial idea capture and framing',              1, '#60A5FA'),
  ('STRUCTURE',         'Structure',         'Define structure, requirements, and scope',     2, '#A78BFA'),
  ('AI_ANALYSIS',       'AI Analysis',       'Automated AI assessment and scoring',           3, '#F59E0B'),
  ('BUSINESS_CASE',     'Business Case',     'Financial modeling and business justification', 4, '#22C55E'),
  ('GOVERNANCE',        'Governance',        'Multi-department approval workflow',             5, '#EF4444'),
  ('DECISION',          'Decision',          'Executive go/no-go decision',                   6, '#EC4899'),
  ('INITIATIVE_BOARD',  'Initiative Board',  'Published for team collaboration',              7, '#06B6D4')
) AS t(name, display_name, description, stage_order, color)
WHERE NOT EXISTS (SELECT 1 FROM journey_stages LIMIT 1);
