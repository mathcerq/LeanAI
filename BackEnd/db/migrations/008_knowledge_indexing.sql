-- Knowledge Indices
CREATE TABLE IF NOT EXISTS knowledge_indices (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(200) NOT NULL UNIQUE,
  description   TEXT DEFAULT '',
  embedding_model VARCHAR(100) DEFAULT 'text-embedding-3-small',
  chunk_size    INTEGER DEFAULT 500,
  chunk_overlap INTEGER DEFAULT 50,
  status        VARCHAR(50) DEFAULT 'ACTIVE',
  doc_count     INTEGER DEFAULT 0,
  chunk_count   INTEGER DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Extend knowledge_documents with indexing fields
ALTER TABLE knowledge_documents
  ADD COLUMN IF NOT EXISTS index_id      UUID REFERENCES knowledge_indices(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS content_text  TEXT,
  ADD COLUMN IF NOT EXISTS chunk_count   INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS error_message TEXT;

-- Knowledge Chunks with embedding stored as JSONB float array
CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id   UUID NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  index_id      UUID NOT NULL REFERENCES knowledge_indices(id) ON DELETE CASCADE,
  chunk_order   INTEGER NOT NULL,
  chunk_text    TEXT NOT NULL,
  token_count   INTEGER DEFAULT 0,
  embedding     JSONB,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chunks_document ON knowledge_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_index ON knowledge_chunks(index_id);
CREATE INDEX IF NOT EXISTS idx_documents_index ON knowledge_documents(index_id);

-- Seed a default index
INSERT INTO knowledge_indices (id, name, description)
VALUES ('00000000-0000-0000-0000-000000000100', 'default', 'Índice padrão para documentos gerais')
ON CONFLICT (name) DO NOTHING;
