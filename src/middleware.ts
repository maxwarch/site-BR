import { defineMiddleware } from 'astro:middleware';
import { resolveLegacyRedirect } from './lib/redirects';

const isProd = import.meta.env.PROD;

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  'frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://geo.dailymotion.com https://w.soundcloud.com https://*.ultimedia.com',
  "connect-src 'self'",
  ...(isProd ? ['upgrade-insecure-requests'] : []),
].join('; ');

function applySecurityHeaders(response: Response, pathname: string): Response {
  const h = response.headers;
  h.set('Content-Security-Policy', CSP);
  h.set('X-Frame-Options', 'DENY');
  h.set('X-Content-Type-Options', 'nosniff');
  if (!h.has('Referrer-Policy')) {
    h.set(
      'Referrer-Policy',
      pathname === '/api/cms/enter' ? 'no-referrer' : 'strict-origin-when-cross-origin',
    );
  }
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');

  if (isProd) {
    h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return response;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const legacy = resolveLegacyRedirect(context.url.pathname);
  if (legacy) {
    if (legacy.status === 410) {
      return applySecurityHeaders(
        new Response('Gone', {
          status: 410,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=86400',
          },
        }),
        context.url.pathname,
      );
    }
    return applySecurityHeaders(
      new Response(null, {
        status: 301,
        headers: {
          Location: legacy.location,
          'Cache-Control': 'public, max-age=86400',
        },
      }),
      context.url.pathname,
    );
  }

  const response = await next();
  return applySecurityHeaders(response, context.url.pathname);
});
