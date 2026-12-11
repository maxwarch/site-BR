import type { APIRoute } from 'astro';
import { forwardCmsMutation, jsonResponse, requireCmsAuth } from '../../../lib/cmsProxy';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireCmsAuth(request);
  if (!auth.ok) return auth.response;

  let body: { revision_id?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Corps JSON invalide.' }, 400);
  }

  const revId = Number(body.revision_id);
  if (!Number.isInteger(revId) || revId < 1) {
    return jsonResponse({ error: 'Identifiant de révision invalide.' }, 400);
  }

  return forwardCmsMutation(
    auth.cfg,
    `/v1/internal/vitrine/content/revisions/${revId}/restore`,
    'POST',
    { actor_label: `${auth.session.slack_user_name} (${auth.session.slack_user_id})` },
  );
};
