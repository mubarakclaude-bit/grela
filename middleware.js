// Vercel routing middleware: every dashboard data request must carry a valid sign-in
// cookie. It runs before Vercel's CDN cache, so cached data is never served to strangers.
import { next } from '@vercel/functions';
import { verifyToken, readCookie } from './api/_lib/auth.js';

export const config = { matcher: ['/api/dash/:path*'] };

export default async function middleware(request) {
  const ok = await verifyToken(process.env.DASHBOARD_PASSWORD, readCookie(request));
  if (!ok) return Response.json({ ok: false, error: 'signed-out' }, { status: 401, headers: { 'cache-control': 'no-store' } });
  return next();
}
