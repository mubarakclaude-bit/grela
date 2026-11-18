// Microsoft Clarity: how visitors behave (last 3 days). Clarity allows only 10 export
// requests per project per day, so this answer is reused for 3 hours (8 calls a day at most).
import { json, notConnected, guard } from '../_lib/respond.js';

export function GET() {
  const token = process.env.CLARITY_API_TOKEN;
  if (!token) return notConnected('CLARITY_API_TOKEN');
  return guard(async () => {
    const res = await fetch('https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=3', {
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    });
    const out = await res.json().catch(() => null);
    if (!res.ok || !Array.isArray(out)) throw new Error((out && (out.message || out.error)) || `Clarity API error ${res.status}`);
    // pass Clarity's metric blocks through; the page reads the fields it understands
    const metrics = {};
    out.forEach((m) => { if (m?.metricName) metrics[m.metricName] = m.information || []; });
    return json({ connected: true, days: 3, metrics, at: new Date().toISOString() }, { cacheSeconds: 10800 });
  });
}
