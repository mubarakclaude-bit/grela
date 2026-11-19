// Web Push to every phone/computer that turned on alerts in the dashboard.
import { createHash } from 'node:crypto';
import { setVapidDetails, sendNotification } from 'web-push';
import { cmd, hgetall } from './store.js';

export const SUBS_KEY = 'push:subs';
export const subId = (endpoint) => createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
export const pushReady = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

export async function sendToAll({ title, body, tag, url = '/dashboard/' }) {
  setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:sales@grela.in', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  const subs = await hgetall(SUBS_KEY);
  const entries = Object.entries(subs);
  let sent = 0, removed = 0;
  await Promise.all(entries.map(async ([id, raw]) => {
    try {
      await sendNotification(JSON.parse(raw), JSON.stringify({ title, body, tag, url }), { TTL: 3600, urgency: 'high' });
      sent++;
    } catch (err) {
      // 404/410 means the phone removed the subscription: forget it
      if (err.statusCode === 404 || err.statusCode === 410) { await cmd('HDEL', SUBS_KEY, id); removed++; }
      else console.error('push failed', err.statusCode || err.message);
    }
  }));
  return { sent, removed, devices: entries.length };
}
