import type { APIRoute } from 'astro';
import {
  buildClearCookie,
  CMS_COOKIE_NAME,
  getApiConfig,
  isSameOrigin,
  parseCookie,
} from '../../../lib/cmsAuth';
import { jsonResponse } from '../../../lib/cmsProxy';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: 'Origine non autorisée.' }, 403);
  }

  const secret = parseCookie(request, CMS_COOKIE_NAME);
  const cfg = getApiConfig();
  if (secret && cfg) {
    try {
      const res = await fetch(`${cfg.apiBase}/v1/internal/vitrine/edit-sessions/revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.token}`,
        },
        body: JSON.stringify({ session_secret: secret }),
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) {
        console.warn(`[cms/logout] Échec de révocation serveur HTTP ${res.status}`);
      }
    } catch (err) {
      console.warn('[cms/logout] Échec réseau lors de la révocation serveur :', err);
    }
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
