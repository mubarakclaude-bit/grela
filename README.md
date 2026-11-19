# GRELA — website

A two-page marketing site for GRELA, *Precision Irrigation; Engineered.*

- **`index.html`** is the home page. It has the hero, a snapshot, who we are, the 6-stage process, sectors, featured projects and a gallery, sustainability, testimonials, a call to action and a quote form.
- **`technical.html`** is the Technical Profile. It covers engineering and design (with a live Hazen–Williams calculator), QA, water quality and climate design, a map of international capacity, the team, an irrigation systems explorer, additional services and a PDF download (through the browser's print dialog).

## Stack
The site uses Vite, Three.js (for the WebGL terrain), GSAP ScrollTrigger, Lenis smooth scroll and d3-contour. There is no framework: the pages are plain HTML.

```bash
npm install
npm run dev      # local dev server
npm run build    # production build → dist/
npm run preview  # serve the build
```

`dist/` is a static site. You can host it anywhere, for example Netlify, Vercel, Cloudflare Pages or S3.

## Brand system
- The wordmark in `src/js/logo.js` and `public/logo.svg` was traced from the supplied logo JPEG. Replace it with the official vector artwork when you have it.
- The colours are CSS variables at the top of `src/styles/main.css`: field green `#263828` and wordmark gold `#d4c48a`.
- The contour pattern is generated live in two places:
  - `src/js/terrain.js` draws the WebGL background, a 3D terrain seen at an angle that flattens into the brand's top-down contour pattern as you scroll.
  - `src/js/topo.js` draws seeded SVG contours for the cards and placeholders.

## Content still to supply
These placeholders are in the HTML:

| Where | What to add |
|---|---|
| `index.html`, hero comment | An optional cover photo or short video |
| `index.html`, Featured projects | Two projects are live with looping videos (The Ibnii, Zazu). Add more cards by copying one; videos go in `public/media/projects/` (5:4 large card, 4:3 standard). |
| `index.html`, Gallery | Vertical 9:16 looping videos in `public/media/gallery/`. The markup for one tile is in the comment above the gallery. |
| `index.html`, Testimonials | 2–3 real client quotes or videos |
| `technical.html`, Team | Hidden for now (`hidden` attribute on `#team`). Add key technicians, roles, credentials and photos, then un-hide it and restore its links. |

### Quote form → email via Web3Forms (free)
The quote form posts to [Web3Forms](https://web3forms.com), which emails each enquiry to the address registered with the access key in `WEB3FORMS_KEY` (`src/js/config.js`). The free plan has a monthly submission limit. Check web3forms.com for the current number.

- Each email's subject reads "New GRELA enquiry — sector — name". Replying goes to the visitor's email address.
- A hidden `botcheck` field filters out most spam bots.
- If `WEB3FORMS_KEY` is cleared, the form falls back to opening the visitor's email app.

## Website dashboard (`/dashboard/`)
A private, plain-language dashboard of the site's numbers at `https://www.grela.in/dashboard/`. To preview its layout with made-up numbers, open `/dashboard/?demo`.

- **Data:** server functions in `api/dash/` read Google Analytics (including live visitors), Google Search Console, Bing Webmaster Tools and Microsoft Clarity.
- **Sign-in:** `middleware.js` blocks every data request that lacks a valid sign-in cookie, which `api/login.js` sets after the right password.
- **Caching:** Vercel reuses each answer for as long as its source's own data changes:

| Source | Reused for |
|---|---|
| Visitors online now | 1 minute |
| Google Analytics | 15 minutes |
| Clarity | 3 hours (Clarity allows only 10 requests a day) |
| Google and Bing search | 6 hours |

Add these as environment variables in Vercel (Project → Settings → Environment Variables), then redeploy:

| Variable | What it is |
|---|---|
| `DASHBOARD_PASSWORD` | The password for signing in to the dashboard |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | The JSON key of a Google Cloud service account, with the Google Analytics Data API and Search Console API enabled |
| `GA4_PROPERTY_ID` | The numeric Google Analytics property ID. Add the service account as a **Viewer** in GA4. |
| `GSC_SITE_URL` | Optional. Defaults to `sc-domain:grela.in`. Add the service account as a user in Search Console. |
| `CLARITY_API_TOKEN` | Clarity → Settings → Data Export → API token |
| `BING_API_KEY` | Bing Webmaster Tools → Settings → API access → API key |
| `BING_SITE_URL` | Optional. Defaults to `https://www.grela.in/`. |

A source without its keys shows "Not connected yet"; the rest of the dashboard still works.

### Phone alerts (push notifications)
The dashboard can be installed on a phone (Android: browser menu → Install app; iPhone: Share → Add to Home Screen) and sends a notification whenever a number goes up:

- a quote enquiry, WhatsApp / phone / email tap or brochure download
- someone adds the website to their home screen (`add_to_home` event, sent by `src/js/core.js`)
- people arriving on the website (at most one alert per 30 minutes)
- a rise in Google search, Bing search or Clarity numbers (checked every few hours, as their data is slow)

How it works: `.github/workflows/notify.yml` calls `/api/cron/check` every 5 minutes. That function compares Google Analytics realtime data with what it last saw (kept in Redis) and sends web-push messages to every device that tapped **Turn on phone alerts** in the dashboard. The first run only records a baseline.

One-time setup:
1. In Vercel → Storage, add **Upstash Redis** (free) and connect it to this project. It adds the `KV_REST_API_*` variables by itself.
2. Add these environment variables in Vercel, then redeploy: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (secret), `VAPID_SUBJECT` (e.g. `mailto:sales@grela.in`) and `CRON_SECRET` (any long random text).
3. Add the same `CRON_SECRET` as a GitHub repository secret (Settings → Secrets and variables → Actions).
4. Open the dashboard on the phone, tap **Turn on phone alerts**, allow notifications. A test message arrives straight away.

On iPhone, alerts only work once the dashboard is added to the Home Screen (iOS 16.4 or newer).

## Map data
`src/js/map-data.js` is generated from Natural Earth (via `world-atlas`). To regenerate it, run `node scripts/build-map.mjs`.
