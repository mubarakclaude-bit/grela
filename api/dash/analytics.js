// Google Analytics: visitors, enquiries, sources, places and pages.
import { json, notConnected, guard } from '../_lib/respond.js';
import { googlePost } from '../_lib/google.js';

const LEAD_EVENTS = ['generate_lead', 'whatsapp_click', 'phone_click', 'email_click', 'file_download', 'add_to_home'];
const last28 = { startDate: '27daysAgo', endDate: 'today' };
const prev28 = { startDate: '55daysAgo', endDate: '28daysAgo' };

const table = (r) => (r.rows || []).map((x) => ({
  dims: (x.dimensionValues || []).map((d) => d.value),
  values: x.metricValues.map((m) => Number(m.value)),
}));

export function GET() {
  const id = process.env.GA4_PROPERTY_ID;
  if (!id || !process.env.GOOGLE_SERVICE_ACCOUNT_JSON) return notConnected('GA4_PROPERTY_ID / GOOGLE_SERVICE_ACCOUNT_JSON');
  return guard(async () => {
    const url = `https://analyticsdata.googleapis.com/v1beta/properties/${id}:batchRunReports`;
    const [a, b] = await Promise.all([
      googlePost(url, { requests: [
        // this week vs last week
        { dateRanges: [{ startDate: '6daysAgo', endDate: 'today' }, { startDate: '13daysAgo', endDate: '7daysAgo' }],
          metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }, { name: 'averageSessionDuration' }, { name: 'newUsers' }] },
        // visitors per day, last 28 days
        { dateRanges: [last28], dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }], orderBys: [{ dimension: { dimensionName: 'date' } }] },
        // where visits came from
        { dateRanges: [last28], dimensions: [{ name: 'sessionSource' }, { name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }], limit: 25 },
        // places
        { dateRanges: [last28], dimensions: [{ name: 'city' }, { name: 'country' }], metrics: [{ name: 'activeUsers' }], limit: 8, orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }] },
        // devices
        { dateRanges: [last28], dimensions: [{ name: 'deviceCategory' }], metrics: [{ name: 'activeUsers' }] },
      ] }),
      googlePost(url, { requests: [
        // most viewed pages
        { dateRanges: [last28], dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }], limit: 6, orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }] },
        // enquiries and contact taps, this period vs the one before
        { dateRanges: [last28, prev28], dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }],
          dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: { values: LEAD_EVENTS } } } },
      ] }),
    ]);
    const [week, daily, sources, places, devices] = a.reports;
    const [pages, events] = b.reports;

    // with two date ranges GA adds a "dateRange" dimension (date_range_0 / date_range_1)
    const weekRows = table(week);
    const pick = (range) => weekRows.find((r) => r.dims.includes(range))?.values || [0, 0, 0, 0, 0];
    const counts = { now: {}, before: {} };
    table(events).forEach((r) => { counts[r.dims.includes('date_range_1') ? 'before' : 'now'][r.dims[0]] = r.values[0]; });

    return json({
      connected: true,
      week: { now: pick('date_range_0'), before: pick('date_range_1'), fields: ['visitors', 'visits', 'pageViews', 'avgVisitSeconds', 'newVisitors'] },
      daily: table(daily).map((r) => ({ date: r.dims[0], visitors: r.values[0] })),
      sources: table(sources).map((r) => ({ source: r.dims[0], channel: r.dims[1], visits: r.values[0] })),
      places: table(places).map((r) => ({ city: r.dims[0], country: r.dims[1], visitors: r.values[0] })),
      devices: table(devices).map((r) => ({ device: r.dims[0], visitors: r.values[0] })),
      pages: table(pages).map((r) => ({ path: r.dims[0], views: r.values[0] })),
      leads: counts,
      at: new Date().toISOString(),
    }, { cacheSeconds: 900 });
  });
}
