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
  applied_plugin_snapshot_id TEXT,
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
  run_id TEXT,
  run_status TEXT,
  result_delivery_state TEXT,
  last_run_event_id TEXT,
  comment_attachments_json TEXT,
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

CREATE TABLE IF NOT EXISTS critique_runs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  conversation_id TEXT,
  artifact_path TEXT,
  status TEXT NOT NULL CHECK (status IN
    ('shipped','below_threshold','timed_out','interrupted','degraded','failed','legacy','running')),
  score REAL,
  rounds_json TEXT NOT NULL DEFAULT '[]',
  transcript_path TEXT,
  protocol_version INTEGER NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_critique_runs_project
  ON critique_runs(project_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_critique_runs_status
  ON critique_runs(status);


CREATE TABLE IF NOT EXISTS media_tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN
    ('queued','running','done','failed','interrupted')),
  surface TEXT,
  model TEXT,
  progress_json TEXT NOT NULL DEFAULT '[]',
  file_json TEXT,
  error_json TEXT,
  started_at BIGINT NOT NULL,
  ended_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_media_tasks_project
  ON media_tasks(project_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_tasks_status
  ON media_tasks(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS installed_plugins (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  version TEXT NOT NULL,
  source_kind TEXT NOT NULL,
  source TEXT NOT NULL,
  pinned_ref TEXT,
  source_digest TEXT,
  source_marketplace_id TEXT,
  source_marketplace_entry_name TEXT,
  source_marketplace_entry_version TEXT,
  marketplace_trust TEXT,
  resolved_source TEXT,
  resolved_ref TEXT,
  manifest_digest TEXT,
  archive_integrity TEXT,
  bundled_content_digest TEXT,
  trust TEXT NOT NULL,
  capabilities_granted TEXT NOT NULL,
  manifest_json TEXT NOT NULL,
  fs_path TEXT NOT NULL,
  installed_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_installed_plugins_source_kind
  ON installed_plugins(source_kind);

CREATE TABLE IF NOT EXISTS plugin_marketplaces (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  spec_version TEXT NOT NULL DEFAULT '1.0.0',
  version TEXT NOT NULL DEFAULT '0.0.0',
  trust TEXT NOT NULL,
  manifest_json TEXT NOT NULL,
  added_at BIGINT NOT NULL,
  refreshed_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS applied_plugin_snapshots (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  conversation_id TEXT,
  run_id TEXT,
  plugin_id TEXT NOT NULL,
  plugin_spec_version TEXT NOT NULL DEFAULT '1.0.0',
  plugin_version TEXT NOT NULL,
  manifest_source_digest TEXT NOT NULL,
  source_marketplace_id TEXT,
  source_marketplace_entry_name TEXT,
  source_marketplace_entry_version TEXT,
  marketplace_trust TEXT,
  resolved_source TEXT,
  resolved_ref TEXT,
  archive_integrity TEXT,
  pinned_ref TEXT,
  task_kind TEXT NOT NULL,
  inputs_json TEXT NOT NULL,
  resolved_context_json TEXT NOT NULL,
  craft_requires_json TEXT NOT NULL DEFAULT '[]',
  pipeline_json TEXT,
  genui_surfaces_json TEXT NOT NULL DEFAULT '[]',
  capabilities_granted TEXT NOT NULL,
  capabilities_required TEXT NOT NULL DEFAULT '[]',
  assets_staged_json TEXT NOT NULL,
  connectors_required_json TEXT NOT NULL DEFAULT '[]',
  connectors_resolved_json TEXT NOT NULL DEFAULT '[]',
  mcp_servers_json TEXT NOT NULL DEFAULT '[]',
  plugin_title TEXT,
  plugin_description TEXT,
  query_text TEXT,
  status TEXT NOT NULL DEFAULT 'fresh',
  applied_at BIGINT NOT NULL,
  expires_at BIGINT,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_snapshots_project ON applied_plugin_snapshots(project_id);
CREATE INDEX IF NOT EXISTS idx_snapshots_run ON applied_plugin_snapshots(run_id);
CREATE INDEX IF NOT EXISTS idx_snapshots_plugin ON applied_plugin_snapshots(plugin_id, plugin_version);

CREATE TABLE IF NOT EXISTS run_devloop_iterations (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  stage_id TEXT NOT NULL,
  iteration INTEGER NOT NULL,
  artifact_diff_summary TEXT,
  critique_summary TEXT,
  tokens_used INTEGER,
  ended_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_devloop_run ON run_devloop_iterations(run_id);
CREATE INDEX IF NOT EXISTS idx_devloop_run_stage ON run_devloop_iterations(run_id, stage_id);

CREATE TABLE IF NOT EXISTS genui_surfaces (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  conversation_id TEXT,
  run_id TEXT,
  plugin_snapshot_id TEXT NOT NULL,
  surface_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  persist TEXT NOT NULL,
  schema_digest TEXT,
  value_json TEXT,
  status TEXT NOT NULL,
  responded_by TEXT,
  requested_at BIGINT NOT NULL,
  responded_at BIGINT,
  expires_at BIGINT,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (plugin_snapshot_id) REFERENCES applied_plugin_snapshots(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_genui_proj_surface ON genui_surfaces(project_id, surface_id);
CREATE INDEX IF NOT EXISTS idx_genui_conv_surface ON genui_surfaces(conversation_id, surface_id);
CREATE INDEX IF NOT EXISTS idx_genui_run ON genui_surfaces(run_id);

CREATE TABLE IF NOT EXISTS skill_plugin_candidates (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  run_id TEXT,
  conversation_id TEXT,
  assistant_message_id TEXT,
  fingerprint TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  confidence REAL NOT NULL,
  source_refs_json TEXT NOT NULL,
  provenance_json TEXT NOT NULL,
  draft_path TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  dismissed_at BIGINT,
  UNIQUE(project_id, fingerprint),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS registry_entries (
  backend_id TEXT NOT NULL,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  entry_json TEXT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (backend_id, name)
);

CREATE TABLE IF NOT EXISTS library_assets (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  storage TEXT NOT NULL DEFAULT 'owned',
  source_url TEXT,
  source_title TEXT,
  source_domain TEXT,
  captured_at BIGINT NOT NULL,
  archived_date TEXT NOT NULL,
  file_path TEXT,
  origin_project_id TEXT,
  rel_path TEXT,
  mime TEXT,
  width INTEGER,
  height INTEGER,
  size INTEGER,
  content_hash TEXT NOT NULL,
  caption TEXT,
  ocr_text TEXT,
  palette_json TEXT,
  tags_json TEXT,
  metadata_json TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE(content_hash)
);
CREATE INDEX IF NOT EXISTS idx_library_assets_archived
  ON library_assets(archived_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_library_assets_kind
  ON library_assets(kind, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_library_assets_domain
  ON library_assets(source_domain);
CREATE INDEX IF NOT EXISTS idx_library_assets_origin
  ON library_assets(origin_project_id);

CREATE TABLE IF NOT EXISTS library_asset_sources (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  source_kind TEXT NOT NULL,
  project_id TEXT,
  conversation_id TEXT,
  run_id TEXT,
  design_system_id TEXT,
  rel_path TEXT,
  created_at BIGINT NOT NULL,
  FOREIGN KEY(asset_id) REFERENCES library_assets(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_library_sources_asset
  ON library_asset_sources(asset_id);
CREATE INDEX IF NOT EXISTS idx_library_sources_project
  ON library_asset_sources(project_id);
CREATE INDEX IF NOT EXISTS idx_library_sources_ds
  ON library_asset_sources(design_system_id);

CREATE TABLE IF NOT EXISTS library_embeddings (
  asset_id TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  dim INTEGER NOT NULL,
  vector BYTEA NOT NULL,
  indexed_text TEXT,
  created_at BIGINT NOT NULL,
  FOREIGN KEY(asset_id) REFERENCES library_assets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS library_tasks (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  progress_json TEXT NOT NULL DEFAULT '[]',
  error_json TEXT,
  started_at BIGINT NOT NULL,
  ended_at BIGINT,
  FOREIGN KEY(asset_id) REFERENCES library_assets(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_library_tasks_asset
  ON library_tasks(asset_id);

CREATE TABLE IF NOT EXISTS library_tokens (
  token_hash TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  extension_origin TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  last_used_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS library_digests (
  date TEXT PRIMARY KEY,
  project_id TEXT,
  artifact_path TEXT,
  summary TEXT,
  created_at BIGINT NOT NULL
);