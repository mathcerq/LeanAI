CREATE TYPE resource_type AS ENUM (
  'LLM',
  'PUBLIC_API',
  'PRIVATE_API',
  'WEBHOOK',
  'VECTOR_DB',
  'OTHER'
);

CREATE TYPE auth_type AS ENUM (
  'NONE',
  'API_KEY',
  'BASIC',
  'BEARER_TOKEN',
  'OAUTH2',
  'MTLS',
  'CUSTOM'
);

CREATE TYPE resource_status AS ENUM (
  'ACTIVE',
  'INACTIVE',
  'DEPRECATED'
);

CREATE TYPE prism_risk_level AS ENUM (
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL'
);

CREATE TYPE prism_decision AS ENUM (
  'ALLOW',
  'DENY',
  'CHALLENGE',
  'REVIEW'
);

CREATE TYPE access_result AS ENUM (
  'SUCCESS',
  'ERROR',
  'DENIED'
);

CREATE TABLE registered_resources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  type resource_type NOT NULL,
  base_url TEXT NOT NULL,
  auth_type auth_type NOT NULL,
  auth_config JSONB,
  description TEXT,
  status resource_status NOT NULL DEFAULT 'ACTIVE',
  created_by UUID NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE registered_services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  owner_team VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE service_resource_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_id UUID NOT NULL REFERENCES registered_services(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL REFERENCES registered_resources(id) ON DELETE RESTRICT,
  purpose TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT uq_service_resource UNIQUE (service_id, resource_id)
);

CREATE TABLE resource_access_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource_id UUID NOT NULL REFERENCES registered_resources(id) ON DELETE RESTRICT,
  service_id UUID NOT NULL REFERENCES registered_services(id) ON DELETE RESTRICT,
  operation VARCHAR(255) NOT NULL,
  actor_id UUID,
  request_id VARCHAR(255),
  result access_result NOT NULL,
  http_status_code INTEGER,
  error_message TEXT,
  prism_purpose TEXT NOT NULL,
  prism_data_classification VARCHAR(100) NOT NULL,
  prism_legal_basis VARCHAR(100),
  prism_risk_level prism_risk_level NOT NULL,
  prism_decision prism_decision NOT NULL,
  prism_policy_version VARCHAR(100) NOT NULL,
  prism_justification TEXT,
  metadata JSONB,
  accessed_at TIMESTAMP NOT NULL DEFAULT now(),
  CONSTRAINT fk_log_service_resource
    FOREIGN KEY (service_id, resource_id)
    REFERENCES service_resource_mappings(service_id, resource_id)
    ON DELETE RESTRICT
);

CREATE INDEX idx_registered_resources_type ON registered_resources(type);
CREATE INDEX idx_registered_resources_status ON registered_resources(status);
CREATE INDEX idx_srm_service_id ON service_resource_mappings(service_id);
CREATE INDEX idx_srm_resource_id ON service_resource_mappings(resource_id);
CREATE INDEX idx_access_logs_resource_id ON resource_access_logs(resource_id);
CREATE INDEX idx_access_logs_service_id ON resource_access_logs(service_id);
CREATE INDEX idx_access_logs_accessed_at ON resource_access_logs(accessed_at);
CREATE INDEX idx_access_logs_prism_risk ON resource_access_logs(prism_risk_level);

CREATE TRIGGER trg_registered_resources_updated_at
BEFORE UPDATE ON registered_resources
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
