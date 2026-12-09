import type { APIRoute } from 'astro';
import { invalidateSiteDataCache } from '../../../lib/api';
import { getApiConfig, isSameOrigin, verifyCmsSession } from '../../../lib/cmsAuth';

export const prerender = false;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  if (!isSameOrigin(request)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }

  const session = await verifyCmsSession(request);
  if (!session) {
    return json({ error: 'Session d’édition expirée. Relancez /editer dans Slack.' }, 401);
  }

  const cfg = getApiConfig();
  if (!cfg) {
    return json({ error: 'API non configurée.' }, 500);
  }

  let body: { blocks?: unknown; reset_keys?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Corps JSON invalide.' }, 400);
  }

  try {
    const res = await fetch(`${cfg.apiBase}/v1/internal/vitrine/content`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      body: JSON.stringify({
        actor_label: `${session.slack_user_name} (${session.slack_user_id})`,
        blocks: body.blocks ?? {},
        reset_keys: body.reset_keys ?? [],
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
      return json({ error: err.detail ?? 'Erreur lors de la publication.' }, res.status >= 400 && res.status < 500 ? res.status : 502);
    }

    invalidateSiteDataCache();
    return json({ ok: true });
  } catch {
    return json({ error: 'Erreur réseau lors de la publication.' }, 502);
  }
};