-- Postgres schema for Kreate, translated from apps/daemon/src/db.ts (SQLite).
--
-- Key translation notes:
-- - SQLite's dynamic-typed INTEGER columns holding millisecond epoch
--   timestamps are translated to BIGINT (Postgres's INTEGER is only 32-bit
--   and would overflow on real timestamp values).
-- - SQLite's implicit rowid/TEXT PRIMARY KEY pattern is preserved as-is;
--   Postgres handles TEXT primary keys natively.
-- - This file is the SCHEMA only. It does not yet include the daemon-side
--   connection/query code changes needed to actually use this schema —
--   that is a separate, much larger piece of work (SQLite's better-sqlite3
--   API is synchronous; Postgres's node-pg client is async, so every query
--   call site in the daemon needs to become async).

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  name TEXT NOT NULL,
  skill_id TEXT,
  design_system_id TEXT,
  pending_prompt TEXT,
  metadata_json TEXT,
  custom_instructions TEXT,
  applied_plugin_snapshot_id TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);

CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  source_project_id TEXT,
  files_json TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT,
  session_mode TEXT NOT NULL DEFAULT 'design',
  intent_signals_json TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_conv_project
  ON conversations(project_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS agent_sessions (
  conversation_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  stable_prompt_hash TEXT,
  stable_prompt_sections TEXT,
  model TEXT,
  cwd TEXT,
  last_message_id TEXT,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (conversation_id, agent_id),
  FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  agent_id TEXT,
  agent_name TEXT,
  result_delivery_state TEXT,
  events_json TEXT,
  attachments_json TEXT,
  produced_files_json TEXT,
  trace_object_files_json TEXT,
  feedback_json TEXT,
  pre_turn_file_names_json TEXT,
  session_mode TEXT,
  run_context_json TEXT,
  applied_plugin_snapshot_json TEXT,
  telemetry_finalized_at BIGINT,
  started_at BIGINT,
  ended_at BIGINT,
  position INTEGER NOT NULL,
  created_at BIGINT NOT NULL,
  FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_messages_conv
  ON messages(conversation_id, position);

CREATE TABLE IF NOT EXISTS preview_comments (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  element_id TEXT NOT NULL,
  selector TEXT NOT NULL,
  label TEXT NOT NULL,
  text TEXT NOT NULL,
  position_json TEXT NOT NULL,
  html_hint TEXT NOT NULL,
  selection_kind TEXT,
  member_count INTEGER,
  pod_members_json TEXT,
  style_json TEXT,
  attachments_json TEXT,
  slide_index INTEGER,
  slide_key INTEGER NOT NULL DEFAULT -1,
  note TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE(project_id, conversation_id, file_path, element_id, slide_key),
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_preview_comments_conversation
  ON preview_comments(project_id, conversation_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_preview_comments_conversation_created
  ON preview_comments(project_id, conversation_id, created_at ASC);

CREATE TABLE IF NOT EXISTS tabs (
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  position INTEGER NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(project_id, name),
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_tabs_project
  ON tabs(project_id, position);

CREATE TABLE IF NOT EXISTS tabs_state (
  project_id TEXT PRIMARY KEY,
  updated_at BIGINT NOT NULL,
  state_json TEXT,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS deployments (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  url TEXT NOT NULL,
  deployment_id TEXT,
  deployment_count INTEGER NOT NULL DEFAULT 1,
  target TEXT NOT NULL DEFAULT 'preview',
  status TEXT NOT NULL DEFAULT 'ready',
  status_message TEXT,
  reachable_at BIGINT,
  provider_metadata_json TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE(project_id, file_name, provider_id),
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_deployments_project
  ON deployments(project_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS routines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  prompt TEXT NOT NULL,
  schedule_kind TEXT NOT NULL,
  schedule_value TEXT NOT NULL,
  schedule_json TEXT,
  project_mode TEXT NOT NULL,
  project_id TEXT,
  skill_id TEXT,
  agent_id TEXT,
  context_json TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS routine_runs (
  id TEXT PRIMARY KEY,
  routine_id TEXT NOT NULL,
  trigger TEXT NOT NULL,
  status TEXT NOT NULL,
  project_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  agent_run_id TEXT NOT NULL,
  started_at BIGINT NOT NULL,
  completed_at BIGINT,
  summary TEXT,
  error TEXT,
  error_code TEXT,
  FOREIGN KEY(routine_id) REFERENCES routines(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_routine_runs_routine
  ON routine_runs(routine_id, started_at DESC);

CREATE TABLE IF NOT EXISTS routine_schedule_claims (
  routine_id TEXT NOT NULL,
  slot_at BIGINT NOT NULL,
  claimed_at BIGINT NOT NULL,
  PRIMARY KEY(routine_id, slot_at),
  FOREIGN KEY(routine_id) REFERENCES routines(id) ON DELETE CASCADE
);