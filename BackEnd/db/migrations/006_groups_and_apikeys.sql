-- Groups
CREATE TABLE IF NOT EXISTS groups (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(200) NOT NULL UNIQUE,
  description TEXT         DEFAULT '',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Group membership
CREATE TABLE IF NOT EXISTS group_members (
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, user_id)
);

-- API Keys
CREATE TABLE IF NOT EXISTS api_keys (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(200) NOT NULL,
  key_hash    VARCHAR(500) NOT NULL,
  key_prefix  VARCHAR(10)  NOT NULL,
  role_id     UUID         REFERENCES roles(id) ON DELETE SET NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
  expires_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Seed groups
INSERT INTO groups (name, description) VALUES
  ('Engineering', 'Product engineering team'),
  ('Governance Board', 'Policy and compliance reviewers'),
  ('Leadership', 'Executive leadership team')
ON CONFLICT DO NOTHING;
