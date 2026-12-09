import crypto from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { optionalEnv } from '../../../lib/api';
import { isSameOrigin, verifyCmsSession } from '../../../lib/cmsAuth';

export const prerender = false;

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 Mo
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif']);
const TARGET_WIDTHS = [480, 780, 1200, 1800];

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function getMediaDir(): string {
  const configured = optionalEnv('VITRINE_MEDIA_DIR');
  return configured ? path.resolve(configured) : path.resolve(process.cwd(), '.local-media');
}

export const POST: APIRoute = async ({ request }) => {
  if (!isSameOrigin(request)) {
    return json({ error: 'Origine non autorisée.' }, 403);
  }

  const session = await verifyCmsSession(request);
  if (!session) {
    return json({ error: 'Session d’édition expirée. Relancez /editer dans Slack.' }, 401);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return json({ error: 'Formulaire multipart invalide.' }, 400);
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size <= 0) {
    return json({ error: 'Aucun fichier image fourni.' }, 400);
  }
  if (file.size > MAX_FILE_BYTES) {
    return json({ error: 'Image trop lourde (10 Mo maximum).' }, 413);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let meta: sharp.Metadata;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    return json({ error: 'Fichier image corrompu ou illisible.' }, 400);
  }

  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
    return json({ error: 'Format non supporté (JPEG, PNG, WebP ou AVIF uniquement).' }, 415);
  }

  const mediaDir = getMediaDir();
  await mkdir(mediaDir, { recursive: true });

  const id = crypto.randomUUID();
  const sourceWidth = meta.width ?? 1800;
  const widths = Array.from(
    new Set(TARGET_WIDTHS.map((w) => Math.min(w, sourceWidth)).filter((w) => w >= 100)),
  ).sort((a, b) => a - b);
  if (widths.length === 0) {
    widths.push(Math.max(100, sourceWidth));
  }

  const variants: Array<{ l: number; out: string }> = [];
  try {
    for (const w of widths) {
      const filename = `${id}-${w}.webp`;
      const outPath = path.join(mediaDir, filename);
      await sharp(buffer)
        .rotate()
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: 78, effort: 5 })
        .toFile(outPath);
      variants.push({ l: w, out: filename });
    }
  } catch {
    return json({ error: 'Échec de conversion de l’image en WebP.' }, 500);
  }

  const largest = variants[variants.length - 1];
  const src = `/media/vitrine/${largest.out}`;
  const srcset = variants.map((v) => `/media/vitrine/${v.out} ${v.l}w`).join(', ');
  return json({ src, srcset, variants }, 200);
};
