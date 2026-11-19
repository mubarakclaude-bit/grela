// Tiny Redis client over Upstash's REST API (no SDK). Holds phone subscriptions and the
// "last seen" numbers the notifier compares against. Vercel's Upstash integration adds
// either UPSTASH_REDIS_REST_* or KV_REST_API_* variables; both are accepted.
const url = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const storeReady = () => !!(url() && token());

export async function cmd(...args) {
  const res = await fetch(url(), {
    method: 'POST',
    headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
    body: JSON.stringify(args.map(String)),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.error) throw new Error(`Storage error: ${out.error || res.status}`);
  return out.result;
}

export async function hgetall(key) {
  const flat = (await cmd('HGETALL', key)) || [];
  const obj = {};
  for (let i = 0; i < flat.length; i += 2) obj[flat[i]] = flat[i + 1];
  return obj;
}
