// a
// ps/daemon/src/pg-db.ts
//
// Postgres connection layer, built alongside the existing SQLite-based
// db.ts (not replacing it yet). This lets us develop and test the Postgres
// migration in isolation before cutting over any real query logic.
import { randomUUID } from 'node:crypto';
import pkg from 'pg';
import type { Pool as PgPool } from 'pg';
import { parseRoundsPayload, serializeRoundsPayload } from './critique/persistence.js';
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
    startedAt?: number | null;
    endedAt?: number | null;
    runId?: string | null;
    runStatus?: string | null;
  },
): Promise<PgMessage | null> {
  const posResult = await getPgPool().query(
    'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM messages WHERE conversation_id = $1',
    [conversationId],
  );
  const position = posResult.rows[0]?.next_pos ?? 0;
   await getPgPool().query(
    `INSERT INTO messages (id, conversation_id, role, content, agent_id, agent_name, started_at, ended_at, run_id, run_status, position, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     ON CONFLICT (id) DO UPDATE SET
       role = EXCLUDED.role,
       content = EXCLUDED.content,
       agent_id = EXCLUDED.agent_id,
       agent_name = EXCLUDED.agent_name,
       started_at = EXCLUDED.started_at,
       ended_at = EXCLUDED.ended_at,
       run_id = EXCLUDED.run_id,
       run_status = EXCLUDED.run_status`,
    [
      m.id, conversationId, m.role, m.content, m.agentId ?? null, m.agentName ?? null,
      m.startedAt ?? null, m.endedAt ?? null, m.runId ?? null, m.runStatus ?? null, position, Date.now(),
    ],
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

export async function pgInsertCritiqueRun(input: {
  id: string;
  projectId: string;
  conversationId?: string | null;
  artifactPath?: string | null;
  status: string;
  score?: number | null;
  rounds?: unknown[];
  transcriptPath?: string | null;
  protocolVersion: number;
  createdAt?: number;
  updatedAt?: number;
}) {
  const now = Date.now();
  await getPgPool().query(
    `INSERT INTO critique_runs
       (id, project_id, conversation_id, artifact_path, status, score,
        rounds_json, transcript_path, protocol_version, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      input.id, input.projectId, input.conversationId ?? null, input.artifactPath ?? null,
      input.status, input.score ?? null, JSON.stringify(input.rounds ?? []),
      input.transcriptPath ?? null, input.protocolVersion,
      input.createdAt ?? now, input.updatedAt ?? now,
    ],
  );
  return pgGetCritiqueRun(input.id);
}

export async function pgGetCritiqueRun(id: string) {
  const result = await getPgPool().query('SELECT * FROM critique_runs WHERE id = $1', [id]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    conversationId: row.conversation_id,
    artifactPath: row.artifact_path,
    status: row.status,
    score: row.score,
    rounds: JSON.parse(row.rounds_json),
    transcriptPath: row.transcript_path,
    protocolVersion: Number(row.protocol_version),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function pgListCritiqueRuns(projectId: string) {
  const result = await getPgPool().query(
    'SELECT * FROM critique_runs WHERE project_id = $1 ORDER BY updated_at DESC',
    [projectId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    projectId: row.project_id,
    conversationId: row.conversation_id,
    artifactPath: row.artifact_path,
    status: row.status,
    score: row.score,
    rounds: JSON.parse(row.rounds_json),
    transcriptPath: row.transcript_path,
    protocolVersion: Number(row.protocol_version),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }));
}

export async function pgDeleteCritiqueRun(id: string): Promise<void> {
  await getPgPool().query('DELETE FROM critique_runs WHERE id = $1', [id]);
}

export async function pgMarkRunInterruptedRecovery(
  id: string,
  roundsJsonPayload: string,
  now: number = Date.now(),
): Promise<boolean> {
  const result = await getPgPool().query(
    `UPDATE critique_runs
        SET status = 'interrupted', rounds_json = $1, updated_at = $2
      WHERE id = $3 AND status = 'running'`,
    [roundsJsonPayload, now, id],
  );
  return (result.rowCount ?? 0) > 0;
}

// Postgres transaction pattern: unlike better-sqlite3's synchronous
// db.transaction(() => {...}) wrapper, pg requires manually acquiring a
// dedicated client, explicitly running BEGIN/COMMIT/ROLLBACK, and always
// releasing the client back to the pool when done (success or failure).
export async function pgReconcileStaleRuns(
  staleAfterMs: number,
  now: number = Date.now(),
): Promise<number> {
  const cutoff = now - staleAfterMs;
  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');
    const staleResult = await client.query(
      `SELECT * FROM critique_runs WHERE status = 'running' AND updated_at < $1`,
      [cutoff],
    );
    const staleRows = staleResult.rows;
    if (staleRows.length === 0) {
      await client.query('COMMIT');
      return 0;
    }
    for (const raw of staleRows) {
      // NOTE: parseRoundsPayload/serializeRoundsPayload are existing helper
      // functions from critique/persistence.ts — reuse them as-is here,
      // this file doesn't need its own copy of that logic.
      const { rounds } = parseRoundsPayload(raw.rounds_json);
      const newPayload = serializeRoundsPayload(rounds, 'daemon_restart');
      await client.query(
        `UPDATE critique_runs SET status = 'interrupted', rounds_json = $1, updated_at = $2 WHERE id = $3`,
        [newPayload, now, raw.id],
      );
    }
    await client.query('COMMIT');
    return staleRows.length;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function pgInsertMediaTask(input: {
  id: string;
  projectId: string;
  status?: string;
  surface?: string | null;
  model?: string | null;
  progress?: unknown[];
  file?: unknown | null;
  error?: unknown | null;
  startedAt?: number;
  endedAt?: number | null;
  createdAt?: number;
  updatedAt?: number;
}) {
  const now = Date.now();
  const status = input.status ?? 'queued';
  const startedAt = input.startedAt ?? now;
  await getPgPool().query(
    `INSERT INTO media_tasks
       (id, project_id, status, surface, model, progress_json, file_json,
        error_json, started_at, ended_at, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      input.id, input.projectId, status, input.surface ?? null, input.model ?? null,
      JSON.stringify(input.progress ?? []),
      input.file ? JSON.stringify(input.file) : null,
      input.error ? JSON.stringify(input.error) : null,
      startedAt, input.endedAt ?? null, input.createdAt ?? startedAt, input.updatedAt ?? now,
    ],
  );
  return pgGetMediaTask(input.id);
}

export async function pgGetMediaTask(id: string) {
  const result = await getPgPool().query('SELECT * FROM media_tasks WHERE id = $1', [id]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    status: row.status,
    surface: row.surface,
    model: row.model,
    progress: JSON.parse(row.progress_json),
    file: row.file_json ? JSON.parse(row.file_json) : null,
    error: row.error_json ? JSON.parse(row.error_json) : null,
    startedAt: Number(row.started_at),
    endedAt: row.ended_at !== null ? Number(row.ended_at) : null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function pgListMediaTasksByProject(
  projectId: string,
  options: { includeTerminal?: boolean } = {},
) {
  const TERMINAL_STATUSES = new Set(['done', 'failed', 'interrupted']);
  const includeTerminal = options.includeTerminal === true;
  const result = await getPgPool().query(
    'SELECT * FROM media_tasks WHERE project_id = $1 ORDER BY started_at DESC',
    [projectId],
  );
  return result.rows
    .map((row) => ({
      id: row.id, projectId: row.project_id, status: row.status, surface: row.surface,
      model: row.model, progress: JSON.parse(row.progress_json),
      file: row.file_json ? JSON.parse(row.file_json) : null,
      error: row.error_json ? JSON.parse(row.error_json) : null,
      startedAt: Number(row.started_at),
      endedAt: row.ended_at !== null ? Number(row.ended_at) : null,
      createdAt: Number(row.created_at), updatedAt: Number(row.updated_at),
    }))
    .filter((row) => includeTerminal || !TERMINAL_STATUSES.has(row.status));
}

export async function pgListRecentMediaTasks(options: { terminalTtlMs: number; now?: number }) {
  const now = options.now ?? Date.now();
  const cutoff = now - options.terminalTtlMs;
  const result = await getPgPool().query(
    `SELECT * FROM media_tasks
      WHERE status IN ('queued', 'running')
         OR COALESCE(ended_at, updated_at) >= $1
      ORDER BY started_at DESC`,
    [cutoff],
  );
  return result.rows.map((row) => ({
    id: row.id, projectId: row.project_id, status: row.status, surface: row.surface,
    model: row.model, progress: JSON.parse(row.progress_json),
    file: row.file_json ? JSON.parse(row.file_json) : null,
    error: row.error_json ? JSON.parse(row.error_json) : null,
    startedAt: Number(row.started_at),
    endedAt: row.ended_at !== null ? Number(row.ended_at) : null,
    createdAt: Number(row.created_at), updatedAt: Number(row.updated_at),
  }));
}

export async function pgDeleteMediaTask(id: string): Promise<void> {
  await getPgPool().query('DELETE FROM media_tasks WHERE id = $1', [id]);
}

export async function pgReconcileMediaTasksOnBoot(
  options: { terminalTtlMs: number; now?: number },
): Promise<{ interrupted: number; deleted: number }> {
  const now = options.now ?? Date.now();
  const cutoff = now - options.terminalTtlMs;
  const interruptedError = {
    message: 'media task interrupted by daemon restart',
    status: 5,
    code: 'DAEMON_RESTART',
  };
  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');
    const interruptedResult = await client.query(
      `UPDATE media_tasks
          SET status = 'interrupted', error_json = $1, ended_at = COALESCE(ended_at, $2), updated_at = $2
        WHERE status IN ('queued', 'running')`,
      [JSON.stringify(interruptedError), now],
    );
    const deletedResult = await client.query(
      `DELETE FROM media_tasks
        WHERE status IN ('done', 'failed', 'interrupted')
          AND COALESCE(ended_at, updated_at) < $1`,
      [cutoff],
    );
    await client.query('COMMIT');
    return { interrupted: interruptedResult.rowCount ?? 0, deleted: deletedResult.rowCount ?? 0 };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

function rowToPgInstalledPlugin(row: any) {
  const manifest = JSON.parse(row.manifest_json || '{}');
  const capabilities = JSON.parse(row.capabilities_granted || '[]');
  return {
    id: String(row.id),
    title: String(row.title),
    version: String(row.version),
    sourceKind: row.source_kind,
    source: String(row.source),
    pinnedRef: row.pinned_ref ?? undefined,
    sourceDigest: row.source_digest ?? undefined,
    sourceMarketplaceId: row.source_marketplace_id ?? undefined,
    sourceMarketplaceEntryName: row.source_marketplace_entry_name ?? undefined,
    sourceMarketplaceEntryVersion: row.source_marketplace_entry_version ?? undefined,
    marketplaceTrust: row.marketplace_trust ?? undefined,
    resolvedSource: row.resolved_source ?? undefined,
    resolvedRef: row.resolved_ref ?? undefined,
    manifestDigest: row.manifest_digest ?? undefined,
    archiveIntegrity: row.archive_integrity ?? undefined,
    trust: row.trust,
    capabilitiesGranted: Array.isArray(capabilities) ? capabilities : [],
    manifest,
    fsPath: String(row.fs_path),
    installedAt: Number(row.installed_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function pgGetInstalledPlugin(id: string) {
  const result = await getPgPool().query('SELECT * FROM installed_plugins WHERE id = $1', [id]);
  return result.rows[0] ? rowToPgInstalledPlugin(result.rows[0]) : null;
}

export async function pgUpsertInstalledPlugin(record: {
  id: string; title: string; version: string; sourceKind: string; source: string;
  pinnedRef?: string | null | undefined; sourceDigest?: string | null | undefined;
  sourceMarketplaceId?: string | null | undefined;
  sourceMarketplaceEntryName?: string | null | undefined;
  sourceMarketplaceEntryVersion?: string | null | undefined;
  marketplaceTrust?: string | null | undefined; resolvedSource?: string | null | undefined;
  resolvedRef?: string | null | undefined;
  manifestDigest?: string | null | undefined; archiveIntegrity?: string | null | undefined; trust: string;
  capabilitiesGranted?: string[]; manifest: unknown; fsPath: string;
  installedAt: number; updatedAt: number;
}): Promise<void> {
  await getPgPool().query(
    `INSERT INTO installed_plugins (
       id, title, version, source_kind, source, pinned_ref, source_digest,
       source_marketplace_id, source_marketplace_entry_name,
       source_marketplace_entry_version, marketplace_trust, resolved_source,
       resolved_ref, manifest_digest, archive_integrity,
       trust, capabilities_granted, manifest_json, fs_path, installed_at, updated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
     ON CONFLICT (id) DO UPDATE SET
       title = excluded.title, version = excluded.version, source_kind = excluded.source_kind,
       source = excluded.source, pinned_ref = excluded.pinned_ref, source_digest = excluded.source_digest,
       source_marketplace_id = excluded.source_marketplace_id,
       source_marketplace_entry_name = excluded.source_marketplace_entry_name,
       source_marketplace_entry_version = excluded.source_marketplace_entry_version,
       marketplace_trust = excluded.marketplace_trust, resolved_source = excluded.resolved_source,
       resolved_ref = excluded.resolved_ref, manifest_digest = excluded.manifest_digest,
       archive_integrity = excluded.archive_integrity, trust = excluded.trust,
       capabilities_granted = excluded.capabilities_granted, manifest_json = excluded.manifest_json,
       fs_path = excluded.fs_path, updated_at = excluded.updated_at`,
    [
      record.id, record.title, record.version, record.sourceKind, record.source,
      record.pinnedRef ?? null, record.sourceDigest ?? null, record.sourceMarketplaceId ?? null,
      record.sourceMarketplaceEntryName ?? null, record.sourceMarketplaceEntryVersion ?? null,
      record.marketplaceTrust ?? null, record.resolvedSource ?? null, record.resolvedRef ?? null,
      record.manifestDigest ?? null, record.archiveIntegrity ?? null, record.trust,
      JSON.stringify(record.capabilitiesGranted ?? []), JSON.stringify(record.manifest),
      record.fsPath, record.installedAt, record.updatedAt,
    ],
  );
}

export async function pgListInstalledPlugins() {
  const result = await getPgPool().query('SELECT * FROM installed_plugins ORDER BY title ASC');
  return result.rows.map(rowToPgInstalledPlugin);
}

function normalizePgMarketplaceRow(r: any) {
  const manifest = JSON.parse(r.manifest_json || '{}');
  return {
    id: r.id,
    url: r.url,
    specVersion: r.spec_version || manifest.specVersion,
    version: r.version === '0.0.0' ? manifest.version : r.version,
    trust: r.trust,
    manifest,
    addedAt: Number(r.added_at),
    refreshedAt: Number(r.refreshed_at),
  };
}

export async function pgListMarketplaces() {
  const result = await getPgPool().query(
    'SELECT id, url, spec_version, version, trust, manifest_json, added_at, refreshed_at FROM plugin_marketplaces ORDER BY added_at ASC',
  );
  return result.rows.map(normalizePgMarketplaceRow);
}

export async function pgGetMarketplace(id: string) {
  const result = await getPgPool().query(
    'SELECT id, url, spec_version, version, trust, manifest_json, added_at, refreshed_at FROM plugin_marketplaces WHERE id = $1',
    [id],
  );
  return result.rows[0] ? normalizePgMarketplaceRow(result.rows[0]) : null;
}

export async function pgRemoveMarketplace(id: string): Promise<boolean> {
  const result = await getPgPool().query('DELETE FROM plugin_marketplaces WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function pgSetMarketplaceTrust(id: string, trust: string) {
  const result = await getPgPool().query('UPDATE plugin_marketplaces SET trust = $1 WHERE id = $2', [trust, id]);
  if ((result.rowCount ?? 0) === 0) return null;
  return pgGetMarketplace(id);
}

export async function pgRefreshMarketplaceRow(
  id: string,
  data: { url: string; specVersion: string; version: string; manifestJson: string; refreshedAt: number },
): Promise<void> {
  await getPgPool().query(
    `UPDATE plugin_marketplaces SET url = $1, spec_version = $2, version = $3, manifest_json = $4, refreshed_at = $5 WHERE id = $6`,
    [data.url, data.specVersion, data.version, data.manifestJson, data.refreshedAt, id],
  );
}

function pgParseJsonOr<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string' || value.length === 0) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}
function pgParseJsonOrUndefined<T>(value: unknown): T | undefined {
  if (typeof value !== 'string' || value.length === 0) return undefined;
  try { return JSON.parse(value) as T; } catch { return undefined; }
}

function rowToPgSnapshot(row: any) {
  return {
    snapshotId: String(row.id),
    pluginId: String(row.plugin_id),
    pluginSpecVersion: row.plugin_spec_version ?? undefined,
    pluginVersion: String(row.plugin_version),
    manifestSourceDigest: String(row.manifest_source_digest),
    sourceMarketplaceId: row.source_marketplace_id ?? undefined,
    sourceMarketplaceEntryName: row.source_marketplace_entry_name ?? undefined,
    sourceMarketplaceEntryVersion: row.source_marketplace_entry_version ?? undefined,
    marketplaceTrust: row.marketplace_trust ?? undefined,
    resolvedSource: row.resolved_source ?? undefined,
    resolvedRef: row.resolved_ref ?? undefined,
    archiveIntegrity: row.archive_integrity ?? undefined,
    pinnedRef: row.pinned_ref ?? undefined,
    inputs: pgParseJsonOr(row.inputs_json, {}),
    resolvedContext: pgParseJsonOr(row.resolved_context_json, { items: [] }),
    craftRequires: pgParseJsonOr(row.craft_requires_json, []),
    capabilitiesGranted: pgParseJsonOr(row.capabilities_granted, []),
    capabilitiesRequired: pgParseJsonOr(row.capabilities_required, []),
    assetsStaged: pgParseJsonOr(row.assets_staged_json, []),
    taskKind: row.task_kind,
    appliedAt: Number(row.applied_at),
    connectorsRequired: pgParseJsonOr(row.connectors_required_json, []),
    connectorsResolved: pgParseJsonOr(row.connectors_resolved_json, []),
    mcpServers: pgParseJsonOr(row.mcp_servers_json, []),
    pipeline: pgParseJsonOrUndefined(row.pipeline_json),
    genuiSurfaces: pgParseJsonOr(row.genui_surfaces_json, []),
    pluginTitle: row.plugin_title ?? undefined,
    pluginDescription: row.plugin_description ?? undefined,
    query: row.query_text ?? undefined,
    status: row.status === 'stale' ? 'stale' : 'fresh',
  };
}

export async function pgGetSnapshot(snapshotId: string) {
  const result = await getPgPool().query('SELECT * FROM applied_plugin_snapshots WHERE id = $1', [snapshotId]);
  return result.rows[0] ? rowToPgSnapshot(result.rows[0]) : null;
}

export async function pgListSnapshotsForProject(projectId: string) {
  const result = await getPgPool().query(
    'SELECT * FROM applied_plugin_snapshots WHERE project_id = $1 ORDER BY applied_at DESC',
    [projectId],
  );
  return result.rows.map(rowToPgSnapshot);
}

export async function pgCreateSnapshot(input: {
  id: string;
  projectId: string;
  conversationId?: string | null;
  runId?: string | null;
  pluginId: string;
  pluginSpecVersion?: string;
  pluginVersion: string;
  manifestSourceDigest: string;
  sourceMarketplaceId?: string | null;
  sourceMarketplaceEntryName?: string | null;
  sourceMarketplaceEntryVersion?: string | null;
  marketplaceTrust?: string | null;
  resolvedSource?: string | null;
  resolvedRef?: string | null;
  archiveIntegrity?: string | null;
  pinnedRef?: string | null;
  taskKind: string;
  inputs: unknown;
  resolvedContext: unknown;
  craftRequires?: unknown[];
  pipeline?: unknown;
  genuiSurfaces?: unknown[];
  capabilitiesGranted: unknown[];
  capabilitiesRequired: unknown[];
  assetsStaged: unknown[];
  connectorsRequired: unknown[];
  connectorsResolved: unknown[];
  mcpServers: unknown[];
  pluginTitle?: string | null | undefined;
  pluginDescription?: string | null | undefined;
  query?: string | null | undefined;
  appliedAt: number;
  expiresAt: number | null;
}) {
  await getPgPool().query(
    `INSERT INTO applied_plugin_snapshots (
       id, project_id, conversation_id, run_id, plugin_id, plugin_spec_version, plugin_version,
       manifest_source_digest, source_marketplace_id, source_marketplace_entry_name,
       source_marketplace_entry_version, marketplace_trust, resolved_source,
       resolved_ref, archive_integrity, pinned_ref, task_kind,
       inputs_json, resolved_context_json, craft_requires_json, pipeline_json, genui_surfaces_json,
       capabilities_granted, capabilities_required, assets_staged_json,
       connectors_required_json, connectors_resolved_json, mcp_servers_json,
       plugin_title, plugin_description, query_text,
       status, applied_at, expires_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,'fresh',$32,$33)`,
    [
      input.id, input.projectId, input.conversationId ?? null, input.runId ?? null, input.pluginId,
      input.pluginSpecVersion ?? '1.0.0', input.pluginVersion, input.manifestSourceDigest,
      input.sourceMarketplaceId ?? null, input.sourceMarketplaceEntryName ?? null,
      input.sourceMarketplaceEntryVersion ?? null, input.marketplaceTrust ?? null,
      input.resolvedSource ?? null, input.resolvedRef ?? null, input.archiveIntegrity ?? null,
      input.pinnedRef ?? null, input.taskKind,
      JSON.stringify(input.inputs), JSON.stringify(input.resolvedContext),
      JSON.stringify(input.craftRequires ?? []), input.pipeline ? JSON.stringify(input.pipeline) : null,
      JSON.stringify(input.genuiSurfaces ?? []), JSON.stringify(input.capabilitiesGranted),
      JSON.stringify(input.capabilitiesRequired), JSON.stringify(input.assetsStaged),
      JSON.stringify(input.connectorsRequired), JSON.stringify(input.connectorsResolved),
      JSON.stringify(input.mcpServers), input.pluginTitle ?? null, input.pluginDescription ?? null,
      input.query ?? null, input.appliedAt, input.expiresAt,
    ],
  );
  return pgGetSnapshot(input.id);
}

export async function pgLinkSnapshotToRun(snapshotId: string, runId: string): Promise<void> {
  await getPgPool().query(
    `UPDATE applied_plugin_snapshots SET run_id = $1, expires_at = NULL WHERE id = $2`,
    [runId, snapshotId],
  );
}

export async function pgLinkSnapshotToProject(snapshotId: string, projectId: string): Promise<void> {
  await getPgPool().query(
    `UPDATE applied_plugin_snapshots SET project_id = $1, expires_at = NULL WHERE id = $2`,
    [projectId, snapshotId],
  );
  await getPgPool().query(
    `UPDATE projects SET applied_plugin_snapshot_id = $1 WHERE id = $2`,
    [snapshotId, projectId],
  );
}

export async function pgLinkSnapshotToConversation(snapshotId: string, conversationId: string): Promise<void> {
  await getPgPool().query(
    `UPDATE applied_plugin_snapshots SET conversation_id = $1, expires_at = NULL WHERE id = $2`,
    [conversationId, snapshotId],
  );
  await getPgPool().query(
    `UPDATE conversations SET applied_plugin_snapshot_id = $1 WHERE id = $2`,
    [snapshotId, conversationId],
  );
}

export async function pgMarkSnapshotStale(snapshotId: string): Promise<void> {
  await getPgPool().query(`UPDATE applied_plugin_snapshots SET status = 'stale' WHERE id = $1`, [snapshotId]);
}

// NOTE: unreferencedSnapshotExpiry() (the TTL calculation) is business
// logic unrelated to the database itself — reused from the original
// caller rather than duplicated here. This function accepts the
// already-computed expiry value as a parameter.
export async function pgRestoreProjectSnapshotLink(
  projectId: string,
  snapshotIdToDiscard: string,
  previousSnapshotId: string | null | undefined,
  discardedRunId: string | null | undefined,
  expiry: number | null,
): Promise<void> {
  const previous = typeof previousSnapshotId === 'string' && previousSnapshotId.length > 0 ? previousSnapshotId : null;
  await getPgPool().query(
    `UPDATE projects SET applied_plugin_snapshot_id = $1 WHERE id = $2 AND applied_plugin_snapshot_id = $3`,
    [previous, projectId, snapshotIdToDiscard],
  );
  if (typeof discardedRunId === 'string' && discardedRunId.length > 0) {
    const result = await getPgPool().query(
      `UPDATE applied_plugin_snapshots SET run_id = NULL, expires_at = $1
       WHERE id = $2 AND project_id = $3 AND run_id = $4`,
      [expiry, snapshotIdToDiscard, projectId, discardedRunId],
    );
    if ((result.rowCount ?? 0) > 0) return;
  }
  await getPgPool().query(
    `UPDATE applied_plugin_snapshots SET expires_at = $1
     WHERE id = $2 AND run_id IS NULL AND project_id = $3`,
    [expiry, snapshotIdToDiscard, projectId],
  );
}

export async function pgPruneExpiredSnapshots(
  options: { now?: number; before?: number; retentionDays?: number } = {},
): Promise<{ removed: number; ids: string[] }> {
  const now = options.now ?? Date.now();
  const cutoff = typeof options.before === 'number' ? options.before : now;
  const pool = getPgPool();

  const expiredResult = await pool.query(
    `SELECT id FROM applied_plugin_snapshots WHERE expires_at IS NOT NULL AND expires_at <= $1`,
    [cutoff],
  );

  const beforeResult = typeof options.before === 'number'
    ? await pool.query(
        `SELECT id FROM applied_plugin_snapshots WHERE expires_at IS NULL AND run_id IS NULL AND applied_at <= $1`,
        [options.before],
      )
    : { rows: [] as { id: string }[] };

  let retentionRows: { id: string }[] = [];
  if (typeof options.retentionDays === 'number' && options.retentionDays > 0) {
    const retentionCutoff = now - options.retentionDays * 24 * 60 * 60 * 1000;
    const retentionResult = await pool.query(
      `SELECT s.id AS id FROM applied_plugin_snapshots s
       LEFT JOIN projects p ON p.id = s.project_id
       WHERE s.applied_at <= $1 AND p.id IS NULL`,
      [retentionCutoff],
    );
    retentionRows = retentionResult.rows;
  }

  const ids = [...expiredResult.rows, ...beforeResult.rows, ...retentionRows].map((r) => r.id);
  const unique = Array.from(new Set(ids));
  if (unique.length === 0) return { removed: 0, ids: [] };

  // Build $1, $2, $3... placeholders matching the number of ids — Postgres
  // uses numbered placeholders, not repeated '?' like SQLite.
  const placeholders = unique.map((_, i) => `$${i + 1}`).join(', ');
  await pool.query(`DELETE FROM applied_plugin_snapshots WHERE id IN (${placeholders})`, unique);
  return { removed: unique.length, ids: unique };
}

export async function pgCountSnapshotsForProject(projectId: string): Promise<number> {
  const result = await getPgPool().query(
    'SELECT COUNT(*) AS n FROM applied_plugin_snapshots WHERE project_id = $1',
    [projectId],
  );
  return Number(result.rows[0]?.n ?? 0);
}

export async function pgInsertDevloopIteration(input: {
  id: string;
  runId: string;
  stageId: string;
  iteration: number;
  artifactDiffSummary?: string | null;
  critiqueSummary?: string | null;
  tokensUsed?: number | null;
  endedAt: number;
}): Promise<void> {
  await getPgPool().query(
    `INSERT INTO run_devloop_iterations
       (id, run_id, stage_id, iteration, artifact_diff_summary, critique_summary, tokens_used, ended_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      input.id, input.runId, input.stageId, input.iteration,
      input.artifactDiffSummary ?? null, input.critiqueSummary ?? null,
      input.tokensUsed ?? null, input.endedAt,
    ],
  );
}

export async function pgListIterationsForRun(runId: string) {
  const result = await getPgPool().query(
    'SELECT * FROM run_devloop_iterations WHERE run_id = $1 ORDER BY iteration ASC, ended_at ASC',
    [runId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    runId: row.run_id,
    stageId: row.stage_id,
    iteration: Number(row.iteration),
    artifactDiffSummary: row.artifact_diff_summary,
    critiqueSummary: row.critique_summary,
    tokensUsed: row.tokens_used !== null ? Number(row.tokens_used) : null,
    endedAt: Number(row.ended_at),
  }));
}

export async function pgUpdateDevloopIterationTokens(runId: string, tokensUsed: number): Promise<void> {
  await getPgPool().query(
    'UPDATE run_devloop_iterations SET tokens_used = $1 WHERE run_id = $2',
    [tokensUsed, runId],
  );
}

function rowToPgSurface(row: any) {
  return {
    id: row.id,
    projectId: row.project_id,
    conversationId: row.conversation_id,
    runId: row.run_id,
    pluginSnapshotId: row.plugin_snapshot_id,
    surfaceId: row.surface_id,
    kind: row.kind,
    persist: row.persist,
    schemaDigest: row.schema_digest,
    value: row.value_json ? JSON.parse(row.value_json) : null,
    status: row.status,
    respondedBy: row.responded_by ?? null,
    requestedAt: Number(row.requested_at),
    respondedAt: row.responded_at !== null ? Number(row.responded_at) : null,
    expiresAt: row.expires_at !== null ? Number(row.expires_at) : null,
  };
}

export async function pgRequestSurface(input: {
  projectId: string;
  conversationId?: string | null;
  runId?: string | null;
  pluginSnapshotId: string;
  surfaceId: string;
  kind: string;
  persist: string;
  schemaDigest?: string | null;
  expiresAt?: number | null;
}) {
  const id = randomUUID();
  const now = Date.now();
  await getPgPool().query(
    `INSERT INTO genui_surfaces (
       id, project_id, conversation_id, run_id, plugin_snapshot_id,
       surface_id, kind, persist, schema_digest, value_json, status,
       responded_by, requested_at, responded_at, expires_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NULL,'pending',NULL,$10,NULL,$11)`,
    [
      id, input.projectId, input.conversationId ?? null, input.runId ?? null, input.pluginSnapshotId,
      input.surfaceId, input.kind, input.persist, input.schemaDigest ?? null, now, input.expiresAt ?? null,
    ],
  );
  return pgGetSurface(id);
}

export async function pgRespondSurface(input: {
  rowId: string;
  value?: unknown;
  respondedBy: string;
  expiresAt?: number | null;
}) {
  const now = Date.now();
  await getPgPool().query(
    `UPDATE genui_surfaces
        SET value_json = $1, status = 'resolved', responded_by = $2,
            responded_at = $3, expires_at = COALESCE($4, expires_at)
      WHERE id = $5`,
    [JSON.stringify(input.value ?? null), input.respondedBy, now, input.expiresAt ?? null, input.rowId],
  );
  const row = await pgGetSurface(input.rowId);
  if (!row) throw new Error(`genui_surfaces row ${input.rowId} disappeared after respond`);
  return row;
}

export async function pgGetSurface(rowId: string) {
  const result = await getPgPool().query('SELECT * FROM genui_surfaces WHERE id = $1', [rowId]);
  return result.rows[0] ? rowToPgSurface(result.rows[0]) : null;
}

export async function pgPrefillSurface(input: {
  projectId: string;
  pluginSnapshotId: string;
  surfaceId: string;
  kind: string;
  persist: string;
  schemaDigest?: string | null;
  value?: unknown;
  expiresAt?: number | null;
}) {
  const id = randomUUID();
  const now = Date.now();
  await getPgPool().query(
    `INSERT INTO genui_surfaces (
       id, project_id, conversation_id, run_id, plugin_snapshot_id,
       surface_id, kind, persist, schema_digest, value_json, status,
       responded_by, requested_at, responded_at, expires_at
     ) VALUES ($1,$2,NULL,NULL,$3,$4,$5,$6,$7,$8,'resolved','auto',$9,$10,$11)`,
    [
      id, input.projectId, input.pluginSnapshotId, input.surfaceId, input.kind, input.persist,
      input.schemaDigest ?? null, JSON.stringify(input.value ?? null), now, now, input.expiresAt ?? null,
    ],
  );
  return pgGetSurface(id);
}

async function pgInvalidateRow(rowId: string): Promise<void> {
  await getPgPool().query(`UPDATE genui_surfaces SET status = 'invalidated' WHERE id = $1`, [rowId]);
}

export async function pgLookupResolved(args: {
  projectId: string;
  conversationId?: string | null;
  surfaceId: string;
  persist: string;
  schemaDigest?: string | null;
  now?: number;
}) {
  const now = args.now ?? Date.now();
  const pool = getPgPool();
  let row: any;
  if (args.persist === 'project') {
    const result = await pool.query(
      `SELECT * FROM genui_surfaces WHERE project_id = $1 AND surface_id = $2 AND status = 'resolved'
       ORDER BY responded_at DESC LIMIT 1`,
      [args.projectId, args.surfaceId],
    );
    row = result.rows[0];
  } else if (args.persist === 'conversation') {
    if (!args.conversationId) return null;
    const result = await pool.query(
      `SELECT * FROM genui_surfaces WHERE conversation_id = $1 AND surface_id = $2 AND status = 'resolved'
       ORDER BY responded_at DESC LIMIT 1`,
      [args.conversationId, args.surfaceId],
    );
    row = result.rows[0];
  } else {
    return null;
  }
  if (!row) return null;
  if (row.expires_at !== null && Number(row.expires_at) <= now) {
    await pgInvalidateRow(row.id);
    return null;
  }
  if (args.schemaDigest !== undefined && args.schemaDigest !== null) {
    if (row.schema_digest !== null && row.schema_digest !== args.schemaDigest) {
      await pgInvalidateRow(row.id);
      return null;
    }
  }
  return rowToPgSurface(row);
}

export async function pgRevokeSurface(args: { projectId: string; surfaceId: string }): Promise<number> {
  const result = await getPgPool().query(
    `UPDATE genui_surfaces SET status = 'invalidated', responded_by = COALESCE(responded_by, 'user')
     WHERE project_id = $1 AND surface_id = $2 AND status != 'invalidated'`,
    [args.projectId, args.surfaceId],
  );
  return result.rowCount ?? 0;
}

export async function pgMarkTimeout(rowId: string) {
  await getPgPool().query(`UPDATE genui_surfaces SET status = 'timeout' WHERE id = $1 AND status = 'pending'`, [rowId]);
  return pgGetSurface(rowId);
}

export async function pgListSurfacesForRun(runId: string) {
  const result = await getPgPool().query(
    'SELECT * FROM genui_surfaces WHERE run_id = $1 ORDER BY requested_at ASC',
    [runId],
  );
  return result.rows.map(rowToPgSurface);
}

export async function pgListSurfacesForProject(projectId: string) {
  const result = await getPgPool().query(
    'SELECT * FROM genui_surfaces WHERE project_id = $1 ORDER BY requested_at DESC',
    [projectId],
  );
  return result.rows.map(rowToPgSurface);
}

export async function pgFindPendingByRunAndSurfaceId(args: { runId: string; surfaceId: string }) {
  const result = await getPgPool().query(
    `SELECT * FROM genui_surfaces WHERE run_id = $1 AND surface_id = $2 AND status = 'pending'
     ORDER BY requested_at DESC LIMIT 1`,
    [args.runId, args.surfaceId],
  );
  return result.rows[0] ? rowToPgSurface(result.rows[0]) : null;
}

function rowToPgSkillPluginCandidate(row: any) {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    runId: row.run_id ?? null,
    conversationId: row.conversation_id ?? null,
    assistantMessageId: row.assistant_message_id ?? null,
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    confidence: Number(row.confidence ?? 0),
    status: row.status === 'dismissed' ? 'dismissed' : 'active',
    sourceRefs: row.source_refs_json ? JSON.parse(row.source_refs_json) : [],
    provenance: row.provenance_json
      ? JSON.parse(row.provenance_json)
      : { summary: '', detectedAt: Number(row.created_at ?? Date.now()) },
    draftPath: row.draft_path ?? null,
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
    dismissedAt: row.dismissed_at !== null && row.dismissed_at !== undefined ? Number(row.dismissed_at) : null,
  };
}

export async function pgGetSkillPluginCandidate(id: string) {
  const result = await getPgPool().query('SELECT * FROM skill_plugin_candidates WHERE id = $1', [id]);
  return result.rows[0] ? rowToPgSkillPluginCandidate(result.rows[0]) : null;
}

export async function pgInsertSkillPluginCandidate(
  candidate: {
    projectId: string;
    runId?: string | null;
    conversationId?: string | null;
    assistantMessageId?: string | null;
    fingerprint: string;
    title: string;
    description: string;
    confidence: number;
    sourceRefs: unknown[];
    provenance: unknown;
    draftPath?: string | null;
  },
  now: number = Date.now(),
) {
  const existingResult = await getPgPool().query(
    'SELECT * FROM skill_plugin_candidates WHERE project_id = $1 AND fingerprint = $2',
    [candidate.projectId, candidate.fingerprint],
  );
  if (existingResult.rows[0]) return rowToPgSkillPluginCandidate(existingResult.rows[0]);

  const id = randomUUID();
  await getPgPool().query(
    `INSERT INTO skill_plugin_candidates
       (id, project_id, run_id, conversation_id, assistant_message_id, fingerprint, status,
        title, description, confidence, source_refs_json, provenance_json, draft_path,
        created_at, updated_at, dismissed_at)
     VALUES ($1,$2,$3,$4,$5,$6,'active',$7,$8,$9,$10,$11,$12,$13,$14,NULL)`,
    [
      id, candidate.projectId, candidate.runId ?? null, candidate.conversationId ?? null,
      candidate.assistantMessageId ?? null, candidate.fingerprint, candidate.title, candidate.description,
      candidate.confidence, JSON.stringify(candidate.sourceRefs), JSON.stringify(candidate.provenance),
      candidate.draftPath ?? null, now, now,
    ],
  );
  return pgGetSkillPluginCandidate(id);
}

export async function pgListSkillPluginCandidates(projectId: string, includeDismissed = false) {
  const result = await getPgPool().query(
    `SELECT * FROM skill_plugin_candidates
      WHERE project_id = $1 ${includeDismissed ? '' : `AND status != 'dismissed'`}
      ORDER BY created_at DESC`,
    [projectId],
  );
  return result.rows.map(rowToPgSkillPluginCandidate);
}

export async function pgDismissSkillPluginCandidate(projectId: string, id: string, now: number = Date.now()) {
  const result = await getPgPool().query(
    `UPDATE skill_plugin_candidates SET status = 'dismissed', dismissed_at = $1, updated_at = $2
     WHERE project_id = $3 AND id = $4`,
    [now, now, projectId, id],
  );
  if ((result.rowCount ?? 0) === 0) return null;
  return pgGetSkillPluginCandidate(id);
}

export async function pgUpsertRegistryEntry(
  backendId: string,
  entry: { name: string; version: string; [key: string]: unknown },
  now: number = Date.now(),
): Promise<void> {
  await getPgPool().query(
    `INSERT INTO registry_entries (backend_id, name, version, entry_json, updated_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (backend_id, name) DO UPDATE SET
       version = excluded.version, entry_json = excluded.entry_json, updated_at = excluded.updated_at`,
    [backendId, entry.name, entry.version, JSON.stringify(entry), now],
  );
}

export async function pgGetRegistryEntry(backendId: string, name: string) {
  const result = await getPgPool().query(
    'SELECT entry_json FROM registry_entries WHERE backend_id = $1 AND name = $2',
    [backendId, name],
  );
  return result.rows[0] ? JSON.parse(result.rows[0].entry_json) : null;
}

export async function pgListRegistryEntriesForBackend(backendId: string) {
  const result = await getPgPool().query(
    'SELECT entry_json FROM registry_entries WHERE backend_id = $1 ORDER BY name ASC',
    [backendId],
  );
  return result.rows.map((row) => JSON.parse(row.entry_json));
}
function pgParseJsonLib<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}

function normalizePgAsset(raw: any, sources: unknown[]) {
  const asset: any = {
    id: raw.id,
    kind: raw.kind,
    storage: raw.storage,
    capturedAt: Number(raw.captured_at),
    archivedDate: raw.archived_date,
    contentHash: raw.content_hash,
    tags: pgParseJsonLib(raw.tags_json, []),
    sources,
    createdAt: Number(raw.created_at),
    updatedAt: Number(raw.updated_at),
  };
  if (raw.source_url != null) asset.sourceUrl = raw.source_url;
  if (raw.source_title != null) asset.sourceTitle = raw.source_title;
  if (raw.source_domain != null) asset.sourceDomain = raw.source_domain;
  if (raw.mime != null) asset.mime = raw.mime;
  if (raw.width != null) asset.width = raw.width;
  if (raw.height != null) asset.height = raw.height;
  if (raw.size != null) asset.size = raw.size;
  if (raw.caption != null) asset.caption = raw.caption;
  if (raw.ocr_text != null) asset.ocrText = raw.ocr_text;
  const palette = pgParseJsonLib(raw.palette_json, []);
  if (palette.length) asset.palette = palette;
  const metadata = pgParseJsonLib(raw.metadata_json, undefined);
  if (metadata) asset.metadata = metadata;
  if (raw.origin_project_id != null) asset.originProjectId = raw.origin_project_id;
  if (raw.rel_path != null) asset.relPath = raw.rel_path;
  if (raw.file_path != null) asset.filePath = raw.file_path;
  return asset;
}

export async function pgInsertLibraryAsset(input: {
  id: string; kind: string; storage: string;
  sourceUrl?: string | null; sourceTitle?: string | null; sourceDomain?: string | null;
  capturedAt: number; archivedDate: string;
  filePath?: string | null; originProjectId?: string | null; relPath?: string | null;
  mime?: string | null; width?: number | null; height?: number | null; size?: number | null;
  contentHash: string; caption?: string | null; ocrText?: string | null;
  palette?: string[]; tags?: string[]; metadata?: Record<string, unknown> | null;
}): Promise<void> {
  const now = Date.now();
  await getPgPool().query(
    `INSERT INTO library_assets
       (id, kind, storage, source_url, source_title, source_domain,
        captured_at, archived_date, file_path, origin_project_id, rel_path,
        mime, width, height, size, content_hash, caption, ocr_text,
        palette_json, tags_json, metadata_json, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
    [
      input.id, input.kind, input.storage, input.sourceUrl ?? null, input.sourceTitle ?? null,
      input.sourceDomain ?? null, input.capturedAt, input.archivedDate, input.filePath ?? null,
      input.originProjectId ?? null, input.relPath ?? null, input.mime ?? null, input.width ?? null,
      input.height ?? null, input.size ?? null, input.contentHash, input.caption ?? null,
      input.ocrText ?? null, input.palette ? JSON.stringify(input.palette) : null,
      JSON.stringify(input.tags ?? []), input.metadata ? JSON.stringify(input.metadata) : null, now, now,
    ],
  );
}

export async function pgUpdateLibraryAsset(
  id: string,
  patch: {
    caption?: string | null; ocrText?: string | null; palette?: string[] | null;
    width?: number | null; height?: number | null; size?: number | null; mime?: string | null;
    tags?: string[]; metadata?: Record<string, unknown> | null;
  },
): Promise<void> {
  const sets: string[] = [];
  const args: unknown[] = [];
  let i = 1;
  const assign = (col: string, value: unknown) => { sets.push(`${col} = $${i++}`); args.push(value); };
  if ('caption' in patch) assign('caption', patch.caption ?? null);
  if ('ocrText' in patch) assign('ocr_text', patch.ocrText ?? null);
  if ('palette' in patch) assign('palette_json', patch.palette ? JSON.stringify(patch.palette) : null);
  if ('width' in patch) assign('width', patch.width ?? null);
  if ('height' in patch) assign('height', patch.height ?? null);
  if ('size' in patch) assign('size', patch.size ?? null);
  if ('mime' in patch) assign('mime', patch.mime ?? null);
  if ('tags' in patch) assign('tags_json', JSON.stringify(patch.tags ?? []));
  if ('metadata' in patch) assign('metadata_json', patch.metadata ? JSON.stringify(patch.metadata) : null);
  if (sets.length === 0) return;
  assign('updated_at', Date.now());
  args.push(id);
  await getPgPool().query(`UPDATE library_assets SET ${sets.join(', ')} WHERE id = $${i}`, args);
}

export async function pgFindLibraryAssetByHash(contentHash: string) {
  const result = await getPgPool().query('SELECT * FROM library_assets WHERE content_hash = $1', [contentHash]);
  const raw = result.rows[0];
  if (!raw) return null;
  return normalizePgAsset(raw, await pgListLibraryAssetSources(raw.id));
}

export async function pgGetLibraryAsset(id: string) {
  const result = await getPgPool().query('SELECT * FROM library_assets WHERE id = $1', [id]);
  const raw = result.rows[0];
  if (!raw) return null;
  return normalizePgAsset(raw, await pgListLibraryAssetSources(raw.id));
}

function normalizePgSource(row: any) {
  return {
    id: row.id,
    assetId: row.asset_id,
    sourceKind: row.source_kind,
    projectId: row.project_id ?? undefined,
    conversationId: row.conversation_id ?? undefined,
    runId: row.run_id ?? undefined,
    designSystemId: row.design_system_id ?? undefined,
    relPath: row.rel_path ?? undefined,
    createdAt: Number(row.created_at),
  };
}

export async function pgListLibraryAssetSources(assetId: string) {
  const result = await getPgPool().query(
    'SELECT * FROM library_asset_sources WHERE asset_id = $1 ORDER BY created_at ASC',
    [assetId],
  );
  return result.rows.map(normalizePgSource);
}

export async function pgAddLibraryAssetSource(input: {
  assetId: string;
  sourceKind: string;
  projectId?: string | null;
  conversationId?: string | null;
  runId?: string | null;
  designSystemId?: string | null;
  relPath?: string | null;
}): Promise<void> {
  const existingResult = await getPgPool().query(
    `SELECT id FROM library_asset_sources
      WHERE asset_id = $1 AND source_kind = $2
        AND COALESCE(project_id,'') = COALESCE($3, '')
        AND COALESCE(conversation_id,'') = COALESCE($4, '')
        AND COALESCE(run_id,'') = COALESCE($5, '')
        AND COALESCE(design_system_id,'') = COALESCE($6, '')
        AND COALESCE(rel_path,'') = COALESCE($7, '')`,
    [
      input.assetId, input.sourceKind, input.projectId ?? null, input.conversationId ?? null,
      input.runId ?? null, input.designSystemId ?? null, input.relPath ?? null,
    ],
  );
  if (existingResult.rows[0]) return;
  await getPgPool().query(
    `INSERT INTO library_asset_sources
       (id, asset_id, source_kind, project_id, conversation_id, run_id, design_system_id, rel_path, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      randomUUID(), input.assetId, input.sourceKind, input.projectId ?? null, input.conversationId ?? null,
      input.runId ?? null, input.designSystemId ?? null, input.relPath ?? null, Date.now(),
    ],
  );
}

export async function pgInsertLibraryTask(task: {
  id: string; assetId: string; status: string;
  progress?: unknown[]; error?: unknown | null; startedAt: number; endedAt?: number | null;
}): Promise<void> {
  await getPgPool().query(
    `INSERT INTO library_tasks (id, asset_id, status, progress_json, error_json, started_at, ended_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      task.id, task.assetId, task.status, JSON.stringify(task.progress ?? []),
      task.error ? JSON.stringify(task.error) : null, task.startedAt, task.endedAt ?? null,
    ],
  );
}

function normalizePgTask(row: any) {
  return {
    id: row.id,
    assetId: row.asset_id,
    status: row.status,
    progress: pgParseJsonLib(row.progress_json, []),
    error: pgParseJsonLib(row.error_json, null),
    startedAt: Number(row.started_at),
    endedAt: row.ended_at == null ? null : Number(row.ended_at),
  };
}

export async function pgGetLibraryTask(id: string) {
  const result = await getPgPool().query('SELECT * FROM library_tasks WHERE id = $1', [id]);
  return result.rows[0] ? normalizePgTask(result.rows[0]) : null;
}

export async function pgUpdateLibraryTask(
  id: string,
  patch: Partial<{ status: string; progress: unknown[]; error: unknown | null; endedAt: number | null }>,
): Promise<void> {
  const existing = await pgGetLibraryTask(id);
  if (!existing) return;
  const next = { ...existing, ...patch };
  await getPgPool().query(
    `UPDATE library_tasks SET status = $1, progress_json = $2, error_json = $3, ended_at = $4 WHERE id = $5`,
    [next.status, JSON.stringify(next.progress ?? []), next.error ? JSON.stringify(next.error) : null, next.endedAt ?? null, id],
  );
}

// NOTE: original uses SQLite's "INSERT OR REPLACE" — Postgres equivalent
// is ON CONFLICT DO UPDATE, since token_hash is the primary key.
export async function pgInsertLibraryToken(row: {
  tokenHash: string; label: string; extensionOrigin: string; createdAt: number; lastUsedAt: number;
}): Promise<void> {
  await getPgPool().query(
    `INSERT INTO library_tokens (token_hash, label, extension_origin, created_at, last_used_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (token_hash) DO UPDATE SET
       label = excluded.label, extension_origin = excluded.extension_origin,
       created_at = excluded.created_at, last_used_at = excluded.last_used_at`,
    [row.tokenHash, row.label, row.extensionOrigin, row.createdAt, row.lastUsedAt],
  );
}

export async function pgFindLibraryTokenByHash(tokenHash: string) {
  const result = await getPgPool().query('SELECT * FROM library_tokens WHERE token_hash = $1', [tokenHash]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    tokenHash: row.token_hash, label: row.label, extensionOrigin: row.extension_origin,
    createdAt: Number(row.created_at), lastUsedAt: Number(row.last_used_at),
  };
}

export async function pgTouchLibraryToken(tokenHash: string): Promise<void> {
  await getPgPool().query('UPDATE library_tokens SET last_used_at = $1 WHERE token_hash = $2', [Date.now(), tokenHash]);
}

export async function pgListLibraryTokens() {
  const result = await getPgPool().query('SELECT * FROM library_tokens ORDER BY created_at DESC');
  return result.rows.map((row) => ({
    tokenHash: row.token_hash, label: row.label, extensionOrigin: row.extension_origin,
    createdAt: Number(row.created_at), lastUsedAt: Number(row.last_used_at),
  }));
}

export async function pgListLibraryTokenOrigins(): Promise<string[]> {
  const result = await getPgPool().query('SELECT DISTINCT extension_origin AS origin FROM library_tokens');
  return result.rows.map((r) => r.origin).filter(Boolean);
}

export async function pgConversationTurnIndexForRun(
  conversationId: string,
  runId: string,
): Promise<number | null> {
  const result = await getPgPool().query(
    `SELECT (
        SELECT COUNT(*)
          FROM messages AS previous
         WHERE previous.conversation_id = current.conversation_id
           AND previous.role = 'assistant'
           AND previous.run_id IS NOT NULL
           AND previous.position < current.position
      ) AS conversation_turn_index
       FROM messages AS current
      WHERE current.conversation_id = $1
        AND current.role = 'assistant'
        AND current.run_id = $2
      ORDER BY current.position ASC
      LIMIT 1`,
    [conversationId, runId],
  );
  const index = result.rows[0]?.conversation_turn_index;
  const numIndex = index !== undefined ? Number(index) : null;
  return numIndex !== null && Number.isInteger(numIndex) && numIndex >= 0 ? numIndex : null;
}

export async function pgPinAssistantMessageOnRunCreate(run: {
  id: string;
  conversationId?: string | null;
  assistantMessageId?: string | null;
  status: string;
  sessionMode?: string | null;
  context?: unknown;
  agentId?: string | null;
  createdAt: number;
}): Promise<void> {
  if (!run.conversationId || !run.assistantMessageId) return;

  const existingResult = await getPgPool().query('SELECT id FROM messages WHERE id = $1', [run.assistantMessageId]);
  if (existingResult.rows[0]) {
    await getPgPool().query(
      `UPDATE messages
          SET run_id = $1,
              run_status = CASE
                WHEN run_status IN ('succeeded', 'failed', 'canceled') THEN run_status
                ELSE $2
              END,
              session_mode = $3,
              run_context_json = $4,
              started_at = COALESCE(started_at, $5)
        WHERE id = $6`,
      [
        run.id, run.status, run.sessionMode ?? null,
        run.context ? JSON.stringify(run.context) : null, run.createdAt, run.assistantMessageId,
      ],
    );
    return;
  }

  // No existing row — insert a fresh placeholder assistant message. Uses a
  // dedicated INSERT here (not the shared pgUpsertMessage) since this needs
  // more fields (events, run tracking, session context) than that simpler
  // function's contract supports.
  const posResult = await getPgPool().query(
    'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM messages WHERE conversation_id = $1',
    [run.conversationId],
  );
  const position = posResult.rows[0]?.next_pos ?? 0;
  await getPgPool().query(
    `INSERT INTO messages
       (id, conversation_id, role, content, agent_id, events_json, run_id, run_status,
        session_mode, run_context_json, started_at, position, created_at)
     VALUES ($1,$2,'assistant','',$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      run.assistantMessageId, run.conversationId, run.agentId ?? null, JSON.stringify([]),
      run.id, run.status, run.sessionMode ?? null,
      run.context ? JSON.stringify(run.context) : null, run.createdAt, position, Date.now(),
    ],
  );
}

export function pgReconcileAssistantMessageOnRunEnd(
  runs: { wait: (run: any) => Promise<{ status: string }> },
  run: { assistantMessageId?: string | null },
): void {
  if (!run.assistantMessageId) return;
  void runs
    .wait(run)
    .then(async (finalStatus) => {
      await getPgPool().query(
        `UPDATE messages SET run_status = $1, ended_at = COALESCE(ended_at, $2)
         WHERE id = $3 AND run_status IN ('queued', 'running')`,
        [finalStatus.status, Date.now(), run.assistantMessageId],
      );
    })
    .catch((err: Error) => {
      console.warn('[runs] message reconciliation failed', err);
    });
}

export async function pgUpsertSkillPluginCandidateAssistantMessage(
  run: { conversationId?: string | null; assistantMessageId?: string | null; agentId?: string | null },
  candidate: { id: string; assistantMessageId?: string | null; title: string; description: string; confidence: number; draftPath?: string | null },
): Promise<string | null> {
  if (!run.conversationId) return null;
  const pool = getPgPool();

  const currentPosResult = run.assistantMessageId
    ? await pool.query('SELECT position FROM messages WHERE id = $1', [run.assistantMessageId])
    : { rows: [] as any[] };
  const currentMessagePosition = currentPosResult.rows[0]?.position ?? null;

  const existingPosResult = candidate.assistantMessageId
    ? await pool.query('SELECT position FROM messages WHERE id = $1', [candidate.assistantMessageId])
    : { rows: [] as any[] };
  const existingMessagePosition = existingPosResult.rows[0]?.position ?? null;

  if (
    typeof currentMessagePosition === 'number' &&
    typeof existingMessagePosition === 'number' &&
    existingMessagePosition > currentMessagePosition
  ) {
    return null;
  }

  const canReuseExistingMessage = Boolean(
    candidate.assistantMessageId &&
    candidate.assistantMessageId !== run.assistantMessageId &&
    typeof existingMessagePosition === 'number',
  );
  const messageId = canReuseExistingMessage ? (candidate.assistantMessageId as string) : randomUUID();
  const shouldMoveReusedMessage =
    canReuseExistingMessage &&
    typeof currentMessagePosition === 'number' &&
    typeof existingMessagePosition === 'number' &&
    existingMessagePosition <= currentMessagePosition;

  if (
    candidate.assistantMessageId &&
    candidate.assistantMessageId !== messageId &&
    candidate.assistantMessageId !== run.assistantMessageId
  ) {
    await pool.query('DELETE FROM messages WHERE id = $1', [candidate.assistantMessageId]);
  }

  const now = Date.now();
  const posResult = await pool.query(
    'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM messages WHERE conversation_id = $1',
    [run.conversationId],
  );
  const position = posResult.rows[0]?.next_pos ?? 0;
  await pool.query(
    `INSERT INTO messages (id, conversation_id, role, content, events_json, agent_id, created_at, ended_at, position)
     VALUES ($1,$2,'assistant',$3,$4,$5,$6,$7,$8)
     ON CONFLICT (id) DO UPDATE SET
       content = excluded.content, events_json = excluded.events_json, ended_at = excluded.ended_at`,
    [
      messageId, run.conversationId,
      `Open Design found reusable skill material that can become a plugin: ${candidate.title}`,
      JSON.stringify([{
        kind: 'plugin_candidate', candidateId: candidate.id, title: candidate.title,
        description: candidate.description, confidence: candidate.confidence, draftPath: candidate.draftPath ?? null,
      }]),
      run.agentId ?? null, now, now, position,
    ],
  );

  if (shouldMoveReusedMessage) {
    const maxResult = await pool.query(
      'SELECT COALESCE(MAX(position), -1) AS m FROM messages WHERE conversation_id = $1',
      [run.conversationId],
    );
    const max = maxResult.rows[0]?.m ?? -1;
    await pool.query('UPDATE messages SET position = $1 WHERE id = $2', [Number(max) + 1, messageId]);
  }

  await pool.query(
    `UPDATE skill_plugin_candidates SET assistant_message_id = $1, updated_at = $2 WHERE id = $3`,
    [messageId, now, candidate.id],
  );
  return messageId;
}

async function pgAssistantMessageEmittedQuestionForm(assistantMessageId: string | null | undefined): Promise<boolean> {
  if (!assistantMessageId) return false;
  const result = await getPgPool().query('SELECT content FROM messages WHERE id = $1', [assistantMessageId]);
  const content = result.rows[0]?.content;
  // NOTE: the original's emittedRenderableQuestionForm() checker wasn't
  // captured — this is a simplified stand-in (checks for non-empty content).
  // Should be revisited if the real question-form detection logic is needed.
  return typeof content === 'string' && content.length > 0;
}

async function pgDeferredSkillPluginCandidateForRun(run: {
  projectId?: string | null;
  conversationId?: string | null;
}) {
  if (!run.projectId || !run.conversationId) return null;
  const candidates = await pgListSkillPluginCandidates(run.projectId);
  return (
    candidates.find(
      (c) => c.status !== 'dismissed' && !c.assistantMessageId && c.conversationId === run.conversationId,
    ) ?? null
  );
}

export function pgDetectSkillPluginCandidateOnRunSuccess(
  runs: { wait: (run: any) => Promise<{ status: string }> },
  run: { id: string; projectId?: string | null; conversationId?: string | null; assistantMessageId?: string | null; agentId?: string | null },
  input: { message?: string; currentPrompt?: string; attachments?: unknown } | null | undefined,
  projectRoot: string,
  detectSkillPluginCandidateFn: (args: any) => Promise<any>,
  insertSkillPluginCandidateFn: (candidate: any) => Promise<any>,
): void {
  if (!run.projectId || !run.conversationId) return;
  const projectId = run.projectId;
  const conversationId = run.conversationId;
  void runs
    .wait(run)
    .then(async (finalStatus) => {
      if (finalStatus.status !== 'succeeded') return;
      const pausedForQuestion = await pgAssistantMessageEmittedQuestionForm(run.assistantMessageId);
      const message = input?.message ?? input?.currentPrompt;
      const detected = await detectSkillPluginCandidateFn({
        projectId, runId: run.id, conversationId, assistantMessageId: null,
        ...(message !== undefined ? { message } : {}),
        ...(input?.attachments !== undefined ? { attachments: input.attachments } : {}),
        projectRoot,
      });
      const candidate = detected ? await insertSkillPluginCandidateFn(detected) : null;
      if (pausedForQuestion) return;
      const candidateToShow = candidate ?? (await pgDeferredSkillPluginCandidateForRun(run));
      if (!candidateToShow || candidateToShow.status === 'dismissed') return;
      await pgUpsertSkillPluginCandidateAssistantMessage(run, candidateToShow);
    })
    .catch((err: Error) => {
      console.warn('[plugins] skill candidate detection failed', err);
    });
}

export async function pgReadProjectPinnedSnapshotId(projectId: string): Promise<string | null> {
  try {
    const result = await getPgPool().query(
      'SELECT applied_plugin_snapshot_id AS id FROM projects WHERE id = $1',
      [projectId],
    );
    const id = result.rows[0]?.id;
    return typeof id === 'string' && id.length > 0 ? id : null;
  } catch {
    return null;
  }
}

export async function pgGetBundledContentDigest(id: string): Promise<string | null> {
  const result = await getPgPool().query('SELECT bundled_content_digest FROM installed_plugins WHERE id = $1', [id]);
  return result.rows[0]?.bundled_content_digest ?? null;
}

export async function pgSetBundledContentDigest(id: string, digest: string): Promise<void> {
  await getPgPool().query('UPDATE installed_plugins SET bundled_content_digest = $1 WHERE id = $2', [digest, id]);
}

export async function pgDeleteInstalledPlugin(id: string): Promise<void> {
  await getPgPool().query('DELETE FROM installed_plugins WHERE id = $1', [id]);
}



export async function pgUpdateProject(id: string, patch: Record<string, unknown>) {
  const existing = await pgGetProject(id);
  if (!existing) return null;
  const merged: any = {
    ...existing,
    ...patch,
    updatedAt: typeof patch.updatedAt === 'number' ? patch.updatedAt : Date.now(),
  };
  await getPgPool().query(
    `UPDATE projects
        SET name = $1, skill_id = $2, design_system_id = $3, pending_prompt = $4,
            metadata_json = $5, custom_instructions = $6, updated_at = $7
      WHERE id = $8`,
    [
      merged.name, merged.skillId ?? null, merged.designSystemId ?? null, merged.pendingPrompt ?? null,
      merged.metadata ? JSON.stringify(merged.metadata) : null, merged.customInstructions ?? null,
      merged.updatedAt, id,
    ],
  );
  return pgGetProject(id);
}

export async function pgSetTabs(
  projectId: string,
  stateOrNames: { tabs: string[]; active: string | null; browserTabs?: unknown[]; hasSavedState?: boolean; updatedAt?: number } | string[],
  activeName: string | null = null,
): Promise<PgTab[]> {
  const state = Array.isArray(stateOrNames)
    ? { tabs: stateOrNames, active: activeName }
    : stateOrNames;
  const pool = getPgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO tabs_state (project_id, updated_at, state_json)
       VALUES ($1, $2, $3)
       ON CONFLICT (project_id) DO UPDATE SET
         updated_at = excluded.updated_at, state_json = excluded.state_json`,
      [projectId, Date.now(), JSON.stringify(state)],
    );
    await client.query('DELETE FROM tabs WHERE project_id = $1', [projectId]);
    for (let i = 0; i < state.tabs.length; i++) {
      const name = state.tabs[i];
      await client.query(
        `INSERT INTO tabs (project_id, name, position, is_active) VALUES ($1, $2, $3, $4)`,
        [projectId, name, i, name === state.active ? 1 : 0],
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return pgListTabsForProject(projectId);
}

export async function pgDeleteProject(id: string): Promise<void> {
  await getPgPool().query('DELETE FROM projects WHERE id = $1', [id]);
}

export async function pgDeleteTemplate(id: string): Promise<void> {
  await getPgPool().query('DELETE FROM templates WHERE id = $1', [id]);
}