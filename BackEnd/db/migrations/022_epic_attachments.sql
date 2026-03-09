-- Epic attachments with metadata and vectorization tracking
CREATE TABLE IF NOT EXISTS epic_attachments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  epic_id         UUID NOT NULL,
  original_name   VARCHAR(500) NOT NULL,
  stored_path     VARCHAR(1000) NOT NULL,
  file_size       INTEGER DEFAULT 0,
  mime_type       VARCHAR(200) DEFAULT '',
  doc_type        VARCHAR(100) DEFAULT 'OTHER',
  description     TEXT DEFAULT '',
  document_id     UUID REFERENCES knowledge_documents(id) ON DELETE SET NULL,
  vectorized      BOOLEAN DEFAULT FALSE,
  chunk_count     INTEGER DEFAULT 0,
  uploaded_by     VARCHAR(200) DEFAULT '',
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_epic_attachments_epic ON epic_attachments(epic_id);
