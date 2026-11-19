// Save or remove this device's push subscription. Sign-in is enforced by middleware.js.
import { json, guard } from '../_lib/respond.js';
import { cmd, hgetall, storeReady } from '../_lib/store.js';
import { SUBS_KEY, subId } from '../_lib/push.js';

const MAX_DEVICES = 20;

export function POST(request) {
  if (!storeReady()) return json({ ok: false, error: 'Storage is not connected yet.' }, { status: 503 });
  return guard(async () => {
    const { subscription: s } = await request.json().catch(() => ({}));
    if (!s?.endpoint?.startsWith('https://') || !s.keys?.p256dh || !s.keys?.auth) return json({ ok: false, error: 'Invalid subscription.' }, { status: 400 });
    const id = subId(s.endpoint);
    const existing = await hgetall(SUBS_KEY);
    if (!existing[id] && Object.keys(existing).length >= MAX_DEVICES) return json({ ok: false, error: 'Too many devices already.' }, { status: 400 });
    await cmd('HSET', SUBS_KEY, id, JSON.stringify({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }));
    return json({ ok: true });
  });
}

export function DELETE(request) {
  if (!storeReady()) return json({ ok: true });
  return guard(async () => {
    const { endpoint } = await request.json().catch(() => ({}));
    if (endpoint) await cmd('HDEL', SUBS_KEY, subId(endpoint));
    return json({ ok: true });
  });
}
