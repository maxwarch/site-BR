import type { APIRoute } from 'astro';
import { forwardCmsMutation, jsonResponse, requireCmsAuth } from '../../../lib/cmsProxy';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireCmsAuth(request);
  if (!auth.ok) return auth.response;

  let body: { action?: string; id?: number; data?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Corps JSON invalide.' }, 400);
  }

  const action = body.action;
  if (action === 'create') {
    return forwardCmsMutation(auth.cfg, '/v1/internal/vitrine/videos', 'POST', body.data ?? {});
  }
  if (action === 'update') {
    const id = Number(body.id);
    if (!Number.isInteger(id) || id < 1) {
      return jsonResponse({ error: 'Identifiant vidéo invalide.' }, 400);
    }
    return forwardCmsMutation(auth.cfg, `/v1/internal/vitrine/videos/${id}`, 'PATCH', body.data ?? {});
  }
  if (action === 'delete') {
    const id = Number(body.id);
    if (!Number.isInteger(id) || id < 1) {
      return jsonResponse({ error: 'Identifiant vidéo invalide.' }, 400);
    }
    return forwardCmsMutation(auth.cfg, `/v1/internal/vitrine/videos/${id}`, 'DELETE');
  }
  return jsonResponse({ error: 'Action vidéo invalide (create, update ou delete).' }, 400);
};
