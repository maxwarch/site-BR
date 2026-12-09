import type { APIRoute } from 'astro';
import { jsonResponse, proxyCmsMutation } from '../../../lib/cmsProxy';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Corps JSON invalide.' }, 400);
  }
  return proxyCmsMutation(request, '/v1/internal/vitrine/centres-aeres', 'PUT', body);
};
