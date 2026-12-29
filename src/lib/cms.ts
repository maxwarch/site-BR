import type { ContentBlock } from './api';
import { photoAttrs } from './format';

export function cmsText(
  content: Record<string, ContentBlock>,
  key: string,
  fallback: string,
): string {
  const block = content[key];
  if (block?.kind === 'text' && typeof block.text === 'string' && block.text.length > 0) {
    return block.text;
  }
  return fallback;
}

const SAFE_MEDIA_SRC_RE = /^\/media\/vitrine\/[0-9a-f-]{36}-\d{1,4}\.webp$/i;
const SAFE_OBJECT_POS_RE = /^\d{1,3}%\s+\d{1,3}%$/;

function sanitizeSrcset(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const valid = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => {
      const [url, desc] = part.split(/\s+/);
      return Boolean(url && SAFE_MEDIA_SRC_RE.test(url) && (!desc || /^\d{2,4}w$/.test(desc)));
    });
  return valid.join(', ');
}

export function cmsPhoto(
  content: Record<string, ContentBlock>,
  key: string,
  defaultBase: string,
  sizes: string,
  defaultAlt: string,
): { src: string; srcset: string; sizes: string; alt: string; objectPosition?: string } {
  const block = content[key];
  if (block?.kind === 'image' && typeof block.src === 'string' && SAFE_MEDIA_SRC_RE.test(block.src)) {
    const pos =
      typeof block.object_position === 'string' && SAFE_OBJECT_POS_RE.test(block.object_position.trim())
        ? block.object_position.trim()
        : undefined;
    return {
      src: block.src,
      srcset: sanitizeSrcset(block.srcset),
      sizes,
      alt: typeof block.alt === 'string' ? block.alt : defaultAlt,
      objectPosition: pos,
    };
  }
  const attrs = photoAttrs(defaultBase, sizes);
  return {
    ...attrs,
    alt: defaultAlt,
    objectPosition: undefined,
  };
}