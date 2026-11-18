// Which platforms have their keys set up (never returns the keys themselves).
import { json } from '../_lib/respond.js';

export function GET() {
  const env = process.env;
  return json({
    ok: true,
    sources: {
      analytics: !!(env.GOOGLE_SERVICE_ACCOUNT_JSON && env.GA4_PROPERTY_ID),
      search: !!env.GOOGLE_SERVICE_ACCOUNT_JSON,
      bing: !!env.BING_API_KEY,
      clarity: !!env.CLARITY_API_TOKEN,
    },
  });
}
