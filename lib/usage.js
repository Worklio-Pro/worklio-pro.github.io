// Usage statistics (Alpha → Reports): which parts of the app people use, how much, and when.
// Every login, page opened and thing done (created, saved, sent, deleted…) by a business's team is one line in data/usage/YYYY-MM.jsonl:
//   { t: time, a: account id, u: login id, k: 'v' page opened | 'a' something done | 'l' logged in, p: the page or API route, d: 'm' phone | 'c' computer }
// Only the kind of thing is kept: never names, amounts, message text, record ids or IP addresses. Names are looked up when Alpha shows the page.
// Not recorded: Support Access sessions (that's us, not them), clients on quote / pay / portal pages, and things the app does by itself.
// Lines are kept in memory for a moment and added to the file together, so recording never holds up a request.
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const KEEP_MONTHS = 24; // older months are deleted
const REPEAT_MS = 5 * 60e3; // saving the same thing again within 5 minutes (autosave) counts once
let dir = null; let buf = []; let chain = Promise.resolve();
const FILE = /^\d{4}-\d{2}\.jsonl$/;
const monthOf = (t) => new Date(t).toISOString().slice(0, 7);
const files = () => { try { return fs.readdirSync(dir).filter((f) => FILE.test(f)).sort(); } catch (e) { return []; } };
// file work happens one at a time (adding lines, taking out a deleted account)
const queue = (fn) => { chain = chain.then(fn).catch((e) => console.error('usage statistics:', e.message)); return chain; };

function init(dataDir) {
  dir = path.join(dataDir, 'usage'); fs.mkdirSync(dir, { recursive: true });
  setInterval(flush, 2000).unref(); prune(); setInterval(prune, 864e5).unref();
}
function prune() {
  const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - KEEP_MONTHS); const first = d.toISOString().slice(0, 7);
  for (const f of files()) if (f.slice(0, 7) < first) fs.unlink(path.join(dir, f), () => {});
}
function flush() {
  if (!buf.length || !dir) return chain;
  const by = {}; for (const e of buf) (by[monthOf(e.t)] = by[monthOf(e.t)] || []).push(JSON.stringify(e)); buf = [];
  return queue(async () => { for (const [m, l] of Object.entries(by)) await fs.promises.appendFile(path.join(dir, `${m}.jsonl`), l.join('\n') + '\n'); });
}
const phone = (req) => (/Mobi|Android|iPhone|iPod/i.test((req && req.headers['user-agent']) || '') ? 'm' : 'c');
function add(tenantId, userId, k, p, req) { buf.push({ t: Date.now(), a: tenantId, u: userId, k, ...(p ? { p } : {}), d: phone(req) }); }

// ---------- recording ----------
const seen = new Map(); // what was counted lately -> time
function repeated(key) {
  const now = Date.now(); if (seen.size > 5000) for (const [k, t] of seen) if (now - t > REPEAT_MS) seen.delete(k);
  const last = seen.get(key); if (last && now - last < REPEAT_MS) return true;
  seen.set(key, now); return false;
}
// not something a person did: checks, previews and what the app sends by itself; logging in is recorded on its own
const SKIP = /^\/api\/(usage|stripe\/webhook|portal\/.*|auth\/(login|logout|setup|forgot|reset|accept-invite|tour|two-step|resend-verify|push\/.*)|account\/billing\/(flow|return)|account\/supporter-thanks|integrations\/test|rentals\/check)$|\/(preview|render|remind-preview)$/;
const OPENED = { '/api/dispatch': '/dispatch-map' }; // parts of a page that count as opened when their data loads
// every API request by someone logged in (server.js): noted once it worked
function track(req, res, tenant, user) {
  const get = req.method === 'GET'; const pdf = get && /\/pdf$/.test(req.path);
  if (get && !pdf && !OPENED[req.path]) return;
  if (SKIP.test(req.path)) return;
  const { method, path: at } = req;
  res.on('finish', () => {
    if (res.statusCode >= 400 || !req.route) return;
    if ((get || method === 'PUT') && repeated(`${tenant.id}|${user.id}|${method} ${at}`)) return;
    if (OPENED[at] && get) return add(tenant.id, user.id, 'v', OPENED[at], req);
    add(tenant.id, user.id, 'a', `${method} ${req.route.replace(/:col\b/, () => req.params.col)}`, req);
  });
}
const login = (tenant, user, req) => add(tenant.id, user.id, 'l', '', req);
// from the app itself (public/app.js): a page opened, or a spreadsheet saved on the person's own device
const lately = new Map(); // login -> { n, t }: at most 120 a minute
function fromApp(req, tenant, user) {
  const b = req.body || {}; const p = String(b.page || '');
  if (!/^\/[a-z][a-z/-]{0,59}$/.test(p)) return;
  const key = `${tenant.id}|${user.id}`; const now = Date.now(); let l = lately.get(key);
  if (!l || now - l.t > 60e3) { l = { n: 0, t: now }; lately.set(key, l); } if (++l.n > 120) return;
  if (b.did === 'csv') add(tenant.id, user.id, 'a', `CSV ${p}`, req); else add(tenant.id, user.id, 'v', p, req);
}
// a deleted account takes its statistics with it
function forget(tenantId) {
  if (!dir) return chain;
  buf = buf.filter((e) => e.a !== tenantId);
  return queue(async () => {
    const mark = `"a":${JSON.stringify(tenantId)},`;
    for (const f of files()) {
      const file = path.join(dir, f); const old = await fs.promises.readFile(file, 'utf8'); if (!old.includes(mark)) continue;
      await fs.promises.writeFile(file + '.tmp', old.split('\n').filter((l) => !l.includes(mark)).join('\n')); await fs.promises.rename(file + '.tmp', file);
    }
  });
}

// ---------- what each page and route is called ----------
// [key, name, what matches: a page (/quotes/new) or a route without its /api (/quotes/:id/send)]. The first match counts.
const FEATURES = [
  ['snapQuote', 'Snap to quote', /^\/(quotes\/snap-to-quote|snap-quote)/],
  ['changeOrders', 'Change orders', /^\/(change-orders|jobs\/:id\/change-orders)/],
  ['siteVisits', 'Site visits', /^\/(jobs\/site-visit|site-visits|surveys)/],
  ['jobForms', 'Job checklists & forms', /^\/(jobs\/:id\/forms|form-templates|settings\/job-forms)/],
  ['signatures', 'On-site signatures', /\/signature$/],
  ['recurring', 'Recurring jobs', /^\/jobs\/:id\/repeat/],
  ['import', 'Import & export', /^\/(clients|services)\/import|^\/settings\/import-export/],
  ['home', 'Home', /^\/(business-overview|overview)/],
  ['dispatch', 'Dispatch map & routes', /^\/dispatch/],
  ['calendar', 'Calendar, tasks & events', /^\/(calendar|tasks|events)(\/|$)/],
  ['clients', 'Clients', /^\/clients/],
  ['messages', 'Messages (texts)', /^\/messages/],
  ['quotes', 'Quotes', /^\/quotes/],
  ['rentals', 'Rentals', /^\/rentals/],
  ['jobs', 'Jobs', /^\/jobs/],
  ['design', 'Design Center', /^\/(design-center|designs|settings\/design-center)/],
  ['timesheets', 'Timesheets', /^\/(timesheets|time)(\/|$)/],
  ['servicePlans', 'Service plans', /^\/(service-plans|memberships)/],
  ['invoices', 'Invoices', /^\/invoices/],
  ['payments', 'Payments', /^\/(payments|payment-detail|settings\/card-payments|integrations\/stripe)/],
  ['services', 'Products & services', /^\/(services|home-depot)/],
  ['expenses', 'Expenses', /^\/expenses/],
  ['reports', 'Reports & tax summary', /^\/(reports|tax-summary)/],
  ['emailCampaigns', 'Email campaigns', /^\/(marketing\/email|campaigns)/],
  ['referrals', 'Referral links', /^\/(marketing\/referrals|referrals)/],
  ['marketing', 'Marketing hub & plan', /^\/marketing/],
  ['social', 'Social posts', /^\/social-posts/],
  ['reviews', 'Reviews', /^\/reviews/],
  ['automations', 'Automations', /^\/automations/],
  ['marketplace', 'Marketplace', /^\/marketplace/],
  ['gallery', 'Project gallery', /^\/(project-gallery|photos)/],
  ['notifications', 'Notifications log', /^\/notifications/],
  ['timeOff', 'Team requests & time off', /^\/(requests|time-off)/],
  ['team', 'Team & roles', /^\/(team|staff|users|roles|settings\/roles)/],
  ['booking', 'Online booking', /^\/(settings\/booking|booking)/],
  ['businessPage', 'Business page', /^\/(settings\/business-page|business-page)/],
  ['templates', 'Message templates', /^\/(settings\/emails|email-templates)/],
  ['accounting', 'QuickBooks & Xero', /^\/(settings\/accounting|accounting)/],
  ['connections', 'Connections & Slack', /^\/(settings\/connections|connections|slack)/],
  ['ai', 'AI writing', /^\/ai\//],
  ['search', 'Search', /^\/search/],
  ['rewards', 'Refer & earn', /^\/rewards/],
  ['billing', 'Plan & billing', /^\/(settings\/billing|account\/(billing|addons))/],
  ['support', 'Support & feedback', /^\/(support|feedback|settings\/support-access|account\/support-access)/],
  ['profile', 'My profile & preferences', /^\/(profile|auth|settings\/preferences)/],
  ['settings', 'Company settings', /^\/(settings|company|account|integrations|missed-calls)/],
];
const NAMES = Object.fromEntries(FEATURES.map(([k, n]) => [k, n])); NAMES.other = 'Other';
const ONE = { clients: 'client', services: 'product or service', staff: 'team member', quotes: 'quote', jobs: 'job', invoices: 'invoice', expenses: 'expense', photos: 'photo', tasks: 'task', events: 'event', 'time-off': 'time-off request', time: 'timesheet entry',
  automations: 'automation', campaigns: 'email campaign', designs: 'design', rentals: 'rental', 'rentals/equipment': 'rental item', 'service-plans': 'service plan', memberships: 'membership', 'change-orders': 'change order', surveys: 'site visit', 'form-templates': 'form template',
  'social-posts': 'social post', 'marketing/plan': 'marketing plan post', users: 'login', 'email-templates': 'message template', 'invoices/:id/payments': 'payment', 'jobs/:id/forms': 'job form', 'jobs/:id/change-orders': 'change order', 'site-visits/:id/notes': 'site visit note', 'account/domains': 'custom domain' };
const LABELS = {
  'POST /api/quotes/:id/send': 'Sent a quote', 'POST /api/invoices/:id/send': 'Sent an invoice', 'POST /api/invoices/:id/receipt': 'Sent a receipt', 'POST /api/payment-detail/:id/receipt': 'Sent a receipt', 'POST /api/invoices/:id/mark-paid': 'Marked an invoice paid', 'POST /api/invoices/:id/payments': 'Recorded a payment', 'POST /api/invoices/batch': 'Invoiced several jobs at once',
  'POST /api/payment-detail/:id/refund': 'Refunded a payment', 'POST /api/quotes/:id/approve': 'Approved a quote for the client', 'POST /api/quotes/:id/convert-to-job': 'Turned a quote into a job', 'POST /api/quotes/:id/mark-deposit-paid': 'Marked a deposit paid', 'POST /api/quotes/:id/set-deposit': 'Set a quote deposit',
  'POST /api/snap-quote': 'Drafted a quote from photos', 'POST /api/jobs/:id/create-invoice': 'Made an invoice from a job', 'POST /api/jobs/:id/on-my-way': 'Sent On My Way', 'POST /api/jobs/:id/remind': 'Sent a job reminder', 'POST /api/jobs/:id/repeat': 'Made a job repeat', 'DELETE /api/jobs/:id/repeat': 'Stopped a job repeating',
  'POST /api/jobs/:id/work-order/send': 'Sent a work order', 'POST /api/jobs/:id/work-order/signature': 'Collected a work order signature', 'POST /api/jobs/:id/signature': 'Collected a job signature', 'POST /api/quotes/:id/signature': 'Collected a quote signature', 'POST /api/invoices/:id/signature': 'Collected an invoice signature', 'POST /api/change-orders/:id/signature': 'Collected a change order signature', 'POST /api/rentals/:id/signature': 'Collected a rental signature',
  'POST /api/change-orders/:id/send': 'Sent a change order', 'POST /api/jobs/:id/forms/:fid/photo': 'Added a photo to a job form', 'PUT /api/jobs/:id/forms/:fid': 'Filled in a job form', 'POST /api/clients/import': 'Imported clients', 'POST /api/clients/merge': 'Merged clients', 'POST /api/clients/:id/portal-email': 'Emailed a client portal link', 'POST /api/clients/:id/requests': 'Added a work request',
  'POST /api/services/import': 'Imported products and services', 'POST /api/services/describe': 'Wrote a description with AI', 'POST /api/ai/rewrite': 'Rewrote text with AI', 'POST /api/services/bulk-edit': 'Edited several products or services', 'POST /api/services/delete': 'Deleted several products or services', 'POST /api/messages/:id': 'Sent a text message',
  'POST /api/time/clock-in': 'Clocked in', 'POST /api/time/clock-out': 'Clocked out', 'POST /api/time/approve': 'Approved timesheets', 'POST /api/time-off/:id/decide': 'Answered a time-off request', 'POST /api/time-off/:id/cancel': 'Cancelled a time-off request', 'POST /api/dispatch/optimize': 'Put a route in the shortest order',
  'POST /api/campaigns/:id/send': 'Sent or scheduled an email campaign', 'POST /api/campaigns/write': 'Wrote an email campaign with AI', 'POST /api/campaigns/test': 'Sent a test campaign email', 'POST /api/automations/test': 'Sent a test automation', 'POST /api/automations/:id': 'Changed an automation', 'POST /api/marketing/plan/suggest': 'Asked for marketing plan ideas', 'POST /api/marketing/plan/:id/approve': 'Approved a marketing plan post', 'POST /api/marketing/plan/:id/delete': 'Deleted a marketing plan post',
  'POST /api/site-visits/:id/complete': 'Finished a site visit', 'POST /api/site-visits/:id/cancel': 'Cancelled a site visit', 'POST /api/users/invite': 'Invited a team member', 'POST /api/memberships/:id/cancel': 'Cancelled a membership', 'POST /api/designs/:id/quote': 'Turned a design into a quote', 'POST /api/designs/:id/email': 'Emailed a design', 'POST /api/designs/:id/text': 'Texted a design', 'POST /api/designs/:id/share': 'Shared a design',
  'POST /api/rentals/:id/send': 'Sent a rental quote', 'POST /api/rentals/:id/text': 'Texted a rental quote', 'POST /api/rentals/:id/invoice': 'Made an invoice from a rental', 'PUT /api/company': 'Saved company settings', 'POST /api/company/logo': 'Uploaded a logo', 'PUT /api/business-page': 'Saved the business page', 'PUT /api/roles': 'Saved roles and permissions', 'PUT /api/reviews/reply': 'Replied to a Google review', 'PUT /api/reviews/client/:id/reply': 'Replied to a client review',
  'POST /api/accounting/sync': 'Synced QuickBooks or Xero', 'POST /api/accounting/:kind/start': 'Started connecting QuickBooks or Xero', 'POST /api/connections/:kind/start': 'Started connecting an account', 'POST /api/integrations/stripe/connect': 'Started connecting Stripe', 'POST /api/account/billing/plan': 'Changed their plan', 'POST /api/account/billing/cancel': 'Cancelled or kept their plan', 'POST /api/account/billing/card': 'Updated their card', 'POST /api/account/billing/redeem': 'Used a discount code',
  'PUT /api/time/rules': 'Saved clock-out rules', 'PUT /api/time/rates': 'Saved pay rates', 'POST /api/users/:id/two-step/reset': 'Reset a team member’s two-step login', 'PUT /api/team/two-step': 'Changed two-step login for the team', 'POST /api/auth/two-step/confirm': 'Turned on two-step login', 'POST /api/auth/two-step/start': 'Started setting up two-step login', 'POST /api/auth/two-step/off': 'Turned off two-step login', 'POST /api/auth/two-step/backup-codes': 'Made new backup codes',
  'POST /api/auth/calendar-feed': 'Turned on calendar sync', 'DELETE /api/auth/calendar-feed': 'Turned off calendar sync', 'POST /api/auth/calendar-feed/share': 'Shared their calendar', 'DELETE /api/auth/calendar-feed/share': 'Stopped sharing their calendar', 'DELETE /api/company/logo': 'Removed the logo', 'POST /api/integrations/stripe/disconnect': 'Disconnected Stripe', 'POST /api/services/rename-category': 'Renamed a category', 'POST /api/expenses/subcontractors/tax-email': 'Asked a subcontractor for tax details',
  'POST /api/feedback': 'Sent feedback', 'POST /api/support': 'Asked support for help', 'POST /api/auth/profile': 'Saved their profile', 'POST /api/auth/password': 'Changed their password', 'POST /api/auth/hours': 'Saved their working hours', 'POST /api/rewards/invite': 'Invited a business (Refer & earn)', 'POST /api/marketplace/:id/request': 'Asked for a Marketplace app',
};
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : 'Something');
const an = (s) => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
const words = (r) => r.replace(/:\w+\/?/g, '').replace(/[/-]+/g, ' ').trim();
const where = (e) => (e.k === 'v' ? e.p : e.p.replace(/^\w+ (\/api(?=\/))?/, ''));
const memo = new Map();
function featureOf(e) {
  const w = where(e); if (!memo.has(w)) { const f = FEATURES.find((x) => x[2].test(w)); memo.set(w, f ? f[0] : 'other'); }
  return memo.get(w);
}
function labelOf(e) {
  if (e.k === 'l') return 'Logged in';
  if (e.k === 'v') { if (e.p === '/dispatch-map') return 'Opened the dispatch map'; return `Opened ${pageName(e.p)}`; }
  if (LABELS[e.p]) return LABELS[e.p];
  const [m, route] = e.p.split(' '); if (m === 'CSV') return `Exported a spreadsheet from ${words(route)}`;
  const r = route.replace(/^\/api\//, ''); if (m === 'GET') return `Downloaded a PDF from ${words(r.replace(/\/pdf$/, ''))}`;
  const one = ONE[r.replace(/\/:\w+$/, '')] || (/\/:\w+$/.test(r) ? '' : ONE[r]);
  if (one) return `${m === 'POST' ? 'Added' : m === 'DELETE' ? 'Deleted' : 'Edited'} ${an(one)}`;
  return `${cap(words(r))}: ${m === 'DELETE' ? 'removed' : m === 'PUT' ? 'saved' : 'used'}`;
}

// ---------- reading (Alpha → Reports) ----------
// A visit: what one person does without a break of 30 minutes or more. Time on a page: until the next thing they do in the same visit (the last page of a visit has no next thing, so it isn't timed).
const VISIT_GAP = 30 * 60e3;
const PAGE_NAMES = { '/business-overview': 'Home', '/services': 'Products & Services', '/requests': 'Team requests', '/team': 'Manage Team', '/settings': 'App Settings', '/profile': 'My profile', '/rewards': 'Refer & earn', '/notifications': 'Notifications Log', '/marketing/dashboard': 'Marketing', '/jobs/visit': 'Jobs › Visit', '/settings/accounting': 'Settings › QuickBooks & Xero', '/settings/emails': 'Settings › Message templates' };
const pageName = (p) => PAGE_NAMES[p] || p.slice(1).split('/').map((x) => cap(x.replace(/-/g, ' '))).join(' › ');
// q: { days, tz, a: account, u: login, f: feature, p: page }; names(accountId) -> { name, users: { id: { name, role } } } or null when it's gone
async function view(q, names) {
  await flush();
  const days = [1, 7, 30, 90, 365].includes(Number(q.days)) ? Number(q.days) : 30;
  let tz = 'America/New_York'; try { new Intl.DateTimeFormat('en-US', { timeZone: String(q.tz) }); if (q.tz) tz = String(q.tz); } catch (e) { /* unknown time zone */ }
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short' });
  const slots = new Map(); // working out the local day and hour is slow: once per quarter hour
  const local = (t) => {
    const s = Math.floor(t / 9e5); let r = slots.get(s);
    if (!r) { const p = Object.fromEntries(fmt.formatToParts(s * 9e5).map((x) => [x.type, x.value])); r = { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) }; slots.set(s, r); }
    return r;
  };
  const now = Date.now(); const today = local(now).day;
  const dayAt = (i) => new Date(Date.parse(today + 'T00:00:00Z') - i * 864e5).toISOString().slice(0, 10);
  const first = dayAt(days - 1); const before = dayAt(2 * days - 1); const byMonth = days > 92; const chart = new Map(); // before: the first day of the period before, for the comparison
  const slot = () => ({ views: 0, actions: 0, people: new Set() });
  if (days > 1) for (let i = days - 1; i >= 0; i--) { const d = byMonth ? dayAt(i).slice(0, 7) : dayAt(i); if (!chart.has(d)) chart.set(d, slot()); }
  else for (let h = 0; h < 24; h++) chart.set(String(h), slot());
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const sums = () => ({ people: new Set(), biz: new Set(), views: 0, actions: 0, logins: 0, phones: 0, visits: 0, time: 0 }); const cur = sums(); const prev = sums();
  const feats = {}; const pages = {}; const people = {}; const acts = {}; const visit = new Map(); const active = new Map(); let recent = []; let oldest = 0;
  const who = new Map(); const known = (a) => { if (!who.has(a)) who.set(a, names(a)); return who.get(a); };
  const all = files(); const from = monthOf(Date.parse(before + 'T00:00:00Z') - 864e5);
  for (const f of all) {
    const skip = f.slice(0, 7) < from; if (skip && oldest) continue;
    for await (const line of readline.createInterface({ input: fs.createReadStream(path.join(dir, f)), crlfDelay: Infinity })) {
      let e; try { e = JSON.parse(line); } catch (x) { continue; }
      if (!oldest) oldest = e.t;
      if (skip) break;
      if ((q.a && e.a !== q.a) || (q.u && e.u !== q.u)) continue;
      const at = local(e.t); if (at.day < before || !known(e.a)) continue;
      const isNow = at.day >= first; if (!isNow && e.t > now - days * 864e5) continue; // the period before stops at the same time of day, so the two are the same length
      const T = isNow ? cur : prev; const me = `${e.a}|${e.u}`; const key = e.k === 'l' ? '' : featureOf(e);
      const match = (!q.f || key === q.f) && (!q.p || (e.k === 'v' && e.p === q.p));
      // the visit this belongs to, and the time since the last thing they did in it
      let s = visit.get(me); if (!s || e.t - s.last >= VISIT_GAP || s.isNow !== isNow) { s = { last: e.t, isNow, page: '', timed: true, counted: false, match: false }; visit.set(me, s); }
      const gap = Math.max(0, e.t - s.last); s.last = Math.max(s.last, e.t);
      if (s.match) T.time += gap;
      if (isNow && s.page) { const g = pages[s.page]; g.time += gap; if (!s.timed) { g.timed++; s.timed = true; } }
      if (match && !s.counted) { s.counted = true; T.visits++; if (isNow) people[me] = people[me] || { a: e.a, u: e.u, uses: 0, visits: 0, days: new Set(), feats: {}, last: 0 }; if (isNow) people[me].visits++; }
      s.match = match;
      if (isNow && e.k === 'v') {
        const g = pages[e.p] = pages[e.p] || { views: 0, people: new Set(), biz: new Set(), time: 0, timed: 0, starts: 0, last: 0 };
        g.views++; g.people.add(me); g.biz.add(e.a); g.last = Math.max(g.last, e.t); if (!s.page) g.starts++; s.page = e.p; s.timed = false;
      }
      if (isNow && key) {
        const x = feats[key] = feats[key] || { views: 0, actions: 0, people: new Set(), biz: new Set(), last: 0 };
        x[e.k === 'v' ? 'views' : 'actions']++; x.people.add(me); x.biz.add(e.a); x.last = Math.max(x.last, e.t);
      }
      if (e.t > now - VISIT_GAP) { const l = active.get(me); if (!l || e.t >= l.t) active.set(me, e); }
      if (!match) continue;
      T.people.add(me); T.biz.add(e.a); if (e.d === 'm') T.phones++; T[e.k === 'l' ? 'logins' : e.k === 'v' ? 'views' : 'actions']++;
      if (!isNow) continue;
      const p = people[me]; p.days.add(at.day); p.last = Math.max(p.last, e.t);
      if (e.k !== 'l') {
        p.uses++; p.feats[key] = (p.feats[key] || 0) + 1; heat[at.wd][at.hour]++;
        const c = chart.get(days === 1 ? String(at.hour) : byMonth ? at.day.slice(0, 7) : at.day); if (c) { c[e.k === 'v' ? 'views' : 'actions']++; c.people.add(me); }
        if (e.k === 'a') { const l = labelOf(e); const x = acts[l] = acts[l] || { n: 0, people: new Set(), last: 0, feature: NAMES[key] }; x.n++; x.people.add(me); x.last = Math.max(x.last, e.t); }
      }
      recent.push(e); if (recent.length > 2000) recent = recent.sort((x, y) => x.t - y.t).slice(-200);
    }
  }
  const person = (a, u) => { const t = known(a); const x = t && t.users[u]; return { a, u, business: t ? t.name : '', name: x ? x.name : 'Removed login', role: x ? x.role : '' }; };
  const row = (e) => ({ ...person(e.a, e.u), t: e.t, what: labelOf(e), feature: e.k === 'l' ? '' : NAMES[featureOf(e)], phone: e.d === 'm' });
  const total = (T) => { const uses = T.views + T.actions + T.logins; return { people: T.people.size, businesses: T.biz.size, views: T.views, actions: T.actions, logins: T.logins, visits: T.visits, visitTime: T.visits ? Math.round(T.time / T.visits / 1000) : 0, phone: uses ? Math.round((T.phones / uses) * 100) : 0 }; };
  const newest = (x, y) => y.t - x.t;
  return {
    days, tz, totals: total(cur), before: oldest && local(oldest).day <= before ? total(prev) : null, // null: recording started later than that, so there's nothing fair to compare with
    since: oldest || null, chart: [...chart].map(([d, v]) => ({ d, views: v.views, actions: v.actions, people: v.people.size })), heat,
    pages: Object.entries(pages).map(([p, x]) => ({ p, name: pageName(p), views: x.views, people: x.people.size, businesses: x.biz.size, time: x.timed ? Math.round(x.time / x.timed / 1000) : null, starts: x.starts, last: x.last })).sort((x, y) => y.views - x.views),
    features: Object.entries(feats).map(([k, x]) => ({ k, name: NAMES[k], views: x.views, actions: x.actions, people: x.people.size, businesses: x.biz.size, last: x.last })).sort((x, y) => y.views + y.actions - x.views - x.actions),
    unused: FEATURES.filter(([k]) => !feats[k]).map(([, n]) => n),
    actions: Object.entries(acts).map(([label, x]) => ({ label, feature: x.feature, n: x.n, people: x.people.size, last: x.last })).sort((x, y) => y.n - x.n).slice(0, 200),
    people: Object.values(people).sort((x, y) => y.uses - x.uses).slice(0, 200).map((p) => ({ ...person(p.a, p.u), uses: p.uses, visits: p.visits, days: p.days.size, last: p.last, top: Object.entries(p.feats).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => NAMES[k]) })),
    recent: recent.sort(newest).slice(0, 200).map(row), active: [...active.values()].sort(newest).map(row),
  };
}

module.exports = { init, track, login, fromApp, forget, view, flush, featureOf, labelOf, pageName };
