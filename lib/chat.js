// Chat: a chat button on the public site, the help center and inside the business app.
// A bot answers first (your saved answers, AI from the help center when ANTHROPIC_API_KEY is set, or matching help articles);
// "Talk to a person" hands the chat to you in Alpha → Messages → Live chat. Visitors' browsers poll for new messages.
// Chats live in platform.json (P().chats); settings in P().settings.chat.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const tenancy = require('./tenancy');
const helpStore = require('./help-store');
const imap = require('./imap');
const humanCheck = require('./human-check'); // spam protection: a chat starts only from a person on the page

const P = () => tenancy.platform();
const save = () => tenancy.savePlatform();
const id = () => crypto.randomBytes(6).toString('hex');
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const WHERE = ['site', 'help', 'app'];
let notify = () => {}; // set by init: emails you when someone asks for a person, and visitors when you reply while they're away
let sendText = async () => ({ status: 'failed', detail: 'Texts aren’t set up' }); let textReady = () => false; // set by init: a text to you through Twilio (the platform's number)
let agentSeen = 0; // the last time Alpha's Live chat checked in: you're "online" for 90 seconds after
const visitorSeen = new Map(); // chat id -> last poll

const DEFAULTS = {
  on: false, where: ['site', 'help', 'app'], ai: true,
  // the AI assistant's name, photo and personality (visitors see the name and photo, marked "AI assistant")
  botName: 'Maya', botPhoto: '/img/chat/assistant.jpg',
  botPersonality: 'Warm, upbeat and down to earth, like a helpful coworker who knows the trades. Talks plainly, uses the person’s name when she knows it, keeps things short, and adds a light touch of humor when it fits. Patient with people who aren’t comfortable with software.',
  greeting: 'Hi, I’m {name}! 👋 Ask me anything about {product}. I can answer most questions right away, or get you a person.',
  offline: 'No one is available to chat live right now. Leave a message and we’ll reply as soon as possible during business hours{hours}. You can also reach us with our contact form.',
  contactUrl: '{site}/pricing#contact', // the "Contact form" button when no one is available ('' hides it)
  files: true, fileDays: 90, // people can attach files; files are deleted this many days after they're sent (0 = keep)
  hours: { on: false, tz: 'America/Chicago', days: [1, 2, 3, 4, 5], open: '09:00', close: '17:00' },
  // answer by email: chat emails ask for replies at `address`, and this mailbox is checked every minute (IMAP) for them
  inbox: { on: false, address: '', host: '', port: 993, user: '', pass: '' },
  textTo: '', textAs: '', // answer by text: chats that need a person are texted to this phone too, and texting back answers in the chat (signed textAs, else "Support")
  notifyTo: '', // where chat emails to you go ('' = the contact email in Alpha → Settings) // live chat hours: outside them, people see the message above
  answers: [
    { q: 'How much does it cost?', keywords: 'price, pricing, cost, plan, plans, how much', a: 'You can see every plan and what it includes on our pricing page: {site}/pricing' },
    { q: 'Is there a free trial?', keywords: 'trial, free, try', a: 'Ask us about a free trial: tap “Talk to a person” and we’ll set you up.' },
  ],
};
function settings() {
  const s = { ...DEFAULTS, ...(P().settings.chat || {}) };
  s.where = (s.where || []).filter((w) => WHERE.includes(w)); s.answers = Array.isArray(s.answers) ? s.answers : [];
  if (s.greeting === 'Hi! 👋 Ask me anything about {product}. I can answer most questions right away, or get you a person.') s.greeting = DEFAULTS.greeting; // the first greeting, saved before the assistant had a name
  if (s.offline === 'We’re away right now. Leave your email and we’ll reply there, usually within one business day.') s.offline = DEFAULTS.offline; // the first wording, saved before business hours: use the new one
  s.hours = { ...DEFAULTS.hours, ...(s.hours || {}) }; s.inbox = { ...DEFAULTS.inbox, ...(s.inbox || {}) };
  return s;
}
const fill = (t) => String(t || '').replace(/\{name\}/g, settings().botName || 'Maya').replace(/\{product\}/g, P().settings.productName).replace(/\{site\}/g, tenancy.platformUrl());
const aiReady = () => !!process.env.ANTHROPIC_API_KEY;
const online = () => Date.now() - agentSeen < 90e3;
// business hours, in the time zone you chose: [weekday 0-6, "HH:MM"] right now there
function nowIn(tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  return [['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday), `${parts.hour}:${parts.minute}`];
}
const inHours = () => { const h = settings().hours; if (!h.on) return true; try { const [d, t] = nowIn(h.tz); return h.days.includes(d) && t >= h.open && t < h.close; } catch (e) { return true; } };
// someone can chat live: Live chat is open in Alpha (or the pop-out), and it's within business hours if you set them
const available = () => online() && inHours();
// the button under the chat says "Talk to a person" when someone is available, else "No one’s available live: leave a message":
// Maya's replies name the button the visitor actually sees
const handoffBtn = () => (available() ? 'Talk to a person' : 'Leave a message');
const matchBtn = (t) => (available() ? t : String(t || '').replace(/[“"]Talk to a person([.!,]?)[”"]/gi, '“Leave a message$1”'));
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const time12 = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
function hoursText() {
  const h = settings().hours; if (!h.on || !h.days.length) return '';
  const d = [...h.days].sort(); const run = d.every((x, i) => !i || x === d[i - 1] + 1);
  const days = d.length === 7 ? 'every day' : run && d.length > 2 ? `${DAY[d[0]]}–${DAY[d[d.length - 1]]}` : d.map((x) => DAY[x]).join(', ');
  let zone = ''; try { zone = new Intl.DateTimeFormat('en-US', { timeZone: h.tz, timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName').value; } catch (e) { /* unknown zone */ }
  return `${days}, ${time12(h.open)}–${time12(h.close)}${zone ? ' ' + zone : ''}`;
}
const awayText = () => fill(settings().offline).replace(/\{hours\}/g, hoursText() ? ` (${hoursText()})` : '');
const contactUrl = () => fill(settings().contactUrl || '');
const chats = () => (P().chats = P().chats || []);

function saveSettings(b) {
  const s = settings(); const out = { ...s };
  if ('on' in b) out.on = !!b.on;
  if ('ai' in b) out.ai = !!b.ai;
  if ('where' in b) out.where = (Array.isArray(b.where) ? b.where : []).filter((w) => WHERE.includes(w));
  if ('greeting' in b) { out.greeting = clip(b.greeting, 500); if (!out.greeting) throw Object.assign(new Error('Write a greeting'), { status: 400 }); }
  if ('botName' in b) out.botName = clip(b.botName, 40) || DEFAULTS.botName;
  if ('botPhoto' in b) { const u = clip(b.botPhoto, 300); if (u && !/^(https:\/\/|\/)/.test(u)) throw Object.assign(new Error('The photo link should start with https:// or /'), { status: 400 }); out.botPhoto = u; }
  if ('botPersonality' in b) out.botPersonality = clip(b.botPersonality, 600);
  if ('offline' in b) out.offline = clip(b.offline, 500) || DEFAULTS.offline;
  if ('contactUrl' in b) { const u = clip(b.contactUrl, 300); if (u && !/^(https?:\/\/|\{site\}|\/)/.test(u)) throw Object.assign(new Error('The contact form link should start with https://, / or {site}'), { status: 400 }); out.contactUrl = u; }
  if ('files' in b) out.files = !!b.files;
  if ('fileDays' in b) { const n = Math.floor(Number(b.fileDays)); if (!(n >= 0 && n <= 3650)) throw Object.assign(new Error('Keep files for 0 to 3650 days'), { status: 400 }); out.fileDays = n; }
  if ('hours' in b) {
    const h = b.hours || {}; const tm = (v, d) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : d);
    out.hours = { on: !!h.on, tz: clip(h.tz, 60) || DEFAULTS.hours.tz, days: (Array.isArray(h.days) ? h.days : []).map(Number).filter((x) => x >= 0 && x <= 6), open: tm(h.open, '09:00'), close: tm(h.close, '17:00') };
    try { new Intl.DateTimeFormat('en-US', { timeZone: out.hours.tz }); } catch (e) { throw Object.assign(new Error('Choose a time zone'), { status: 400 }); }
    if (out.hours.on && !out.hours.days.length) throw Object.assign(new Error('Choose the days you’re open'), { status: 400 });
    if (out.hours.on && out.hours.close <= out.hours.open) throw Object.assign(new Error('Closing time must be after opening time'), { status: 400 });
  }
  if ('notifyTo' in b) { const e = clip(b.notifyTo, 200).toLowerCase(); if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw Object.assign(new Error('Check the address chat emails go to'), { status: 400 }); out.notifyTo = e; }
  if ('textTo' in b) { const t = clip(b.textTo, 30); const d = t.replace(/\D/g, ''); if (t && (d.length < 10 || d.length > 15)) throw Object.assign(new Error('Check the phone number chats are texted to'), { status: 400 }); out.textTo = t; }
  if ('textAs' in b) out.textAs = clip(b.textAs, 40);
  if ('inbox' in b) {
    const x = b.inbox || {}; const old = s.inbox; const em = (v) => clip(v, 200).toLowerCase();
    const box = { on: !!x.on, address: em(x.address), host: clip(x.host, 200).toLowerCase(), port: Math.floor(Number(x.port)) || 993, user: clip(x.user, 200), pass: x.pass ? String(x.pass).slice(0, 300) : old.pass, ...(old.at && x.host === old.host && x.user === old.user ? { at: old.at } : {}) };
    if (box.address && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(box.address)) throw Object.assign(new Error('Check the reply address'), { status: 400 });
    if (box.on && !(box.address && box.host && box.user && box.pass)) throw Object.assign(new Error('To answer by email, fill in the reply address, mail server, username and password'), { status: 400 });
    out.inbox = box;
  }
  if ('answers' in b) {
    out.answers = (Array.isArray(b.answers) ? b.answers : []).slice(0, 30).map((x) => ({ q: clip(x.q, 120), keywords: clip(x.keywords, 300), a: clip(x.a, 1500) })).filter((x) => x.q || x.a);
    const bad = out.answers.find((x) => !x.q || !x.a); if (bad) throw Object.assign(new Error('Each saved answer needs a question and an answer'), { status: 400 });
  }
  P().settings.chat = out; save(); if ('inbox' in b) setTimeout(rewatch); return masked();
}

// ---------- automated replies ----------
const plain = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s) => String(s || '').toLowerCase().match(/[a-z0-9']{3,}/g) || [];
const STOP = new Set(['the', 'and', 'for', 'you', 'your', 'how', 'can', 'what', 'with', 'does', 'are', 'this', 'that', 'there', 'have', 'from', 'about', 'when', 'where', 'which', 'will', 'would', 'should', 'could', 'into', 'need', 'want', 'get', 'use']);
function articleMatches(text) {
  const q = words(text).filter((w) => !STOP.has(w)); if (!q.length) return [];
  const H = helpStore.content();
  return H.articles.map((a) => {
    const title = words(fill(a.title)); const sum = words(a.summary); const body = words(plain(a.body));
    const score = q.reduce((s, w) => s + (title.includes(w) ? 5 : 0) + (sum.includes(w) ? 2 : 0) + Math.min(3, body.filter((x) => x === w).length * 0.5), 0);
    return { a, score };
  }).filter((x) => x.score >= 3).sort((x, y) => y.score - x.score).slice(0, 3)
    .map(({ a }) => ({ title: fill(a.title), url: `${tenancy.helpUrl()}/articles/${a.slug}` }));
}
function savedAnswer(text) {
  const t = String(text || '').toLowerCase().trim();
  return settings().answers.find((x) => x.q.toLowerCase() === t || String(x.keywords || '').split(',').map((k) => k.trim().toLowerCase()).filter(Boolean)
    .some((k) => new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(t)));
}
let anthropic = null;
async function aiAnswer(c, text) {
  if (!anthropic || anthropic.apiKey !== process.env.ANTHROPIC_API_KEY) { const Anthropic = require('@anthropic-ai/sdk'); anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }); } // a new key saved in Alpha takes over
  const H = helpStore.content(); let kb = '';
  for (const a of H.articles) { const piece = `## ${fill(a.title)} (${tenancy.helpUrl()}/articles/${a.slug})\n${fill(plain(a.body))}\n\n`; if (kb.length + piece.length > 120000) break; kb += piece; }
  const plans = P().plans.filter((p) => !p.hidden).map((p) => `- ${p.name}: ${p.price || 'see pricing page'}. ${p.description || ''}`).join('\n');
  const saved = settings().answers.map((x) => `Q: ${fill(x.q)}\nA: ${fill(x.a)}`).join('\n\n');
  const history = c.messages.filter((m) => m.from !== 'system' && m.text).slice(-10).map((m) => ({ role: m.from === 'visitor' ? 'user' : 'assistant', content: m.text }));
  while (history.length && history[0].role !== 'user') history.shift();
  const r = await anthropic.beta.messages.create({
    model: 'claude-opus-5-5', max_tokens: 2000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'low' },
    system: `You are ${settings().botName || DEFAULTS.botName}, the AI chat assistant for ${P().settings.productName}, software for field service businesses (quotes, scheduling, invoices, payments).
Your personality: ${settings().botPersonality || DEFAULTS.botPersonality}
If someone asks whether you're a real person or a bot, say honestly that you're ${P().settings.productName}'s AI assistant and ${available() ? 'offer to get them a person' : 'mention that no one is available to chat live right now, but they can leave a message for the team'}.${c.name ? ` The person's name is ${c.name}.` : ''} ${c.where === 'app' ? `You're chatting with someone using the app${c.business ? ` for the business "${c.business}"` : ''}.` : 'You’re chatting with a visitor to the website.'}
Answer briefly (under 90 words) in plain, friendly language, using ONLY the facts below. Plain text, no markdown; you may include one or two of the article links below as plain URLs.
If the facts don't answer the question, or it needs a person (billing problems, account changes, bugs, sales negotiation), say so and suggest tapping "${handoffBtn()}"${available() ? '' : ' below (no one is available to chat live right now; the team replies by email)'}. Never invent features, prices or policies.

# Plans
${plans}
Pricing page: ${tenancy.platformUrl()}/pricing

# Saved answers
${saved || '(none)'}

# Help center articles
${kb}`,
    messages: history.length ? history : [{ role: 'user', content: text }],
  });
  if (r.stop_reason === 'refusal') return '';
  return r.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim().slice(0, 2000);
}
async function botReply(c, text) {
  const s = settings(); const ans = savedAnswer(text);
  if (ans) return { text: matchBtn(fill(ans.a)) };
  if (s.ai && aiReady()) { try { const t = await aiAnswer(c, text); if (t) return { text: matchBtn(t), ai: true }; } catch (e) { console.error('chat AI:', e.message); } }
  const links = articleMatches(text);
  if (links.length) return { text: links.length === 1 ? 'This article might help:' : 'These articles might help:', links };
  return { text: available() ? 'I couldn’t find an answer to that. Want to talk to a person? Tap “Talk to a person” below.' : 'I couldn’t find an answer to that. No one is available to chat live right now, but you can tap “Leave a message” below and the team will reply by email.', noAnswer: true };
}

// ---------- conversations ----------
const pub = (m) => ({ id: m.id, from: m.from, text: m.text, at: m.at, ...(m.file ? { file: m.file } : {}), ...(m.links ? { links: m.links } : {}), ...(m.agent ? { agent: m.agent } : {}) });
const visitorView = (c, after) => ({ id: c.id, status: c.status, online: available(), email: c.email || '', messages: c.messages.filter((m) => !after || m.at > after).map(pub) });
const add = (c, m) => { const msg = { id: id(), at: new Date().toISOString(), ...m }; c.messages.push(msg); c.updatedAt = msg.at; return msg; };
function find(cid, token) { const c = chats().find((x) => x.id === cid); return c && token && c.token === token ? c : null; }
const hits = new Map(); // ip -> timestamps: visitors get 40 messages per 10 minutes
function limited(ip) { const now = Date.now(); const h = (hits.get(ip) || []).filter((t) => now - t < 600e3); if (h.length >= 40) return true; h.push(now); hits.set(ip, h); return false; }

// the visitor's side: /api/chat/... on every address (public site, help center, business app); `ctx` says which address
async function visitorApi(req, res, p, ctx) {
  const send = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  const s = settings();
  if (p === '/api/chat/config') return send(200, s.on ? { on: true, where: s.where, greeting: fill(s.greeting), suggestions: s.answers.slice(0, 4).map((x) => fill(x.q)), bot: { name: s.botName || DEFAULTS.botName, photo: s.botPhoto || '' }, files: s.files !== false, hc: humanCheck.stamp(), online: available(), contactUrl: contactUrl(), product: P().settings.productName, offline: awayText() } : { on: false });
  if (!s.on) return send(403, { error: 'Chat is turned off' });
  const fm = /^\/api\/chat\/([a-f0-9]{12})\/files(?:\/([a-f0-9]{12}))?$/.exec(p);
  if (fm) {
    const q = new URL(req.url, 'http://x').searchParams; const c = find(fm[1], q.get('token')); if (!c) return send(404, { error: 'This chat has ended. Start a new one.' });
    if (req.method === 'GET' && fm[2]) return sendFile(res, c, fm[2], q.has('download'));
    if (req.method !== 'POST' || fm[2]) return send(404, { error: 'Not found' });
    if (s.files === false) return send(403, { error: 'Sending files is turned off' });
    if (c.status === 'closed') return send(400, { error: 'This chat has ended. Start a new one.' });
    if (uploadLimited(req.ip)) return send(429, { error: 'You’ve sent a lot of files. Try again in an hour.' });
    try {
      const since = c.messages[c.messages.length - 1].at; const file = await saveFile(c, req, q.get('name'));
      add(c, { from: 'visitor', text: '', file }); visitorSeen.set(c.id, Date.now());
      if (c.status === 'bot') { if (!c.messages.some((m) => m.from === 'bot' && m.fileNote)) add(c, { from: 'bot', fileNote: true, text: `Got it, thanks. To have someone look at it, tap “${handoffBtn()}”${available() ? '' : ' below'}.` }); }
      else { c.unread = (c.unread || 0) + 1; mailLater(c); }
      save(); return send(200, visitorView(c, since));
    } catch (e) { return send(e.status || 500, { error: e.status ? e.message : 'The file couldn’t be saved. Try again.' }); }
  }
  let b = {};
  if (req.method === 'POST') {
    const raw = await new Promise((resolve) => { let d = ''; req.on('data', (x) => { d += x; if (d.length > 20000) req.destroy(); }); req.on('end', () => resolve(d)); });
    try { b = JSON.parse(raw || '{}'); } catch (e) { return send(400, { error: 'Bad request' }); }
  }
  const ip = req.ip;
  if (req.method === 'POST' && p === '/api/chat/start') {
    if (limited(ip)) return send(429, { error: 'Too many messages. Try again in a few minutes.' });
    const spam = humanCheck.check(b, { form: 'chat', ip, texts: [], min: 1500 }); if (spam) return send(400, { error: spam.error || 'This chat couldn’t start. Reload the page and try again.' }); // lib/human-check.js
    const where = WHERE.includes(b.where) ? b.where : 'site'; if (!s.where.includes(where)) return send(403, { error: 'Chat is turned off here' });
    const t = ctx.tenant;
    const c = { id: id(), token: crypto.randomBytes(16).toString('hex'), status: 'bot', where, page: clip(b.page, 300), name: clip(b.name, 100), email: clip(b.email, 200).toLowerCase(),
      business: where === 'app' && t ? t.name : '', tenantId: where === 'app' && t ? t.id : '', createdAt: new Date().toISOString(), messages: [], unread: 0 };
    add(c, { from: 'bot', text: fill(s.greeting) });
    chats().unshift(c); if (chats().length > 1000) P().chats = chats().slice(0, 1000); save();
    return send(200, { token: c.token, ...visitorView(c) });
  }
  const m = /^\/api\/chat\/([a-f0-9]{12})(?:\/(messages|human|read))?$/.exec(p); if (!m) return send(404, { error: 'Not found' });
  const token = req.method === 'GET' ? new URL(req.url, 'http://x').searchParams.get('token') : b.token;
  const c = find(m[1], token); if (!c) return send(404, { error: 'This chat has ended. Start a new one.' });
  visitorSeen.set(c.id, Date.now());
  if (req.method === 'GET' && !m[2]) return send(200, visitorView(c, new URL(req.url, 'http://x').searchParams.get('after') || ''));
  if (req.method !== 'POST') return send(404, { error: 'Not found' });
  if (limited(ip)) return send(429, { error: 'Too many messages. Try again in a few minutes.' });
  if (c.status === 'closed') return send(400, { error: 'This chat has ended. Start a new one.' });
  if (m[2] === 'messages') {
    const text = clip(b.text, 2000); if (!text) return send(400, { error: 'Write a message' });
    const since = c.messages.length ? c.messages[c.messages.length - 1].at : '';
    add(c, { from: 'visitor', text });
    if (c.status === 'bot') { const r = await botReply(c, text); add(c, { from: 'bot', text: r.text, ...(r.links ? { links: r.links } : {}) }); }
    else { c.unread = (c.unread || 0) + 1; mailLater(c); }
    save(); return send(200, visitorView(c, since));
  }
  if (m[2] === 'human') {
    const email = clip(b.email, 200).toLowerCase(); const name = clip(b.name, 100);
    if (!available() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(400, { error: 'Enter your email so we can reply' });
    const note = clip(b.message, 2000); // "leave a message" when no one is available
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(400, { error: 'Check your email address' });
    const since = c.messages[c.messages.length - 1].at;
    if (name) c.name = name; if (email) c.email = email;
    if (c.status === 'bot') {
      c.status = 'waiting'; c.unread = (c.unread || 0) + 1; c.waitingSince = new Date().toISOString();
      if (note) add(c, { from: 'visitor', text: note });
      add(c, { from: 'system', text: available() ? 'Thanks! Someone will be with you shortly. You can keep typing here.' : `Thanks${c.name ? ', ' + c.name.split(/\s+/)[0] : ''}! We got your message and will reply${c.email ? ` to ${c.email}` : ''} as soon as possible${hoursText() ? ` during business hours (${hoursText()})` : ''}. You can add more here.` });
      c.mailedAt = new Date().toISOString(); save(); notify('waiting', c); textYou('waiting', c);
    }
    return send(200, visitorView(c, since));
  }
  return send(404, { error: 'Not found' });
}

// ---------- your side (Alpha → Messages → Live chat) ----------
// how the last email about a chat went (shown in Live chat when it didn't go out)
function noteEmail(cid, to, r) { const c = chats().find((x) => x.id === cid); if (!c) return; c.emailNote = r.status === 'sent' ? null : { at: new Date().toISOString(), to: to || '', status: r.status, detail: r.detail || '' }; save(); }
const listRow = (c) => { const last = [...c.messages].reverse().find((m) => m.from !== 'system') || c.messages[c.messages.length - 1];
  return { id: c.id, status: c.status, where: c.where, name: c.name, email: c.email, business: c.business, page: c.page, createdAt: c.createdAt, updatedAt: c.updatedAt, unread: c.unread || 0,
    last: last ? { from: last.from, text: (last.file ? '📎 ' + last.file.name : last.text).slice(0, 140) } : null, visitorOnline: Date.now() - (visitorSeen.get(c.id) || 0) < 30e3, emailNote: c.emailNote || null }; };
const masked = () => { const s = settings(); return { ...s, inbox: { ...s.inbox, pass: '', hasPass: !!s.inbox.pass, at: undefined, last: inboxLast }, textReady: textReady(), textLast }; };
// bg: Live chat is open but in a hidden tab or minimized window, which doesn't count as you being there (so chats still email you)
function list(bg) { if (!bg) agentSeen = Date.now(); const avail = inHours(); const order = { waiting: 0, live: 1, bot: 2, closed: 3 }; return { online: true, inHours: avail, hoursText: hoursText(), ai: aiReady(), settings: masked(), chats: chats().slice(0, 200).map(listRow).sort((a, b) => order[a.status] - order[b.status] || (b.updatedAt > a.updatedAt ? 1 : -1)) }; }
function get(cid, bg) { if (!bg) agentSeen = Date.now(); const c = chats().find((x) => x.id === cid); if (!c) throw Object.assign(new Error('Chat not found'), { status: 404 }); if (c.unread) { c.unread = 0; save(); } return { ...listRow(c), messages: c.messages.map(pub) }; }
function reply(cid, text, agent) {
  const c = chats().find((x) => x.id === cid); if (!c) throw Object.assign(new Error('Chat not found'), { status: 404 });
  const t = clip(text, 4000); if (!t) throw Object.assign(new Error('Write a reply'), { status: 400 });
  if (c.status === 'closed') c.status = 'live';
  c.byText = false; // replyFrom('sms') turns it back on
  if (c.status !== 'live') { c.status = 'live'; add(c, { from: 'system', text: `${agent} joined the chat` }); }
  add(c, { from: 'agent', agent, text: t }); c.unread = 0; save();
  // the visitor isn't looking: send the reply by email too
  if (c.email && Date.now() - (visitorSeen.get(c.id) || 0) > 60e3) notify('reply', c, t);
  return get(cid);
}
function close(cid) { const c = chats().find((x) => x.id === cid); if (!c) throw Object.assign(new Error('Chat not found'), { status: 404 }); if (c.status !== 'closed') { c.status = 'closed'; add(c, { from: 'system', text: 'This chat has ended. Start a new one any time.' }); save(); } return get(cid); }
function remove(cid) { P().chats = chats().filter((x) => x.id !== cid); save(); fs.rmSync(path.join(FILE_DIR(), cid), { recursive: true, force: true }); }
// your side: files in a chat, and sending one
function agentFile(res, cid, fid, download) { const c = chats().find((x) => x.id === cid); if (!c) { res.writeHead(404); return res.end('Not found'); } sendFile(res, c, fid, download); }
async function agentUpload(req, cid, agent, name) {
  const c = chats().find((x) => x.id === cid); if (!c) throw Object.assign(new Error('Chat not found'), { status: 404 });
  const file = await saveFile(c, req, name);
  if (c.status !== 'live') { c.status = 'live'; add(c, { from: 'system', text: `${agent} joined the chat` }); }
  add(c, { from: 'agent', agent, text: '', file }); c.unread = 0; c.byText = false; save();
  if (c.email && Date.now() - (visitorSeen.get(c.id) || 0) > 60e3) notify('reply', c, `📎 ${file.name} (open the chat to download it)`);
  return get(cid);
}

// ---------- answering by email (and, later, by text): each chat's emails carry a tag in the subject, "[Chat <id>-<key>]".
// Your key (in emails to you) makes a reply your answer; the visitor's key (in emails to them) adds their reply to the chat. Nobody else knows the keys.
const inbox = () => { const b = settings().inbox; return b.on && b.address && b.host && b.user && b.pass ? b : null; };
function mailTag(c, who) { if (!c.mailKeys) { c.mailKeys = { you: crypto.randomBytes(4).toString('hex'), them: crypto.randomBytes(4).toString('hex') }; save(); } return `[Chat ${c.id}-${c.mailKeys[who]}]`; }
const mailTimers = new Map();
// 20 seconds after a visitor writes (gathering anything else they add), the messages you haven't had Live chat on screen for since they came in are emailed to you.
// Live chat on screen checks in every 4 seconds; in a hidden tab or minimized window it doesn't count.
function mailLater(c) {
  textLater(c);
  if (mailTimers.has(c.id)) return;
  mailTimers.set(c.id, setTimeout(() => {
    mailTimers.delete(c.id);
    const since = c.mailedAt || c.waitingSince || ''; const seen = new Date(agentSeen).toISOString();
    const fresh = c.messages.filter((m) => m.from === 'visitor' && m.at > since); if (!fresh.length) return;
    c.mailedAt = fresh[fresh.length - 1].at; save();
    const unseen = fresh.filter((m) => m.at > seen); if (!unseen.length) return; // you saw them in Live chat
    notify('more', c, unseen.map((m) => (m.file ? `📎 ${m.file.name} (open Live chat to see it)` : m.text)).join('\n\n'));
    if (!c.byText) textYou('more', c, unseen.map((m) => (m.file ? `📎 ${m.file.name}` : m.text)).join('\n'));
  }, 20e3).unref());
}
// a chat you're answering by text: everything the visitor writes is texted to you within ~5 seconds, even with Live chat open somewhere (you're on your phone)
const textTimers = new Map();
function textLater(c) {
  if (!c.byText || textTimers.has(c.id)) return;
  textTimers.set(c.id, setTimeout(() => {
    textTimers.delete(c.id);
    const since = c.textedAt || ''; const fresh = c.messages.filter((m) => m.from === 'visitor' && m.at > since); if (!fresh.length || !c.byText) return;
    c.textedAt = fresh[fresh.length - 1].at; save();
    textYou('more', c, fresh.map((m) => (m.file ? `📎 ${m.file.name}` : m.text)).join('\n'));
  }, 5e3).unref());
}
// an email reply: the text above the quoted email goes into the chat. `agent` is how your replies are signed (from the email's sender name).
// what the last inbox check did, shown under "Answer by email" in Alpha (not saved: it's refreshed every minute)
let inboxLast = null;
const skip = (why, mail) => { inboxLast.note = `Skipped "${clip(mail.subject, 120)}": ${why}`; console.error('chat email reply skipped:', why, '|', mail.subject); return false; };
function fromEmail(mail) {
  const m = /\[Chat ([a-f0-9]{12})-([a-f0-9]{8})\]/.exec(mail.subject); if (!m) return;
  // only replies count ("Re: …"): the chat emails the app sends you (which can land in this same mailbox) aren't, and are left unread for you
  if (!/^\s*(re|aw|sv|antw|odp|ref|vs)\s*(\[\d+\])?\s*:/i.test(mail.subject)) return false;
  if (mail.auto) return skip('it looks like an automatic reply', mail);
  if (!mail.text) return skip('no reply text found in it', mail);
  const c = chats().find((x) => x.id === m[1]); if (!c || !c.mailKeys) return skip('that chat was deleted', mail);
  if (m[2] === c.mailKeys.you) { replyFrom('email', c.id, mail.text, (mail.fromName || '').split(/\s+/)[0] || 'Support'); inboxLast.took++; return true; }
  if (m[2] === c.mailKeys.them) {
    if (c.status === 'closed' || c.status === 'bot') { c.status = 'waiting'; c.waitingSince = new Date().toISOString(); }
    add(c, { from: 'visitor', text: clip(mail.text, 2000) }); c.unread = (c.unread || 0) + 1; save(); mailLater(c); inboxLast.took++; return true;
  }
  return skip('the code in its subject doesn’t match the chat', mail);
}
// ---------- answering by text: chats that need a person are texted to Live chat → Settings → Answer by text → Text chats to,
// through the platform's Twilio number. Texting back answers the chat you were last texted about; start with its code ("#4f2a …") to answer another one.
const textCode = (c) => c.id.slice(0, 4);
let textLast = null; // how the last text to you went (shown under Answer by text; not saved)
const textOn = () => !!(settings().textTo && textReady());
async function textYou(kind, c, text) {
  if (!textOn()) return;
  const who = c.name || 'A visitor'; const brand = P().settings.productName || 'Worklio Pro';
  const said = kind === 'waiting' ? ([...c.messages].reverse().find((m) => m.from === 'visitor' && m.text) || {}).text || '' : text;
  const quote = said ? `\n"${clip(said, 300)}${String(said).length > 300 ? '…' : ''}"` : '';
  const body = kind === 'waiting'
    ? `${brand} live chat #${textCode(c)}: ${who}${c.email ? ` (${c.email})` : ''}${c.business ? ` from ${c.business}` : ''} asked for a person.${quote}\nText back to answer in the chat.`
    : `${brand} live chat #${textCode(c)}, ${who}:${quote}\nText back to answer.`;
  P().chatTextLast = c.id; save();
  try { const r = await sendText(settings().textTo, body); textLast = { at: new Date().toISOString(), status: r.status, detail: r.detail || '' }; if (r.status !== 'sent') console.error('chat text:', r.status, r.detail); }
  catch (e) { textLast = { at: new Date().toISOString(), status: 'failed', detail: e.message }; console.error('chat text:', e.message); }
}
// a text that came in to the platform's number: if it's from your phone, it's a chat answer (true = taken here, so it isn't treated as a client's reply)
function fromText(from, body) {
  const s = settings(); const key = (v) => String(v || '').replace(/\D/g, '').slice(-10);
  if (!s.textTo || !textReady() || key(from) !== key(s.textTo)) return false;
  let text = String(body || '').trim(); let c = null;
  const m = /^#([a-f0-9]{4})\b[\s:,-]*/i.exec(text);
  if (m) { const hit = chats().find((x) => textCode(x) === m[1].toLowerCase()); if (hit) { c = hit; text = text.slice(m[0].length).trim(); } }
  if (!c) c = chats().find((x) => x.id === P().chatTextLast);
  if (!c) { sendText(s.textTo, 'That text didn’t go to a chat: there’s no chat to answer. Start your text with a chat’s code, like "#4f2a Thanks!".').catch(() => {}); return true; }
  if (!text) return true;
  try { replyFrom('sms', c.id, text, s.textAs || 'Support'); P().chatTextLast = c.id; save(); } catch (e) { console.error('chat text reply:', e.message); }
  return true;
}
// your answer from outside Alpha: 'email' (a reply to a chat email) or 'sms' (a text back from your phone)
function replyFrom(channel, cid, text, agent) {
  const was = agentSeen;
  try { const r = reply(cid, text, agent); const c = chats().find((x) => x.id === cid); if (c && channel === 'sms') { c.byText = true; c.textedAt = c.messages[c.messages.length - 1].at; save(); } return r; } finally { agentSeen = was; }
} // answering by email doesn’t make you show as online
let checking = false; let again = false; let lastCheck = 0;
async function checkInbox() {
  const box = inbox(); if (!box) return; if (checking) { again = true; return; } checking = true; again = false; lastCheck = Date.now();
  const prev = inboxLast; inboxLast = { at: new Date().toISOString(), took: 0, note: '', error: '' };
  try { const s = settings(); const at = await imap.fetchTagged(box, '[Chat ', fromEmail, s.inbox.at || {}); if (P().settings.chat && P().settings.chat.inbox) { P().settings.chat.inbox.at = at; save(); } } catch (e) { inboxLast.error = e.message; console.error('chat inbox:', e.message); } finally { checking = false; }
  if (!inboxLast.note && !inboxLast.took && prev) { inboxLast.note = prev.note; inboxLast.lastTook = prev.lastTook; } // keep the last skip / reply visible
  if (inboxLast.took) inboxLast.lastTook = inboxLast.at; else if (prev && !inboxLast.lastTook) inboxLast.lastTook = prev.lastTook;
  inboxLast.live = live; if (again) setTimeout(checkInbox, 500);
}
// fast replies: stay connected to the reply mailbox and check it the moment an email arrives. While that's down (or the server can't do it),
// the mailbox is checked every 15 seconds instead; while it's up, still once a minute just in case.
let unwatch = null; let live = false; let soon = null;
function rewatch() {
  if (unwatch) { unwatch(); unwatch = null; } live = false; const box = inbox(); if (!box) return;
  const b = { ...box };
  unwatch = imap.watch(b, () => { clearTimeout(soon); soon = setTimeout(checkInbox, 300); },
    (on, err) => { const was = live; live = on; if (inboxLast) inboxLast.live = on; if (on && !was) checkInbox(); if (err) console.error('chat inbox (instant replies):', err); });
}
function tick() { if (!inbox()) return; if (!live || Date.now() - lastCheck > 60e3) checkInbox();
}
async function testInbox(b) {
  const x = b || {}; const box = { host: clip(x.host, 200), port: Number(x.port) || 993, user: clip(x.user, 200), pass: x.pass || settings().inbox.pass };
  if (!box.host || !box.user || !box.pass) throw Object.assign(new Error('Fill in the mail server, username and password'), { status: 400 });
  try { await imap.test(box); } catch (e) { throw Object.assign(new Error(`Couldn’t sign in: ${e.message}`), { status: 400 }); }
  return { ok: true };
}

// ---------- files: kept privately under DATA_DIR/chat-files/<chat>/<file>, never in the public uploads; served only to that visitor and to you ----------
const FILE_DIR = () => path.join(tenancy.DATA_DIR, 'chat-files');
const MAX_FILE = 10 * 1024 * 1024;
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif', pdf: 'application/pdf',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv', txt: 'text/plain' };
const SHOWN = ['jpg', 'jpeg', 'png', 'webp', 'gif']; // pictures browsers can show; everything else downloads
// the file's first bytes must match its extension, so a program renamed to .pdf is turned away
function sniff(ext, buf) {
  const at = (i, s) => buf.toString('latin1', i, i + s.length) === s; const b = (...x) => x.every((v, i) => buf[i] === v);
  switch (ext) {
    case 'jpg': case 'jpeg': return b(0xff, 0xd8, 0xff);
    case 'png': return b(0x89, 0x50, 0x4e, 0x47);
    case 'gif': return at(0, 'GIF8');
    case 'webp': return at(0, 'RIFF') && at(8, 'WEBP');
    case 'heic': case 'heif': return at(4, 'ftyp');
    case 'pdf': return at(0, '%PDF-');
    case 'docx': case 'xlsx': return b(0x50, 0x4b, 0x03, 0x04);
    case 'doc': case 'xls': return b(0xd0, 0xcf, 0x11, 0xe0);
    case 'csv': case 'txt': return !buf.subarray(0, 8192).includes(0);
    default: return false;
  }
}
const uploads = new Map(); // ip -> timestamps: 15 files an hour
function uploadLimited(ip) { const now = Date.now(); const h = (uploads.get(ip) || []).filter((t) => now - t < 3600e3); if (h.length >= 15) return true; h.push(now); uploads.set(ip, h); return false; }
function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0; let over = false;
    req.on('data', (x) => { n += x.length; if (n > MAX_FILE) { if (!over) { over = true; reject(Object.assign(new Error('Files can be up to 10 MB'), { status: 413 })); } return; } chunks.push(x); });
    req.on('end', () => { if (!over) resolve(Buffer.concat(chunks)); }); req.on('error', reject);
  });
}
async function saveFile(c, req, rawName) {
  const name = clip(rawName, 120).replace(/[\\/\0\r\n"<>]/g, '_') || 'file'; const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  if (!TYPES[ext]) throw Object.assign(new Error('That kind of file can’t be sent. Send photos, PDFs, Word or Excel files, CSV or text files.'), { status: 400 });
  if (Number(req.headers['content-length']) > MAX_FILE) throw Object.assign(new Error('Files can be up to 10 MB'), { status: 413 });
  const buf = await readRaw(req);
  if (!buf.length) throw Object.assign(new Error('That file is empty'), { status: 400 });
  if (!sniff(ext, buf)) throw Object.assign(new Error(`That file doesn’t look like a real .${ext} file`), { status: 400 });
  const fid = id(); const dir = path.join(FILE_DIR(), c.id); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, fid), buf);
  return { id: fid, name, size: buf.length, type: TYPES[ext], image: SHOWN.includes(ext) };
}
// pictures show in the chat; everything else always downloads, and nothing runs as a web page
function sendFile(res, c, fid, download) {
  const m = c.messages.find((x) => x.file && x.file.id === fid); const p = m && path.join(FILE_DIR(), c.id, fid);
  if (!m || m.file.deleted || !fs.existsSync(p)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('This file isn’t available anymore'); }
  res.writeHead(200, { 'Content-Type': m.file.type, 'Content-Length': fs.statSync(p).size, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cache-Control': 'private, max-age=3600',
    'Content-Disposition': `${m.file.image && !download ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(m.file.name)}` });
  fs.createReadStream(p).pipe(res);
}
// files older than the setting are deleted (the chat keeps a note of the name); checked at start and hourly
function cleanFiles() {
  const days = settings().fileDays; if (!days) return; const cut = new Date(Date.now() - days * 864e5).toISOString(); let changed = false;
  for (const c of chats()) for (const m of c.messages) if (m.file && !m.file.deleted && m.at < cut) { fs.rmSync(path.join(FILE_DIR(), c.id, m.file.id), { force: true }); m.file.deleted = true; changed = true; }
  if (changed) save();
}
const waitingCount = () => chats().filter((c) => c.status === 'waiting' || ((c.status === 'live') && c.unread)).length;

// the chat button script, served on every address
const WIDGET = path.join(__dirname, '..', 'public', 'chat.js');
function handle(req, res, ctx) {
  const p = req.url.split('?')[0];
  if (p === '/chat.js') { res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(fs.readFileSync(WIDGET)); return true; }
  if (!p.startsWith('/api/chat/')) return false;
  visitorApi(req, res, p, ctx).catch((e) => { console.error('chat:', e); if (!res.headersSent) { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Something went wrong' })); } });
  return true;
}

module.exports = { settings, init: (o) => { notify = o.notify; if (o.sendText) sendText = o.sendText; if (o.textReady) textReady = o.textReady; try { cleanFiles(); } catch (e) { console.error('chat files:', e.message); } setInterval(() => { try { cleanFiles(); } catch (e) { /* next hour */ } }, 3600e3).unref(); setInterval(tick, 15e3).unref(); setTimeout(rewatch, 2000); },
  mailTag, noteEmail, notifyEmail: () => settings().notifyTo || P().settings.contactEmail || '', inboxAddress: () => (inbox() || {}).address || '', testInbox, replyFrom, fromText, handle, agentFile, agentUpload, settings, saveSettings, list, get, reply, close, remove, waitingCount, aiReady };
