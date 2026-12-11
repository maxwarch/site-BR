import type { APIRoute } from 'astro';
import { forwardCmsMutation, jsonResponse, requireCmsAuth } from '../../../lib/cmsProxy';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireCmsAuth(request);
  if (!auth.ok) return auth.response;

  let body: { blocks?: unknown; reset_keys?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Corps JSON invalide.' }, 400);
  }

  return forwardCmsMutation(auth.cfg, '/v1/internal/vitrine/content', 'PUT', {
    actor_label: `${auth.session.slack_user_name} (${auth.session.slack_user_id})`,
    blocks: body.blocks ?? {},
    reset_keys: body.reset_keys ?? [],
  });
};
