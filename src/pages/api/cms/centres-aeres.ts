import type { APIRoute } from 'astro';
import { proxyJsonPutRequest } from '../../../lib/cmsProxy';

export const prerender = false;

export const POST: APIRoute = async ({ request }) =>
  proxyJsonPutRequest(request, '/v1/internal/vitrine/centres-aeres');
