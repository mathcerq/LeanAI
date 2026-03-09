-- Migration 007: Add extended fields to registered_resources
-- Adds: kind, subtype, http_method, llm_provider, llm_model,
--        connection_config, configuration, metadata

ALTER TABLE registered_resources
  ADD COLUMN IF NOT EXISTS kind            TEXT,
  ADD COLUMN IF NOT EXISTS subtype         TEXT,
  ADD COLUMN IF NOT EXISTS http_method     TEXT DEFAULT 'POST',
  ADD COLUMN IF NOT EXISTS llm_provider    TEXT,
  ADD COLUMN IF NOT EXISTS llm_model       TEXT,
  ADD COLUMN IF NOT EXISTS connection_config JSONB,
  ADD COLUMN IF NOT EXISTS configuration   JSONB,
  ADD COLUMN IF NOT EXISTS metadata        JSONB;

-- Backfill: set subtype = type for existing rows (LLM, PUBLIC_API, etc.)
UPDATE registered_resources SET subtype = type::TEXT WHERE subtype IS NULL;

-- Set kind for existing rows based on type
UPDATE registered_resources SET kind = 'API HTTP (Outbound)' WHERE kind IS NULL;
