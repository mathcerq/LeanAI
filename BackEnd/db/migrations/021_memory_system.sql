-- Memory System: Typed memories with conversation persistence
-- Memory types: fact, preference, state, summary, instruction, decision, entity, event

CREATE TYPE memory_type AS ENUM ('fact', 'preference', 'state', 'summary', 'instruction', 'decision', 'entity', 'event');

-- Core memory store — unified memory entries
CREATE TABLE IF NOT EXISTS memories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  memory_type memory_type NOT NULL,
  source TEXT NOT NULL,             -- e.g. 'agent_chat', 'assessment', 'knowledge', 'user', 'system'
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  epic_id UUID REFERENCES epics(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  session_id UUID,                  -- link to agent_sessions if applicable
  relevance_score NUMERIC(3,2) DEFAULT 1.00,
  expires_at TIMESTAMP,             -- NULL = permanent
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_memories_type ON memories(memory_type);
CREATE INDEX idx_memories_epic ON memories(epic_id);
CREATE INDEX idx_memories_user ON memories(user_id);
CREATE INDEX idx_memories_source ON memories(source);
CREATE INDEX idx_memories_created ON memories(created_at DESC);

-- Conversation messages — persists AI Advisor chat
CREATE TABLE IF NOT EXISTS conversation_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL,
  epic_id UUID REFERENCES epics(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  tool_calls TEXT[] DEFAULT '{}',
  memory_type memory_type DEFAULT 'event',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_conv_messages_conv ON conversation_messages(conversation_id);
CREATE INDEX idx_conv_messages_epic ON conversation_messages(epic_id);
CREATE INDEX idx_conv_messages_user ON conversation_messages(user_id);

-- Memory relationships — edges for the memory graph
CREATE TABLE IF NOT EXISTS memory_edges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_id UUID NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  target_id UUID NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  relation TEXT NOT NULL,           -- e.g. 'derived_from', 'influences', 'relates_to', 'part_of'
  weight NUMERIC(3,2) DEFAULT 1.00,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(source_id, target_id, relation)
);

CREATE INDEX idx_memory_edges_source ON memory_edges(source_id);
CREATE INDEX idx_memory_edges_target ON memory_edges(target_id);

-- System prompts — editable instructions
CREATE TABLE IF NOT EXISTS system_prompts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,        -- e.g. 'ai_advisor', 'assessment', 'business_case'
  prompt TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Seed default AI Advisor prompt
INSERT INTO system_prompts (name, prompt, description) VALUES
('ai_advisor',
 'You are LeanAI Assistant, an AI agent for the LeanAI Product Governance platform.
You help users manage product epics, initiatives, knowledge documents, resources, and governance policies.

You have access to tools that let you query the system. Use them to answer questions accurately.
Always prefer using tools over guessing. When the user asks about data, use the relevant tool first.

Respond in the same language the user writes in. Be concise and helpful.',
 'System prompt principal do AI Advisor — editável pelo Admin Console')
ON CONFLICT (name) DO NOTHING;

-- Updated_at trigger
CREATE TRIGGER trg_memories_updated_at BEFORE UPDATE ON memories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_system_prompts_updated_at BEFORE UPDATE ON system_prompts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
