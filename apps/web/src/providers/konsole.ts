// apps/web/src/providers/konsole.ts
//
// Konsole provider: pure API client. Calls go through the daemon's proxy
// routes (/api/integrations/konsole/*) instead of api.konsole.one directly,
// because Konsole's API does not allow cross-origin browser requests (no
// CORS headers) — see apps/daemon/src/routes/konsole.ts for the server-side
// forwarding. Types mirror Konsole's raw JSON shapes exactly.

// Relative path — resolves against the app's own origin, hitting the daemon.
const KONSOLE_PROXY_BASE = '/api/integrations/konsole';

// ---------------------------------------------------------------------------
// Types — Login
// ---------------------------------------------------------------------------

export interface KonsoleConfig {
  allowed_providers: string[];
  attack_vector_detection_enabled: string[];
  attack_vector_enabled: boolean;
  budget_enforcement_enabled: boolean;
  pii_detection_enabled: string[];
  pii_masking_enabled: boolean;
  security_profile_pii_detector: string;
  [key: string]: unknown;
}

export interface KonsoleLoginResponse {
  token: string;
  expires_at: number; // epoch seconds
  id: string;
  name: string;
  email: string;
  organization_id: string;
  organization_name: string;
  subscription_plan_slug: string;
  role: string;
  status: string;
  groups: string[];
  applications: string[];
  config: KonsoleConfig;
}

// ---------------------------------------------------------------------------
// Types — Models
// ---------------------------------------------------------------------------

export interface KonsoleModel {
  id: string;
  name: string;
  object: string;
  owned_by: string;
  provider_name: string;
  model_id?: string;
  input_cost_per_token?: number;
  output_cost_per_token?: number;
  x_limits?: {
    context_window_tokens?: number;
    max_output_tokens?: number;
    [key: string]: unknown;
  };
  x_capabilities?: {
    modalities?: {
      input?: string[];
      output?: string[];
    };
    tool_calling?: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface KonsoleModelsResponse {
  data: KonsoleModel[];
  object: string;
}

// ---------------------------------------------------------------------------
// Types — Chat completions
// ---------------------------------------------------------------------------

export interface KonsoleChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface KonsoleChatRequest {
  model: string;
  messages: KonsoleChatMessage[];
  stream?: boolean;
  temperature?: number;
  max_tokens?: number;
}

export interface KonsoleChatChoice {
  index: number;
  message: {
    role: string;
    content: string;
  };
  finish_reason: string;
}

export interface KonsoleChatUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  total_cost?: number;
}

export interface KonsoleChatResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: KonsoleChatChoice[];
  usage: KonsoleChatUsage;
  pii_detected?: boolean;
  pii_masked?: boolean;
  prompt_injection_detected?: boolean;
  prompt_injection_blocked?: boolean;
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class KonsoleAuthError extends Error {}

export class KonsoleApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

export async function konsoleLogin(
  email: string,
  password: string,
): Promise<KonsoleLoginResponse> {
  const response = await fetch(`${KONSOLE_PROXY_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new KonsoleAuthError(
      `Konsole login failed (${response.status}): ${detail || response.statusText}`,
    );
  }

  return (await response.json()) as KonsoleLoginResponse;
}

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------

export async function konsoleFetchModels(
  token: string,
): Promise<KonsoleModelsResponse> {
  const response = await fetch(`${KONSOLE_PROXY_BASE}/models`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new KonsoleAuthError(
        'Konsole session expired or unauthorized. Please sign in again.',
      );
    }
    const detail = await response.text().catch(() => '');
    throw new KonsoleApiError(
      `Konsole models fetch failed: ${detail || response.statusText}`,
      response.status,
    );
  }

  return (await response.json()) as KonsoleModelsResponse;
}

// ---------------------------------------------------------------------------
// Chat / queries
// ---------------------------------------------------------------------------

export async function konsoleSendQuery(
  token: string,
  model: string,
  messages: KonsoleChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
): Promise<KonsoleChatResponse> {
  const body: KonsoleChatRequest = {
    model,
    messages,
    stream: false,
    ...(options.temperature !== undefined
      ? { temperature: options.temperature }
      : {}),
    ...(options.maxTokens !== undefined
      ? { max_tokens: options.maxTokens }
      : {}),
  };

  const response = await fetch(`${KONSOLE_PROXY_BASE}/chat`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new KonsoleAuthError(
        'Konsole session expired or unauthorized. Please sign in again.',
      );
    }
    const detail = await response.text().catch(() => '');
    throw new KonsoleApiError(
      `Konsole chat request failed: ${detail || response.statusText}`,
      response.status,
    );
  }

  return (await response.json()) as KonsoleChatResponse;
}

// Convenience: send one query and get just the assistant's text back.
export async function konsoleAsk(
  token: string,
  model: string,
  prompt: string,
): Promise<string> {
  const result = await konsoleSendQuery(token, model, [
    { role: 'user', content: prompt },
  ]);
  return result.choices[0]?.message?.content ?? '';
}