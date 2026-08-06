// apps/daemon/src/auth-proxy.ts
//
// A small reverse proxy that sits in front of the daemon. It listens on the
// real public port, and forwards every request to the daemon (running on an
// internal-only port on the same machine), injecting the OD_API_TOKEN bearer
// header itself.
//
// This lets the browser talk to the app with zero knowledge of the token,
// while the daemon's own auth check (which trusts loopback / correctly
// bearer-authenticated requests) stays fully intact and untouched.

import http from 'node:http';
import httpProxy from 'http-proxy';

const PUBLIC_PORT = Number(process.env.OD_PUBLIC_PORT ?? 8080);
const INTERNAL_PORT = Number(process.env.OD_PORT ?? 7456);
const API_TOKEN = process.env.OD_API_TOKEN;

if (!API_TOKEN) {
  console.error('[auth-proxy] OD_API_TOKEN is not set. Refusing to start.');
  process.exit(1);
}

const proxy = httpProxy.createProxyServer({
  target: `http://127.0.0.1:${INTERNAL_PORT}`,
  ws: true,
});

proxy.on('proxyReq', (proxyReq) => {
  proxyReq.setHeader('Authorization', `Bearer ${API_TOKEN}`);
});

proxy.on('error', (err, _req, res) => {
  console.error('[auth-proxy] proxy error:', err.message);
  if ('writeHead' in res) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { code: 'PROXY_ERROR', message: 'Upstream daemon unreachable' } }));
  }
});

const server = http.createServer((req, res) => {
  proxy.web(req, res);
});

server.on('upgrade', (req, socket, head) => {
  proxy.ws(req, socket, head);
});

server.listen(PUBLIC_PORT, '0.0.0.0', () => {
  console.log(`[auth-proxy] listening on 0.0.0.0:${PUBLIC_PORT}, forwarding to 127.0.0.1:${INTERNAL_PORT}`);
});
