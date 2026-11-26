import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/manrope';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '../styles/main.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { logoSVG } from './logo.js';
import { hydrateTopo } from './topo.js';
import { CONTACT, WEB3FORMS_KEY } from './config.js';

gsap.registerPlugin(ScrollTrigger);

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
export { gsap, ScrollTrigger };

export let lenis = null;

function initScroll() {
  if (reduced) return;
  lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      closeMenu();
      lenis.scrollTo(target, { offset: -70 });
    });
  });
}

/* ---------- logos ---------- */
function injectLogos() {
  document.querySelectorAll('[data-logo]').forEach((el) => {
    el.innerHTML = logoSVG('logo-svg', el.dataset.logo || 'GRELA');
  });
}

/* ---------- header ---------- */
let menuOpen = false;
function closeMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  document.body.classList.remove('menu-open');
  document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', 'false');
  lenis?.start();
}
function initHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  let last = 0;
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    header.classList.toggle('is-hidden', y > 400 && y > last && !menuOpen);
    last = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const toggle = header.querySelector('.menu-toggle');
  toggle?.addEventListener('click', () => {
    menuOpen = !menuOpen;
    document.body.classList.toggle('menu-open', menuOpen);
    toggle.setAttribute('aria-expanded', String(menuOpen));
    menuOpen ? lenis?.stop() : lenis?.start();
  });
  document.querySelectorAll('.mobile-nav a').forEach((a) => a.addEventListener('click', closeMenu));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  // tint the header to match whichever section sits beneath it
  document.querySelectorAll('[data-theme]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 40px', end: 'bottom 40px',
      onToggle: (self) => { if (self.isActive) header.dataset.on = sec.dataset.theme; },
    });
  });
}

/* ---------- cursor ---------- */
function initCursor() {
  if (!finePointer || reduced) return;
  const dot = document.createElement('div');
  const ring = document.createElement('div');
  dot.className = 'cursor-dot'; ring.className = 'cursor-ring';
  ring.innerHTML = '<span class="cursor-label"></span>';
  document.body.append(dot, ring);
  document.documentElement.classList.add('has-cursor');
  const label = ring.querySelector('.cursor-label');
  const pos = { x: innerWidth / 2, y: innerHeight / 2 };
  const ringPos = { ...pos };
  window.addEventListener('pointermove', (e) => {
    pos.x = e.clientX; pos.y = e.clientY;
    dot.style.transform = `translate3d(${pos.x}px,${pos.y}px,0)`;
  }, { passive: true });
  gsap.ticker.add(() => {
    ringPos.x += (pos.x - ringPos.x) * 0.18;
    ringPos.y += (pos.y - ringPos.y) * 0.18;
    ring.style.transform = `translate3d(${ringPos.x}px,${ringPos.y}px,0)`;
  });
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('a, button, [data-cursor], input, select, textarea, label');
    ring.classList.toggle('is-hover', !!t);
    const text = t?.dataset?.cursor || '';
    label.textContent = text;
    ring.classList.toggle('has-label', !!text);
  });
  document.addEventListener('pointerdown', () => ring.classList.add('is-down'));
  document.addEventListener('pointerup', () => ring.classList.remove('is-down'));
  document.addEventListener('mouseleave', () => { dot.style.opacity = ring.style.opacity = 0; });
  document.addEventListener('mouseenter', () => { dot.style.opacity = ring.style.opacity = ''; });
}

/* ---------- magnetic buttons ---------- */
function initMagnetic() {
  if (!finePointer || reduced) return;
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const strength = Number(el.dataset.magnetic) || 0.35;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * strength);
      yTo((e.clientY - r.top - r.height / 2) * strength);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

/* ---------- text splitting + reveals ---------- */
export function splitWords(el) {
  if (el.dataset.split) return el.querySelectorAll('.w > span');
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w';
          const i = document.createElement('span'); i.textContent = part;
          w.append(i); frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== 'BR') walk(child);
    });
  };
  walk(el);
  el.dataset.split = '1';
  return el.querySelectorAll('.w > span');
}

function initReveals() {
  document.querySelectorAll('[data-split-reveal]').forEach((el) => {
    const words = splitWords(el);
    if (reduced) return;
    gsap.from(words, {
      yPercent: 110, rotate: 4, duration: 1.1, ease: 'expo.out', stagger: 0.035,
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  document.querySelectorAll('[data-scrub-words]').forEach((el) => {
    const words = splitWords(el);
    if (reduced) return;
    gsap.fromTo(words, { opacity: 0.14 }, {
      opacity: 1, stagger: 0.05, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
    });
  });

  if (!reduced) {
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 90%',
      onEnter: (els) => gsap.fromTo(els, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.08, overwrite: true }),
    });
    gsap.set('[data-reveal]', { opacity: 0 });

    document.querySelectorAll('[data-parallax]').forEach((el) => {
      const amt = Number(el.dataset.parallax) || 0.15;
      gsap.fromTo(el, { yPercent: -amt * 100 }, {
        yPercent: amt * 100, ease: 'none',
        scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });

    document.querySelectorAll('[data-draw]').forEach((svg) => {
      const paths = svg.querySelectorAll('path, line, circle, polyline, rect, ellipse');
      paths.forEach((p) => {
        const len = p.getTotalLength?.() || 200;
        p.style.strokeDasharray = len;
        p.style.strokeDashoffset = len;
      });
      gsap.to(paths, {
        strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: 0.08,
        scrollTrigger: { trigger: svg, start: 'top 85%' },
      });
    });
  }
}

/* ---------- counters ---------- */
function initCounters() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    const obj = { v: 0 };
    const render = () => { el.textContent = Math.round(obj.v).toString().padStart(el.dataset.pad ? Number(el.dataset.pad) : 1, '0'); };
    if (reduced) { obj.v = end; render(); return; }
    render();
    gsap.to(obj, {
      v: end, duration: 2, ease: 'power3.out', onUpdate: render,
      scrollTrigger: { trigger: el, start: 'top 90%' },
    });
  });
}

/* ---------- page transitions ---------- */
function initTransitions() {
  const veil = document.querySelector('.veil');
  if (!veil) return;
  document.documentElement.classList.add('is-entering');
  const enter = () => {
    gsap.to(veil, {
      clipPath: 'inset(0 0 100% 0)', duration: reduced ? 0 : 1.1, ease: 'expo.inOut', delay: 0.15,
      onComplete: () => { document.documentElement.classList.remove('is-entering'); document.dispatchEvent(new Event('grela:entered')); },
    });
  };
  if (document.readyState === 'complete') enter(); else window.addEventListener('load', enter);

  document.querySelectorAll('a[data-transition]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      closeMenu();
      const href = a.href;
      gsap.fromTo(veil, { clipPath: 'inset(100% 0 0 0)' }, {
        clipPath: 'inset(0% 0 0 0)', duration: reduced ? 0 : 0.8, ease: 'expo.inOut',
        onComplete: () => { window.location.href = href; },
      });
    });
  });
  // restore state when returning via back/forward cache
  window.addEventListener('pageshow', (e) => { if (e.persisted) gsap.set(veil, { clipPath: 'inset(0 0 100% 0)' }); });
}

/* ---------- contact wiring ---------- */
function initContact() {
  document.querySelectorAll('[data-contact="email"]').forEach((a) => { a.href = `mailto:${CONTACT.email}`; if (!a.children.length) a.textContent = CONTACT.email; });
  document.querySelectorAll('[data-contact="phone"]').forEach((a) => { a.href = `tel:${CONTACT.phone.replace(/[^+\d]/g, '')}`; if (!a.children.length) a.textContent = CONTACT.phone; });
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  const form = document.querySelector('#quote-form');
  if (!form) return;
  const status = form.querySelector('[data-form-status]');
  const label = form.querySelector('[data-btn-label]');
  const button = form.querySelector('button[type="submit"]');
  const setState = (state, text) => {
    form.dataset.state = state;
    if (text) status.textContent = text;
  };

  const viaEmailApp = (d) => {
    const lines = [
      `Name: ${d.get('name')}`, `Company: ${d.get('company') || '-'}`, `Email: ${d.get('email')}`,
      `Phone: ${d.get('phone') || '-'}`, `Sector: ${d.get('sector')}`, `Project location: ${d.get('location') || '-'}`,
      `Approx. area: ${d.get('area') || '-'}`, '', d.get('message') || '',
    ];
    const subject = encodeURIComponent(`Quote request — ${d.get('sector')} — ${d.get('name')}`);
    window.location.href = `mailto:${CONTACT.email}?subject=${subject}&body=${encodeURIComponent(lines.join('\n'))}`;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.dataset.state === 'sending' || !form.reportValidity()) return;
    const d = new FormData(form);
    if (!WEB3FORMS_KEY) { viaEmailApp(d); setState('sent', 'Your email app should now be open with the details filled in.'); return; }

    d.append('access_key', WEB3FORMS_KEY);
    d.append('subject', `New GRELA enquiry — ${d.get('sector')} — ${d.get('name')}`);
    d.append('from_name', 'GRELA Website');
    d.append('page', location.href);
    setState('sending', 'Sending…');
    label.textContent = 'Sending…';
    button.disabled = true;
    try {
      const res = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { Accept: 'application/json' }, body: d });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.success) throw new Error(out.message || `HTTP ${res.status}`);
      // report the enquiry to Google Analytics as a lead (no personal details are sent)
      window.gtag?.('event', 'generate_lead', { form_name: 'quote_form', sector: d.get('sector') });
      form.reset();
      setState('sent', 'Thank you — your request has reached our team. We’ll be in touch shortly.');
      label.textContent = 'Sent';
    } catch (err) {
      console.error('Quote form failed:', err);
      setState('error', `Sorry, that didn’t go through. Please try again, or email us at ${CONTACT.email}.`);
      label.textContent = 'Send request';
      button.disabled = false;
    }
  });
}

/* ---------- contact click tracking (Google Analytics) ---------- */
// Counts taps on phone, email and WhatsApp links as GA events. No personal data is sent.
function initContactTracking() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || typeof window.gtag !== 'function') return;
    const h = a.getAttribute('href');
    const where = a.dataset.track || a.closest('section, footer, header')?.id || 'page';
    if (h.startsWith('tel:')) window.gtag('event', 'phone_click', { link_location: where });
    else if (h.startsWith('mailto:')) window.gtag('event', 'email_click', { link_location: where });
    else if (h.includes('wa.me') || h.includes('whatsapp')) window.gtag('event', 'whatsapp_click', { link_location: where });
  });

  // "Added to home screen": Chrome/Android tells us when the site is installed; iPhones don't,
  // so the first time the site is opened from a home-screen icon is counted instead (once per device).
  const report = (method) => window.gtag?.('event', 'add_to_home', { method });
  window.addEventListener('appinstalled', () => report('installed'));
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) {
    try {
      if (!localStorage.getItem('grela_home_screen')) { localStorage.setItem('grela_home_screen', '1'); report('first_open'); }
    } catch { /* storage blocked: skip */ }
  }
}

/* ---------- lazy looping videos ---------- */
// Videos are fetched shortly before they scroll into view, play while on screen and pause
// when off it. Refused autoplay is retried on the next tap, and failed or stuck downloads
// are retried. Reduced-motion and data-saver visitors get a poster with play controls.
const RETRIES = 2; // automatic retries before falling back to the poster
const RETRY_COOLDOWN = 10000; // ms before scrolling back to a failed video tries again
const STALL_LIMIT = 20000; // ms with nothing downloaded before a load counts as stuck

function initLazyVideos() {
  const videos = [...document.querySelectorAll('video.lazy-video[data-src]')];
  if (!videos.length) return;
  videos.forEach((v) => { v.muted = v.defaultMuted = v.playsInline = true; });

  const connection = navigator.connection;
  if (reduced || connection?.saveData || !('IntersectionObserver' in window)) {
    // nothing downloads until the visitor presses play
    videos.forEach((v) => { v.controls = true; v.preload = 'none'; v.src = v.dataset.src; });
    return;
  }

  const state = new Map(videos.map((v) => [v, {
    onScreen: false, nearPage: false, nearRail: true, blocked: false,
    tries: 0, failedAt: 0, activity: 0, timer: 0,
  }]));

  const load = (v) => {
    const s = state.get(v);
    if (v.getAttribute('src') || (s.failedAt && Date.now() - s.failedAt < RETRY_COOLDOWN)) return;
    if (s.failedAt) { s.failedAt = 0; s.tries = 0; }
    s.activity = Date.now();
    v.preload = 'auto';
    v.src = v.dataset.src;
  };

  const play = (v) => {
    const s = state.get(v);
    load(v);
    if (!v.getAttribute('src')) return;
    v.play().then(() => { s.blocked = false; }).catch((err) => {
      // e.g. iOS Low Power Mode: only a tap is allowed to start playback
      if (err.name === 'NotAllowedError') s.blocked = true;
    });
  };

  const resume = () => videos.forEach((v) => {
    if (!state.get(v).onScreen || !v.paused) return;
    state.get(v).activity = Date.now();
    play(v);
  });

  const fail = (v) => {
    const s = state.get(v);
    if (s.timer || !v.getAttribute('src')) return;
    if (s.tries >= RETRIES) {
      s.failedAt = Date.now();
      v.removeAttribute('src');
      v.load(); // brings the poster back
      return;
    }
    s.tries += 1;
    s.timer = setTimeout(() => {
      s.timer = 0;
      s.activity = Date.now();
      v.load();
      if (s.onScreen) play(v);
    }, s.tries * 2000);
  };

  videos.forEach((v) => {
    const s = state.get(v);
    v.addEventListener('error', () => fail(v));
    ['progress', 'loadeddata', 'canplay'].forEach((type) => v.addEventListener(type, () => { s.activity = Date.now(); }));
    v.addEventListener('playing', () => { s.tries = 0; });
  });

  // a stuck download raises no error, so look for on-screen videos that have gone quiet
  setInterval(() => {
    if (document.hidden || navigator.onLine === false) return;
    videos.forEach((v) => {
      const s = state.get(v);
      if (s.onScreen && !s.blocked && v.readyState < 3 && Date.now() - s.activity > STALL_LIMIT) fail(v);
    });
  }, 5000);

  // these run inside a user gesture, which also lets refused videos start
  const onGesture = () => {
    videos.forEach((v) => { if (state.get(v).onScreen && state.get(v).failedAt) state.get(v).failedAt = 1; });
    resume();
  };
  ['touchend', 'click', 'keydown'].forEach((type) => document.addEventListener(type, onGesture, { passive: true, capture: true }));
  // phones pause video in the background; start again on return or when the network is back
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
  window.addEventListener('pageshow', resume);
  window.addEventListener('online', () => { videos.forEach((v) => { if (state.get(v).failedAt) state.get(v).failedAt = 1; }); resume(); });

  // on very slow connections, don't fetch far ahead of what is on screen
  const slow = /2g|3g/.test(connection?.effectiveType || '');
  const loadIfNear = (v) => { const s = state.get(v); if (s.nearPage && s.nearRail) load(v); };
  const watch = (elements, options, onChange) => {
    const io = new IntersectionObserver((entries) => entries.forEach(onChange), options);
    elements.forEach((el) => io.observe(el));
  };

  // A page-level margin can't see past a sideways scroller's edge, so tiles in the gallery
  // are also measured against their rail to fetch the next ones before they slide in.
  const rails = new Map();
  videos.forEach((v) => {
    const rail = v.closest('.gallery-rail');
    if (!rail) return;
    state.get(v).nearRail = false;
    if (!rails.has(rail)) rails.set(rail, []);
    rails.get(rail).push(v);
  });
  rails.forEach((tiles, rail) => {
    watch(tiles, { root: rail, rootMargin: slow ? '0px 40px' : '0px 300px' }, ({ target: v, isIntersecting }) => {
      state.get(v).nearRail = isIntersecting;
      loadIfNear(v);
    });
  });

  const loadMargin = { rootMargin: slow ? '200px 0px' : '600px 0px' };
  watch(videos.filter((v) => !v.closest('.gallery-rail')), loadMargin, ({ target: v, isIntersecting }) => {
    state.get(v).nearPage = isIntersecting;
    loadIfNear(v);
  });
  watch([...rails.keys()], loadMargin, ({ target: rail, isIntersecting }) => {
    rails.get(rail).forEach((v) => { state.get(v).nearPage = isIntersecting; loadIfNear(v); });
  });

  watch(videos, { rootMargin: '100px 0px' }, ({ target: v, isIntersecting }) => {
    const s = state.get(v);
    s.onScreen = isIntersecting;
    if (isIntersecting) { s.activity = Date.now(); play(v); } else if (!v.paused) v.pause();
  });
}

/* ---------- live clock (hud) ---------- */
function initClock() {
  const els = document.querySelectorAll('[data-clock]');
  if (!els.length) return;
  const fmt = (tz) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(new Date());
  const tick = () => els.forEach((el) => { el.textContent = fmt(el.dataset.clock); });
  tick(); setInterval(tick, 20000);
}

export function initCore() {
  injectLogos();
  hydrateTopo();
  initScroll();
  initHeader();
  initCursor();
  initMagnetic();
  initReveals();
  initCounters();
  initTransitions();
  initContact();
  initLazyVideos();
  initContactTracking();
  initClock();
  window.addEventListener('load', () => ScrollTrigger.refresh());
}
