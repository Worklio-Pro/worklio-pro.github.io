// The website's email list (Alpha → Messages → Newsletter): a pop-up on the public pages (public/news-popup.js) asks visitors for
// their email to get updates and specials. It's double opt-in: they get a "confirm your email" email first, and only confirmed
// addresses get updates. Every update has an unsubscribe link (one click from Gmail and Yahoo too) and the mailing address the law
// asks for. Updates go through Amazon SES when it's set up (lib/ses.js), so they can't hurt the delivery of the platform's own mail;
// without it, through the platform's mail server. Bounced and spam-marked addresses are dropped (SES events, server.js sesEvent).
// Stored on the platform: newsletter { settings, subs: [{ id, email, status, token, at, confirmedAt, page, ip }], issues: [...] }.
const crypto = require('crypto');
const tenancy = require('./tenancy');
const ses = require('./ses');
const emails = require('./emails');

const P = () => tenancy.platform();
let h = {}; // from lib/platform.js: sendEmail(to, subject, text, { html, unsubscribe })
const init = (helpers) => { h = helpers; };
const id = () => crypto.randomBytes(6).toString('hex');
const now = () => new Date().toISOString();
const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_SUBS = 50000;

const DEFAULTS = {
  on: false, delay: 25, // seconds on a page before it opens (or sooner, when the mouse heads for the tab bar on a computer)
  title: 'Tips and specials, now and then',
  text: 'New features, money-saving specials and short tips for running your trade business. About one email a month.',
  button: 'Sign me up', address: '', fromName: '',
};
const N = () => { const n = (P().newsletter = P().newsletter || {}); n.subs = n.subs || []; n.issues = n.issues || []; return n; };
const settings = () => ({ ...DEFAULTS, ...(N().settings || {}) });
const fromName = () => settings().fromName || P().settings.productName;
const linkOf = (s, kind) => `${tenancy.platformUrl()}/news/${kind}/${s.token}`;
const byToken = (t) => (/^[a-f0-9]{32}$/.test(String(t || '')) ? N().subs.find((s) => s.token === t) : null);
const counts = () => N().subs.reduce((c, s) => { c[s.status] = (c[s.status] || 0) + 1; return c; }, { confirmed: 0, pending: 0, unsubscribed: 0, bounced: 0 });

// what the pop-up needs (GET /api/site/news)
const popup = (preview = false) => { const s = settings(); return s.on || preview ? { on: true, delay: s.delay, title: s.title, text: s.text, button: s.button } : { on: false }; };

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
  Object.assign(s, { status: 'pending', at: now(), page: String(page || '').slice(0, 200), ip: String(ip || '').slice(0, 60) }); delete s.unsubscribedAt;
  tenancy.savePlatform();
  const last = confirmSends.get(email) || 0;
  if (Date.now() - last > 10 * 60e3) {
    confirmSends.set(email, Date.now()); if (confirmSends.size > 20000) confirmSends.clear();
    const m = emails.render('newsConfirm', { link: linkOf(s, 'confirm'), site_url: tenancy.platformUrl() });
    try { await h.sendEmail(email, m.subject, m.text, { html: m.html }); } catch (e) { console.error('Newsletter confirm email:', e.message); }
  }
  return { ok: true };
}
function confirm(token) {
  const s = byToken(token); if (!s) return null;
  if (s.status === 'pending' || s.status === 'unsubscribed') { s.status = 'confirmed'; s.confirmedAt = now(); delete s.unsubscribedAt; tenancy.savePlatform(); }
  return s;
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
  return page('You’re subscribed', `<h1 style="font-size:22px;margin:0 0 8px">You’re on the list</h1><p style="color:#64748b;margin:0">Thanks for confirming. You’ll get ${name} updates and specials at <strong>${esc(s.email)}</strong>. Every email has an unsubscribe link.</p><a href="${home()}" style="${btn}">Back to ${name}</a>`);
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
  const st = settings(); const s = {};
  s.on = !!b.on; s.delay = Math.min(300, Math.max(3, Math.round(Number(b.delay) || st.delay)));
  for (const [k, max] of [['title', 80], ['text', 300], ['button', 30], ['address', 300], ['fromName', 80]]) s[k] = String(b[k] ?? st[k]).trim().slice(0, max);
  if (!s.title) s.title = DEFAULTS.title; if (!s.button) s.button = DEFAULTS.button;
  N().settings = s; tenancy.savePlatform();
}
function remove(sid) { const n = N(); const i = n.subs.findIndex((s) => s.id === sid); if (i < 0) fail('Not found', 404); n.subs.splice(i, 1); tenancy.savePlatform(); }
const pubSub = ({ id: sid, email, status, at, confirmedAt, unsubscribedAt, page: pg }) => ({ id: sid, email, status, at, confirmedAt, unsubscribedAt, page: pg });
const adminView = () => ({ settings: settings(), counts: counts(), ses: ses.ready(), sending: !!sending, subs: N().subs.slice(0, 500).map(pubSub), total: N().subs.length, issues: N().issues.slice(0, 50).map(({ body: _b, ...x }) => x) });
const issue = (iid) => { const x = N().issues.find((i) => i.id === iid); if (!x) fail('Not found', 404); return x; };
function csv() {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return ['Email,Status,Signed up,Confirmed,Page', ...N().subs.map((s) => [s.email, s.status, s.at, s.confirmedAt || '', s.page || ''].map(q).join(','))].join('\r\n');
}

module.exports = { init, popup, subscribe, confirmPage, unsubPage, unsubscribe, event, preview, test, send, saveSettings, remove, adminView, issue, csv, settings };
