import { authenticate, type AuthEnv } from './auth';
import { recordSession } from './db';

export interface Env extends AuthEnv {
  DB: D1Database;
  ASSETS: Fetcher;
}

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000',
};

function secured(response: Response): Response {
  const copy = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) copy.headers.set(k, v);
  return copy;
}

function json(body: unknown, status = 200): Response {
  return secured(Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } }));
}

export default {
  async fetch(request, env): Promise<Response> {
    const auth = await authenticate(request, env);
    if (!auth.ok) return json({ error: auth.error }, auth.status);

    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      if (pathname !== '/api/me') return json({ error: 'Not found.' }, 404);
      if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
      try {
        await recordSession(env.DB, auth.identity);
        return json({ email: auth.identity.email, database: 'ok' });
      } catch (err) {
        console.error('database error', err);
        return json({ email: auth.identity.email, database: 'error' });
      }
    }

    return secured(await env.ASSETS.fetch(request));
  },
} satisfies ExportedHandler<Env>;
