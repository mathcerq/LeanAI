CREATE TABLE IF NOT EXISTS epic_comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  epic_id UUID NOT NULL REFERENCES epics(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  content TEXT NOT NULL,
  mentions UUID[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_epic_comments_epic ON epic_comments(epic_id);
CREATE INDEX IF NOT EXISTS idx_epic_comments_created ON epic_comments(created_at DESC);
