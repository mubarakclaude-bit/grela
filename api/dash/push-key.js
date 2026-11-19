// Tells the dashboard whether phone alerts are set up, and gives it the public push key.
import { json } from '../_lib/respond.js';
import { storeReady } from '../_lib/store.js';
import { pushReady } from '../_lib/push.js';

export function GET() {
  return json({ ready: pushReady() && storeReady(), publicKey: process.env.VAPID_PUBLIC_KEY || null, storage: storeReady(), keys: pushReady() });
}
