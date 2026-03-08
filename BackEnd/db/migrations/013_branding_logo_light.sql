-- Add separate logo URLs for dark and light modes
ALTER TABLE branding_config
  ADD COLUMN IF NOT EXISTS logo_url_light TEXT DEFAULT '';

-- Rename existing logo_url to logo_url_dark for clarity
-- (keep logo_url as-is for backward compat; logo_url_dark is the canonical dark-mode field)
ALTER TABLE branding_config
  ADD COLUMN IF NOT EXISTS logo_url_dark TEXT DEFAULT '';

-- Copy current logo_url into logo_url_dark for existing rows
UPDATE branding_config
  SET logo_url_dark = logo_url
  WHERE logo_url_dark = '' AND logo_url != '';
