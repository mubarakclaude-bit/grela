// Runs every few minutes (GitHub Actions, see .github/workflows/notify.yml). Looks for
// numbers that went up since last time and sends each one as a phone alert.
//   - live events (enquiries, taps, downloads, "added to home screen"): Google Analytics realtime
//   - people on the website now: Google Analytics realtime
//   - Google search, Bing search, Clarity: checked every few hours, as their data is slow
// The first run only records today's numbers, so you are not flooded with old news.
import { json, guard } from '../_lib/respond.js';
import { googlePost } from '../_lib/google.js';
import { cmd, hgetall, storeReady } from '../_lib/store.js';
import { pushReady, sendToAll } from '../_lib/push.js';
import { passwordMatches } from '../_lib/auth.js';
import { GET as searchData } from '../dash/search.js';
import { GET as bingData } from '../dash/bing.js';
import { GET as clarityData } from '../dash/clarity.js';

const EVENTS = {
  generate_lead: ['New quote enquiry', 'Someone sent the quote form on grela.in.'],
  whatsapp_click: ['WhatsApp tap', 'A visitor tapped the WhatsApp button.'],
  phone_click: ['Phone number tapped', 'A visitor tapped your phone number.'],
  email_click: ['Email tapped', 'A visitor tapped your email address.'],
  file_download: ['Brochure downloaded', 'A visitor downloaded the technical brochure.'],
  add_to_home: ['Added to home screen', 'Someone added GRELA to their phone\'s home screen.'],
};
const WINDOW_MIN = 40; // forget per-minute records older than this

async function gate(name, seconds) {
  return (await cmd('SET', `gate:${name}`, '1', 'EX', seconds, 'NX')) === 'OK';
}
const dayLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function GET(request) {
  const auth = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!passwordMatches(auth, process.env.CRON_SECRET)) return json({ ok: false, error: 'unauthorized' }, { status: 401 });
  if (!storeReady() || !pushReady()) return json({ ok: false, error: 'Phone alerts are not fully set up (storage or push keys missing).' }, { status: 503 });
  const property = process.env.GA4_PROPERTY_ID;

  return guard(async () => {
    const alerts = [];
    const notes = [];
    const first = (await cmd('SET', 'notifier:init', new Date().toISOString(), 'NX')) === 'OK'; // true on the very first run
    const nowBucket = Math.floor(Date.now() / 60000);

    // 1) live events from Google Analytics realtime (last 30 minutes, per minute)
    if (property && process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
      try {
        const base = `https://analyticsdata.googleapis.com/v1beta/properties/${property}:runRealtimeReport`;
        const rt = await googlePost(base, {
          dimensions: [{ name: 'eventName' }, { name: 'minutesAgo' }],
          metrics: [{ name: 'eventCount' }],
          dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: { values: Object.keys(EVENTS) } } },
          limit: 250,
        });
        const perEvent = {};
        (rt.rows || []).forEach((r) => {
          const [name, ago] = r.dimensionValues.map((d) => d.value);
          (perEvent[name] ||= []).push([nowBucket - Number(ago), Number(r.metricValues[0].value)]);
        });
        for (const [name, rows] of Object.entries(perEvent)) {
          const key = `rt:${name}`;
          const seen = await hgetall(key);
          let fresh = 0;
          for (const [bucket, count] of rows) {
            const before = Number(seen[bucket] || 0);
            if (count > before) { fresh += count - before; await cmd('HSET', key, bucket, count); }
          }
          const stale = Object.keys(seen).filter((b) => Number(b) < nowBucket - WINDOW_MIN);
          if (stale.length) await cmd('HDEL', key, ...stale);
          await cmd('EXPIRE', key, 7200);
          if (fresh > 0) {
            const [label, text] = EVENTS[name];
            alerts.push({ title: fresh === 1 ? label : `${label} ×${fresh}`, body: text, tag: `ev-${name}-${Date.now()}` });
          }
        }

        // 2) people on the website right now: alert when the number rises (at most every 30 minutes)
        const live = await googlePost(base, { metrics: [{ name: 'activeUsers' }] });
        const count = Number(live.rows?.[0]?.metricValues?.[0]?.value || 0);
        const last = Number((await cmd('GET', 'live:last')) || 0);
        await cmd('SET', 'live:last', count);
        if (count > last && count > 0 && (await gate('live', 1800))) {
          alerts.push({ title: `${count} ${count === 1 ? 'person is' : 'people are'} on the website`, body: 'Visitors are on grela.in right now.', tag: 'live' });
        }
      } catch (e) { notes.push(`analytics: ${e.message}`); }
    }

    // 3) slow sources: compare the latest day with what we saw last time
    const daily = async (name, hours, load, label) => {
      if (!(await gate(name, hours * 3600))) return;
      try {
        const d = await (await load()).json();
        if (!d.connected || d.error) return;
        const days = d.daily || [];
        const top = days[days.length - 1];
        if (!top) return;
        const prev = await hgetall(`slow:${name}`);
        const same = prev.date === top.date;
        const dImp = top.impressions - (same ? Number(prev.impressions || 0) : 0);
        const dClk = top.clicks - (same ? Number(prev.clicks || 0) : 0);
        if (!same || dImp > 0 || dClk > 0) await cmd('HSET', `slow:${name}`, 'date', top.date, 'impressions', Math.max(top.impressions, same ? Number(prev.impressions || 0) : 0), 'clicks', Math.max(top.clicks, same ? Number(prev.clicks || 0) : 0));
        if (dImp > 0 || dClk > 0) {
          alerts.push({ title: `${label} numbers went up`, body: `${dayLabel(top.date)}: seen ${top.impressions} times${dImp > 0 ? ` (+${dImp})` : ''}, ${top.clicks} visits${dClk > 0 ? ` (+${dClk})` : ''}.`, tag: `slow-${name}`, });
        }
      } catch (e) { notes.push(`${name}: ${e.message}`); }
    };
    await daily('gsc', 6, searchData, 'Google search');
    await daily('bing', 6, bingData, 'Bing search');

    if (await gate('clarity', 3 * 3600)) {
      try {
        const d = await (await clarityData()).json();
        const info = d.metrics?.Traffic?.[0];
        const sessions = Number(info?.totalSessionCount ?? info?.sessionsCount ?? NaN);
        if (d.connected && !Number.isNaN(sessions)) {
          const before = Number((await cmd('GET', 'slow:clarity')) || 0);
          await cmd('SET', 'slow:clarity', sessions);
          if (sessions > before) alerts.push({ title: 'More website visits recorded', body: `Clarity has recorded ${sessions} visits in the last 3 days (was ${before}).`, tag: 'slow-clarity' });
        }
      } catch (e) { notes.push(`clarity: ${e.message}`); }
    }

    // send (skip on the very first run, which only records a baseline)
    const devices = Number(await cmd('HLEN', 'push:subs')) || 0; // real number of phones registered
    let result = { sent: 0, removed: 0, devices };
    if (!first) for (const a of alerts) { const r = await sendToAll(a); result = { sent: result.sent + r.sent, removed: result.removed + r.removed, devices: Math.max(0, devices - r.removed) }; }
    return json({ ok: true, firstRun: first, alerts: alerts.map((a) => a.title), ...result, notes });
  });
}
