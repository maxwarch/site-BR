import type { APIRoute } from 'astro';

export const prerender = false;

interface CgvEntry {
  docId: string;
  filename: string;
}

const CGV_DOCS: Record<string, CgvEntry> = {
  'stages-individuels.pdf': {
    docId: '1SCELkbzyX4wGjU8AEI-f9DmSps2greHezjGIqOmlE9Q',
    filename: 'CGV-stages-individuels-CDPA-Bassin-Rond.pdf',
  },
  'locations.pdf': {
    docId: '12gql_zOByhJqKayyDlo8P20lLoqgl1VYxxYpC7fZDpY',
    filename: 'CGV-locations-CDPA-Bassin-Rond.pdf',
  },
  'mentions-legales.pdf': {
    docId: '1UcNjQPbVhHdm5Zy7QrEtT-BurhPgpxVCTmsKRzFWfg8',
    filename: 'Mentions-legales-CDPA-Bassin-Rond.pdf',
  },
};

const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10_000;

interface CachedPdf {
  bytes: Uint8Array;
  fetchedAt: number;
}

const pdfCache = new Map<string, CachedPdf>();

function pdfResponse(bytes: Uint8Array, filename: string): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug ?? '';
  const entry = Object.hasOwn(CGV_DOCS, slug) ? CGV_DOCS[slug] : undefined;
  if (!entry) {
    return new Response('Not found', { status: 404 });
  }

  const now = Date.now();
  const cached = pdfCache.get(slug);
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return pdfResponse(cached.bytes, entry.filename);
  }

  const exportUrl = `https://docs.google.com/document/d/${entry.docId}/export?format=pdf`;
  const previewUrl = `https://docs.google.com/document/d/${entry.docId}/preview`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(exportUrl, {
      redirect: 'follow',
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    const contentType = res.headers.get('content-type') ?? '';
    if (!res.ok || !contentType.includes('application/pdf')) {
      throw new Error(`Unexpected response: ${res.status} (${contentType})`);
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0) {
      throw new Error('Empty PDF response');
    }

    pdfCache.set(slug, { bytes, fetchedAt: now });
    return pdfResponse(bytes, entry.filename);
  } catch {
    if (cached) {
      return pdfResponse(cached.bytes, entry.filename);
    }
    return new Response(null, { status: 302, headers: { Location: previewUrl } });
  }
};
