import { initCore, gsap, ScrollTrigger, reduced, splitWords } from './core.js';

// Gallery auto-scroll loops seamlessly over a second copy of the tiles. The copies are made
// before initCore() so its lazy-video loader picks them up too.
const galleryTrack = document.querySelector('.gallery-track');
const galleryOriginals = galleryTrack ? [...galleryTrack.children] : [];
galleryOriginals.forEach((tile) => {
  const copy = tile.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  galleryTrack.append(copy);
});

initCore();

/* ---------- terrain: oblique survey view → flat brand plan as the hero scrolls away ---------- */
const canvas = document.querySelector('.terrain-canvas');
let terrain = null;
// WebGL terrain is loaded after first paint so content never waits on three.js
import('./terrain.js').then(({ Terrain, webglAvailable }) => {
  if (!canvas || !webglAvailable()) { document.documentElement.classList.add('no-webgl'); return; }
  terrain = new Terrain(canvas, { seed: 3.1 });
  canvas.classList.add('is-ready');
  // The canvas sits behind the whole page. Stop drawing it while only solid sections are on
  // screen, which leaves the GPU free for the videos in them.
  const seeThrough = new Set();
  const cover = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => seeThrough[isIntersecting ? 'add' : 'delete'](target));
    terrain.covered = !seeThrough.size;
  });
  // keep in step with the sections whose CSS background lets the canvas show
  document.querySelectorAll('.hero, .snapshot, .about, .sectors, .sustain').forEach((el) => cover.observe(el));
  ScrollTrigger.create({
    trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true,
    onUpdate: (self) => terrain.setView(self.progress),
    onRefresh: (self) => terrain.setView(self.progress),
  });
});

/* ---------- hero intro ---------- */
function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  if (reduced) return;
  tl.from('.hero-eyebrow', { y: 20, opacity: 0, duration: 1 })
    .from('.hero-ctas > *', { y: 24, opacity: 0, duration: 1, stagger: 0.1 }, '-=0.9')
    .from('.hud-cell, .scroll-cue', { y: 16, opacity: 0, duration: 0.8, stagger: 0.06 }, '-=0.8');
}
if (document.documentElement.classList.contains('is-entering')) {
  gsap.set('.hero-inner, .hud, .scroll-cue', { autoAlpha: 1 });
  document.addEventListener('grela:entered', heroIntro, { once: true });
} else heroIntro();

// hero content drifts up and fades as the terrain flattens
if (!reduced) {
  gsap.to('.hero-inner', {
    yPercent: -18, opacity: 0, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 20%', scrub: true },
  });
}

/* ---------- survey HUD ---------- */
const hudGrid = document.querySelector('[data-hud="grid"]');
const hudElev = document.querySelector('[data-hud="elev"]');
if (hudGrid) {
  window.addEventListener('pointermove', (e) => {
    const x = (e.clientX / innerWidth) * 100, y = (1 - e.clientY / innerHeight) * 100;
    hudGrid.textContent = `E ${x.toFixed(3).padStart(7, '0')} · N ${y.toFixed(3).padStart(7, '0')}`;
    const m = terrain?.mouseLocal;
    const rel = m ? Math.sin(m.x * 0.31) * 18 + Math.cos(m.y * 0.23) * 22 + 60 : 0;
    hudElev.textContent = `+${rel.toFixed(1).padStart(5, '0')} m`;
  }, { passive: true });
}

/* ---------- process: pinned horizontal pipeline ---------- */
const mm = gsap.matchMedia();
const stageLabel = document.querySelector('[data-stage]');
const stages = [...document.querySelectorAll('.stage')];
const setStage = (i) => {
  stages.forEach((s, k) => { s.classList.toggle('is-active', k === i); s.classList.toggle('is-done', k < i); });
  if (stageLabel) stageLabel.textContent = String(i + 1).padStart(2, '0');
};
setStage(0);

mm.add('(min-width: 900px)', () => {
  const track = document.querySelector('.process-track');
  const wrap = document.querySelector('.process-track-wrap');
  const distance = () => track.scrollWidth - wrap.clientWidth;
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '.process', start: 'top top', end: () => `+=${distance() + innerHeight * 0.6}`,
      pin: '.process-pin', scrub: 0.6, invalidateOnRefresh: true,
      onUpdate: (self) => setStage(Math.min(stages.length - 1, Math.floor(self.progress * stages.length * 0.999))),
    },
  });
  tl.to(track, { x: () => -distance(), ease: 'none' }, 0)
    .fromTo('.pipe-fill', { scaleX: 0.04 }, { scaleX: 1, ease: 'none' }, 0);
  return () => tl.kill();
});

mm.add('(max-width: 899px)', () => {
  const triggers = stages.map((s, i) => ScrollTrigger.create({
    trigger: s, start: 'top 65%', end: 'bottom 65%',
    onToggle: (self) => { if (self.isActive) setStage(i); },
  }));
  const fill = gsap.fromTo('.pipe-fill', { scaleY: 0 }, {
    scaleY: 1, ease: 'none',
    scrollTrigger: { trigger: '.process-track', start: 'top 65%', end: 'bottom 65%', scrub: true },
  });
  return () => { triggers.forEach((t) => t.kill()); fill.kill(); };
});

/* ---------- sectors: soft spotlight follows the pointer ---------- */
document.querySelectorAll('.sector').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

/* ---------- gallery: gentle auto-scroll, plus drag / swipe ---------- */
const rail = document.querySelector('.gallery-rail');
if (rail && galleryOriginals.length) {
  const SPEED = 38; // px per second
  const loopWidth = () => galleryTrack.children[galleryOriginals.length].offsetLeft - galleryTrack.children[0].offsetLeft;
  let pos = 0, hovering = false, down = false, inView = false, holdUntil = 0;
  let startX = 0, startScroll = 0, v = 0, lastX = 0, raf = 0;
  const hold = (ms) => { holdUntil = performance.now() + ms; };
  const wrap = () => {
    const w = loopWidth();
    if (w <= 0) return;
    if (rail.scrollLeft >= w) rail.scrollLeft -= w;
    else if (rail.scrollLeft <= 0) rail.scrollLeft += w;
    pos = rail.scrollLeft;
  };

  // mouse: drag with inertia
  const glide = () => {
    v *= 0.94;
    rail.scrollLeft -= v; wrap();
    if (Math.abs(v) > 0.3) { hold(1500); raf = requestAnimationFrame(glide); }
  };
  rail.addEventListener('pointerdown', (e) => {
    // a video showing play controls (reduced motion / data saver) must receive its own clicks
    if (e.pointerType !== 'mouse' || e.target.controls) return;
    down = true; startX = lastX = e.clientX; startScroll = rail.scrollLeft; v = 0;
    cancelAnimationFrame(raf);
    rail.setPointerCapture(e.pointerId);
    rail.classList.add('is-dragging');
  });
  rail.addEventListener('pointermove', (e) => {
    if (!down) return;
    rail.scrollLeft = startScroll - (e.clientX - startX);
    v = e.clientX - lastX; lastX = e.clientX;
  });
  const up = () => { if (!down) return; down = false; rail.classList.remove('is-dragging'); hold(1500); raf = requestAnimationFrame(glide); };
  rail.addEventListener('pointerup', up);
  rail.addEventListener('pointercancel', up);

  // pause while a mouse hovers, or while a finger is on it (and briefly after)
  rail.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hovering = true; });
  rail.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hovering = false; });
  rail.addEventListener('touchstart', () => hold(60000), { passive: true });
  rail.addEventListener('touchend', () => hold(2500), { passive: true });
  rail.addEventListener('scroll', () => { if (Math.abs(rail.scrollLeft - pos) > 2) { wrap(); } }, { passive: true });

  ScrollTrigger.create({ trigger: '.gallery', start: 'top bottom', end: 'bottom top', onToggle: (self) => { inView = self.isActive; } });

  if (!reduced) {
    rail.scrollLeft = pos = 1;
    gsap.ticker.add((time, deltaMs) => {
      if (!inView || hovering || down || document.hidden || performance.now() < holdUntil) return;
      pos += SPEED * Math.min(deltaMs, 50) / 1000;
      const w = loopWidth();
      if (w > 0 && pos >= w) pos -= w;
      rail.scrollLeft = pos;
    });
  }
}

/* ---------- sustainability schematic: a live control loop ---------- */
(() => {
  const svg = document.querySelector('.schem-svg');
  if (!svg) return;
  const zones = [...svg.querySelectorAll('.zone')];
  const bars = [...svg.querySelectorAll('.mbar')];
  const status = svg.querySelector('[data-schem="status"]');
  const moisture = [0.72, 0.5, 0.86];
  const threshold = 0.32;
  let open = -1, running = false;

  const render = () => {
    bars.forEach((b, i) => {
      b.setAttribute('width', (60 * moisture[i]).toFixed(1));
      b.classList.toggle('is-low', moisture[i] < threshold + 0.06);
    });
    zones.forEach((z, i) => z.classList.toggle('is-open', i === open));
    svg.classList.toggle('is-flowing', open >= 0);
    status.textContent = open >= 0 ? `ZONE ${open + 1} OPEN` : 'MONITORING';
  };
  const step = () => {
    if (!running) return;
    for (let i = 0; i < moisture.length; i++) {
      if (i === open) moisture[i] = Math.min(0.92, moisture[i] + 0.012);
      else moisture[i] = Math.max(0.08, moisture[i] - (0.0016 + i * 0.0007));
    }
    if (open >= 0 && moisture[open] >= 0.9) open = -1;
    if (open < 0) {
      const dry = moisture.findIndex((m) => m < threshold);
      if (dry >= 0) open = dry;
    }
    render();
  };
  render();
  if (reduced) return;
  ScrollTrigger.create({
    trigger: svg, start: 'top bottom', end: 'bottom top',
    onToggle: (self) => { running = self.isActive; },
  });
  gsap.ticker.add(() => step());
})();

/* ---------- testimonials ---------- */
(() => {
  const wrap = document.querySelector('[data-quotes]');
  if (!wrap) return;
  const quotes = [...wrap.children];
  const dots = document.querySelector('.qdots');
  let i = 0, timer = 0;
  quotes.forEach((q, k) => {
    splitWords(q.querySelector('blockquote'));
    const b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', `Testimonial ${k + 1}`);
    b.addEventListener('click', () => go(k));
    dots.append(b);
  });
  const go = (n) => {
    const prev = quotes[i];
    i = (n + quotes.length) % quotes.length;
    const next = quotes[i];
    [...dots.children].forEach((d, k) => d.setAttribute('aria-selected', String(k === i)));
    if (prev !== next) {
      prev.classList.remove('is-active');
      next.classList.add('is-active');
      if (!reduced) gsap.fromTo(next.querySelectorAll('.w > span'), { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, stagger: 0.012, ease: 'expo.out' });
    }
    clearTimeout(timer);
    if (!reduced) timer = setTimeout(() => go(i + 1), 7000);
  };
  document.querySelector('[data-q="prev"]').addEventListener('click', () => go(i - 1));
  document.querySelector('[data-q="next"]').addEventListener('click', () => go(i + 1));
  go(0);
})();
