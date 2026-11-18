// Google Analytics realtime: people on the site in the last 30 minutes.
import { json, notConnected, guard } from '../_lib/respond.js';
import { googlePost } from '../_lib/google.js';

export function GET() {
  const id = process.env.GA4_PROPERTY_ID;
  if (!id || !process.env.GOOGLE_SERVICE_ACCOUNT_JSON) return notConnected('GA4_PROPERTY_ID / GOOGLE_SERVICE_ACCOUNT_JSON');
  return guard(async () => {
    const url = `https://analyticsdata.googleapis.com/v1beta/properties/${id}:runRealtimeReport`;
    const report = (dimension) => googlePost(url, {
      metrics: [{ name: 'activeUsers' }],
      ...(dimension ? { dimensions: [{ name: dimension }], limit: 6, orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }] } : {}),
    });
    const [total, countries, devices, pages] = await Promise.all([report(), report('country'), report('deviceCategory'), report('unifiedScreenName')]);
    const rows = (r) => (r.rows || []).map((x) => ({ name: x.dimensionValues?.[0]?.value, value: Number(x.metricValues[0].value) }));
    return json({
      connected: true,
      activeUsers: Number(total.rows?.[0]?.metricValues?.[0]?.value || 0),
      countries: rows(countries), devices: rows(devices), pages: rows(pages),
      at: new Date().toISOString(),
    }, { cacheSeconds: 60 });
  });
}
