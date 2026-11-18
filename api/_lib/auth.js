// Dashboard sign-in: a signed, expiring cookie. Uses Web Crypto so it runs both in
// the routing middleware (edge) and in the Node functions.
const enc = new TextEncoder();
export const COOKIE = 'grela_dash';
export const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

async function sign(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function makeToken(secret) {
  const exp = Date.now() + MAX_AGE * 1000;
  return `${exp}.${await sign(secret, `grela-dashboard:${exp}`)}`;
}

export async function verifyToken(secret, token) {
  if (!secret || !token) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await sign(secret, `grela-dashboard:${exp}`));
}

export function readCookie(request, name = COOKIE) {
  const header = request.headers.get('cookie') || '';
  const match = header.split(/;\s*/).find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : '';
}

export function passwordMatches(input, expected) {
  return typeof input === 'string' && !!expected && safeEqual(input, expected);
}
