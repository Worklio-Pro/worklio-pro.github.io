// The website's email list (Alpha → Messages → Newsletter): a pop-up on the public pages (public/news-popup.js) asks visitors for
// their email to get updates and specials. It's double opt-in: they get a "confirm your email" email first, and only confirmed
// addresses get updates. Every update has an unsubscribe link (one click from Gmail and Yahoo too) and the mailing address the law
// asks for. Updates go through Amazon SES when it's set up (lib/ses.js), so they can't hurt the delivery of the platform's own mail;
// without it, through the platform's mail server. Bounced and spam-marked addresses are dropped (SES events, server.js sesEvent).
// The pop-up's wording depends on the page (industry pages name the trade, the pricing page talks about a sale with spots, guides),
// and each kind of page can offer a free gift (a link) that's emailed once they confirm, so there's a reason to sign up now.
// Stored on the platform: newsletter { settings, subs: [{ id, email, status, token, at, confirmedAt, page, kind, trade, gift, giftUrl, ip }], issues: [...] }.
const crypto = require('crypto');
const tenancy = require('./tenancy');
const ses = require('./ses');
const emails = require('./emails');
const stripe = require('./stripe');

const P = () => tenancy.platform();
let h = {}; // from lib/platform.js: sendEmail(to, subject, text, { html, unsubscribe })
const init = (helpers) => { h = helpers; };
const id = () => crypto.randomBytes(6).toString('hex');
const now = () => new Date().toISOString();
const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_SUBS = 50000;

// when it opens: halfway down the page, when the mouse heads for the browser's tabs (computers), or after a set time (0 = not by time)
const DEFAULTS = { on: false, scroll: true, exit: true, delay: 60, address: '', fromName: '' };
// the wording for each kind of page. {trade} and {trade_slug} on industry pages; {sale} and {spots_line} on the pricing page.
// gift: what they get once they confirm (left out when empty), giftUrl: its link (a path on the website, or a full address)
const KINDS = {
  general: { label: 'Most pages', note: 'Home, features, tools and every page not listed below.',
    title: 'Free estimate template, plus one tip a month', text: 'Get our free estimate template for trade businesses, and one short email a month with pricing tips, new features and specials.', button: 'Send it to me', gift: 'free estimate template', giftUrl: '/tools/estimate-template' },
  industry: { label: 'Industry pages', note: 'Each trade’s page, such as /industries/hvac. {trade} is the trade’s name, {trade_slug} the end of its web address.',
    title: 'Free {trade} pricing calculator', text: 'We’ll email you our {trade} pricing calculator, plus one short email a month with pricing tips for {trade} businesses.', button: 'Send it to me', gift: '{trade} pricing calculator', giftUrl: '/tools/pricing-calculator/{trade_slug}' },
  pricing: { label: 'Pricing page, during a sale', note: 'Only while a plan has a sale on (Alpha → Pricing). {sale} is the sale’s name, {spots_line} says how many spots are left. With no sale on, the pricing page uses Most pages.',
    title: 'Not ready yet? Don’t miss {sale} pricing', text: '{sale} pricing is locked for life. {spots_line} We’ll email you before it’s gone, plus one short email a month with tips and new features.', button: 'Keep me posted', gift: '', giftUrl: '' },
  guides: { label: 'Guides', note: 'The guides list and each guide.',
    title: 'Get our most useful guides by email', text: 'Once a month: our best guides on pricing, quoting and getting paid. You’ll also get our free estimate template when you sign up.', button: 'Send them to me', gift: 'free estimate template', giftUrl: '/tools/estimate-template' },
};
const FIELDS = [['title', 90], ['text', 320], ['button', 30], ['gift', 80], ['giftUrl', 300]];
const N = () => { const n = (P().newsletter = P().newsletter || {}); n.subs = n.subs || []; n.issues = n.issues || []; return n; };
function settings() {
  const saved = N().settings || {}; const st = { ...DEFAULTS, ...saved }; const pages = saved.pages || {};
  st.pages = Object.fromEntries(Object.entries(KINDS).map(([k, d]) => [k, { ...Object.fromEntries(FIELDS.map(([f]) => [f, d[f]])), ...(pages[k] || {}) }]));
  return st;
}
const kindsInfo = () => Object.fromEntries(Object.entries(KINDS).map(([k, d]) => [k, { label: d.label, note: d.note, defaults: Object.fromEntries(FIELDS.map(([f]) => [f, d[f]])) }]));
// a plan's sale with spots, such as Founding Member pricing (lib/stripe.js)
const sale = () => { const pl = (P().plans || []).find((x) => !x.hidden && stripe.saleOn(x)); return pl ? { name: pl.saleName || 'sale', spots: stripe.spotsLeft(pl) } : null; };
const trades = () => { try { return require('./industries').CHOICES.filter((c) => c.slug !== 'other'); } catch (e) { return []; } };
// which wording a page gets, and the values for it
function context(path) {
  path = String(path || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const ind = /^\/industries\/([a-z0-9-]+)$/.exec(path); const t = ind && trades().find((x) => x.slug === ind[1]);
  // the trade's name mid-sentence: "lawn care & landscaping", but HVAC and EV stay in capitals (a heading starting with it gets a capital below)
  if (t) return { kind: 'industry', vars: { trade: t.name.split(' ').map((w) => (/^[A-Z0-9]{2,}$/.test(w.replace(/\W/g, '')) ? w : w.toLowerCase())).join(' '), trade_slug: t.slug }, trade: t.slug };
  if (/^\/(pricing|signup)$/.test(path)) { const sl = sale(); if (sl) return { kind: 'pricing', vars: { sale: sl.name, spots_line: sl.spots == null ? '' : sl.spots === 1 ? 'Only 1 spot is left.' : `Only ${sl.spots} spots are left.` } }; }
  if (/^\/guides(\/|$)/.test(path)) return { kind: 'guides', vars: {} };
  return { kind: 'general', vars: {} };
}
const fillIn = (str, v) => String(str || '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)).replace(/\s{2,}/g, ' ').trim();
const absUrl = (u) => (!u ? '' : /^https?:\/\//.test(u) ? u : `${tenancy.platformUrl()}${u.startsWith('/') ? '' : '/'}${u}`);
function wording(path) {
  const c = context(path); const w = settings().pages[c.kind]; const f = (k) => { const v = fillIn(w[k], c.vars); return k === 'title' || k === 'button' ? v.charAt(0).toUpperCase() + v.slice(1) : v; };
  return { kind: c.kind, trade: c.trade || '', title: f('title'), text: f('text'), button: f('button') || 'Sign me up', gift: f('gift'), giftUrl: f('gift') ? absUrl(f('giftUrl')) : '' };
}
const fromName = () => settings().fromName || P().settings.productName;
const linkOf = (s, kind) => `${tenancy.platformUrl()}/news/${kind}/${s.token}`;
const byToken = (t) => (/^[a-f0-9]{32}$/.test(String(t || '')) ? N().subs.find((s) => s.token === t) : null);
const counts = () => N().subs.reduce((c, s) => { c[s.status] = (c[s.status] || 0) + 1; return c; }, { confirmed: 0, pending: 0, unsubscribed: 0, bounced: 0 });

// what the pop-up needs (GET /api/site/news)
const popup = (preview = false, path = '/') => { const s = settings(); if (!s.on && !preview) return { on: false }; const w = wording(path);
  return { on: true, kind: w.kind, title: w.title, text: w.text, button: w.button, gift: w.gift, scroll: s.scroll, exit: s.exit, delay: s.delay }; };

// ---------- sign-up, confirm, unsubscribe ----------
const confirmSends = new Map(); // email -> time: one confirm email per address every 10 minutes
async function subscribe({ email, page }, ip) {
  email = String(email || '').trim().toLowerCase().slice(0, 200);
  if (!EMAIL_RE.test(email)) fail('Enter a real email address');
  if (!settings().on) fail('Sign-ups are closed right now', 403);
  const n = N(); let s = n.subs.find((x) => x.email === email);
  if (s && s.status === 'confirmed') return { ok: true, already: true };
  if (s && s.status === 'bounced') fail('Email to this address bounced before. Check it, or use another one.');
  if (!s) { if (n.subs.length >= MAX_SUBS) fail('Sign-ups are full right now', 503); s = { id: id(), email, token: crypto.randomBytes(16).toString('hex') }; n.subs.unshift(s); }
  const w = wording(page); // the gift they were offered on that page
  Object.assign(s, { status: 'pending', at: now(), page: String(page || '').slice(0, 200), kind: w.kind, trade: w.trade, gift: w.gift, giftUrl: w.giftUrl, ip: String(ip || '').slice(0, 60) }); delete s.unsubscribedAt; delete s.giftSent;
  tenancy.savePlatform();
  const last = confirmSends.get(email) || 0;
  if (Date.now() - last > 10 * 60e3) {
    confirmSends.set(email, Date.now()); if (confirmSends.size > 20000) confirmSends.clear();
    const m = emails.render('newsConfirm', { link: linkOf(s, 'confirm'), site_url: tenancy.platformUrl(), gift_note: s.gift ? `Confirm and we’ll email you the ${s.gift} right away.` : '' });
    try { await h.sendEmail(email, m.subject, m.text, { html: m.html }); } catch (e) { console.error('Newsletter confirm email:', e.message); }
  }
  return { ok: true };
}
function confirm(token) {
  const s = byToken(token); if (!s) return null;
  if (s.status === 'pending' || s.status === 'unsubscribed') { s.status = 'confirmed'; s.confirmedAt = now(); delete s.unsubscribedAt; tenancy.savePlatform(); }
  if (s.status === 'confirmed' && s.gift && s.giftUrl && !s.giftSent) { s.giftSent = now(); tenancy.savePlatform(); sendGift(s).catch((e) => console.error('Newsletter gift email:', e.message)); }
  return s;
}
// the welcome email with their gift, right after they confirm (Messages → Email templates → Newsletter gift)
async function sendGift(s) {
  const m = emails.render('newsGift', { gift: s.gift, gift_link: s.giftUrl, unsubscribe_link: linkOf(s, 'unsub'), site_url: tenancy.platformUrl() });
  await h.sendEmail(s.email, m.subject, m.text, { html: m.html, unsubscribe: linkOf(s, 'unsub') });
}
function unsubscribe(token, on = false) {
  const s = byToken(token); if (!s) return null;
  if (on) { if (s.status === 'unsubscribed') { s.status = 'confirmed'; delete s.unsubscribedAt; } }
  else if (s.status !== 'bounced') { s.status = 'unsubscribed'; s.unsubscribedAt = now(); }
  tenancy.savePlatform(); return s;
}
// Amazon SES bounce and complaint reports for update emails (tag n=news)
function event(ev) {
  let hit = false;
  for (const e of ev.emails || []) { const s = N().subs.find((x) => x.email === e); if (!s) continue; s.status = ev.type === 'bounce' ? 'bounced' : 'unsubscribed'; s[ev.type === 'bounce' ? 'bouncedAt' : 'complainedAt'] = now(); hit = true; }
  const is = ev.tags && ev.tags.i && N().issues.find((x) => x.id === ev.tags.i); if (is) { is[ev.type === 'bounce' ? 'bounced' : 'complained'] = (is[ev.type === 'bounce' ? 'bounced' : 'complained'] || 0) + 1; hit = true; }
  if (hit) tenancy.savePlatform();
}

// ---------- the pages a link opens ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title></head>
<body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#eef3fb;color:#0f172a;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px;box-sizing:border-box">
<div style="background:#fff;border:1px solid #dbe4f0;border-radius:16px;padding:32px;max-width:440px;text-align:center">${body}</div></body></html>`;
const btn = 'display:inline-block;margin-top:18px;background:#2563eb;color:#fff;border:0;border-radius:10px;padding:12px 20px;font:inherit;font-weight:700;text-decoration:none;cursor:pointer';
const home = () => (tenancy.devMode ? '/home' : '/');
function confirmPage(token) {
  const s = confirm(token); const name = esc(P().settings.productName);
  if (!s) return page('Link not valid', '<h1 style="font-size:22px;margin:0 0 8px">This link isn’t valid</h1><p style="color:#64748b;margin:0">Copy the whole link from the email and try again.</p>');
  if (s.status === 'bounced') return page('Can’t subscribe', '<h1 style="font-size:22px;margin:0 0 8px">We can’t send to this address</h1><p style="color:#64748b;margin:0">Email to it bounced. Sign up again with another address.</p>');
  const gift = s.gift && s.giftUrl;
  return page('You’re subscribed', `<h1 style="font-size:22px;margin:0 0 8px">You’re on the list</h1><p style="color:#64748b;margin:0">Thanks for confirming. You’ll get ${name} updates and specials at <strong>${esc(s.email)}</strong>.${gift ? ` We also emailed you the ${esc(s.gift)}, or open it now:` : ' Every email has an unsubscribe link.'}</p>${gift ? `<a href="${esc(s.giftUrl)}" style="${btn}">Open the ${esc(s.gift)}</a>` : `<a href="${home()}" style="${btn}">Back to ${name}</a>`}`);
}
// a button, not the visit itself, so email scanners that open links don't unsubscribe anyone
function unsubPage(token, method, on) {
  const name = esc(P().settings.productName); let s = byToken(token);
  if (!s) return page('Link not valid', '<h1 style="font-size:22px;margin:0 0 8px">This link isn’t valid</h1><p style="color:#64748b;margin:0">Copy the whole link from the email and try again.</p>');
  if (method === 'POST') s = unsubscribe(token, on);
  const off = s.status === 'unsubscribed' || s.status === 'bounced';
  return page(off ? 'Unsubscribed' : 'Unsubscribe?', off
    ? `<h1 style="font-size:22px;margin:0 0 8px">You’re unsubscribed</h1><p style="color:#64748b;margin:0">You won’t get ${name} updates and specials at <strong>${esc(s.email)}</strong> anymore.</p>${s.status === 'unsubscribed' ? `<form method="post" action="/news/unsub/${esc(token)}?on=1"><button style="${btn};background:#fff;color:#2563eb;border:1px solid #bfd0ee">Subscribe again</button></form>` : ''}`
    : `<h1 style="font-size:22px;margin:0 0 8px">Unsubscribe?</h1><p style="color:#64748b;margin:0">Stop ${name} updates and specials at <strong>${esc(s.email)}</strong>. Emails about an account of yours still arrive.</p><form method="post" action="/news/unsub/${esc(token)}"><button style="${btn}">Unsubscribe</button></form>`);
}

// ---------- updates ----------
const body = (b) => String(b || '').trim();
function footer(s) {
  const st = settings(); const name = P().settings.productName;
  return `You’re getting this because you signed up for ${name} updates. [Unsubscribe](${s ? linkOf(s, 'unsub') : `${tenancy.platformUrl()}/news/unsub/example`})${st.address ? `\n\n${st.address.replace(/\n+/g, ', ')}` : ''}`;
}
function render({ subject, body: b }, s) {
  subject = String(subject || '').trim().slice(0, 200); b = body(b).slice(0, 20000);
  return emails.render('newsConfirm', { site_url: tenancy.platformUrl() }, { subject, body: `${b}\n\n${footer(s)}` });
}
const preview = (b) => { const m = render(b || {}, null); return { subject: m.subject, html: m.html }; };
async function deliver(s, m, issueId) {
  const unsub = linkOf(s, 'unsub');
  if (ses.ready()) return ses.send({ fromName: fromName(), to: s.email, replyTo: P().settings.contactEmail || '', subject: m.subject, text: m.text, html: m.html, unsubscribe: unsub }, { n: 'news', i: issueId || 'test' });
  const r = await h.sendEmail(s.email, m.subject, m.text, { html: m.html, unsubscribe: unsub });
  if (r && r.status && r.status !== 'sent') throw new Error(r.detail || 'Not sent');
  return '';
}
function check(b) {
  if (!String((b || {}).subject || '').trim()) fail('Write a subject');
  if (!body((b || {}).body)) fail('Write the message');
}
async function test(b, to) {
  check(b); if (!to) fail('Your Alpha login has no email address');
  const fake = { email: to, token: '0'.repeat(32) }; const m = render(b, fake);
  await deliver(fake, { ...m, subject: `[Test] ${m.subject}` }); return { to };
}
let sending = null;
async function send(b) {
  check(b); if (sending) fail('An update is still going out. Wait for it to finish.', 409);
  if (!settings().address.trim()) fail('Add your mailing address in Pop-up and email settings first. The law asks for one in every marketing email.');
  const to = N().subs.filter((s) => s.status === 'confirmed'); if (!to.length) fail('No one has confirmed their sign-up yet');
  const is = { id: id(), subject: String(b.subject).trim().slice(0, 200), body: body(b.body).slice(0, 20000), at: now(), by: ses.ready() ? 'Amazon SES' : 'Mail server', status: 'sending', total: to.length, sent: 0, failed: 0 };
  N().issues.unshift(is); N().issues = N().issues.slice(0, 200); tenancy.savePlatform();
  sending = is.id;
  (async () => {
    const gap = ses.ready() ? Math.ceil(1000 / Math.max(1, Math.min(10, (await ses.rate().catch(() => 1)) || 1))) : 1500; // stay under SES's speed; slower on the mail server
    for (const s of to) {
      if (s.status !== 'confirmed') continue; // unsubscribed while it was going out
      try { await deliver(s, render(is, s), is.id); is.sent++; } catch (e) { is.failed++; is.lastError = e.message; }
      if ((is.sent + is.failed) % 25 === 0) tenancy.savePlatform();
      await new Promise((ok) => setTimeout(ok, gap));
    }
    is.status = 'sent'; is.doneAt = now(); sending = null; tenancy.savePlatform();
  })().catch((e) => { is.status = 'sent'; is.lastError = e.message; sending = null; tenancy.savePlatform(); });
  return is;
}

// ---------- Alpha ----------
function saveSettings(b) {
  const st = settings(); const pages = b.pages || {};
  const out = { on: !!b.on, scroll: !!b.scroll, exit: !!b.exit, delay: Math.min(600, Math.max(0, Math.round(Number(b.delay) || 0))) };
  for (const [k, max] of [['address', 300], ['fromName', 80]]) out[k] = String(b[k] ?? st[k]).trim().slice(0, max);
  if (!out.scroll && !out.exit && !out.delay) fail('Pick at least one way for the pop-up to open');
  out.pages = {};
  for (const k of Object.keys(KINDS)) {
    const src = pages[k] || st.pages[k]; const o = {};
    for (const [f, max] of FIELDS) o[f] = String(src[f] ?? '').trim().slice(0, max);
    if (!o.title) fail(`Write a heading for ${KINDS[k].label}`);
    if (o.gift && !o.giftUrl) fail(`Add the link for the gift on ${KINDS[k].label}`);
    if (o.giftUrl && !/^(\/|https:\/\/)\S*$/.test(o.giftUrl)) fail(`The gift link on ${KINDS[k].label} should start with / or https://`);
    out.pages[k] = o;
  }
  N().settings = out; tenancy.savePlatform();
}
function remove(sid) { const n = N(); const i = n.subs.findIndex((s) => s.id === sid); if (i < 0) fail('Not found', 404); n.subs.splice(i, 1); tenancy.savePlatform(); }
const pubSub = ({ id: sid, email, status, at, confirmedAt, unsubscribedAt, page: pg, trade, gift }) => ({ id: sid, email, status, at, confirmedAt, unsubscribedAt, page: pg, trade, gift });
const adminView = () => ({ settings: settings(), kinds: kindsInfo(), sale: sale(), counts: counts(), ses: ses.ready(), sending: !!sending, subs: N().subs.slice(0, 500).map(pubSub), total: N().subs.length, issues: N().issues.slice(0, 50).map(({ body: _b, ...x }) => x) });
const issue = (iid) => { const x = N().issues.find((i) => i.id === iid); if (!x) fail('Not found', 404); return x; };
function csv() {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return ['Email,Status,Signed up,Confirmed,Page,Trade,Gift', ...N().subs.map((s) => [s.email, s.status, s.at, s.confirmedAt || '', s.page || '', s.trade || '', s.gift || ''].map(q).join(','))].join('\r\n');
}

module.exports = { init, popup, subscribe, confirmPage, unsubPage, unsubscribe, event, preview, test, send, saveSettings, remove, adminView, issue, csv, settings };
