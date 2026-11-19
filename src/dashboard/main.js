import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/manrope';
import './style.css';
import { logoSVG } from '../js/logo.js';

/* GRELA website dashboard: reads /api/dash/* (sign-in required) and explains the
 * numbers in plain language. Open with ?demo to preview the layout with sample data. */

const DEMO = new URLSearchParams(location.search).has('demo');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (n) => (n == null || Number.isNaN(n) ? '–' : Math.round(n).toLocaleString('en-IN'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const setText = (k, v) => $$(`[data-k="${k}"]`).forEach((el) => { el.textContent = v; });

document.querySelectorAll('[data-logo]').forEach((el) => { el.innerHTML = logoSVG('logo-svg', 'GRELA'); });

/* ---------- plain-language helpers ---------- */
function change(now, before, unit = '') {
  if (!before && !now) return { text: 'No change', cls: 'flat' };
  if (!before) return { text: `New this period${unit}`, cls: 'up' };
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return { text: 'Same as before', cls: 'flat' };
  return { text: `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}% ${unit}`.trim(), cls: pct > 0 ? 'up' : 'down' };
}
function setDelta(k, d, suffix) {
  $$(`[data-k="${k}"]`).forEach((el) => { el.textContent = d.text + (d.cls === 'flat' ? '' : ` ${suffix}`); el.className = `delta ${d.cls}`; });
}
const minutes = (s) => (s < 60 ? `${Math.round(s)} seconds` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);

function friendlySource(source = '', channel = '') {
  const s = source.toLowerCase();
  if (s.includes('instagram')) return 'Instagram';
  if (s.includes('whatsapp') || s.includes('wa.me')) return 'WhatsApp';
  if (s.includes('facebook') || s === 'fb' || s.includes('m.facebook')) return 'Facebook';
  if (s.includes('linkedin')) return 'LinkedIn';
  if (s.includes('youtube')) return 'YouTube';
  if (s === '(direct)') return 'Typed the address or a saved link';
  if (s.includes('google')) return channel.toLowerCase().includes('paid') ? 'Google ads' : 'Google search';
  if (s.includes('bing')) return 'Bing search';
  if (channel === 'Referral') return 'Other websites';
  if (channel === 'Organic Social') return 'Other social media';
  return source || 'Other';
}
const friendlyDevice = (d) => ({ mobile: 'Phone', desktop: 'Computer', tablet: 'Tablet' }[d] || d);
const friendlyPage = (p) => ({ '/': 'Home page', '/index.html': 'Home page', '/technical.html': 'Technical Profile', '/dashboard/': 'This dashboard' }[p] || p);
const LEADS = [
  ['generate_lead', 'Quote forms sent'],
  ['whatsapp_click', 'WhatsApp taps'],
  ['phone_click', 'Phone number taps'],
  ['email_click', 'Email taps'],
  ['file_download', 'Brochure downloads'],
  ['add_to_home', 'Added to home screen'],
];

/* ---------- small renderers ---------- */
function bars(el, rows) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  el.innerHTML = rows.length ? rows.map((r) => `<li><span>${esc(r.name)}</span><span class="track"><span class="fill" style="width:${(100 * r.value / max).toFixed(1)}%"></span></span><span class="val">${esc(r.label ?? fmt(r.value))}</span></li>`).join('')
    : '<li><span>No data yet</span></li>';
}
function list(el, rows, empty = 'No data yet') {
  el.innerHTML = rows.length ? rows.map((r) => `<li><span>${esc(r.name)}</span><span class="val">${r.valueHtml ?? esc(r.value)}</span></li>`).join('') : `<li><span>${empty}</span></li>`;
}
function setState(source, state, detail = '') {
  $$(`.card[data-source="${source}"]`).forEach((card) => {
    card.querySelector('.state')?.remove();
    card.classList.toggle('off', state !== 'ok');
    if (state === 'ok') return;
    const p = document.createElement('p');
    p.className = 'state';
    p.innerHTML = state === 'off'
      ? `<b>Not connected yet.</b> This part fills in once its access key is added in Vercel.`
      : `<b>Couldn't load this right now.</b> ${esc(detail)}`;
    card.append(p);
  });
}

/* column chart: one series, so no legend; hover shows the exact day */
function columnChart(el, rows) {
  if (!rows.length) { el.innerHTML = '<p class="state">No visits recorded yet.</p>'; return; }
  const W = Math.max(280, Math.round(el.clientWidth || 1000)), H = 200, padL = 34, padB = 24, padT = 8;
  el._rows = rows;
  const max = Math.max(4, ...rows.map((r) => r.value));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const bw = (W - padL) / rows.length;
  const y = (v) => padT + (H - padT - padB) * (1 - v / top);
  const ticks = [0, top / 2, top];
  let svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
  ticks.forEach((t) => { svg += `<line class="grid-line" x1="${padL}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${padL - 6}" y="${y(t) + 4}" text-anchor="end">${fmt(t)}</text>`; });
  rows.forEach((r, i) => {
    const x = padL + i * bw, h = Math.max(0, y(0) - y(r.value)), w = Math.max(2, bw - 4);
    // rounded top corners only (data end), square at the baseline
    const rr = Math.min(4, w / 2, h);
    const path = h > 0 ? `M${x + 2},${y(0)} V${y(r.value) + rr} Q${x + 2},${y(r.value)} ${x + 2 + rr},${y(r.value)} H${x + 2 + w - rr} Q${x + 2 + w},${y(r.value)} ${x + 2 + w},${y(r.value) + rr} V${y(0)} Z` : '';
    svg += `<rect class="hit" data-i="${i}" x="${x}" y="${padT}" width="${bw}" height="${H - padT - padB}"/>`;
    if (path) svg += `<path class="col" data-col="${i}" d="${path}"/>`;
    const every = W < 500 ? 14 : 7;
    if (i % every === 0 || i === rows.length - 1) svg += `<text class="axis" x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(r.short)}</text>`;
  });
  el.innerHTML = svg + '</svg>';
  el.setAttribute('aria-label', `Visitors per day. Highest: ${fmt(Math.max(...rows.map((r) => r.value)))} on ${rows.reduce((a, b) => (b.value > a.value ? b : a)).label}.`);
  const tip = $('#tip');
  $$('.hit', el).forEach((h) => {
    h.addEventListener('pointerenter', (e) => {
      const r = rows[h.dataset.i];
      $$('.col', el).forEach((c) => c.classList.toggle('is-hover', c.dataset.col === h.dataset.i));
      tip.textContent = `${r.label}: ${fmt(r.value)} visitor${r.value === 1 ? '' : 's'}`;
      tip.hidden = false;
    });
    h.addEventListener('pointermove', (e) => { tip.style.left = `${e.clientX}px`; tip.style.top = `${e.clientY}px`; });
    h.addEventListener('pointerleave', () => { tip.hidden = true; $$('.col', el).forEach((c) => c.classList.remove('is-hover')); });
  });
}
// redraw the chart at its real width when the window size changes (keeps labels readable)
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { const el = $('#daily-chart'); if (el?._rows) columnChart(el, el._rows); }, 150);
});

function table(el, head, rows) {
  el.innerHTML = rows.length
    ? `<table><thead><tr>${head.map(([t, n]) => `<th${n ? ' class="n"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${head[i][1] ? ' class="n"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    : '<p class="state">No searches recorded yet.</p>';
}
const dayLabel = (yyyymmdd) => {
  const s = yyyymmdd.includes('-') ? yyyymmdd : `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6)}`;
  const d = new Date(`${s}T00:00:00`);
  return { label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }), short: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) };
};

/* ---------- sections ---------- */
function renderLive(d) {
  setText('live.count', fmt(d.activeUsers));
  setText('live.label', d.activeUsers === 1 ? 'person on the website' : 'people on the website');
  const where = d.countries.slice(0, 3).map((c) => c.name).filter(Boolean);
  const phones = d.devices.find((x) => x.name === 'mobile')?.value || 0;
  setText('live.where', d.activeUsers ? `In the last 30 minutes${where.length ? `, from ${where.join(', ')}` : ''}${phones ? ` · ${phones} on a phone` : ''}` : 'Nobody in the last 30 minutes');
}

function renderAnalytics(d) {
  const [vNow, , pvNow, durNow, newNow] = d.week.now;
  const [vBefore] = d.week.before;
  setText('week.visitors', fmt(vNow));
  setDelta('week.delta', change(vNow, vBefore), 'compared with last week');
  setText('week.extra', `${fmt(pvNow)} pages viewed · ${fmt(newNow)} first-time visitors · about ${minutes(durNow)} per visit`);

  const total = (side) => LEADS.slice(0, 4).reduce((s, [k]) => s + (d.leads[side][k] || 0), 0);
  setText('leads.total', fmt(total('now')));
  setDelta('leads.delta', change(total('now'), total('before')), 'compared with the 4 weeks before');
  list($('#leads'), LEADS.map(([k, name]) => {
    const now = d.leads.now[k] || 0, before = d.leads.before[k] || 0, c = change(now, before);
    return { name, valueHtml: `${fmt(now)}<small class="${c.cls}">${c.cls === 'flat' ? '' : c.text}</small>` };
  }));

  const rows = d.daily.map((r) => ({ value: r.visitors, ...dayLabel(r.date) }));
  columnChart($('#daily-chart'), rows);
  table($('#daily-table'), [['Day'], ['Visitors', 1]], rows.map((r) => [r.label, fmt(r.value)]));

  const grouped = {};
  d.sources.forEach((s) => { const n = friendlySource(s.source, s.channel); grouped[n] = (grouped[n] || 0) + s.visits; });
  const totalVisits = Object.values(grouped).reduce((a, b) => a + b, 0) || 1;
  bars($('#sources'), Object.entries(grouped).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([name, value]) => ({ name, value, label: `${Math.round(100 * value / totalVisits)}%` })));

  list($('#places'), d.places.slice(0, 6).map((p) => ({ name: [p.city !== '(not set)' ? p.city : '', p.country].filter(Boolean).join(', '), value: fmt(p.visitors) })));
  const devTotal = d.devices.reduce((s, x) => s + x.visitors, 0) || 1;
  bars($('#devices'), d.devices.sort((a, b) => b.visitors - a.visitors).map((x) => ({ name: friendlyDevice(x.device), value: x.visitors, label: `${Math.round(100 * x.visitors / devTotal)}%` })));
  list($('#pages'), d.pages.map((p) => ({ name: friendlyPage(p.path), value: `${fmt(p.views)} views` })));
}

function renderSearch(d) {
  setText('gsc.impressions', fmt(d.now.impressions));
  setDelta('gsc.delta', change(d.now.impressions, d.before.impressions), 'compared with the 4 weeks before');
  setText('gsc.clicks', `${fmt(d.now.clicks)} of them clicked through to the website`);
  setText('gsc.s.impressions', fmt(d.now.impressions));
  setText('gsc.s.clicks', fmt(d.now.clicks));
  const pos = d.now.position;
  setText('gsc.s.position', pos ? pos.toFixed(1) : '–');
  setText('gsc.s.positionLabel', pos ? `average position in results (${pos <= 10 ? 'on page 1' : `around page ${Math.ceil(pos / 10)}`}; lower is better)` : 'average position in results');
  if (d.latest) setText('gsc.note', `Last 4 weeks, up to ${dayLabel(d.latest).label}. Google's numbers arrive about 2–3 days late.`);
  table($('#queries'), [['Search words'], ['Times seen', 1], ['Visits', 1], ['Avg. position', 1]],
    d.queries.map((q) => [q.query, fmt(q.impressions), fmt(q.clicks), q.position.toFixed(1)]));
}

function renderBing(d) {
  setText('bing.impressions', fmt(d.impressions));
  setText('bing.clicks', fmt(d.clicks));
  list($('#bing-queries'), d.queries.map((q) => ({ name: q.query, value: `${fmt(q.impressions)} seen` })), 'No Bing searches recorded yet');
}

// Clarity's export gives blocks like { metricName: 'Traffic', information: [{ ... }] }.
// Field names vary a little, so read the first number found among likely names.
function clarityValue(metrics, name, keys) {
  const info = metrics[name]?.[0];
  if (!info) return null;
  for (const k of keys) if (info[k] != null && !Number.isNaN(Number(info[k]))) return Number(info[k]);
  return null;
}
function renderClarity(d) {
  const m = d.metrics || {};
  const sessions = clarityValue(m, 'Traffic', ['totalSessionCount', 'sessionsCount']);
  const people = clarityValue(m, 'Traffic', ['distinctUserCount']);
  const scroll = clarityValue(m, 'ScrollDepth', ['averageScrollDepth', 'scrollDepth']);
  const active = clarityValue(m, 'EngagementTime', ['activeTime']);
  const pct = (name) => clarityValue(m, name, ['sessionsWithMetricPercentage', 'percentage']);
  const rows = [
    ['Visits recorded', sessions != null ? `${fmt(sessions)}${people != null ? ` by ${fmt(people)} people` : ''}` : null, 'Visits Clarity saw in the last 3 days.'],
    ['How far people scroll', scroll != null ? `${Math.round(scroll)}% of the page` : null, 'On average. Higher means people see more of your content.'],
    ['Time actively looking', active != null ? minutes(active) : null, 'Average time spent scrolling, reading or tapping per visit.'],
    ['Frustrated tapping', pct('RageClickCount') != null ? `${pct('RageClickCount').toFixed(1)}% of visits` : null, 'People tapping the same spot again and again. Lower is better.'],
    ['Taps on things that do nothing', pct('DeadClickCount') != null ? `${pct('DeadClickCount').toFixed(1)}% of visits` : null, 'Something looked clickable but wasn\'t. Lower is better.'],
    ['Came back quickly', pct('QuickbackClick') != null ? `${pct('QuickbackClick').toFixed(1)}% of visits` : null, 'Opened something then immediately went back. Lower is better.'],
  ].filter((r) => r[1] != null);
  $('#clarity').innerHTML = rows.length
    ? rows.map(([name, value, note]) => `<li><div class="row"><span>${esc(name)}</span><span class="val">${esc(value)}</span></div><p>${esc(note)}</p></li>`).join('')
    : '<li><span>No visits recorded in the last 3 days yet.</span></li>';
}

/* ---------- data loading ---------- */
const endpoints = [
  ['live', 'analytics', renderLive],
  ['analytics', 'analytics', renderAnalytics],
  ['search', 'search', renderSearch],
  ['bing', 'bing', renderBing],
  ['clarity', 'clarity', renderClarity],
];
let lastLoaded = null;

async function load(name, source, render) {
  if (DEMO) { render(SAMPLE[name]); setState(source, 'ok'); return; }
  try {
    const res = await fetch(`/api/dash/${name}`, { credentials: 'same-origin' });
    if (res.status === 401) { showLogin(); return; }
    const d = await res.json();
    if (d.connected === false) { if (name !== 'live') setState(source, 'off'); return; }
    if (d.error) { setState(source, 'error', d.error); return; }
    setState(source, 'ok');
    render(d);
    lastLoaded = new Date();
    $('#updated').textContent = `Updated ${lastLoaded.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · live numbers refresh every minute`;
  } catch (err) {
    setState(source, 'error', 'Check your internet connection.');
  }
}
function loadAll(only) {
  const jobs = endpoints.filter(([n]) => !only || only.includes(n)).map((e) => load(...e));
  // if nothing could be loaded, say so instead of leaving "Loading…" on screen
  Promise.allSettled(jobs).then(() => {
    if (!DEMO && !lastLoaded) $('#updated').textContent = 'Nothing connected yet: add the platform keys in Vercel to see your numbers';
  });
}

function showLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
function showApp() {
  $('#login').hidden = true; $('#app').hidden = false;
  $('#demo-note').hidden = !DEMO;
  if (DEMO) $('#updated').textContent = 'Sample data preview';
  loadAll();
}

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#login-error');
  err.textContent = '';
  const res = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) }).catch(() => null);
  const out = res ? await res.json().catch(() => ({})) : {};
  if (res?.ok && out.ok) { $('#pw').value = ''; showApp(); } else err.textContent = out.error || 'Could not sign in. Try again.';
});
$('#logout').addEventListener('click', async () => {
  if (!DEMO) await fetch('/api/logout', { method: 'POST' }).catch(() => {});
  location.href = '/dashboard/';
});
$$('[data-toggle-table]').forEach((b) => b.addEventListener('click', () => {
  const t = document.getElementById(b.dataset.toggleTable);
  t.hidden = !t.hidden;
  b.textContent = t.hidden ? 'Show as table' : 'Hide table';
}));

// refresh: live every minute, the rest every 15 minutes (each source is cached on the server for its own interval)
setInterval(() => { if (!document.hidden && !$('#app').hidden) loadAll(['live']); }, 60000);
setInterval(() => { if (!document.hidden && !$('#app').hidden) loadAll(['analytics', 'search', 'bing', 'clarity']); }, 900000);

/* ---------- sample data for ?demo (made-up numbers) ---------- */
const days = Array.from({ length: 28 }, (_, i) => {
  const d = new Date(Date.now() - (27 - i) * 86400000);
  const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
  return { date: ymd, visitors: Math.round(14 + 8 * Math.sin(i / 3) + i * 0.6 + (i % 7 === 5 ? 9 : 0)) };
});
const SAMPLE = {
  live: { activeUsers: 4, countries: [{ name: 'India', value: 3 }, { name: 'United Arab Emirates', value: 1 }], devices: [{ name: 'mobile', value: 3 }, { name: 'desktop', value: 1 }], pages: [] },
  analytics: {
    week: { now: [168, 201, 512, 96, 121], before: [142, 170, 433, 88, 104] },
    daily: days,
    sources: [
      { source: 'l.instagram.com', channel: 'Organic Social', visits: 210 }, { source: 'google', channel: 'Organic Search', visits: 132 },
      { source: '(direct)', channel: 'Direct', visits: 118 }, { source: 'wa.me', channel: 'Referral', visits: 41 },
      { source: 'bing', channel: 'Organic Search', visits: 9 }, { source: 'linkedin.com', channel: 'Organic Social', visits: 14 },
    ],
    places: [
      { city: 'Kozhikode', country: 'India', visitors: 188 }, { city: 'Kochi', country: 'India', visitors: 64 }, { city: 'Bengaluru', country: 'India', visitors: 41 },
      { city: 'Dubai', country: 'United Arab Emirates', visitors: 27 }, { city: 'Riyadh', country: 'Saudi Arabia', visitors: 15 }, { city: 'Madikeri', country: 'India', visitors: 11 },
    ],
    devices: [{ device: 'mobile', visitors: 402 }, { device: 'desktop', visitors: 121 }, { device: 'tablet', visitors: 9 }],
    pages: [{ path: '/', views: 1240 }, { path: '/technical.html', views: 268 }],
    leads: { now: { generate_lead: 6, whatsapp_click: 14, phone_click: 5, email_click: 3, file_download: 11, add_to_home: 4 }, before: { generate_lead: 4, whatsapp_click: 9, phone_click: 6, email_click: 2, file_download: 7, add_to_home: 1 } },
  },
  search: {
    now: { clicks: 58, impressions: 1460, ctr: 0.04, position: 14.2 }, before: { clicks: 31, impressions: 902, ctr: 0.034, position: 19.8 },
    queries: [
      { query: 'grela', impressions: 210, clicks: 34, position: 1.2 }, { query: 'irrigation company calicut', impressions: 188, clicks: 7, position: 8.4 },
      { query: 'landscape irrigation kerala', impressions: 142, clicks: 4, position: 12.1 }, { query: 'drip irrigation kozhikode', impressions: 96, clicks: 3, position: 15.6 },
      { query: 'sprinkler system for lawn kerala', impressions: 74, clicks: 1, position: 22.3 },
    ],
    latest: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10),
  },
  bing: { impressions: 214, clicks: 9, queries: [{ query: 'grela irrigation', impressions: 61 }, { query: 'irrigation contractors kerala', impressions: 38 }] },
  clarity: { metrics: {
    Traffic: [{ totalSessionCount: '96', distinctUserCount: '71' }], ScrollDepth: [{ averageScrollDepth: 63.4 }], EngagementTime: [{ activeTime: 74 }],
    RageClickCount: [{ sessionsWithMetricPercentage: 2.1 }], DeadClickCount: [{ sessionsWithMetricPercentage: 6.3 }], QuickbackClick: [{ sessionsWithMetricPercentage: 4.0 }],
  } },
};

/* ---------- start ---------- */
if (DEMO) showApp();
else {
  // a quick signed-in check: 401 means show the sign-in form
  fetch('/api/dash/sources', { credentials: 'same-origin' })
    .then((r) => (r.status === 401 ? showLogin() : showApp()))
    .catch(() => showLogin());
}

/* ---------- phone alerts (Web Push) ---------- */
// Needs the dashboard installed to the home screen on iPhone (iOS 16.4+); Android and computers work in the browser.
const alertsBtn = $('#alerts'), alertsNote = $('#alerts-note');
const urlB64 = (b64) => Uint8Array.from(atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
function alertsMessage(text, tone = '') { alertsNote.hidden = !text; alertsNote.textContent = text || ''; alertsNote.dataset.tone = tone; }

async function setupAlerts() {
  if (DEMO || !alertsBtn) return;
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.register('/dashboard/sw.js', { scope: '/dashboard/' }).catch(() => null);
  if (!reg) return;
  const key = await fetch('/api/dash/push', { credentials: 'same-origin' }).then((r) => r.json()).catch(() => null);
  alertsBtn.hidden = false;
  const supported = 'PushManager' in window && 'Notification' in window;
  const sub = supported ? await reg.pushManager.getSubscription() : null;
  const paint = () => {
    alertsBtn.disabled = false;
    if (sub?.endpoint && Notification.permission === 'granted') alertsBtn.textContent = 'Alerts on ✓';
    else alertsBtn.textContent = 'Turn on phone alerts';
  };
  paint();
  let current = sub;

  alertsBtn.addEventListener('click', async () => {
    try {
      if (isIOS && !isStandalone) return alertsMessage('On iPhone: tap Share, then “Add to Home Screen”, open GRELA from your home screen, then tap this button again.', 'info');
      if (!supported) return alertsMessage('This browser cannot show phone alerts. Try Chrome on Android, or Safari on iPhone with the dashboard added to the home screen.', 'warn');
      if (!key?.ready) return alertsMessage('Alerts are not fully set up on the server yet (storage and push keys are needed in Vercel).', 'warn');
      if (current) { // turn off
        await fetch('/api/dash/push', { method: 'DELETE', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: current.endpoint }) });
        await current.unsubscribe(); current = null; paint(); return alertsMessage('Alerts are off on this device.');
      }
      alertsBtn.disabled = true;
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { paint(); return alertsMessage('Notifications are blocked. Allow them for this site in your browser or phone settings, then try again.', 'warn'); }
      current = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(key.publicKey) });
      const res = await fetch('/api/dash/push', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subscription: current.toJSON() }) });
      if (!res.ok) throw new Error('Could not save this device.');
      paint();
      alertsMessage('Alerts are on. Sending a test message…');
      await fetch('/api/dash/push', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'test' }) });
    } catch (err) {
      paint(); alertsMessage(err.message || 'Something went wrong turning on alerts.', 'warn');
    }
  });
}
// start once the dashboard is visible (after sign-in)
new MutationObserver((_, obs) => { if (!$('#app').hidden) { obs.disconnect(); setupAlerts(); } }).observe($('#app'), { attributes: true, attributeFilter: ['hidden'] });
if (!$('#app').hidden) setupAlerts();
