import { isIP } from 'node:net';

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

function isLoopback(addr: string): boolean {
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

/**
 * Rate-limiter par fenêtre glissante en mémoire (instance unique PM2).
 * @returns true si la requête est autorisée, false si la limite est atteinte.
 */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [k, b] of buckets) {
        if (now >= b.resetAt) buckets.delete(k);
      }
      while (buckets.size >= MAX_BUCKETS) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (bucket.count >= max) return false;
  bucket.count += 1;
  return true;
}

/**
 * Extrait l'adresse IP client derrière le reverse-proxy Apache.
 * Ignore X-Real-IP (non garanti par Apache) et ne lit X-Forwarded-For que si le pair direct est en loopback.
 */
export function clientIp(request: Request, fallbackAddress?: string): string {
  const peer = fallbackAddress?.trim() || '';
  if (!peer || isLoopback(peer)) {
    const xff = request.headers.get('x-forwarded-for');
    if (xff) {
      const parts = xff
        .split(',')
        .map((part) => part.trim())
        .filter((part) => isIP(part) !== 0);
      if (parts.length > 0) {
        const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? 1) || 1);
        const idx = Math.max(0, parts.length - hops);
        return parts[idx];
      }
    }
  }
  return peer || 'unknown';
}
