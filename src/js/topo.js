import { contours } from 'd3-contour';
import { geoPath } from 'd3-geo';

/* Seeded contour-line artwork — used for placeholders, cards and banners so every
 * surface on the site carries the same topographic language as the brand mark. */

function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function field(w, h, seed) {
  const rnd = mulberry(seed);
  // sum of a handful of gaussian hills and basins: smooth, organic, map-like
  const blobs = Array.from({ length: 9 }, () => ({
    x: rnd() * w, y: rnd() * h,
    r: (0.18 + rnd() * 0.35) * Math.max(w, h),
    a: (rnd() - 0.35) * 2,
  }));
  const wav = Array.from({ length: 3 }, () => ({ fx: rnd() * 0.08, fy: rnd() * 0.08, p: rnd() * 6.28 }));
  const values = new Float64Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let v = 0;
      for (const b of blobs) {
        const dx = i - b.x, dy = j - b.y;
        v += b.a * Math.exp(-(dx * dx + dy * dy) / (b.r * b.r));
      }
      for (const q of wav) v += 0.08 * Math.sin(i * q.fx + j * q.fy + q.p);
      values[j * w + i] = v;
    }
  }
  return values;
}

export function topoSVG({ seed = 1, width = 160, height = 100, levels = 22, stroke = 'currentColor', weight = 0.6, majorEvery = 5, className = '' } = {}) {
  const values = field(width, height, seed);
  let min = Infinity, max = -Infinity;
  for (const v of values) { if (v < min) min = v; if (v > max) max = v; }
  const step = (max - min) / levels;
  const thresholds = Array.from({ length: levels - 1 }, (_, i) => min + step * (i + 1));
  const polys = contours().size([width, height]).smooth(true).thresholds(thresholds)(values);
  const path = geoPath();
  const paths = polys.map((p, i) => {
    const major = i % majorEvery === majorEvery - 1;
    return `<path d="${path(p)}" stroke-width="${major ? weight * 2.1 : weight}" opacity="${major ? 1 : 0.7}"/>`;
  }).join('');
  return `<svg class="${className}" viewBox="0.5 0.5 ${width - 1} ${height - 1}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="${stroke}" vector-effect="non-scaling-stroke" stroke-linejoin="round">${paths}</g></svg>`;
}

/** Fill every [data-topo] element with generated contour art. */
export function hydrateTopo(root = document) {
  root.querySelectorAll('[data-topo]').forEach((el, idx) => {
    if (el.dataset.topoDone) return;
    const seed = Number(el.dataset.topo) || idx + 7;
    const aspect = el.dataset.topoAspect ? Number(el.dataset.topoAspect) : (el.clientWidth / Math.max(el.clientHeight, 1)) || 1.6;
    const height = 90;
    const width = Math.round(Math.min(Math.max(height * aspect, 60), 260));
    el.insertAdjacentHTML('afterbegin', topoSVG({
      seed, width, height,
      levels: Number(el.dataset.topoLevels) || 20,
      weight: Number(el.dataset.topoWeight) || 0.7,
      className: 'topo-art',
    }));
    el.dataset.topoDone = '1';
  });
}
