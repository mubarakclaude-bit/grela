// Bing Webmaster Tools: appearances and clicks in Bing search.
import { json, notConnected, guard } from '../_lib/respond.js';

const BASE = 'https://ssl.bing.com/webmaster/api.svc/json';
// Bing returns dates as "/Date(1700000000000-0800)/"
const toDate = (v) => {
  const ms = Number(String(v).match(/-?\d{10,}/)?.[0]);
  return ms ? new Date(ms).toISOString().slice(0, 10) : null;
};

export function GET() {
  const key = process.env.BING_API_KEY;
  if (!key) return notConnected('BING_API_KEY');
  const site = process.env.BING_SITE_URL || 'https://www.grela.in/';
  return guard(async () => {
    const call = async (method) => {
      const res = await fetch(`${BASE}/${method}?siteUrl=${encodeURIComponent(site)}&apikey=${encodeURIComponent(key)}`);
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.Message || `Bing API error ${res.status}`);
      return out.d || [];
    };
    const [traffic, queries] = await Promise.all([call('GetRankAndTrafficStats'), call('GetQueryStats')]);
    const since = Date.now() - 28 * 86400000;
    const daily = traffic.map((r) => ({ date: toDate(r.Date), clicks: r.Clicks || 0, impressions: r.Impressions || 0 }))
      .filter((r) => r.date && new Date(r.date).getTime() >= since).sort((x, y) => x.date.localeCompare(y.date));
    const byQuery = {};
    queries.forEach((q) => {
      const k = q.Query; if (!k) return;
      const t = (byQuery[k] ||= { query: k, clicks: 0, impressions: 0 });
      t.clicks += q.Clicks || 0; t.impressions += q.Impressions || 0;
    });
    return json({
      connected: true,
      clicks: daily.reduce((s, r) => s + r.clicks, 0),
      impressions: daily.reduce((s, r) => s + r.impressions, 0),
      daily,
      queries: Object.values(byQuery).sort((x, y) => y.impressions - x.impressions).slice(0, 8),
      at: new Date().toISOString(),
    }, { cacheSeconds: 21600 });
  });
}
