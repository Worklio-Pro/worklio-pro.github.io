// Visits to the public website (Alpha → Reports → Website): how many people come, which pages they read, where they came from, and who signs up.
// public/site-visit.js, added to every public page, says when a page opens and how long it was on screen. One line each in data/visits/YYYY-MM.jsonl:
//   { t: time, v: visitor, k: 'v' page opened, p: page, r: source, c: campaign, d: 'm' phone | 'c' computer, b: country } · { t, v, k: 't', p, s: seconds on screen } · { t, v, k: 's' } signed up
// No cookies, and nothing is stored in the browser. The visitor code is a scramble of the IP address and browser with a secret that is thrown away every day:
// it tells two visitors apart today, can't be turned back into an address, and can't follow anyone from one day to the next. The IP address itself isn't kept.
// Not counted: bots, browsers logged in to Alpha, and the Alpha owner's own connections (lib/own-visits.js).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { eventLog, period } = require('./event-log');
const { isOwn } = require('./own-visits');

const log = eventLog('visits');
const VISIT_GAP = 30 * 60e3;
let saltFile = null; let salt = null; // { day, key }
const init = (dataDir) => { saltFile = path.join(log.init(dataDir), 'today.json'); };
function dayKey() {
  const day = new Date(Date.now() - 8 * 3600e3).toISOString().slice(0, 10); // a new one at 08:00 UTC: the middle of the night in the US
  if (salt && salt.day === day) return salt.key;
  try { salt = JSON.parse(fs.readFileSync(saltFile, 'utf8')); } catch (e) { salt = null; }
  if (!salt || salt.day !== day) { salt = { day, key: crypto.randomBytes(32).toString('hex') }; try { fs.writeFileSync(saltFile, JSON.stringify(salt), { mode: 0o600 }); } catch (e) { /* kept in memory */ } }
  return salt.key;
}
const agent = (req) => String(req.headers['user-agent'] || '').slice(0, 400);
const visitorOf = (req) => crypto.createHmac('sha256', dayKey()).update(`${req.ip}|${agent(req)}`).digest('base64url').slice(0, 12);
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|scan|monitor|uptime|curl|wget|python|java\/|okhttp|axios|node|facebookexternalhit|embedly|phantom|selenium|playwright|puppeteer/i;

// the public pages. Not Alpha, sign-in, checkout, or private links (partner statistics, guide reviews, newsletter confirmations)
const PAGE = /^\/($|(home|pricing|signup|marketing|partners|quote-from-photos|good-better-best|supporters)$|(features|industries|compare|guides)(\/[a-z0-9-]{1,80})?$|tools(\/[a-z0-9-]{1,60}){0,2}$)/;
const clean = (p) => { const x = String(p || '').replace(/\/+$/, '') || '/'; return !PAGE.test(x) ? '' : x === '/home' ? '/' : x; };
// adds the script to a public page as it's sent (lib/platform.js)
function pages(req, res, next) {
  if (req.method === 'GET' && clean(req.path)) {
    const send = res.send;
    res.send = (s) => send(typeof s === 'string' && res.statusCode === 200 ? s.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => '<script src="/site-visit.js?v=1" defer></script></body>') : s);
  }
  next();
}

const KNOWN = [[/(^|\.)google\.|googlequicksearchbox/, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'], [/(^|\.)yahoo\./, 'Yahoo'], [/(^|\.)ecosia\.org$/, 'Ecosia'], [/(^|\.)brave\.com$/, 'Brave Search'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/(^|\.)(linkedin\.com|lnkd\.in)$|com\.linkedin/, 'LinkedIn'], [/(^|\.)(twitter\.com|x\.com|t\.co)$/, 'X'],
  [/(^|\.)reddit\.com$/, 'Reddit'], [/(^|\.)(pinterest\.com|pin\.it)$/, 'Pinterest'], [/(^|\.)threads\.(net|com)$/, 'Threads'], [/(^|\.)bsky\.app$/, 'Bluesky'], [/(^|\.)(chatgpt\.com|openai\.com)$/, 'ChatGPT'], [/(^|\.)claude\.ai$/, 'Claude'], [/(^|\.)perplexity\.ai$/, 'Perplexity'], [/(^|\.)gemini\.google\./, 'Gemini'], [/^mail\.|(^|\.)outlook\.|com\.google\.android\.gm/, 'Email']];
const words = (s, n) => String(s || '').replace(/[^\p{L}\p{N} ._+-]/gu, '').trim().slice(0, n);
// where a visit came from: a tagged link (utm_source), an ad click, or the site that linked here (its name only, never the full address)
function sourceOf(b, own) {
  const utm = words(b.source, 40); if (utm) { const k = KNOWN.find(([, n]) => n.toLowerCase() === utm.toLowerCase()); return k ? k[1] : /^(fb|ig)$/i.test(utm) ? { fb: 'Facebook', ig: 'Instagram' }[utm.toLowerCase()] : utm; }
  if (b.ad === 'google') return 'Google Ads'; if (b.ad === 'facebook') return 'Facebook';
  let host = ''; try { host = new URL(String(b.from || '')).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; }
  if (!host || host === own) return '';
  const k = [...KNOWN].reverse().find(([re]) => re.test(host)); return k ? k[1] : host.slice(0, 60); // reversed: gemini.google and mail.google before google
}
const hits = new Map(); // visitor -> { n, t }: at most 60 a minute
// POST /api/site/seen, from public/site-visit.js
function seen(req) {
  const b = req.body || {}; const p = clean(b.page); if (!p || !agent(req) || BOT.test(agent(req)) || isOwn(req)) return;
  const v = visitorOf(req); const now = Date.now(); let l = hits.get(v);
  if (!l || now - l.t > 60e3) { if (hits.size > 5000) for (const [k, x] of hits) if (now - x.t > 60e3) hits.delete(k); l = { n: 0, t: now }; hits.set(v, l); } if (++l.n > 60) return;
  if ('secs' in b) { const s = Math.min(1800, Math.round(Number(b.secs))); if (s > 0) log.add({ t: now, v, k: 't', p, s }); return; }
  const r = sourceOf(b, String(req.headers.host || '').split(':')[0].replace(/^www\./, '')); const c = words(b.campaign, 60); const cc = String(req.headers['cf-ipcountry'] || ''); // Cloudflare names the country
  log.add({ t: now, v, k: 'v', p, ...(r ? { r } : {}), ...(c ? { c } : {}), d: /Mobi|Android|iPhone|iPod/i.test(agent(req)) ? 'm' : 'c', ...(/^[A-Z]{2}$/.test(cc) && cc !== 'XX' ? { b: cc } : {}) });
}
// an account was made from the website
const signup = (req) => { if (!BOT.test(agent(req)) && !isOwn(req)) log.add({ t: Date.now(), v: visitorOf(req), k: 's' }); };

const NAMES = { '/': 'Home page', '/pricing': 'Pricing', '/signup': 'Sign up', '/marketing': 'Marketing suite', '/partners': 'Creator partners', '/supporters': 'Founding Supporters', '/quote-from-photos': 'Snap to quote', '/good-better-best': 'Good / Better / Best', '/tools': 'Free tools', '/compare': 'Comparisons', '/tools/google-review-qr-code': 'Review link & QR code tool', '/tools/design-center/draw': 'Free design tool: drawing' };
const cap = (s) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const pageName = (p) => NAMES[p] || p.slice(1).split('/').map(cap).join(' › ');

// for Alpha. q: { days, tz, p: only visits that opened this page, s: only visits from this source }
async function view(q) {
  const P = period(q); const since = await log.since().then(async (t) => { if (t) return t; await log.flush(); return log.since(); });
  // put the events together into visits: what one visitor does without a break of 30 minutes or more
  const visits = []; const open = new Map(); const live = new Map();
  for await (const e of log.read(P.from)) {
    let x = open.get(e.v); if (x && e.t - x.last >= VISIT_GAP) x = null;
    if (e.k === 'v') {
      if (!x) { x = { v: e.v, t: e.t, last: e.t, src: e.r || 'Direct', camp: e.c || '', d: e.d, b: e.b || '', views: [], secs: {}, signups: 0 }; open.set(e.v, x); visits.push(x); }
      x.views.push(e.p); live.set(e.v, { t: e.t, p: e.p });
    } else if (!x) { if (e.k !== 's') continue; x = { v: e.v, t: e.t, last: e.t, src: 'Unknown', camp: '', d: '', b: '', views: [], secs: {}, signups: 0 }; open.set(e.v, x); visits.push(x); } // signed up with visit counting blocked
    if (e.k === 't') x.secs[e.p] = (x.secs[e.p] || 0) + e.s; if (e.k === 's') x.signups++;
    x.last = e.t;
  }
  const sums = () => ({ visitors: new Set(), visits: 0, views: 0, signups: 0, bounced: 0, secs: 0 }); const T = { now: sums(), before: sums() };
  const chart = new Map(P.keys.map((d) => [d, { views: 0, visitors: new Set(), signups: 0 }])); const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const by = { pages: {}, sources: {}, campaigns: {}, countries: {}, devices: {} }; // visitors: the code changes every day, so someone back tomorrow counts again
  const group = (g, k, x, n) => { const r = by[g][k] = by[g][k] || { visitors: new Set(), visits: 0, views: 0, signups: 0, bounced: 0 }; r.visitors.add(x.v); r.visits++; r.views += n; r.signups += x.signups; if (x.views.length === 1 && !x.signups) r.bounced++; };
  for (const x of visits) {
    const side = P.side(x.t); if (!side) continue;
    const mine = (!q.s || x.src === q.s) && (!q.p || x.views.includes(q.p)); const n = q.p ? x.views.filter((p) => p === q.p).length : x.views.length;
    if (side === 'now' && (!q.s || x.src === q.s)) { // the list of pages stays whole while one page is chosen
      const once = new Set(); x.views.forEach((p, i) => { const g = by.pages[p] = by.pages[p] || { views: 0, visitors: new Set(), secs: 0, starts: 0, ends: 0 }; g.views++; g.visitors.add(x.v); if (!i) g.starts++; if (i === x.views.length - 1) g.ends++; if (!once.has(p)) { once.add(p); g.secs += x.secs[p] || 0; } });
    }
    if (!mine) continue;
    const S = T[side]; S.visitors.add(x.v); S.visits++; S.views += n; S.signups += x.signups; if (x.views.length === 1 && !x.signups) S.bounced++;
    S.secs += q.p ? x.secs[q.p] || 0 : Object.values(x.secs).reduce((a, b) => a + b, 0);
    if (side !== 'now') continue;
    const at = P.local(x.t); const c = chart.get(P.keyOf(at)); if (c) { c.views += n; c.visitors.add(x.v); c.signups += x.signups; } heat[at.wd][at.hour]++;
    group('sources', x.src, x, n); if (x.camp) group('campaigns', x.camp, x, n); if (x.b) group('countries', x.b, x, n); if (x.d) group('devices', x.d, x, n);
  }
  const total = (S) => ({ visitors: S.visitors.size, visits: S.visits, views: S.views, signups: S.signups, bounce: S.visits ? Math.round((S.bounced / S.visits) * 100) : 0, visitTime: S.visits ? Math.round(S.secs / S.visits) : 0 });
  const list = (g) => Object.entries(by[g]).map(([k, r]) => ({ k, visitors: r.visitors.size, visits: r.visits, views: r.views, signups: r.signups, bounce: Math.round((r.bounced / r.visits) * 100) })).sort((a, b) => b.visits - a.visits).slice(0, 200);
  const cur = [...live.values()].filter((l) => l.t > P.now - VISIT_GAP);
  return {
    days: P.days, tz: P.tz, since: since || null, totals: total(T.now), before: P.comparable(since) ? total(T.before) : null,
    chart: [...chart].map(([d, c]) => ({ d, views: c.views, visitors: c.visitors.size, signups: c.signups })), heat,
    pages: Object.entries(by.pages).map(([p, g]) => ({ p, name: pageName(p), views: g.views, visitors: g.visitors.size, time: g.secs ? Math.round(g.secs / g.views) : null, starts: g.starts, ends: g.ends })).sort((a, b) => b.views - a.views).slice(0, 300),
    sources: list('sources'), campaigns: list('campaigns'), countries: list('countries'), devices: list('devices'),
    live: { five: cur.filter((l) => l.t > P.now - 5 * 60e3).length, thirty: cur.length },
  };
}

module.exports = { init, pages, seen, signup, view, flush: log.flush, clean, sourceOf, pageName };
