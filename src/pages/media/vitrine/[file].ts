import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { APIRoute } from 'astro';
import { optionalEnv } from '../../../lib/api';

export const prerender = false;

const MEDIA_FILE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-\d{3,4}\.webp$/;

function getMediaDir(): string {
  const configured = optionalEnv('VITRINE_MEDIA_DIR');
  return configured ? path.resolve(configured) : path.resolve(process.cwd(), '.local-media');
}

export const GET: APIRoute = async ({ params }) => {
  const filename = params.file ?? '';
  if (!MEDIA_FILE_RE.test(filename)) {
    return new Response('Not found', { status: 404 });
  }

  const mediaDir = getMediaDir();
  const fullPath = path.resolve(mediaDir, filename);
  if (!fullPath.startsWith(mediaDir + path.sep)) {
    return new Response('Not found', { status: 404 });
  }

  try {
    const buffer = await readFile(fullPath);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
};
