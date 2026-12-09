import type { APIRoute } from 'astro';
import {
  buildClearCookie,
  CMS_COOKIE_NAME,
  getApiConfig,
  isSameOrigin,
  parseCookie,
} from '../../../lib/cmsAuth';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!isSameOrigin(request)) {
    return new Response(JSON.stringify({ error: 'Origine non autorisée.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const secret = parseCookie(request, CMS_COOKIE_NAME);
  const cfg = getApiConfig();
  if (secret && cfg) {
    await fetch(`${cfg.apiBase}/v1/internal/vitrine/edit-sessions/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      body: JSON.stringify({ session_secret: secret }),
      signal: AbortSignal.timeout(3000),
    }).catch(() => undefined);
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Set-Cookie': buildClearCookie(request),
    },
  });
};