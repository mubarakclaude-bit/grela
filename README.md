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

## Google Business Profile
See [`docs/google-business-profile.md`](docs/google-business-profile.md) for how to set up the Google Business Profile and the weekly routine for running it.

## Map data
`src/js/map-data.js` is generated from Natural Earth (via `world-atlas`). To regenerate it, run `node scripts/build-map.mjs`.
