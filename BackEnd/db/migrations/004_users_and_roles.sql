CREATE TYPE user_status AS ENUM ('ACTIVE', 'INVITED', 'BLOCKED');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(200)  NOT NULL,
  email         VARCHAR(320)  NOT NULL UNIQUE,
  password_hash VARCHAR(500)  NOT NULL,
  status        user_status   NOT NULL DEFAULT 'ACTIVE',
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(100) NOT NULL UNIQUE,
  permissions TEXT[]       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE user_roles (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);

-- Seed default roles
INSERT INTO roles (id, name, permissions) VALUES
  ('00000000-0000-0000-0000-000000000101', 'SUPER_ADMIN',        ARRAY['*']),
  ('00000000-0000-0000-0000-000000000102', 'ADMIN',              ARRAY['users:write','governance:write','resources:write','workflow:write','insights:read','dashboard:read','system:read']),
  ('00000000-0000-0000-0000-000000000103', 'GOVERNANCE_MANAGER', ARRAY['governance:write','workflow:write','insights:read','dashboard:read','system:read']),
  ('00000000-0000-0000-0000-000000000104', 'AI_MANAGER',         ARRAY['resources:write','dashboard:read','system:read']),
  ('00000000-0000-0000-0000-000000000105', 'KNOWLEDGE_MANAGER',  ARRAY['knowledge:write','dashboard:read','system:read']),
  ('00000000-0000-0000-0000-000000000106', 'VIEWER',             ARRAY['dashboard:read','system:read']);

-- Seed default admin user (password: admin123)
-- scrypt hash generated at startup via seed endpoint if not present
