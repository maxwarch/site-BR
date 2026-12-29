import { optionalEnv } from './api';
import { clientIp, rateLimit } from './rateLimit';

export const CMS_COOKIE_NAME = import.meta.env.PROD ? '__Host-br_cms_session' : 'br_cms_session';
const CMS_SECRET_RE = /^[A-Za-z0-9_-]{32,128}$/;

export interface CmsSession {
  slack_user_id: string;
  slack_user_name: string;
  expires_at: string;
}

export function getApiConfig(): { apiBase: string; token: string } | null {
  const apiBase = optionalEnv('BASSIN_ROND_API_URL')?.replace(/\/+$/, '');
  const token = optionalEnv('BASSIN_ROND_VITRINE_TOKEN');
  if (!apiBase || !token) return null;
  return { apiBase, token };
}

export function parseCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function isSameOrigin(request: Request): boolean {
  const reqUrl = new URL(request.url);
  const allowedOrigins = new Set<string>();
  if (import.meta.env.DEV) {
    allowedOrigins.add(reqUrl.origin.toLowerCase());
  } else {
    const configuredSiteUrl = optionalEnv('SITE_URL');
    if (configuredSiteUrl) {
      try {
        allowedOrigins.add(new URL(configuredSiteUrl).origin.toLowerCase());
      } catch {
        return false;
      }
    } else {
      allowedOrigins.add('https://www.bassin-rond.net');
      allowedOrigins.add('https://bassin-rond.net');
    }
  }

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      return allowedOrigins.has(new URL(origin).origin.toLowerCase());
    } catch {
      return false;
    }
  }
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return allowedOrigins.has(new URL(referer).origin.toLowerCase());
    } catch {
      return false;
    }
  }
  return false;
}

export async function verifyCmsSession(request: Request): Promise<CmsSession | null> {
  const secret = parseCookie(request, CMS_COOKIE_NAME);
  if (!secret || !CMS_SECRET_RE.test(secret)) return null;

  if (!rateLimit(`cms-verify:${clientIp(request)}`, 60, 60_000)) {
    return null;
  }

  const cfg = getApiConfig();
  if (!cfg) return null;

  try {
    const res = await fetch(`${cfg.apiBase}/v1/internal/vitrine/edit-sessions/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      body: JSON.stringify({ session_secret: secret }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      valid?: boolean;
      slack_user_id: string;
      slack_user_name: string;
      expires_at: string;
    };
    if (!data.valid) return null;
    return {
      slack_user_id: data.slack_user_id,
      slack_user_name: data.slack_user_name,
      expires_at: data.expires_at,
    };
  } catch {
    return null;
  }
}

function isHttpsRequest(request: Request): boolean {
  return (
    !import.meta.env.DEV ||
    request.url.startsWith('https://') ||
    request.headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https'
  );
}

export function buildSessionCookie(secret: string, request: Request): string {
  const secure = isHttpsRequest(request) ? '; Secure' : '';
  return `${CMS_COOKIE_NAME}=${encodeURIComponent(secret)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800${secure}`;
}

export function buildClearCookie(request: Request): string {
  const secure = isHttpsRequest(request) ? '; Secure' : '';
  return `${CMS_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}