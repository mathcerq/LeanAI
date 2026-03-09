-- Add kb_query to journey_stages: configurable knowledge base search per stage
ALTER TABLE journey_stages ADD COLUMN IF NOT EXISTS kb_query TEXT DEFAULT '';

-- Set default KB queries for each stage
UPDATE journey_stages SET kb_query = 'product requirements scope definition' WHERE name = 'STRUCTURE';
UPDATE journey_stages SET kb_query = 'market analysis competitive landscape risk assessment' WHERE name = 'AI_ANALYSIS';
UPDATE journey_stages SET kb_query = 'business case financial model ROI projection' WHERE name = 'BUSINESS_CASE';
UPDATE journey_stages SET kb_query = 'governance compliance regulatory approval policy' WHERE name = 'GOVERNANCE';
UPDATE journey_stages SET kb_query = 'executive decision criteria investment approval' WHERE name = 'DECISION';
