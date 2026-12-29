import type { APIRoute } from 'astro';
import { optionalEnv } from '../../lib/api';
import { isSameOrigin } from '../../lib/cmsAuth';
import { clientIp, rateLimit } from '../../lib/rateLimit';

export const prerender = false;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SUCCESS_MESSAGES = {
  location:
    "Merci ! Votre adresse email est bien inscrite. Vous serez prévenu(e) dès l'ouverture de nouveaux créneaux.",
  stages:
    "Vous êtes bien inscrit(e) aux alertes stages. Vous serez prévenu(e) dès l'ouverture des inscriptions.",
} as const;

type AlerteType = keyof typeof SUCCESS_MESSAGES;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!isSameOrigin(request)) {
    return json({ error: 'Requête refusée.' }, 403);
  }

  if (!rateLimit(`alertes:${clientIp(request, clientAddress)}`, 5, 60_000)) {
    return json({ error: 'Trop de requêtes, réessayez dans un instant.' }, 429);
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > 4096) {
    return json({ error: 'Requête trop volumineuse.' }, 413);
  }

  let body: { email?: unknown; type?: unknown; website?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Corps de requête invalide.' }, 400);
  }

  const type = typeof body.type === 'string' ? body.type.trim() : '';
  if (type !== 'location' && type !== 'stages') {
    return json({ error: "Type d'alerte invalide." }, 400);
  }

  // Honeypot anti-bot : succès silencieux sans appeler Brevo
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return json({ ok: true, message: SUCCESS_MESSAGES[type as AlerteType] });
  }

  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 254) : '';
  if (!EMAIL_RE.test(email)) {
    return json({ error: 'Merci de saisir une adresse email valide.' }, 400);
  }

  const apiBase = optionalEnv('BASSIN_ROND_API_URL')?.replace(/\/+$/, '');
  const token = optionalEnv('BASSIN_ROND_VITRINE_TOKEN');
  if (!apiBase || !token) {
    console.error('alertes: BASSIN_ROND_API_URL ou BASSIN_ROND_VITRINE_TOKEN non configuré');
    return json({ error: "Service d'alerte temporairement indisponible." }, 500);
  }

  try {
    const res = await fetch(`${apiBase}/v1/internal/${type}/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      console.error(`alertes: POST /v1/internal/${type}/subscribe -> HTTP ${res.status}`);
      return json({ error: "Une erreur est survenue lors de votre inscription. Veuillez réessayer." }, 502);
    }

    return json({ ok: true, message: SUCCESS_MESSAGES[type as AlerteType] });
  } catch (err) {
    console.error('alertes: erreur réseau', err);
    return json({ error: "Une erreur est survenue lors de votre inscription. Veuillez réessayer." }, 500);
  }
};
