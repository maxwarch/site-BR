import type { APIRoute } from 'astro';
import { getApiConfig, verifyCmsSession } from '../../../lib/cmsAuth';

export const prerender = false;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const GET: APIRoute = async ({ request }) => {
  const session = await verifyCmsSession(request);
  if (!session) {
    return json({ error: 'Session expirée.' }, 401);
  }

  const cfg = getApiConfig();
  if (!cfg) {
    return json({ error: 'API non configurée.' }, 500);
  }

  try {
    const res = await fetch(`${cfg.apiBase}/v1/internal/vitrine/content/revisions?limit=10`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return json({ error: 'Impossible de charger l’historique.' }, 502);
    }
    const revisions = await res.json();
    return json({ revisions });
  } catch {
    return json({ error: 'Erreur réseau.' }, 502);
  }
};