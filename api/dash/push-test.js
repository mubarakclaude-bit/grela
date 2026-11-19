// Sends a test alert to every device that turned alerts on.
import { json, guard } from '../_lib/respond.js';
import { storeReady } from '../_lib/store.js';
import { pushReady, sendToAll } from '../_lib/push.js';

export function POST() {
  if (!storeReady() || !pushReady()) return json({ ok: false, error: 'Phone alerts are not fully set up yet.' }, { status: 503 });
  return guard(async () => json({ ok: true, ...(await sendToAll({ title: 'GRELA alerts are on', body: 'You will get a message like this when a number goes up.', tag: 'test' })) }));
}
