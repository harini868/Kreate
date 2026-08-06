// apps/daemon/src/pg-db.ts
//
// Postgres connection layer, built alongside the existing SQLite-based
// db.ts (not replacing it yet). This lets us develop and test the Postgres
// migration in isolation before cutting over any real query logic.

import pkg from 'pg';
import type { Pool as PgPool } from 'pg';
const { Pool } = pkg;

let pool: PgPool | null = null;

export function getPgPool(): PgPool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        'DATABASE_URL is not set. Set it to a Postgres connection string, e.g. ' +
        'postgres://kreate:devpassword@localhost:5432/kreate',
      );
    }
    pool = new Pool({ connectionString });
  }
  return pool;
}

export async function testPgConnection(): Promise<{ ok: boolean; version?: string; error?: string }> {
  try {
    const result = await getPgPool().query('SELECT version()');
    return { ok: true, version: result.rows[0]?.version };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export interface PgProject {
  id: string;
  userId: string | null;
  name: string;
  skillId: string | null;
  designSystemId: string | null;
  pendingPrompt: string | null;
  metadata: Record<string, unknown> | null;
  customInstructions: string | null;
  appliedPluginSnapshotId: string | null;
  createdAt: number;
  updatedAt: number;
}

export async function pgInsertProject(p: {
  id: string;
  userId?: string | null;
  name: string;
  skillId?: string | null;
  designSystemId?: string | null;
  pendingPrompt?: string | null;
  metadata?: Record<string, unknown> | null;
  customInstructions?: string | null;
  createdAt: number;
  updatedAt: number;
}): Promise<PgProject | null> {
  await getPgPool().query(
    `INSERT INTO projects
       (id, user_id, name, skill_id, design_system_id, pending_prompt,
        metadata_json, custom_instructions, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      p.id,
      p.userId ?? null,
      p.name,
      p.skillId ?? null,
      p.designSystemId ?? null,
      p.pendingPrompt ?? null,
      p.metadata ? JSON.stringify(p.metadata) : null,
      p.customInstructions ?? null,
      p.createdAt,
      p.updatedAt,
    ],
  );
  return pgGetProject(p.id);
}

export async function pgGetProject(id: string): Promise<PgProject | null> {
  const result = await getPgPool().query('SELECT * FROM projects WHERE id = $1', [id]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    skillId: row.skill_id,
    designSystemId: row.design_system_id,
    pendingPrompt: row.pending_prompt,
    metadata: row.metadata_json ? JSON.parse(row.metadata_json) : null,
    customInstructions: row.custom_instructions,
    appliedPluginSnapshotId: row.applied_plugin_snapshot_id,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function pgListProjects(): Promise<PgProject[]> {
  const result = await getPgPool().query('SELECT * FROM projects ORDER BY updated_at DESC');
  return result.rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    name: row.name,
    skillId: row.skill_id,
    designSystemId: row.design_system_id,
    pendingPrompt: row.pending_prompt,
    metadata: row.metadata_json ? JSON.parse(row.metadata_json) : null,
    customInstructions: row.custom_instructions,
    appliedPluginSnapshotId: row.applied_plugin_snapshot_id,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }));
}

export interface PgTemplate {
  id: string;
  name: string;
  description: string | null;
  sourceProjectId: string | null;
  files: Record<string, unknown>;
  createdAt: number;
}

export async function pgInsertTemplate(t: {
  id: string;
  name: string;
  description?: string | null;
  sourceProjectId?: string | null;
  files: Record<string, unknown>;
  createdAt: number;
}): Promise<PgTemplate | null> {
  await getPgPool().query(
    `INSERT INTO templates (id, name, description, source_project_id, files_json, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [t.id, t.name, t.description ?? null, t.sourceProjectId ?? null, JSON.stringify(t.files), t.createdAt],
  );
  return pgGetTemplate(t.id);
}

export async function pgGetTemplate(id: string): Promise<PgTemplate | null> {
  const result = await getPgPool().query('SELECT * FROM templates WHERE id = $1', [id]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    sourceProjectId: row.source_project_id,
    files: JSON.parse(row.files_json),
    createdAt: Number(row.created_at),
  };
}

export async function pgListTemplates(): Promise<PgTemplate[]> {
  const result = await getPgPool().query('SELECT * FROM templates ORDER BY created_at DESC');
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    sourceProjectId: row.source_project_id,
    files: JSON.parse(row.files_json),
    createdAt: Number(row.created_at),
  }));
}

export interface PgConversation {
  id: string;
  projectId: string;
  title: string | null;
  sessionMode: string;
  intentSignals: Record<string, unknown> | null;
  createdAt: number;
  updatedAt: number;
}

export async function pgInsertConversation(c: {
  id: string;
  projectId: string;
  title?: string | null;
  sessionMode?: string;
  intentSignals?: Record<string, unknown> | null;
  createdAt: number;
  updatedAt: number;
}): Promise<PgConversation | null> {
  await getPgPool().query(
    `INSERT INTO conversations (id, project_id, title, session_mode, intent_signals_json, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      c.id,
      c.projectId,
      c.title ?? null,
      c.sessionMode ?? 'design',
      c.intentSignals ? JSON.stringify(c.intentSignals) : null,
      c.createdAt,
      c.updatedAt,
    ],
  );
  return pgGetConversation(c.id);
}

export async function pgGetConversation(id: string): Promise<PgConversation | null> {
  const result = await getPgPool().query('SELECT * FROM conversations WHERE id = $1', [id]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    sessionMode: row.session_mode,
    intentSignals: row.intent_signals_json ? JSON.parse(row.intent_signals_json) : null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function pgListConversationsForProject(projectId: string): Promise<PgConversation[]> {
  const result = await getPgPool().query(
    'SELECT * FROM conversations WHERE project_id = $1 ORDER BY updated_at DESC',
    [projectId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    sessionMode: row.session_mode,
    intentSignals: row.intent_signals_json ? JSON.parse(row.intent_signals_json) : null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }));
}
export interface PgAgentSession {
  conversationId: string;
  agentId: string;
  sessionId: string;
  stablePromptHash: string | null;
  stablePromptSections: string | null;
  model: string | null;
  cwd: string | null;
  lastMessageId: string | null;
  updatedAt: number;
}

export async function pgUpsertAgentSession(s: {
  conversationId: string;
  agentId: string;
  sessionId: string;
  stablePromptHash?: string | null;
  stablePromptSections?: string | null;
  model?: string | null;
  cwd?: string | null;
  lastMessageId?: string | null;
  updatedAt: number;
}): Promise<PgAgentSession | null> {
  await getPgPool().query(
    `INSERT INTO agent_sessions
       (conversation_id, agent_id, session_id, stable_prompt_hash, stable_prompt_sections, model, cwd, last_message_id, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (conversation_id, agent_id) DO UPDATE SET
       session_id = EXCLUDED.session_id,
       stable_prompt_hash = EXCLUDED.stable_prompt_hash,
       stable_prompt_sections = EXCLUDED.stable_prompt_sections,
       model = EXCLUDED.model,
       cwd = EXCLUDED.cwd,
       last_message_id = EXCLUDED.last_message_id,
       updated_at = EXCLUDED.updated_at`,
    [
      s.conversationId,
      s.agentId,
      s.sessionId,
      s.stablePromptHash ?? null,
      s.stablePromptSections ?? null,
      s.model ?? null,
      s.cwd ?? null,
      s.lastMessageId ?? null,
      s.updatedAt,
    ],
  );
  return pgGetAgentSession(s.conversationId, s.agentId);
}

export async function pgGetAgentSession(conversationId: string, agentId: string): Promise<PgAgentSession | null> {
  const result = await getPgPool().query(
    'SELECT * FROM agent_sessions WHERE conversation_id = $1 AND agent_id = $2',
    [conversationId, agentId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    conversationId: row.conversation_id,
    agentId: row.agent_id,
    sessionId: row.session_id,
    stablePromptHash: row.stable_prompt_hash,
    stablePromptSections: row.stable_prompt_sections,
    model: row.model,
    cwd: row.cwd,
    lastMessageId: row.last_message_id,
    updatedAt: Number(row.updated_at),
  };
}

export interface PgMessage {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  agentId: string | null;
  agentName: string | null;
  resultDeliveryState: string | null;
  events: unknown | null;
  attachments: unknown | null;
  producedFiles: unknown | null;
  traceObjectFiles: unknown | null;
  feedback: unknown | null;
  preTurnFileNames: unknown | null;
  sessionMode: string | null;
  runContext: unknown | null;
  appliedPluginSnapshot: unknown | null;
  telemetryFinalizedAt: number | null;
  startedAt: number | null;
  endedAt: number | null;
  position: number;
  createdAt: number;
}

function rowToPgMessage(row: any): PgMessage {
  const parseJson = (v: string | null) => (v ? JSON.parse(v) : null);
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    agentId: row.agent_id,
    agentName: row.agent_name,
    resultDeliveryState: row.result_delivery_state,
    events: parseJson(row.events_json),
    attachments: parseJson(row.attachments_json),
    producedFiles: parseJson(row.produced_files_json),
    traceObjectFiles: parseJson(row.trace_object_files_json),
    feedback: parseJson(row.feedback_json),
    preTurnFileNames: parseJson(row.pre_turn_file_names_json),
    sessionMode: row.session_mode,
    runContext: parseJson(row.run_context_json),
    appliedPluginSnapshot: parseJson(row.applied_plugin_snapshot_json),
    telemetryFinalizedAt: row.telemetry_finalized_at !== null ? Number(row.telemetry_finalized_at) : null,
    startedAt: row.started_at !== null ? Number(row.started_at) : null,
    endedAt: row.ended_at !== null ? Number(row.ended_at) : null,
    position: Number(row.position),
    createdAt: Number(row.created_at),
  };
}

export async function pgInsertMessage(m: {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  agentId?: string | null;
  agentName?: string | null;
  position: number;
  createdAt: number;
}): Promise<PgMessage | null> {
  await getPgPool().query(
    `INSERT INTO messages (id, conversation_id, role, content, agent_id, agent_name, position, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [m.id, m.conversationId, m.role, m.content, m.agentId ?? null, m.agentName ?? null, m.position, m.createdAt],
  );
  return pgGetMessage(m.id);
}

export async function pgGetMessage(id: string): Promise<PgMessage | null> {
  const result = await getPgPool().query('SELECT * FROM messages WHERE id = $1', [id]);
  const row = result.rows[0];
  return row ? rowToPgMessage(row) : null;
}

export async function pgListMessagesForConversation(conversationId: string): Promise<PgMessage[]> {
  const result = await getPgPool().query(
    'SELECT * FROM messages WHERE conversation_id = $1 ORDER BY position ASC',
    [conversationId],
  );
  return result.rows.map(rowToPgMessage);
}

export interface PgPreviewComment {
  id: string;
  projectId: string;
  conversationId: string;
  filePath: string;
  elementId: string;
  selector: string;
  label: string;
  text: string;
  status: string;
  createdAt: number;
  updatedAt: number;
}

function rowToPgPreviewComment(row: any): PgPreviewComment {
  return {
    id: row.id,
    projectId: row.project_id,
    conversationId: row.conversation_id,
    filePath: row.file_path,
    elementId: row.element_id,
    selector: row.selector,
    label: row.label,
    text: row.text,
    status: row.status,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function pgInsertPreviewComment(c: {
  id: string;
  projectId: string;
  conversationId: string;
  filePath: string;
  elementId: string;
  selector: string;
  label: string;
  text: string;
  positionJson: string;
  htmlHint: string;
  note: string;
  status: string;
  slideKey?: number;
  createdAt: number;
  updatedAt: number;
}): Promise<PgPreviewComment | null> {
  await getPgPool().query(
    `INSERT INTO preview_comments
       (id, project_id, conversation_id, file_path, element_id, selector, label, text,
        position_json, html_hint, note, status, slide_key, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
    [
      c.id, c.projectId, c.conversationId, c.filePath, c.elementId, c.selector, c.label, c.text,
      c.positionJson, c.htmlHint, c.note, c.status, c.slideKey ?? -1, c.createdAt, c.updatedAt,
    ],
  );
  const result = await getPgPool().query('SELECT * FROM preview_comments WHERE id = $1', [c.id]);
  return result.rows[0] ? rowToPgPreviewComment(result.rows[0]) : null;
}

export async function pgListPreviewCommentsForConversation(
  projectId: string,
  conversationId: string,
): Promise<PgPreviewComment[]> {
  const result = await getPgPool().query(
    'SELECT * FROM preview_comments WHERE project_id = $1 AND conversation_id = $2 ORDER BY created_at ASC',
    [projectId, conversationId],
  );
  return result.rows.map(rowToPgPreviewComment);
}

export interface PgTab {
  projectId: string;
  name: string;
  position: number;
  isActive: boolean;
}

export async function pgUpsertTab(t: {
  projectId: string;
  name: string;
  position: number;
  isActive?: boolean;
}): Promise<void> {
  await getPgPool().query(
    `INSERT INTO tabs (project_id, name, position, is_active)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (project_id, name) DO UPDATE SET
       position = EXCLUDED.position,
       is_active = EXCLUDED.is_active`,
    [t.projectId, t.name, t.position, t.isActive ? 1 : 0],
  );
}

export async function pgListTabsForProject(projectId: string): Promise<PgTab[]> {
  const result = await getPgPool().query(
    'SELECT * FROM tabs WHERE project_id = $1 ORDER BY position ASC',
    [projectId],
  );
  return result.rows.map((row) => ({
    projectId: row.project_id,
    name: row.name,
    position: Number(row.position),
    isActive: row.is_active === 1,
  }));
}

export interface PgTabsState {
  projectId: string;
  updatedAt: number;
  state: unknown | null;
}

export async function pgUpsertTabsState(s: {
  projectId: string;
  updatedAt: number;
  state?: unknown | null;
}): Promise<void> {
  await getPgPool().query(
    `INSERT INTO tabs_state (project_id, updated_at, state_json)
     VALUES ($1, $2, $3)
     ON CONFLICT (project_id) DO UPDATE SET
       updated_at = EXCLUDED.updated_at,
       state_json = EXCLUDED.state_json`,
    [s.projectId, s.updatedAt, s.state ? JSON.stringify(s.state) : null],
  );
}

export async function pgGetTabsState(projectId: string): Promise<PgTabsState | null> {
  const result = await getPgPool().query('SELECT * FROM tabs_state WHERE project_id = $1', [projectId]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    projectId: row.project_id,
    updatedAt: Number(row.updated_at),
    state: row.state_json ? JSON.parse(row.state_json) : null,
  };
}

export interface PgDeployment {
  id: string;
  projectId: string;
  fileName: string;
  providerId: string;
  url: string;
  deploymentId: string | null;
  deploymentCount: number;
  target: string;
  status: string;
  statusMessage: string | null;
  reachableAt: number | null;
  createdAt: number;
  updatedAt: number;
}

function rowToPgDeployment(row: any): PgDeployment {
  return {
    id: row.id,
    projectId: row.project_id,
    fileName: row.file_name,
    providerId: row.provider_id,
    url: row.url,
    deploymentId: row.deployment_id,
    deploymentCount: Number(row.deployment_count),
    target: row.target,
    status: row.status,
    statusMessage: row.status_message,
    reachableAt: row.reachable_at !== null ? Number(row.reachable_at) : null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function pgUpsertDeployment(d: {
  id: string;
  projectId: string;
  fileName: string;
  providerId: string;
  url: string;
  deploymentId?: string | null;
  target?: string;
  status?: string;
  statusMessage?: string | null;
  createdAt: number;
  updatedAt: number;
}): Promise<PgDeployment | null> {
  await getPgPool().query(
    `INSERT INTO deployments
       (id, project_id, file_name, provider_id, url, deployment_id, target, status, status_message, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (project_id, file_name, provider_id) DO UPDATE SET
       url = EXCLUDED.url,
       deployment_id = EXCLUDED.deployment_id,
       status = EXCLUDED.status,
       status_message = EXCLUDED.status_message,
       updated_at = EXCLUDED.updated_at`,
    [
      d.id, d.projectId, d.fileName, d.providerId, d.url, d.deploymentId ?? null,
      d.target ?? 'preview', d.status ?? 'ready', d.statusMessage ?? null, d.createdAt, d.updatedAt,
    ],
  );
  const result = await getPgPool().query('SELECT * FROM deployments WHERE id = $1', [d.id]);
  return result.rows[0] ? rowToPgDeployment(result.rows[0]) : null;
}

export async function pgListDeploymentsForProject(projectId: string): Promise<PgDeployment[]> {
  const result = await getPgPool().query(
    'SELECT * FROM deployments WHERE project_id = $1 ORDER BY updated_at DESC',
    [projectId],
  );
  return result.rows.map(rowToPgDeployment);
}

export interface PgRoutine {
  id: string;
  name: string;
  prompt: string;
  scheduleKind: string;
  scheduleValue: string;
  projectMode: string;
  projectId: string | null;
  skillId: string | null;
  agentId: string | null;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

function rowToPgRoutine(row: any): PgRoutine {
  return {
    id: row.id,
    name: row.name,
    prompt: row.prompt,
    scheduleKind: row.schedule_kind,
    scheduleValue: row.schedule_value,
    projectMode: row.project_mode,
    projectId: row.project_id,
    skillId: row.skill_id,
    agentId: row.agent_id,
    enabled: row.enabled === 1,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function pgInsertRoutine(r: {
  id: string;
  name: string;
  prompt: string;
  scheduleKind: string;
  scheduleValue: string;
  projectMode: string;
  projectId?: string | null;
  skillId?: string | null;
  agentId?: string | null;
  enabled?: boolean;
  createdAt: number;
  updatedAt: number;
}): Promise<PgRoutine | null> {
  await getPgPool().query(
    `INSERT INTO routines
       (id, name, prompt, schedule_kind, schedule_value, project_mode, project_id, skill_id, agent_id, enabled, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      r.id, r.name, r.prompt, r.scheduleKind, r.scheduleValue, r.projectMode,
      r.projectId ?? null, r.skillId ?? null, r.agentId ?? null,
      r.enabled === false ? 0 : 1, r.createdAt, r.updatedAt,
    ],
  );
  const result = await getPgPool().query('SELECT * FROM routines WHERE id = $1', [r.id]);
  return result.rows[0] ? rowToPgRoutine(result.rows[0]) : null;
}

export async function pgListRoutines(): Promise<PgRoutine[]> {
  const result = await getPgPool().query('SELECT * FROM routines ORDER BY created_at DESC');
  return result.rows.map(rowToPgRoutine);
}

export interface PgRoutineRun {
  id: string;
  routineId: string;
  trigger: string;
  status: string;
  projectId: string;
  conversationId: string;
  agentRunId: string;
  startedAt: number;
  completedAt: number | null;
  summary: string | null;
  error: string | null;
}

export async function pgInsertRoutineRun(r: {
  id: string;
  routineId: string;
  trigger: string;
  status: string;
  projectId: string;
  conversationId: string;
  agentRunId: string;
  startedAt: number;
}): Promise<void> {
  await getPgPool().query(
    `INSERT INTO routine_runs (id, routine_id, trigger, status, project_id, conversation_id, agent_run_id, started_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [r.id, r.routineId, r.trigger, r.status, r.projectId, r.conversationId, r.agentRunId, r.startedAt],
  );
}

export async function pgListRoutineRuns(routineId: string): Promise<PgRoutineRun[]> {
  const result = await getPgPool().query(
    'SELECT * FROM routine_runs WHERE routine_id = $1 ORDER BY started_at DESC',
    [routineId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    routineId: row.routine_id,
    trigger: row.trigger,
    status: row.status,
    projectId: row.project_id,
    conversationId: row.conversation_id,
    agentRunId: row.agent_run_id,
    startedAt: Number(row.started_at),
    completedAt: row.completed_at !== null ? Number(row.completed_at) : null,
    summary: row.summary,
    error: row.error,
  }));
}

export async function pgClaimRoutineSchedule(routineId: string, slotAt: number, claimedAt: number): Promise<boolean> {
  try {
    await getPgPool().query(
      `INSERT INTO routine_schedule_claims (routine_id, slot_at, claimed_at) VALUES ($1, $2, $3)`,
      [routineId, slotAt, claimedAt],
    );
    return true;
  } catch {
    // Composite primary key violation means this slot was already claimed —
    // this is the expected way to detect "someone else already ran this."
    return false;
  }
}

export async function pgUpsertMessage(
  conversationId: string,
  m: {
    id: string;
    role: string;
    content: string;
    agentId?: string | null;
    agentName?: string | null;
  },
): Promise<PgMessage | null> {
  const posResult = await getPgPool().query(
    'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM messages WHERE conversation_id = $1',
    [conversationId],
  );
  const position = posResult.rows[0]?.next_pos ?? 0;
  await getPgPool().query(
    `INSERT INTO messages (id, conversation_id, role, content, agent_id, agent_name, position, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO UPDATE SET
       role = EXCLUDED.role,
       content = EXCLUDED.content,
       agent_id = EXCLUDED.agent_id,
       agent_name = EXCLUDED.agent_name`,
    [m.id, conversationId, m.role, m.content, m.agentId ?? null, m.agentName ?? null, position, Date.now()],
  );
  return pgGetMessage(m.id);
}

export async function pgUpdateConversation(
  id: string,
  patch: { title?: string | null; sessionMode?: string },
): Promise<PgConversation | null> {
  const existing = await pgGetConversation(id);
  if (!existing) return null;
  await getPgPool().query(
    `UPDATE conversations SET title = $1, session_mode = $2, updated_at = $3 WHERE id = $4`,
    [
      patch.title !== undefined ? patch.title : existing.title,
      patch.sessionMode !== undefined ? patch.sessionMode : existing.sessionMode,
      Date.now(),
      id,
    ],
  );
  return pgGetConversation(id);
}

export async function pgDeleteConversation(id: string): Promise<void> {
  await getPgPool().query('DELETE FROM conversations WHERE id = $1', [id]);
}