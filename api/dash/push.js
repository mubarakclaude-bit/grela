// Phone alerts for the dashboard, in one function (the Hobby plan allows only 12).
//   GET     → is everything set up, plus the public push key
//   POST    → { subscription } saves this device; { action: 'test' } sends a test alert
//   DELETE  → { endpoint } removes this device
// Sign-in is enforced by middleware.js.
import { json, guard } from '../_lib/respond.js';
import { cmd, hgetall, storeReady } from '../_lib/store.js';
import { SUBS_KEY, subId, pushReady, sendToAll } from '../_lib/push.js';

const MAX_DEVICES = 20;

export function GET() {
  return json({ ready: pushReady() && storeReady(), publicKey: process.env.VAPID_PUBLIC_KEY || null, storage: storeReady(), keys: pushReady() });
}

export function POST(request) {
  if (!storeReady()) return json({ ok: false, error: 'Storage is not connected yet.' }, { status: 503 });
  return guard(async () => {
    const body = await request.json().catch(() => ({}));
    if (body.action === 'test') {
      if (!pushReady()) return json({ ok: false, error: 'Push keys are not set up yet.' }, { status: 503 });
      return json({ ok: true, ...(await sendToAll({ title: 'GRELA alerts are on', body: 'You will get a message like this when a number goes up.', tag: 'test' })) });
    }
    const s = body.subscription;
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
