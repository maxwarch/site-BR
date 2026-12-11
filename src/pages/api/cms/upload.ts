import crypto from 'node:crypto';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { jsonResponse, requireCmsAuth } from '../../../lib/cmsProxy';
import { getMediaDir } from '../../../lib/mediaDir';
import { clientIp, rateLimit } from '../../../lib/rateLimit';

export const prerender = false;

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 Mo
const MAX_DIMENSION = 8000;
const MAX_INPUT_PIXELS = 40_000_000;
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif']);
const TARGET_WIDTHS = [480, 780, 1200, 1800];

function detectImageFormat(buf: Buffer): 'jpeg' | 'png' | 'webp' | 'avif' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: "RIFF" .... "WEBP"
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  // AVIF / ISOBMFF: .... "ftyp" ("avif" | "avis")
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') return 'avif';
  }
  return null;
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!rateLimit(`cms-upload:${clientIp(request, clientAddress)}`, 20, 60_000)) {
    return jsonResponse({ error: 'Trop d’envois de fichiers, réessayez dans un instant.' }, 429);
  }

  const auth = await requireCmsAuth(request);
  if (!auth.ok) return auth.response;

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_BYTES + 1024 * 1024) {
    return jsonResponse({ error: 'Image trop lourde (10 Mo maximum).' }, 413);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ error: 'Formulaire multipart invalide.' }, 400);
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size <= 0) {
    return jsonResponse({ error: 'Aucun fichier image fourni.' }, 400);
  }
  if (file.size > MAX_FILE_BYTES) {
    return jsonResponse({ error: 'Image trop lourde (10 Mo maximum).' }, 413);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageFormat(buffer);
  if (!detected) {
    return jsonResponse({ error: 'Format non supporté (JPEG, PNG, WebP ou AVIF uniquement).' }, 415);
  }

  let meta: sharp.Metadata;
  try {
    meta = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    return jsonResponse({ error: 'Fichier image corrompu ou illisible.' }, 400);
  }

  if (!meta.format || !ALLOWED_FORMATS.has(meta.format) || meta.format !== detected) {
    return jsonResponse({ error: 'Format non supporté (JPEG, PNG, WebP ou AVIF uniquement).' }, 415);
  }
  if (!meta.width || !meta.height || meta.width > MAX_DIMENSION || meta.height > MAX_DIMENSION) {
    return jsonResponse({ error: `Dimensions d’image invalides (max ${MAX_DIMENSION}px).` }, 400);
  }

  const mediaDir = getMediaDir();
  await mkdir(mediaDir, { recursive: true });

  const id = crypto.randomUUID();
  const sourceWidth = meta.width;
  const widths = Array.from(
    new Set(TARGET_WIDTHS.map((w) => Math.min(w, sourceWidth)).filter((w) => w >= 100)),
  ).sort((a, b) => a - b);
  if (widths.length === 0) {
    widths.push(sourceWidth);
  }

  const variants: Array<{ l: number; out: string }> = [];
  const writtenPaths: string[] = [];
  try {
    for (const w of widths) {
      const filename = `${id}-${w}.webp`;
      const outPath = path.join(mediaDir, filename);
      await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS })
        .rotate()
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: 78, effort: 5 })
        .toFile(outPath);
      writtenPaths.push(outPath);
      variants.push({ l: w, out: filename });
    }
  } catch {
    await Promise.all(writtenPaths.map((p) => unlink(p).catch(() => undefined)));
    return jsonResponse({ error: 'Échec de conversion de l’image en WebP.' }, 500);
  }

  const largest = variants[variants.length - 1];
  const src = `/media/vitrine/${largest.out}`;
  const srcset = variants.map((v) => `/media/vitrine/${v.out} ${v.l}w`).join(', ');
  return jsonResponse({ src, srcset, variants }, 200);
};
