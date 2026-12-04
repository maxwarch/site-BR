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
    return json({ error: 'Session expirée.' }, 401);
  }

  const cfg = getApiConfig();
  if (!cfg) {
    return json({ error: 'API non configurée.' }, 500);
  }

  let body: { revision_id?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Corps JSON invalide.' }, 400);
  }

  const revId = Number(body.revision_id);
  if (!Number.isInteger(revId) || revId < 1) {
    return json({ error: 'Identifiant de révision invalide.' }, 400);
  }

  try {
    const res = await fetch(`${cfg.apiBase}/v1/internal/vitrine/content/revisions/${revId}/restore`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      body: JSON.stringify({
        actor_label: `${session.slack_user_name} (${session.slack_user_id})`,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return json({ error: 'Impossible de restaurer cette révision.' }, res.status === 404 ? 404 : 502);
    }

    invalidateSiteDataCache();
    return json({ ok: true });
  } catch {
    return json({ error: 'Erreur réseau.' }, 502);
  }
};