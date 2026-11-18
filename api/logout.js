import { COOKIE } from './_lib/auth.js';

export function POST() {
  return Response.json({ ok: true }, { headers: { 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` } });
}
