/* The one admin's session: a cookie holding an expiry time and an HMAC of it.
   No user table and no auth service. The password and the signing secret live
   in environment variables (ADMIN_PASSWORD, SESSION_SECRET).

   Uses Web Crypto only, so the same code runs in the middleware (edge) and in
   server actions (Node). */

export const SESSION_COOKIE = 'admin_session';
export const SESSION_DAYS = 14;

const encoder = new TextEncoder();

async function hmac(value: string): Promise<string> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be set (32+ characters).');
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  let binary = '';
  for (const byte of new Uint8Array(signature)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSessionValue(): Promise<string> {
  const expires = String(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  return `${expires}.${await hmac(expires)}`;
}

export async function isValidSession(value: string | undefined): Promise<boolean> {
  if (!value) return false;
  const [expires, signature] = value.split('.');
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  try {
    return equal(signature, await hmac(expires));
  } catch {
    return false;
  }
}

/** Constant-time comparison against ADMIN_PASSWORD (compared as HMACs, so lengths can differ). */
export async function isAdminPassword(candidate: string): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 12) return false;
  return equal(await hmac(`pw:${candidate}`), await hmac(`pw:${expected}`));
}
