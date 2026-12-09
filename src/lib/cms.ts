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

export function cmsPhoto(
  content: Record<string, ContentBlock>,
  key: string,
  defaultBase: string,
  sizes: string,
  defaultAlt: string,
): { src: string; srcset: string; sizes: string; alt: string; objectPosition?: string } {
  const block = content[key];
  if (block?.kind === 'image' && typeof block.src === 'string' && block.src.startsWith('/media/vitrine/')) {
    return {
      src: block.src,
      srcset: block.srcset ?? '',
      sizes,
      alt: typeof block.alt === 'string' ? block.alt : defaultAlt,
      objectPosition: block.object_position ?? undefined,
    };
  }
  const attrs = photoAttrs(defaultBase, sizes);
  return {
    ...attrs,
    alt: defaultAlt,
    objectPosition: undefined,
  };
}