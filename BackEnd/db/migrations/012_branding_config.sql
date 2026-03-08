-- Branding configuration (singleton row)
CREATE TABLE IF NOT EXISTS branding_config (
  id VARCHAR(20) PRIMARY KEY DEFAULT 'default',
  logo_url TEXT DEFAULT '',
  btn_gradient_start VARCHAR(9) DEFAULT '#BFA15F',
  btn_gradient_end VARCHAR(9) DEFAULT '#BFA15F',
  border_color VARCHAR(9) DEFAULT '#27272A',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO branding_config (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;
