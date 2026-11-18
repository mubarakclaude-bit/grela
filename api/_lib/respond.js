// JSON responses. `cacheSeconds` lets Vercel's CDN reuse an answer for that long, so
// each upstream platform is asked only as often as its own data actually changes.
// The routing middleware checks the sign-in cookie before any cached answer is served.
export function json(data, { status = 200, cacheSeconds = 0 } = {}) {
  const headers = { 'content-type': 'application/json; charset=utf-8' };
  headers['cache-control'] = 'private, no-store'; // browsers never keep a copy
  if (cacheSeconds) headers['vercel-cdn-cache-control'] = `max-age=${cacheSeconds}, stale-while-revalidate=86400`;
  return new Response(JSON.stringify(data), { status, headers });
}

export const notConnected = (what) => json({ connected: false, missing: what });

export async function guard(fn) {
  try {
    return await fn();
  } catch (err) {
    console.error(err);
    return json({ connected: true, error: String(err.message || err).slice(0, 300) }, { status: 502 });
  }
}

// YYYY-MM-DD, n days before today (UTC)
export function daysAgo(n) {
  const d = new Date(Date.now() - n * 86400000);
  return d.toISOString().slice(0, 10);
}
