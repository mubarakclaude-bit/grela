import { COOKIE, MAX_AGE, makeToken, passwordMatches } from './_lib/auth.js';

export async function POST(request) {
  const secret = process.env.DASHBOARD_PASSWORD;
  if (!secret) return Response.json({ ok: false, error: 'The dashboard password has not been set up yet.' }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  if (!passwordMatches(body.password, secret)) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return Response.json({ ok: false, error: 'Wrong password.' }, { status: 401 });
  }
  const token = await makeToken(secret);
  return Response.json({ ok: true }, {
    headers: { 'set-cookie': `${COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Strict` },
  });
}
