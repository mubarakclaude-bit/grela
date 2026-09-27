import { initCore, gsap, ScrollTrigger, reduced } from './core.js';
import { MAP_GRATICULE, MAP_SHAPES, MAP_NODES } from './map-data.js';

initCore();

/* ---------- terrain: a steeper survey angle that settles to plan view ---------- */
const canvas = document.querySelector('.terrain-canvas');
import('./terrain.js').then(({ Terrain, webglAvailable }) => {
  if (!canvas || !webglAvailable()) { document.documentElement.classList.add('no-webgl'); return; }
  const terrain = new Terrain(canvas, { seed: 8.4, view: 0.35 });
  canvas.classList.add('is-ready');
  ScrollTrigger.create({
    trigger: '.tech-hero', start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: (self) => terrain.setView(0.35 + self.progress * 0.65),
    onRefresh: (self) => terrain.setView(0.35 + self.progress * 0.65),
  });
});

/* ---------- print → PDF ---------- */
document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-reveal]').forEach((el) => { el.style.opacity = 1; el.style.transform = 'none'; });
  window.print();
}));

/* ---------- TOC active state ---------- */
const tocLinks = [...document.querySelectorAll('.toc a')];
tocLinks.forEach((a) => {
  const sec = document.querySelector(a.getAttribute('href'));
  if (!sec) return;
  ScrollTrigger.create({
    trigger: sec, start: 'top 45%', end: 'bottom 45%',
    onToggle: (self) => { if (self.isActive) tocLinks.forEach((l) => l.classList.toggle('is-active', l === a)); },
  });
});

/* ---------- Hazen–Williams calculator ---------- */
(() => {
  const $ = (id) => document.getElementById(id);
  const q = $('hw-q'), d = $('hw-d'), l = $('hw-l'), c = $('hw-c');
  if (!q) return;
  const out = (k) => document.querySelector(`[data-out="${k}"]`);
  const r = (k) => document.querySelector(`[data-r="${k}"]`);
  const verdict = document.querySelector('[data-verdict]');
  const state = { v: 0, D: 0.05, hfFrac: 0 };

  const fill = (el) => {
    const p = ((el.value - el.min) / (el.max - el.min)) * 100;
    el.style.setProperty('--p', `${p}%`);
  };
  const set = (el, value, unit) => { el.innerHTML = `${value}<small>${unit}</small>`; };

  const compute = () => {
    const Q = Number(q.value) / 3600;          // m³/s
    const D = Number(d.value) / 1000;          // m
    const L = Number(l.value);                 // m
    const C = Number(c.value);
    const hf = (10.67 * L * Math.pow(Q, 1.852)) / (Math.pow(C, 1.852) * Math.pow(D, 4.8704));
    const v = Q / (Math.PI * D * D / 4);
    const hf100 = hf / L * 100;

    out('q').textContent = `${Number(q.value).toFixed(1)} m³/h`;
    out('d').textContent = `${d.value} mm`;
    out('l').textContent = `${l.value} m`;
    out('c').textContent = `C = ${C}`;
    set(r('v'), v.toFixed(2), 'm/s');
    set(r('hf'), hf < 100 ? hf.toFixed(2) : hf.toFixed(0), 'm');
    set(r('hf100'), hf100 < 100 ? hf100.toFixed(2) : hf100.toFixed(0), 'm');
    set(r('bar'), (hf * 0.0981).toFixed(2), 'bar');

    let s = 'ok', msg = `Velocity ${v.toFixed(2)} m/s is within the typical design range.`;
    if (v > 2) { s = 'bad'; msg = `Velocity ${v.toFixed(2)} m/s is high — upsize the pipe to limit surge and water-hammer risk.`; }
    else if (v > 1.5) { s = 'warn'; msg = `Velocity ${v.toFixed(2)} m/s is above the ~1.5 m/s guideline — consider the next pipe size.`; }
    else if (v < 0.3) { s = 'warn'; msg = `Velocity ${v.toFixed(2)} m/s is low — the pipe may be oversized for this flow.`; }
    verdict.dataset.state = s;
    verdict.querySelector('span').textContent = msg;

    state.v = v; state.D = D; state.hfFrac = Math.min(1, hf / 40);
    [q, d, l].forEach(fill);
  };
  [q, d, l, c].forEach((el) => el.addEventListener('input', compute));
  compute();

  // pipe visualisation: particle speed tracks velocity, bore tracks diameter, colour tracks head loss
  const cv = document.querySelector('[data-pipe-viz]');
  const ctx = cv.getContext('2d');
  const parts = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random() * 2 - 1, s: 0.6 + Math.random() * 0.4 }));
  let running = false;
  const draw = () => {
    if (!running) return;
    requestAnimationFrame(draw);
    const dpr = Math.min(devicePixelRatio, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const bore = 14 + Math.min(1, (state.D * 1000 - 16) / 234) * (h - 40);
    const cy = h / 2, top = cy - bore / 2;
    // head-loss gradient along the pipe
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(158,199,201,.28)');
    g.addColorStop(1, `rgba(${Math.round(158 + 60 * state.hfFrac)},${Math.round(199 - 80 * state.hfFrac)},${Math.round(201 - 110 * state.hfFrac)},.28)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, top, w, bore);
    ctx.strokeStyle = 'rgba(212,196,138,.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(w, top); ctx.moveTo(0, top + bore); ctx.lineTo(w, top + bore); ctx.stroke();
    const speed = reduced ? 0 : state.v * 0.006;
    ctx.fillStyle = '#cfe3e2';
    for (const p of parts) {
      // laminar-style profile: faster at the centre line
      const prof = 1 - p.y * p.y * 0.7;
      p.x += speed * prof * p.s;
      if (p.x > 1) p.x -= 1;
      const px = p.x * w, py = cy + p.y * (bore / 2 - 3);
      const len = Math.max(2, state.v * 7 * prof);
      ctx.globalAlpha = 0.35 + 0.5 * prof;
      ctx.fillRect(px, py - 0.75, len, 1.5);
    }
    ctx.globalAlpha = 1;
  };
  ScrollTrigger.create({
    trigger: cv, start: 'top bottom', end: 'bottom top',
    onToggle: (self) => { running = self.isActive; if (running) draw(); },
  });
})();

/* ---------- water treatment train ---------- */
(() => {
  const root = document.querySelector('.train');
  if (!root) return;
  const cfg = { source: 'fresh', climate: 'hot' };
  const SRC = {
    fresh: ['Fresh / municipal', 'Low dissolved salts — filtration handles sediment and debris.'],
    saline: ['Saline / brackish', 'High dissolved salts — RO is introduced for salinity management.'],
    tse: ['Treated effluent', 'TSE source — design kept compatible with irrigation water quality standards.'],
  };
  const node = (n) => root.querySelector(`[data-node="${n}"]`);
  const render = () => {
    node('ro').classList.toggle('is-off', cfg.source !== 'saline');
    node('storage').classList.toggle('is-off', cfg.climate !== 'hot');
    node('source').classList.toggle('is-hl', cfg.source === 'tse');
    root.querySelector('[data-src-name]').textContent = SRC[cfg.source][0];
    root.querySelector('[data-src-desc]').textContent = SRC[cfg.source][1];
    const parts = ['Filtration controls sediment and debris on every system.'];
    if (cfg.source === 'saline') parts.push('RO manages salinity because the source quality requires it.');
    if (cfg.source === 'tse') parts.push('Components and filtration are specified for treated effluent use.');
    if (cfg.climate === 'hot') parts.push('Storage buffers supply and demand through peak summer heat.');
    root.querySelector('[data-train-note]').textContent = parts.join(' ');
  };
  root.querySelectorAll('[data-seg]').forEach((seg) => {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      cfg[seg.dataset.seg] = b.dataset.v;
      render();
    });
  });
  render();
})();

/* ---------- regional map ---------- */
(() => {
  const svg = document.querySelector('[data-map]');
  if (!svg) return;
  const fillFor = { served: 'rgba(212,196,138,.34)', network: 'rgba(212,196,138,.14)', context: '#243626' };
  const strokeFor = { served: 'rgba(212,196,138,.9)', network: 'rgba(212,196,138,.55)', context: 'rgba(212,196,138,.18)' };
  const n = MAP_NODES;
  const arc = (a, b, lift = 0.25) => {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    return `M${a[0]} ${a[1]}Q${mx - dy * lift} ${my + dx * lift} ${b[0]} ${b[1]}`;
  };
  const label = (p, text, dx = 8, dy = -8, big = false) => `<g class="map-node"><circle class="ring" cx="${p[0]}" cy="${p[1]}" r="${big ? 5 : 3.5}"/><circle cx="${p[0]}" cy="${p[1]}" r="${big ? 5 : 3}"/>${text ? `<text x="${p[0] + dx}" y="${p[1] + dy}" ${big ? 'style="font-size:17px;fill:var(--gold)"' : ''}>${text}</text>` : ''}</g>`;
  svg.innerHTML = `
    <path class="map-grat" d="${MAP_GRATICULE}"/>
    ${MAP_SHAPES.map((s) => `<path d="${s.d}" fill="${fillFor[s.cls]}" stroke="${strokeFor[s.cls]}" stroke-width="${s.cls === 'context' ? 0.6 : 1}"/>`).join('')}
    <path class="map-arc" d="${arc(n.india, n.ksa, -0.22)}"/>
    <path class="map-arc" d="${arc(n.india, n.uae, -0.2)}" style="opacity:.7"/>
    <path class="map-arc" d="${arc(n.ksa, n.kuwait, 0.3)}" style="opacity:.5"/>
    <path class="map-arc" d="${arc(n.ksa, n.qatar, 0.3)}" style="opacity:.5"/>
    <path class="map-arc" d="${arc(n.uae, n.oman, 0.3)}" style="opacity:.5"/>
    ${label(n.india, 'India', 10, 4, true)}
    ${label(n.ksa, 'Saudi Arabia', -50, 30, true)}
    ${label(n.uae, 'UAE', 10, 16)}
    ${label(n.qatar, 'Qatar', -20, -12)}
    ${label(n.oman, 'Oman', 12, 14)}
    ${label(n.kuwait, 'Kuwait', 10, -6)}
  `;
  if (!reduced) {
    gsap.from(svg.querySelectorAll('.map-arc'), {
      opacity: 0, duration: 1.2, stagger: 0.15,
      scrollTrigger: { trigger: svg, start: 'top 75%' },
    });
  }
})();

/* ---------- irrigation systems explorer ---------- */
(() => {
  const tabs = [...document.querySelectorAll('.sys-tab')];
  const panels = [...document.querySelectorAll('.sys-panel')];
  if (!tabs.length) return;
  panels.forEach((p) => p.removeAttribute('hidden'));
  let cur = 0, timer = 0, userTouched = false;
  const go = (i, focus = false) => {
    cur = (i + tabs.length) % tabs.length;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === cur)); t.tabIndex = k === cur ? 0 : -1; });
    panels.forEach((p, k) => { p.classList.toggle('is-active', k === cur); p.setAttribute('aria-hidden', String(k !== cur)); });
    if (focus) tabs[cur].focus();
    if (!reduced) {
      gsap.fromTo(panels[cur].querySelectorAll('.sys-copy > *'), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.08, ease: 'expo.out' });
    }
  };
  const auto = () => { clearInterval(timer); if (!reduced && !userTouched) timer = setInterval(() => go(cur + 1), 6000); };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { userTouched = true; clearInterval(timer); go(i); });
    t.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowRight'].includes(e.key)) { e.preventDefault(); userTouched = true; go(cur + 1, true); }
      if (['ArrowUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); userTouched = true; go(cur - 1, true); }
    });
  });
  go(0);
  ScrollTrigger.create({
    trigger: '.systems', start: 'top 80%', end: 'bottom 20%',
    onToggle: (self) => { if (self.isActive) auto(); else clearInterval(timer); },
  });
})();
