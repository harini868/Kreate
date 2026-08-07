// apps/daemon/src/routes/konsole.ts
//
// Server-side proxy for the Konsole API. The daemon runs in Node, not a
// browser, so it isn't subject to CORS — the frontend calls these local
// /api/integrations/konsole/* routes instead of api.konsole.one directly.
// Mirrors the shape of registerVelaRoutes' api-proxy in vela.ts, but much
// simpler since Konsole doesn't need the device-auth / login-shell dance.

import type { Express, Request, Response } from 'express';

const KONSOLE_API_BASE = process.env.SAFEAI_BASE_URL || 'https://api.konsole.one';
interface ForwardOptions {
  method: 'GET' | 'POST';
  forwardAuth?: boolean;
}

async function forwardJson(
  req: Request,
  res: Response,
  path: string,
  init: ForwardOptions,
): Promise<void> {
  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (init.method === 'POST') {
      headers['Content-Type'] = 'application/json';
    }
    // The client already holds the Konsole bearer token from the login step
    // (it isn't persisted daemon-side), so it sends it in Authorization and
    // we simply pass it through to Konsole.
    if (init.forwardAuth) {
      const auth = req.headers.authorization;
      if (typeof auth === 'string' && auth.length > 0) {
        headers.Authorization = auth;
      }
    }

    const requestInit: RequestInit = {
      method: init.method,
      headers,
    };
    if (init.method === 'POST') {
      requestInit.body = JSON.stringify(req.body ?? {});
    }

    const upstream = await fetch(`${KONSOLE_API_BASE}${path}`, requestInit);
    const text = await upstream.text();

    res.status(upstream.status);
    res.setHeader(
      'Content-Type',
      upstream.headers.get('content-type') ?? 'application/json',
    );
    res.send(text);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Konsole proxy request failed',
    });
  }
}

export function registerKonsoleRoutes(app: Express): void {
  // POST body: { email, password }. No auth required — this IS the login call.
  app.post('/api/integrations/konsole/login', (req: Request, res: Response) => {
    forwardJson(req, res, '/v1/auth/login', { method: 'POST' }).catch(() => {
      if (!res.headersSent) res.status(502).json({ error: 'Konsole login proxy failed' });
    });
  });

  // GET, requires Authorization: Bearer <token> forwarded from the client.
  app.get('/api/integrations/konsole/models', (req: Request, res: Response) => {
    forwardJson(req, res, '/v1/models', { method: 'GET', forwardAuth: true }).catch(() => {
      if (!res.headersSent) res.status(502).json({ error: 'Konsole models proxy failed' });
    });
  });

  // POST body: { model, messages, ... }. Requires Authorization header too.
  app.post('/api/integrations/konsole/chat', (req: Request, res: Response) => {
    forwardJson(req, res, '/v1/chat/completions', {
      method: 'POST',
      forwardAuth: true,
    }).catch(() => {
      if (!res.headersSent) res.status(502).json({ error: 'Konsole chat proxy failed' });
    });
  });
}