-- Add template column to workflow_stage_artifacts
ALTER TABLE workflow_stage_artifacts ADD COLUMN IF NOT EXISTS template TEXT DEFAULT '';
