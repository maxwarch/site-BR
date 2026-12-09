import { invalidateSiteDataCache } from './api';
import { getApiConfig, isSameOrigin, verifyCmsSession } from './cmsAuth';

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function proxyCmsMutation(
  request: Request,
  upstreamPath: string,
  method: 'PUT' | 'POST' | 'PATCH' | 'DELETE',
  payload?: unknown,
): Promise<Response> {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: 'Origine non autorisée.' }, 403);
  }

  const session = await verifyCmsSession(request);
  if (!session) {
    return jsonResponse({ error: 'Session d’édition expirée. Relancez /editer dans Slack.' }, 401);
  }

  const cfg = getApiConfig();
  if (!cfg) {
    return jsonResponse({ error: 'API non configurée.' }, 500);
  }

  try {
    const res = await fetch(`${cfg.apiBase}${upstreamPath}`, {
      method,
      headers: {
        ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${cfg.token}`,
      },
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
      const detail =
        typeof err.detail === 'string'
          ? err.detail
          : Array.isArray(err.detail)
            ? err.detail.map((e: { msg?: string; loc?: unknown[] }) => `${(e.loc ?? []).join('.')}: ${e.msg ?? ''}`).join(' ; ')
            : 'Erreur lors de la sauvegarde.';
      return jsonResponse({ error: detail }, res.status >= 400 && res.status < 500 ? res.status : 502);
    }

    invalidateSiteDataCache();
    if (res.status === 204) {
      return jsonResponse({ ok: true }, 200);
    }
    const data = await res.json().catch(() => ({ ok: true }));
    return jsonResponse({ ok: true, data }, 200);
  } catch {
    return jsonResponse({ error: 'Erreur réseau lors de la sauvegarde.' }, 502);
  }
}
