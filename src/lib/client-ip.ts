import { headers } from 'next/headers';

/**
 * Client IP for rate limiting.
 *
 * nginx overwrites X-Real-IP with $remote_addr, so it can't be spoofed. Do not
 * use the first X-Forwarded-For entry: nginx appends to whatever the client
 * sent, so that value is attacker-controlled.
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  return h.get('x-real-ip')?.trim() || 'unknown';
}
