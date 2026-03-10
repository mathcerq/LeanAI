-- Migration 027: Change artifacts.type from enum to TEXT
-- The artifact_type enum only had 4 hardcoded values but workflow_stage_artifacts
-- allows arbitrary artifact types. This migration makes the column accept any string.

ALTER TABLE artifacts ALTER COLUMN type TYPE TEXT USING type::TEXT;

-- Add unique constraint for proper upsert by (epic_id, type)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'artifacts_epic_type_uq') THEN
    ALTER TABLE artifacts ADD CONSTRAINT artifacts_epic_type_uq UNIQUE (epic_id, type);
  END IF;
END $$;
