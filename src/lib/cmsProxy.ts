import { invalidateSiteDataCache } from './api';
import { getApiConfig, isSameOrigin, verifyCmsSession, type CmsSession } from './cmsAuth';

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export type CmsAuthResult =
  | { ok: true; session: CmsSession; cfg: { apiBase: string; token: string } }
  | { ok: false; response: Response };

export async function requireCmsAuth(request: Request): Promise<CmsAuthResult> {
  if (!isSameOrigin(request)) {
    return { ok: false, response: jsonResponse({ error: 'Origine non autorisée.' }, 403) };
  }
  const session = await verifyCmsSession(request);
  if (!session) {
    return {
      ok: false,
      response: jsonResponse({ error: 'Session d’édition expirée. Relancez /editer dans Slack.' }, 401),
    };
  }
  const cfg = getApiConfig();
  if (!cfg) {
    return { ok: false, response: jsonResponse({ error: 'API non configurée.' }, 500) };
  }
  return { ok: true, session, cfg };
}

export async function proxyCmsMutation(
  request: Request,
  upstreamPath: string,
  method: 'PUT' | 'POST' | 'PATCH' | 'DELETE',
  payload?: unknown,
): Promise<Response> {
  const auth = await requireCmsAuth(request);
  if (!auth.ok) return auth.response;

  return forwardCmsMutation(auth.cfg, upstreamPath, method, payload);
}

export async function forwardCmsMutation(
  cfg: { apiBase: string; token: string },
  upstreamPath: string,
  method: 'PUT' | 'POST' | 'PATCH' | 'DELETE',
  payload?: unknown,
): Promise<Response> {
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
      if (res.status >= 500) {
        return jsonResponse({ error: 'Erreur lors de la sauvegarde.' }, 502);
      }
      const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
      const detail =
        typeof err.detail === 'string'
          ? err.detail
          : Array.isArray(err.detail)
            ? err.detail
                .map((e: { msg?: string; loc?: unknown[] }) => `${(e.loc ?? []).join('.')}: ${e.msg ?? ''}`)
                .join(' ; ')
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

export async function proxyJsonPutRequest(request: Request, upstreamPath: string): Promise<Response> {
  const auth = await requireCmsAuth(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Corps JSON invalide.' }, 400);
  }
  return forwardCmsMutation(auth.cfg, upstreamPath, 'PUT', body);
}
