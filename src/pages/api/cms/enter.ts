import type { APIRoute } from 'astro';
import { buildSessionCookie, getApiConfig } from '../../../lib/cmsAuth';
import { clientIp, rateLimit } from '../../../lib/rateLimit';

export const prerender = false;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlError(message: string, status: number): Response {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Éditeur visuel — CDPA Bassin-Rond</title><style>body{font-family:system-ui,sans-serif;max-width:520px;margin:10vh auto;padding:0 1.5rem;line-height:1.5;color:#111}a{color:#0b6ef6}</style></head><body><h1>Accès impossible</h1><p>${message}</p><p><a href="/">Retour au site</a></p></body></html>`;
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export const GET: APIRoute = async ({ request, url, clientAddress }) => {
  if (!rateLimit(`cms-enter:${clientIp(request, clientAddress)}`, 10, 60_000)) {
    return htmlError(escapeHtml('Trop de tentatives. Réessayez dans une minute.'), 429);
  }

  const token = url.searchParams.get('token')?.trim();
  if (!token) {
    return htmlError('Lien invalide. Relancez <code>/editer</code> dans Slack.', 400);
  }

  const cfg = getApiConfig();
  if (!cfg) {
    return htmlError('Service d’édition temporairement indisponible.', 500);
  }

  try {
    const res = await fetch(`${cfg.apiBase}/v1/internal/vitrine/edit-sessions/exchange`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return htmlError(
        'Ce lien d’édition a expiré ou a déjà été utilisé. Relancez <code>/editer</code> dans Slack.',
        401,
      );
    }

    const data = (await res.json()) as { session_secret?: unknown };
    if (typeof data.session_secret !== 'string' || !data.session_secret) {
      return htmlError('Réponse d’authentification invalide.', 502);
    }

    return new Response(null, {
      status: 302,
      headers: {
        Location: '/',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Set-Cookie': buildSessionCookie(data.session_secret, request),
      },
    });
  } catch {
    return htmlError('Erreur de communication avec le serveur.', 502);
  }
};
