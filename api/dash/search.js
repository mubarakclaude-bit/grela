// Google Search Console: how often the site shows up in Google, and for what.
import { json, notConnected, guard, daysAgo } from '../_lib/respond.js';
import { googlePost } from '../_lib/google.js';

export function GET() {
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON) return notConnected('GOOGLE_SERVICE_ACCOUNT_JSON');
  const site = process.env.GSC_SITE_URL || 'sc-domain:grela.in';
  return guard(async () => {
    const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
    const base = { dataState: 'all' };
    const [now, before, daily, queries] = await Promise.all([
      googlePost(url, { ...base, startDate: daysAgo(27), endDate: daysAgo(0) }),
      googlePost(url, { ...base, startDate: daysAgo(55), endDate: daysAgo(28) }),
      googlePost(url, { ...base, startDate: daysAgo(27), endDate: daysAgo(0), dimensions: ['date'] }),
      googlePost(url, { ...base, startDate: daysAgo(27), endDate: daysAgo(0), dimensions: ['query'], rowLimit: 10 }),
    ]);
    const total = (r) => {
      const row = r.rows?.[0] || {};
      return { clicks: row.clicks || 0, impressions: row.impressions || 0, ctr: row.ctr || 0, position: row.position || 0 };
    };
    return json({
      connected: true,
      now: total(now), before: total(before),
      daily: (daily.rows || []).map((r) => ({ date: r.keys[0], clicks: r.clicks, impressions: r.impressions })),
      queries: (queries.rows || []).map((r) => ({ query: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position })),
      latest: (daily.rows || []).map((r) => r.keys[0]).sort().pop() || null,
      at: new Date().toISOString(),
    }, { cacheSeconds: 21600 });
  });
}
