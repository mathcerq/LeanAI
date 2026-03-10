-- Migration 028: Add company_name and app_name to branding_config
ALTER TABLE branding_config ADD COLUMN IF NOT EXISTS company_name TEXT DEFAULT '';
ALTER TABLE branding_config ADD COLUMN IF NOT EXISTS app_name TEXT DEFAULT '';
