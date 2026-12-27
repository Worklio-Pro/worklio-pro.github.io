// The Board (lib/forum.js, shown on ideas.<domain> by lib/ideas.js): owners and admins of every business post issues and feature requests, and like, comment and reply.
// It isn't a support queue: it shows what to improve. Managed in Alpha → Help Center → Forum (status, pin, lock, team replies, delete).
// Posts live in platform.json (P().forum.posts); settings in P().settings.forum.
// Everyone in the forum sees a short name (Ann A.) and the business name; Alpha sees the full name, email and account.
const crypto = require('crypto');
const tenancy = require('./tenancy');

const P = () => tenancy.platform();
const save = () => tenancy.savePlatform();
const newId = () => crypto.randomBytes(6).toString('hex');
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };

const KINDS = { idea: 'Feature request', issue: 'Issue' };
// the part of the app a post is about (shown as Boards); posts from before categories count as Other
const CATEGORIES = { automations: 'Automations', booking: 'Booking & Requests', 'business-page': 'Business Page & QR Code', calendar: 'Calendar & Scheduling', clients: 'Clients', 'client-portal': 'Client Portal',
  expenses: 'Expenses', integrations: 'Integrations', invoices: 'Invoices', jobs: 'Jobs', marketing: 'Marketing', mobile: 'Mobile App', notifications: 'Notifications', payments: 'Payments', quotes: 'Quotes',
  reports: 'Reports', reviews: 'Reviews', team: 'Team & Permissions', other: 'Other' };
const catOf = (p) => (CATEGORIES[p.category] ? p.category : 'other');
const STATUSES = { open: 'New', review: 'Under review', planned: 'Planned', progress: 'In progress', beta: 'Beta', done: 'Done', declined: 'Not planned' };
const DEFAULTS = { on: true, emailNew: true, emailReplies: true };
const settings = () => ({ ...DEFAULTS, ...(P().settings.forum || {}) });
const posts = () => { const p = P(); p.forum = p.forum || { posts: [] }; return p.forum.posts; };
const find = (id) => posts().find((x) => x.id === id) || fail('That post was deleted', 404);
const findComment = (post, cid) => post.comments.find((c) => c.id === cid) || fail('That comment was deleted', 404);

// set by server.js: email someone, and look up a business login (null when it's gone or no longer an owner/admin)
let hooks = { send: async () => {}, user: () => null, notifyTo: () => '' };
const init = (h) => { hooks = { ...hooks, ...h }; };

// actor: a business login { t: account slug, u: user id, name, email, role, company } or the team { team: true, adminId, name }
const key = (a) => (a.team ? 'team' : `${a.t}|${a.u}`);
const shortName = (name) => { const [first, ...rest] = String(name || '').trim().split(/\s+/); const last = rest.pop(); return last ? `${first} ${last[0].toUpperCase()}.` : first || 'Someone'; };
const authorOf = (a) => (a.team ? { team: true, adminId: a.adminId, name: a.name } : { t: a.t, u: a.u, name: clip(a.name, 80), email: a.email, role: a.role, company: clip(a.company, 120) });
const productName = () => P().settings.productName || 'Worklio Pro';
// what other businesses see
const pubAuthor = (x) => (x.team ? { name: `${productName()} team`, team: true } : { name: shortName(x.name), company: x.company });

// rate limits, per login: 10 posts and 60 comments an hour
const hits = new Map();
function limit(a, kind, max) {
  const k = `${kind}|${key(a)}`; const now = Date.now(); const h = (hits.get(k) || []).filter((x) => now - x < 3600e3);
  if (h.length >= max) fail(kind === 'post' ? 'You’ve posted a lot in the last hour. Try again a little later.' : 'You’ve commented a lot in the last hour. Try again a little later.', 429);
  h.push(now); hits.set(k, h);
}
const mine = (x, a) => !a.team && !x.team && x.t === a.t && x.u === a.u;
const comments = (post) => post.comments.filter((c) => !c.deleted);

function summary(p, a) {
  return { id: p.id, at: p.at, kind: p.kind, category: catOf(p), title: p.title, excerpt: p.body.slice(0, 220), status: p.status, pinned: !!p.pinned, locked: !!p.locked,
    author: pubAuthor(p.author), mine: mine(p.author, a), likes: p.likes.length, liked: p.likes.includes(key(a)), comments: comments(p).length, lastAt: p.lastAt || p.at };
}
function detail(p, a) {
  return { ...summary(p, a), body: p.body, editedAt: p.editedAt || null, statusAt: p.statusAt || null,
    comments: p.comments.map((c) => ({ id: c.id, at: c.at, parentId: c.parentId || null, deleted: !!c.deleted, body: c.deleted ? '' : c.body, author: c.deleted ? null : pubAuthor(c.author),
      mine: !c.deleted && mine(c.author, a), likes: c.likes.length, liked: c.likes.includes(key(a)), editedAt: c.editedAt || null })) };
}
const meta = () => ({ kinds: KINDS, statuses: STATUSES, categories: CATEGORIES });
const isOn = () => settings().on;
const closed = () => fail('The Board is closed right now', 404);

/* ===== the business app (owners and admins) ===== */
function list(a) {
  if (!isOn()) closed();
  return { ...meta(), posts: posts().map((p) => summary(p, a)) };
}
function get(id, a) { if (!isOn()) closed(); return { ...meta(), post: detail(find(id), a) }; }
function cleanPost(b) {
  const kind = KINDS[b.kind] ? b.kind : fail('Choose Feature request or Issue');
  const category = CATEGORIES[b.category] ? b.category : fail('Choose a board');
  const title = clip(b.title, 140); if (title.length < 4) fail('Give your post a short title');
  const body = clip(b.body, 6000); if (body.length < 10) fail('Add a few words about it');
  return { kind, category, title, body };
}
function create(a, b) {
  if (!isOn()) closed();
  const c = cleanPost(b || {}); limit(a, 'post', 10);
  const now = new Date().toISOString();
  const p = { id: newId(), at: now, ...c, status: 'open', author: authorOf(a), likes: [key(a)], comments: [], lastAt: now }; // you like your own post to start
  posts().unshift(p); save();
  const s = settings(); const to = hooks.notifyTo();
  if (s.emailNew && to) hooks.send('forumPost', to, { name: a.name, business: a.company, kind: KINDS[p.kind], title: p.title, message: p.body, link: `${tenancy.platformUrl()}/alpha#forum` }).catch(() => {});
  return { post: detail(p, a) };
}
function edit(a, id, b) {
  const p = find(id); if (!mine(p.author, a)) fail('You can only edit your own posts', 403); if (p.locked) fail('This post is locked', 403);
  Object.assign(p, cleanPost({ kind: p.kind, category: catOf(p), title: p.title, body: p.body, ...b }), { editedAt: new Date().toISOString() }); save();
  return { post: detail(p, a) };
}
function remove(a, id) {
  const p = find(id); if (!mine(p.author, a)) fail('You can only delete your own posts', 403);
  P().forum.posts = posts().filter((x) => x !== p); save(); return { ok: true };
}
function like(a, id) {
  if (!isOn()) closed();
  const p = find(id); const k = key(a); p.likes = p.likes.includes(k) ? p.likes.filter((x) => x !== k) : [...p.likes, k]; save();
  return { likes: p.likes.length, liked: p.likes.includes(k) };
}
function likeComment(a, id, cid) {
  if (!isOn()) closed();
  const c = findComment(find(id), cid); if (c.deleted) fail('That comment was deleted', 404);
  const k = key(a); c.likes = c.likes.includes(k) ? c.likes.filter((x) => x !== k) : [...c.likes, k]; save();
  return { likes: c.likes.length, liked: c.likes.includes(k) };
}
// a comment, or a reply to one (replies stay one level deep: a reply to a reply joins the same thread)
function comment(a, id, b) {
  if (!a.team && !isOn()) closed();
  const p = find(id); if (p.locked && !a.team) fail('This post is locked, so it can’t get new comments', 403);
  const body = clip((b || {}).body, 4000); if (!body) fail('Write a comment first');
  let parentId = null;
  if (b.parentId) { const parent = findComment(p, b.parentId); parentId = parent.parentId || parent.id; }
  if (!a.team) limit(a, 'comment', 60);
  const now = new Date().toISOString();
  const c = { id: newId(), at: now, parentId, body, author: authorOf(a), likes: [] };
  p.comments.push(c); p.lastAt = now; save();
  // let the post's author know, and whoever wrote the comment being replied to
  const told = new Set([key(a)]);
  const tell = (who, why) => { if (who.team || told.has(key(who))) return; told.add(key(who)); notify(who, p, why, a, body); };
  if (parentId) tell(findComment(p, parentId).author, 'replied to your comment on');
  tell(p.author, a.team ? 'replied to' : 'commented on');
  return a.team ? { post: adminView(p) } : { post: detail(p, a) };
}
function removeComment(a, id, cid) {
  const p = find(id); const c = findComment(p, cid);
  if (!a.team && !mine(c.author, a)) fail('You can only delete your own comments', 403);
  // a comment with replies leaves a “deleted” line so the replies still make sense
  if (!c.parentId && p.comments.some((x) => x.parentId === c.id && !x.deleted)) Object.assign(c, { deleted: true, body: '', likes: [] });
  else p.comments = p.comments.filter((x) => x !== c && !(x.parentId === c.id));
  save();
  return a.team ? { post: adminView(p) } : { post: detail(p, a) };
}

// emails to a business login about activity on their post or comment (Alpha → Help Center → Forum → Forum settings can turn them off)
const sentRecently = new Map(); // post|login -> time: one email per post per 10 minutes
function notify(who, p, why, from, text) {
  if (!settings().emailReplies) return;
  const k = `${p.id}|${key(who)}`; if (Date.now() - (sentRecently.get(k) || 0) < 600e3) return;
  const u = hooks.user(who.t, who.u); if (!u || !u.email) return; // gone, or no longer an owner or admin
  const t = P().tenants.find((x) => x.slug === who.t); if (!t) return;
  sentRecently.set(k, Date.now());
  const fromName = from.team ? `The ${productName()} team` : `${shortName(from.name)} from ${from.company}`;
  hooks.send('forumActivity', u.email, { name: u.name, title: p.title, what: `${fromName} ${why} your post`, message: text, link: `${tenancy.ideasUrl()}/feedback/${catOf(p)}` }).catch(() => {});
}

/* ===== Alpha ===== */
const fullAuthor = (x) => (x.team ? { team: true, name: x.name } : { name: x.name, email: x.email, role: x.role, company: x.company, account: (() => { const t = P().tenants.find((y) => y.slug === x.t); return t ? tenancy.tenantUrl(t) : ''; })() });
function adminView(p) {
  return { id: p.id, at: p.at, kind: p.kind, category: catOf(p), title: p.title, body: p.body, status: p.status, statusAt: p.statusAt || null, pinned: !!p.pinned, locked: !!p.locked, editedAt: p.editedAt || null, lastAt: p.lastAt || p.at,
    author: fullAuthor(p.author), likes: p.likes.length, comments: p.comments.map((c) => ({ id: c.id, at: c.at, parentId: c.parentId || null, deleted: !!c.deleted, body: c.body, author: c.deleted ? null : fullAuthor(c.author), likes: c.likes.length })) };
}
const adminList = () => ({ ...meta(), settings: settings(), posts: posts().map(adminView) });
const newCount = () => posts().filter((p) => p.status === 'open').length;
// status, pin, lock, type, category; a status change can carry a note, posted as a team reply
function adminUpdate(id, b, admin) {
  const p = find(id); b = b || {};
  if (b.kind !== undefined) p.kind = KINDS[b.kind] ? b.kind : fail('Unknown type');
  if (b.category !== undefined) p.category = CATEGORIES[b.category] ? b.category : fail('Unknown board');
  if (b.pinned !== undefined) p.pinned = !!b.pinned;
  if (b.locked !== undefined) p.locked = !!b.locked;
  let changed = false;
  if (b.status !== undefined && b.status !== p.status) { if (!STATUSES[b.status]) fail('Unknown status'); p.status = b.status; p.statusAt = new Date().toISOString(); changed = true; }
  save();
  const note = clip(b.note, 4000); const team = { team: true, adminId: admin.id, name: admin.name };
  if (note) return comment(team, p.id, { body: changed ? `Status: ${STATUSES[p.status]}\n\n${note}` : note });
  if (changed && p.status !== 'review') notify(p.author, p, `marked “${STATUSES[p.status]}”:`, team, `Status: ${STATUSES[p.status]}`);
  return { post: adminView(p) };
}
// a post by the team itself (Alpha → Board → New post), e.g. a roadmap item: it starts at the status chosen, with no likes
function adminCreate(b, admin) {
  b = b || {}; const c = cleanPost(b);
  const status = b.status === undefined ? 'planned' : STATUSES[b.status] ? b.status : fail('Unknown status');
  const now = new Date().toISOString();
  const p = { id: newId(), at: now, ...c, status, statusAt: now, author: authorOf({ team: true, adminId: admin.id, name: admin.name }), likes: [], comments: [], lastAt: now, pinned: !!b.pinned };
  posts().unshift(p); save();
  return { post: adminView(p) };
}
function adminRemove(id) { find(id); P().forum.posts = posts().filter((x) => x.id !== id); save(); return adminList(); }
function saveSettings(b) {
  const s = settings(); b = b || {};
  P().settings.forum = { on: b.on !== undefined ? !!b.on : s.on, emailNew: b.emailNew !== undefined ? !!b.emailNew : s.emailNew, emailReplies: b.emailReplies !== undefined ? !!b.emailReplies : s.emailReplies };
  save(); return adminList();
}

/* ===== ideas.<domain> (lib/ideas.js): anyone can see feature requests: the title, the post (the Feedback list shows two lines and opens the rest on a click), status and counts (no names or businesses; issues stay in the Board) ===== */
// a: the logged-in business login on ideas.<domain>, if any, for which posts it liked
const publicIdeas = (a) => (isOn() ? posts().filter((p) => p.kind === 'idea')
  .map((p) => ({ id: p.id, at: p.at, category: catOf(p), title: p.title, body: p.body, status: p.status, statusAt: p.statusAt || p.at, statusLabel: STATUSES[p.status] || STATUSES.open, likes: p.likes.length, liked: !!a && p.likes.includes(key(a)), comments: comments(p).length })) : []);

// once (flag in platform.json): the team's roadmap from the competitor review (Nov 2026) goes on the Board as team posts. A title the Board
// already has (a business may have asked first) is skipped, so their post keeps its likes; change or delete any of these in Alpha → Board
const ROADMAP_2611 = [
  ['done', 'jobs', 'On My Way texts', 'Tap On My Way on a job and pick about how long until you arrive. The client gets a text (or an email) with the arrival time, and the job shows On the way for the day.'],
  ['beta', 'integrations', 'QuickBooks & Xero sync', 'Connect QuickBooks Online or Xero in Settings and your clients, invoices, payments and expenses are sent to your books automatically, from a start date you choose.'],
  ['done', 'reports', 'Job profit report', 'Financial Reports → Job profit: what each job was invoiced against the expenses logged to it, with Profit & loss and Unpaid invoices by age.'],
  ['beta', 'team', 'Time tracking & timesheets', 'Clock in and out of jobs (or the day) from the phone, with timesheets for managers to approve and export for payroll. Hours times each person’s rate adds labor to Job profit.'],
  ['planned', 'notifications', 'Two-way texting inbox', 'Clients’ replies to your texts land in one inbox, threaded per client, so the team can answer from the app.'],
  ['beta', 'jobs', 'Recurring jobs', 'Repeat a job weekly, every 2 weeks, monthly or on a custom schedule (lawn care, cleaning, pool service), with each visit on the calendar.'],
  ['beta', 'payments', 'Service plans & memberships', 'Sell maintenance plans that bill automatically and schedule their visits, e.g. two HVAC tune-ups a year.'],
  ['beta', 'calendar', 'Dispatch map & route optimization', 'See today’s jobs and team on a map, drag to assign, and put each person’s visits in the shortest driving order.'],
  ['planned', 'payments', 'Customer financing', 'Let clients pay for bigger jobs over time, right from the quote, while you get paid in full.'],
  ['planned', 'quotes', 'Good / Better / Best quote options', 'Offer packaged options side by side on a quote and let the client pick one when they approve.'],
  ['planned', 'jobs', 'Job checklists & custom forms', 'Checklists and forms (inspections, safety, photos required) attached to jobs and filled in on site.'],
  ['planned', 'invoices', 'Batch invoicing & late fees', 'Invoice all completed jobs at once, and add a late fee automatically when an invoice is overdue.'],
  ['planned', 'payments', 'Tap to Pay on phone', 'Take a card payment by tapping it on your phone, with no card reader.'],
  ['planned', 'marketing', 'Email marketing campaigns', 'Send seasonal promotions and newsletters to your client list, with simple templates and results.'],
  ['planned', 'notifications', 'Missed-call text-back', 'When you miss a call, the caller gets a text right away with a link to book or request work.'],
  ['planned', 'booking', 'Booking widget for your website', 'Put your online booking form on your own website with a snippet of code.'],
  ['review', 'other', 'Inventory & purchase orders', 'Track parts and materials (in the shop and on each truck) and order more with purchase orders.'],
  ['review', 'clients', 'Equipment history per property', 'Record the equipment at each property (make, model, serial, install date) with its service history.'],
  ['review', 'team', 'Commissions for team members', 'Pay team members a commission on jobs they sell or complete, with a report for payroll.'],
  ['review', 'integrations', 'Zapier & public API', 'Connect Worklio Pro to thousands of other apps through Zapier, and to your own tools with an API.'],
  ['planned', 'other', 'Multiple locations', 'Run several branches in one account, each with its own team, schedule and reports.'],
];
function seedRoadmap() {
  const p = P(); if (p.roadmap2611) return;
  const have = new Set(posts().map((x) => String(x.title || '').trim().toLowerCase()));
  const team = { team: true, adminId: null, name: `${productName()} team` }; const now = Date.now();
  // oldest first, so the list reads in this order (newest on top)
  ROADMAP_2611.slice().reverse().forEach(([status, category, title, body], i) => {
    if (have.has(title.toLowerCase())) return;
    const at = new Date(now - (ROADMAP_2611.length - i) * 1000).toISOString();
    posts().unshift({ id: newId(), at, ...cleanPost({ kind: 'idea', category, title, body }), status, statusAt: at, author: authorOf(team), likes: [], comments: [], lastAt: at, pinned: false });
  });
  p.roadmap2611 = true; save();
}
// once (flag in platform.json): what shipped in Beta on Nov 6, 2026 moves to Beta on the Roadmap. The team's own posts get a line on how to
// use it; a business's post with the same title keeps its words, and its author is emailed about the new status. Change any of them in Alpha → Board
const SHIPPED_2611 = [
  ['Time tracking & timesheets', 'Now in Beta: clock in and out on a job’s page or on the new Timesheets page. Managers see everyone’s week with overtime, fix and approve entries and export CSV for payroll; with pay rates set, hours on a job show as labor in Financial Reports → Job profit.'],
  ['Recurring jobs', 'Now in Beta: set Repeats on a job (daily, weekly on chosen days, or monthly on a date or weekday such as the 2nd Tuesday), with an end after N visits or on a date. Each visit is its own job, scheduled ahead, and changes can go to one visit or all the following ones.'],
  ['Service plans & memberships', 'Now in Beta: set up plans on the new Service Plans page (price billed monthly, quarterly or yearly, visits included, member discount) and put clients on them. Invoices are made and emailed each period and the visits are scheduled as a repeating job.'],
  ['Dispatch map & route optimization', 'Now in Beta: Calendar → Map shows a day’s visits in each team member’s color with their route. Drag a visit onto someone to assign it, use Best order for the shortest driving order with new times, and Directions to open the route in Google Maps.'],
  ['QuickBooks & Xero sync', null],
];
// once (flag in platform.json): checklists & forms shipped in Beta on Nov 8, 2026, the same way
const SHIPPED_2611_08 = [
  ['Job checklists & custom forms', 'Now in Beta: make checklists in gear → Checklists & Forms (checkboxes, Pass / Fail / N/A, answers, numbers, dates, choices and photos) and add them to jobs, or to every new job. The team fills them in on the job page; one can be required before the job is marked complete, and finished ones can be shared in the client portal.'],
];
const SHIPPED_2611_08B = [
  ['Good / Better / Best quote options', 'Now in Beta: on a quote, click Offer options (Good / Better / Best) and give each option its own line items; mark one Recommended. The client sees the options side by side and approves one, and only that option goes on the job and invoice.'],
];
// once: the booking widget for the business's website shipped on Nov 8, 2026 (marked Done, as a post with the same title is)
const SHIPPED_2611_08L = [
  ['booking', 'Booking widget for your website', 'Done: gear → Online Booking makes the code for your website. Put the booking form right in your page, or a Book button (where you paste it, or in the corner) that opens it in a popup, in your own button text and color. Requests from it say which website they came from.'],
];
// once: batch invoicing and late fees shipped in Beta on Nov 8, 2026, the same way
const SHIPPED_2611_08I = [
  ['Batch invoicing & late fees', 'Now in Beta: Invoices → Invoice completed jobs turns every finished job without an invoice into invoices in one go, one per job or one per client, emailed right away or kept as drafts. Turn on late fees in App Settings → Late fees: a flat fee or a percentage of the balance, added automatically when an invoice is still unpaid after its due date (once, or every 30 days), never taxed, with an email to the client.'],
];
// once: Every job markets itself shipped in Beta on Nov 8, 2026. Nobody asked for it on the Board, so it goes on as the team's post
// (if a post with the same title is there by then, that one moves to Beta instead, as above)
const SHIPPED_2611_08C = ['marketing', 'Every job markets itself', 'Now in Beta: when a job is completed and has photos, its before and after photos become a ready-to-post social post with a caption written by AI. Check it in Marketing → Ready to post and post it to your connected accounts in one tap. Each post links to your booking page so you can see the requests it brings in.'];
const SHIPPED_2611_08E = ['quotes', 'Snap to quote', 'Now in Beta: on a quote, tap Snap to quote (Draft from photos on a computer), take a few photos and say what the client needs. AI drafts the line items from your price list, with Good / Better / Best options when the job has choices, for you to check and send. On the Unlimited plan.'];
function addShipped(flag, [category, title, body]) {
  const p = P(); if (p[flag]) return;
  if (posts().some((x) => x.kind === 'idea' && String(x.title || '').trim().toLowerCase() === title.toLowerCase())) { p[flag] = true; save(); shipToBeta(flag + 'Beta', [[title, body]]); return; }
  const team = { team: true, adminId: null, name: `${productName()} team` }; const at = new Date().toISOString();
  posts().unshift({ id: newId(), at, ...cleanPost({ kind: 'idea', category, title, body }), status: 'beta', statusAt: at, author: authorOf(team), likes: [], comments: [], lastAt: at, pinned: false });
  p[flag] = true; save();
}
// once: improvements shipped on Nov 8, 2026, added as the team's posts in Done (a post with the same title is marked Done instead)
const SHIPPED_2611_08D = [
  ['marketing', 'Social accounts stay connected', 'Done: connected social accounts are renewed in the background, so they stay signed in even when you don’t post for a while. If a network signs you out anyway, Account Connections and Marketing show Needs reconnecting with a Reconnect button, and the account owner gets an email.'],
  ['notifications', 'A heads-up before texts run out', 'Done: the account owner gets an email when 80% of the month’s texts are used, and owners and admins see a note at the top of the app with how many are left.'],
  ['mobile', 'PDFs in the app and pull to refresh on phones', 'Done: PDFs open inside the app with a Back button, and in the app on your Home Screen you can pull down at the top of a page to refresh it.'],
];
function addDone(flag, list) {
  const p = P(); if (p[flag]) return;
  const team = { team: true, adminId: null, name: `${productName()} team` }; const at = new Date().toISOString();
  for (const [category, title, body] of list) {
    const same = posts().filter((x) => x.kind === 'idea' && String(x.title || '').trim().toLowerCase() === title.toLowerCase());
    if (same.length) {
      for (const x of same) {
        if (x.status === 'done' || x.status === 'declined') continue;
        x.status = 'done'; x.statusAt = at;
        if (x.author && x.author.team) x.body = cleanPost({ kind: 'idea', category, title, body }).body; // the team's own Planned post: its text becomes the Done text
        if (x.author && !x.author.team) notify(x.author, x, `marked “${STATUSES.done}”:`, team, `Status: ${STATUSES.done}`);
      }
      continue;
    }
    posts().unshift({ id: newId(), at, ...cleanPost({ kind: 'idea', category, title, body }), status: 'done', statusAt: at, author: authorOf(team), likes: [], comments: [], lastAt: at, pinned: false });
  }
  p[flag] = true; save();
}
// once: what shipped on Nov 8–9, 2026 without a Roadmap post yet, added as the team's posts in Done (a post with the same title is marked Done instead)
const SHIPPED_2611_09 = [
  ['calendar', 'Calendar month view', 'Done: Calendar → Month sits next to Day, Week and Map, with every day’s jobs, tasks and events in time order, a colored dot for each team member, and who’s off.'],
  ['calendar', 'Sync with Google Calendar, Outlook or Apple Calendar', 'Done: Settings → Preferences → Get my calendar link adds your work to Google Calendar, Outlook or Apple Calendar. Each login gets its own private link, and changes in Worklio Pro show up there on their own.'],
  ['reports', 'More reports, with charts and CSV export', 'Done: Reports has over 20 reports in four groups (Money, Work, Clients, Expenses), each with totals, a chart, a breakdown, filters, sortable columns and Export CSV. Star the ones you use most.'],
  ['reports', 'Categories for products & services', 'Done: give products and services a category, like Low voltage or T-shirts. Quotes group items by category, expenses can count toward one, and Reports can show each category on its own.'],
  ['quotes', 'Saved discounts', 'Done: save the discounts you give often in App Settings → General → Saved discounts, then pick one with Add Discount on a quote, job or invoice. Its name shows to your client.'],
  ['quotes', 'Sub items on quotes and invoices', 'Done: a line’s ⋯ → Make sub item groups it under the main line above, on the quote, job, invoice, the client’s pages and the PDF. A sub item at $0 shows Included.'],
  ['quotes', 'Duplicate and insert line items', 'Done: a line’s ⋯ menu has Add line item below and Duplicate line item, and a line that isn’t in Products & services is offered for it after you save.'],
  ['payments', 'Tips on invoices', 'Done: turn on Let clients add a tip in Payments → Payment settings, and clients paying an invoice online can add 10%, 15%, 20% or their own amount.'],
  ['mobile', 'Easier to use on phones', 'Done: bigger buttons and boxes everywhere, Clock In and On My Way in the job’s ⋯ menu, Roles & Permissions one role at a time, and the Notifications Log and Clients list as easy-to-read rows.'],
];
// once: what shipped on Nov 9–11, 2026, added as the team's posts in Done (a post with the same title is marked Done instead)
const SHIPPED_2611_11 = [
  ['payments', 'Venmo, Cash App and PayPal payments', 'Done: add your Venmo username, $Cashtag or PayPal.me name in App Settings → Payments. Clients see a button for each next to Zelle, and Venmo, Cash App and PayPal open with the amount filled in.'],
  ['payments', 'Partial payments on invoices', 'Done: turn on Partial payments in an invoice’s Client payments box, and the client can choose how much to pay online now. The invoice shows Partly paid until the rest comes in.'],
  ['payments', 'Send receipts for paid invoices', 'Done: a paid invoice’s More menu has Send receipt as… → Email, with the invoice PDF attached and a message you can change first.'],
  ['payments', 'Turn bank payments (ACH) on or off per invoice', 'Done: Bank payments (ACH) has its own switch next to Card payments on each quote and invoice, and clients choose Pay with card or Pay from your bank before Stripe opens.'],
  ['quotes', 'See when a client requests changes to a quote', 'Done: the quote shows a Changes requested notice with the client’s message, the Quotes list labels it, and a phone alert lets you know. Send the quote again or click Mark as handled to clear it.'],
  ['reviews', 'Reorder review questions and preview the form', 'Done: drag your review questions into the order you want, and see the client’s review form update beside them as you edit.'],
];
// once: Multiple locations moves to Planned. Any idea post about it (the team's or a business's) that isn't already further
// along; a business's author is told. With no such post, the team's is added.
// once: Google sign-in (Nov 10, 2026), added after SHIPPED_2611_11 had already run on live
const SHIPPED_2611_11G = [
  ['other', 'Log in with Google', 'Done: Continue with Google is on every login page and the sign-up forms. It finds your business from your Google email, and a new trial needs no password.'],
];
// once: what shipped on Nov 12, 2026
const SHIPPED_2611_12 = [
  ['other', 'Two-step login', 'Done: turn it on in My profile → Two-step login, and each login asks for a code from an authenticator app after your password. Owners and admins can require it for the whole team.'],
];
// once: the rest of Nov 11, 2026 (a list of its own: SHIPPED_2611_12 had already run on live when these were added)
const SHIPPED_2611_12B = [
  ['automations', 'Automations with several steps', 'Done: after the trigger, click Add a branch. Each branch (up to 10) has its own wait, send time, who gets it and message, such as email the client after 3 days and tell the team after 7.'],
  ['other', 'A Home page that shows my day', 'Done: Home starts with Today (jobs, tasks and who’s off) and Needs attention (past-due invoices, jobs to invoice or close out, unanswered quotes and more), each opening its list already filtered.'],
  ['other', 'Choose the columns on lists', 'Done: the filter button beside the search on Quotes, Jobs and Invoices picks which columns show, with extra ones like Title, Team, Deposit and Paid on.'],
];
// once: Nov 12, 2026 (after the 1 AM update)
// once: Nov 13, 2026 (languages; SHIPPED_2611_13 had already shipped)
const SHIPPED_2611_16 = [
  ['quotes', 'Send an estimate first', 'Done: turn on Estimate on a quote (or for every new quote in App Settings). The client can ask for changes and approve without signing or paying, and then it becomes the quote.'],
  ['booking', 'Clients book a site survey', 'Done: with Site survey on, approving the estimate lets the client pick a free time with you. You can also book one from the Calendar’s Site survey tab.'],
  ['calendar', 'Holiday hours', 'Done: add closed days and holiday hours under Business hours in Company Profile, or Add US holidays. They show on the calendar and in the client portal.'],
  ['invoices', 'PAID stamp on paid invoices', 'Done: an invoice paid in full shows a red PAID stamp in the app, on the pay page and on the PDF.'],
  ['jobs', 'Don’t invoice a job twice', 'Done: Create Invoice only bills what’s left on a job, and a completed job is locked until you reopen it.'],
  ['notifications', 'Preview the email reminder before it goes', 'Done: Email Reminder on a job opens the email as your client will see it, ready to change.'],
  ['clients', 'Fill in city and state from the ZIP code', 'Done: typing a US ZIP code fills in the city and state on addresses.'],
];
const SHIPPED_2611_15 = [
  ['team', 'See where my team is (GPS)', 'Done: turn on Team location in App Settings → General. Each person’s location is saved when they clock in, clock out or tap On My Way (never in between, and only if they say yes). Timesheets show how far it was from the job, and Calendar → Map shows everyone’s last spot today.'],
  ['integrations', 'Slack messages for new work and payments', 'Done: connect Slack in the App Marketplace and pick a channel. It gets a message when a request or booking comes in, a quote is approved or an invoice is paid.'],
  ['calendar', 'Calendar Team view, To schedule list and resizing', 'Done: a Team view with a column per person, a To schedule list of approved quotes and undated jobs to drag onto the calendar, and drag the bottom edge to change how long something takes.'],
  ['other', 'A separate logo for dark mode', 'Done: App Settings → Branding → Logo and colors has a box for light backgrounds and one for dark backgrounds.'],
  ['mobile', 'Easier Add to Home Screen', 'Done: the banner shows the steps for your phone, with Install on Android, and the steps stay in Preferences → App on your phone.'],
];
const SHIPPED_2611_13B = [
  ['client-portal', 'Quotes, invoices and client portal in Spanish', 'Done: choose Español in App Settings → General → Languages, then set each client’s Preferred language. Their emails, PDFs, quote and pay pages and client portal come out in Spanish, and the Spanish emails can be edited in Email Templates. Ask for another language with Request it on that card.'],
];
const SHIPPED_2611_13 = [
  ['payments', 'Take card payments with a QR code', 'Done: on an invoice, More → Show Pay QR Code. Your client scans it and pays on their own phone, no card reader needed, and the box shows Paid in full when the payment lands.'],
  ['other', 'Lists that show what needs my attention', 'Done: Quotes, Jobs, Invoices and Clients open on Needs action, with status tabs (count and amount) and the next step on each row, like Send reminder, Convert to job or Create invoice. Service Plans, Timesheets, Payments and Expenses got the same layout.'],
  ['other', 'All imports and exports in one place', 'Done: Settings → Import & Export has every import (clients, products & services) and export (clients, quotes, jobs, invoices, products & services, expenses and timesheets).'],
];
function multiLocationsPlanned() {
  const p = P(); if (p.roadmapMultiLocPlanned) return;
  const team = { team: true, adminId: null, name: `${productName()} team` }; const at = new Date().toISOString();
  const same = posts().filter((x) => x.kind === 'idea' && /^multi(ple)?[\s-]*locations?$/i.test(String(x.title || '').trim()));
  for (const x of same) {
    if (!['open', 'review'].includes(x.status)) continue;
    x.status = 'planned'; x.statusAt = at;
    if (x.author && !x.author.team) notify(x.author, x, `marked “${STATUSES.planned}”:`, team, `Status: ${STATUSES.planned}`);
  }
  if (!same.length) posts().unshift({ id: newId(), at, ...cleanPost({ kind: 'idea', category: 'other', title: 'Multiple locations', body: 'Run several branches in one account, each with its own team, schedule and reports.' }), status: 'planned', statusAt: at, author: authorOf(team), likes: [], comments: [], lastAt: at, pinned: false });
  p.roadmapMultiLocPlanned = true; save();
}
function roadmapShipped() {
  shipToBeta('roadmapShipped2611', SHIPPED_2611);
  shipToBeta('roadmapShipped261108', SHIPPED_2611_08);
  shipToBeta('roadmapShipped261108b', SHIPPED_2611_08B);
  addShipped('roadmapShipped261108c', SHIPPED_2611_08C);
  addShipped('roadmapShipped261108e', SHIPPED_2611_08E); // Snap to quote
  addDone('roadmapShipped261108d', SHIPPED_2611_08D);
  shipToBeta('roadmapShipped261108i', SHIPPED_2611_08I); // batch invoicing & late fees
  addDone('roadmapShipped261108l', SHIPPED_2611_08L); // the booking widget
  addDone('roadmapShipped261109', SHIPPED_2611_09);
  addDone('roadmapShipped261111', SHIPPED_2611_11);
  multiLocationsPlanned();
  addDone('roadmapShipped261111g', SHIPPED_2611_11G);
  addDone('roadmapShipped261112', SHIPPED_2611_12);
  addDone('roadmapShipped261112b', SHIPPED_2611_12B);
  addDone('roadmapShipped261113', SHIPPED_2611_13);
  addDone('roadmapShipped261113b', SHIPPED_2611_13B); // Spanish
  addDone('roadmapShipped261116', SHIPPED_2611_16); // estimates, site surveys, holiday hours, PAID stamp, invoice what's left, reminder preview, ZIP
  addDone('roadmapShipped261115', SHIPPED_2611_15); // team location (moves the Planned GPS post), Slack, calendar, logos, Add to Home Screen
  outOfBeta('roadmapOutOfBeta261113', OUT_OF_BETA_2611_13);
  outOfBeta('roadmapOutOfBeta261113b', ['Project photo gallery', 'Time-off requests', 'Online booking', 'Tax summary', 'Financial reports', 'Reports']);
  addPlanned('roadmapPlanned261114', PLANNED_2611_14); // team GPS
  addPlanned('roadmapPlanned261115', PLANNED_2611_15); // Account Connections into the App Marketplace
  addPlanned('roadmapPlanned261116', PLANNED_2611_16); // the marketing suite
  addDone('roadmapShipped261117', SHIPPED_2611_17); // after the Planned posts, so they move to Done: referral rewards, Marketing dashboard, AI marketing plan
  addDone('roadmapShipped261117b', SHIPPED_2611_17B); // address suggestions, Plan calendar, site surveys on the map
  addDone('roadmapShipped261120', SHIPPED_2611_20); // site visit pages, profit box, multi-day jobs, deposits, clock-out safety, phones
  addDone('roadmapShipped261125', SHIPPED_2611_25); // change orders, price records, How You Work, Desktop View, directions from a quote
  addDone('roadmapShipped261128', SHIPPED_2611_28); // custom domains set themselves up, collapsed menu labels
  addDone('roadmapShipped261130', SHIPPED_2611_30); // reviews on your website, phone Search, texts from your phone, photos in emails
  addDone('roadmapShipped261201', SHIPPED_2612_01); // Messages inbox, message templates with texts, swipe on phone lists
  addDone('roadmapShipped261203', SHIPPED_2612_03); // all-day calendar holds, tips with payment apps
  addDone('roadmapShipped261204', SHIPPED_2612_04); // separate visits on a job, site visit to job, maps app choice
  addPlanned('roadmapPlanned261206', PLANNED_2612_06); // AI front desk (website chat for each business)
  addDone('roadmapShipped261206', SHIPPED_2612_06); // visit days on a calendar, visit pages, phone new job, schedule later
  addDone('roadmapShipped261214', SHIPPED_2612_14); // calendar share link, overnight jobs, subcontractor hours and W-9s, help videos
  addDone('roadmapShipped261217', SHIPPED_2612_17); // icon-only phone bar, confirm email reminders and Resend
  addDone('roadmapShipped261217b', SHIPPED_2612_17B); // Email campaigns: moves the Planned posts (the marketing suite one and the original idea) to Done
  addDone('roadmapShipped261221', SHIPPED_2612_21); // How To videos on pages, more help videos, shorter photo lists in notes
  addDone('roadmapShipped261222', SHIPPED_2612_22); // Design Center and its settings
  addDone('roadmapShipped261227', SHIPPED_2612_27); // Design Center workspace, sharing, designs on jobs (client equipment and payment schedules are in Beta: syncBeta)
}
// once: shipped Dec 23–27, 2026
const SHIPPED_2612_27 = [
  ['quotes', 'Design Center: rooms, cabling and rack layouts', 'Done: the Design Center is a full-window workspace with rooms, layers and live pricing. Connect equipment to a rack in one click, and get a cable schedule, a rack layout with ports and a list of alarm zones.'],
  ['quotes', 'Share a design with your client', 'Done: Share on a design emails it, texts it or copies a link. The client looks around the plan without logging in or seeing prices, and you choose if they can comment, save, print or see the rack layout.'],
  ['jobs', 'Designs on jobs and invoices', 'Done: a job has a Designs box, so the crew can open the plan on site, and an invoice can show the client a link to it.'],
];
// once: shipped Dec 22, 2026
const SHIPPED_2612_22 = [
  ['quotes', 'Design Center: equipment on a blueprint or map', 'Done: place equipment on a floor plan, an aerial photo, a street map or a blank grid, see Wi-Fi, camera and sprinkler coverage, measure runs and areas, and create a draft quote from the design. In beta, on Advanced and Unlimited.'],
  ['quotes', 'Design Center settings', 'Done: Settings → Design Center Settings turns categories and equipment on or off, changes their names, colors and icons, and sets the defaults for new equipment and designs.'],
];
// once: shipped Dec 18–21, 2026
const SHIPPED_2612_21 = [
  ['other', 'How-to videos on each page', 'Done: pages with a help video show a How To tile the first few visits, then a small How to button beside the main button. Six more videos too: Snap to quote, clients, phone, a tour, the client portal and email or text.'],
  ['other', 'Shorter photo lists in notes', 'Done: a note shows its first 6 photos and a View more images link, and photos load as you scroll.'],
];
// once: Email campaigns switched on, Dec 17, 2026 (both Planned posts with these titles move to Done)
const SHIPPED_2612_17B = [
  ['marketing', 'Email campaigns', 'Done: Marketing → Email Campaigns sends an email to a group of your clients (say, everyone without a job in 6 months), from a ready-made campaign, your own words or an AI draft. Send now or schedule it, and see opens, clicks and the work booked and paid within 30 days. Every email has an unsubscribe link.'],
  ['marketing', 'Email marketing campaigns', 'Done: Marketing → Email Campaigns sends seasonal promotions, reminders and news to a group of your clients, from ready-made templates or an AI draft, with opens, clicks and bookings for each one.'],
];
// once: shipped Dec 15–17, 2026
const SHIPPED_2612_17 = [
  ['mobile', 'Bigger buttons in the phone menu', 'Done: the bottom bar on phones shows icons only, so each one has more room to tap.'],
  ['other', 'Resend the confirmation email', 'Done: a bar in the app resends your confirmation email, and a reminder with a fresh link goes out if you haven’t confirmed after a couple of days.'],
];
// once: shipped Dec 9–14, 2026
const SHIPPED_2612_14 = [
  ['calendar', 'Share your schedule with family', 'Done: Settings → Preferences → Share your schedule gives a partner or family member a link with only the date, time, title and address of your work.'],
  ['jobs', 'Jobs that run overnight', 'Done: an end time earlier than the start (10:00 PM – 6:00 AM) ends the next morning, on the calendar and in hours.'],
  ['reports', 'Subcontractor hours and 1099 W-9 requests', 'Done: log a subcontractor’s hours on a job as an expense, and email them for a W-9 so you can file their 1099.'],
  ['other', 'How-to videos in the Help Center', 'Done: 17 short narrated videos for quotes, invoices, payments, scheduling and marketing, with captions.'],
];
// once: shipped Dec 4–6, 2026
const SHIPPED_2612_06 = [
  ['jobs', 'A page for each visit on a job', 'Done: a job lists its visits with their status, and on a phone each visit opens its own page with Complete Visit, its own instructions and team.'],
  ['jobs', 'Schedule a job later', 'Done: save a job without a date. It shows as Unscheduled instead of Late.'],
  ['mobile', 'Create a job on your phone in one page', 'Done: New job on a phone is one page with the client, line items, a day-picking calendar and the team.'],
];
// once: planned on Dec 6, 2026
const PLANNED_2612_06 = [
  ['booking', 'AI front desk for your website', 'Planned: a chat on your website, booking page and client portal that answers questions from your own services, hours and service area, and takes requests while you’re on a job. It never quotes a price or touches your schedule unless you allow it, always offers “leave your details and we’ll call you back”, and hands the chat to you when someone asks for a person. Off until you turn it on.'],
];
// once: shipped Dec 3–4, 2026
const SHIPPED_2612_04 = [
  ['jobs', 'Jobs with visits on different days and times', 'Done: add visits to one job (say Monday 8–12 and Thursday 1–5), each at its own time. It stays one job with one price and one invoice.'],
  ['jobs', 'Go straight from a site visit to a job', 'Done: Create job on a site visit starts a job with the client, property, team and visit notes filled in, no quote needed.'],
  ['mobile', 'Directions in Apple Maps, Google Maps or Waze', 'Done: tapping an address lets you pick your maps app.'],
];
// once: shipped Dec 2–3, 2026
const SHIPPED_2612_03 = [
  ['calendar', 'All-day jobs and events', 'Done: mark a job, task or event All day and nothing else can be booked that day; Anytime still means no set time.'],
  ['payments', 'Tips with Zelle, Venmo, Cash App and PayPal', 'Done: clients can add a tip when they pay with an app, you can record a tip with any payment, and each invoice can turn tips off.'],
];
// once: shipped Dec 1, 2026
const SHIPPED_2612_01 = [
  ['notifications', 'Two-way texting inbox', 'Done: client replies to your texts land in Messages, one conversation per client, and you answer them from the app. You get a push and a count on the app icon when a client texts back.'],
  ['notifications', 'Text message templates', 'Done: gear → Message Templates holds the wording of every email and text clients get, laid out from request to after the work.'],
  ['mobile', 'Swipe on phone lists', 'Done: swipe a row left on Quotes, Jobs, Site visits, Invoices and Search to archive, delete or cancel it.'],
];
// once: shipped Nov 29–30, 2026
const SHIPPED_2611_30 = [
  ['marketing', 'Reviews on your website', 'Done: clients can say yes to showing their review, and you pick which ones go on your reviews page or your own website with one line of code.'],
  ['mobile', 'Search on your phone', 'Done: the bottom bar has Search, which opens on what’s waiting on clients, today’s work and recent payments, and finds any client, quote, job or invoice.'],
  ['quotes', 'Photos in quote and invoice emails', 'Done: tick photos from a quote’s or invoice’s notes to attach them to the email, on computers and phones.'],
  ['jobs', 'Cancel a site visit', 'Done: Cancel Visit on the visit’s page takes it off the calendar and can email the client.'],
  ['other', 'Edit and delete notes', 'Done: notes on quotes, jobs and invoices can be edited and deleted on computers too.'],
];
// once: shipped Nov 27–28, 2026
const SHIPPED_2611_28 = [
  ['other', 'Custom domains that set themselves up', 'Done: add your domain in gear → App Settings → Branding → Web address, add the one CNAME record shown, and it connects with its secure connection on its own. We email you when it works.'],
  ['other', 'Names on the collapsed menu', 'Done: hover an icon in the collapsed menu to see its name, and click any blank space in it to open it again.'],
];
// once: shipped on Nov 18–20, 2026
// once: shipped Nov 20–25, 2026
const SHIPPED_2611_25 = [
  ['jobs', 'Change orders', 'Done: add a change order to a job, have the client sign it, and it’s billed with the job.'],
  ['quotes', 'A record of every price', 'Done: the approved estimate, every version sent, a reason for price changes, price ranges, work orders and sign-off, each with a PDF.'],
  ['other', 'Choose how you work', 'Done: gear → How You Work turns the estimate, site visit, work order, change order and sign-off steps on or off.'],
  ['mobile', 'Desktop view on phones', 'Done: Settings menu → Desktop View opens the computer layout in a new window.'],
  ['quotes', 'Directions from a quote', 'Done: on phones, a quote ends with the client, the address and a button for driving directions.'],
];
const SHIPPED_2611_20 = [
  ['jobs', 'Site visit pages', 'Done: every site visit has its own page with notes, clock in and the final quote, and Jobs has a Site visits list.'],
  ['reports', 'Profit on quotes, jobs and invoices', 'Done: a Profit box on each quote, job and invoice, with an optional Your cost on products and services.'],
  ['jobs', 'Jobs that run several days', 'Done: a job’s Scheduled visit has Ends on and Skip weekends, and it shows on the calendar every day it runs.'],
  ['quotes', 'A deposit for each option', 'Done: Good / Better / Best options can each ask for their own deposit, and there’s a Products + % of labor deposit type.'],
  ['team', 'Forgotten clock-outs', 'Done: a Still clocked in? notification after the scheduled end, then an automatic clock-out flagged for review.'],
  ['mobile', 'A more app-like phone layout', 'Done: floating top and bottom bars, search in the top bar, and big Clock In / Clock Out buttons.'],
];
// once: shipped later on Nov 17, 2026
const SHIPPED_2611_17B = [
  ['clients', 'Address suggestions while typing', 'Done: start typing a street in a client’s, property’s or billing address and matching addresses show under the box, nearest your business first. Pick one and the city, state, ZIP and country are filled in.'],
  ['marketing', 'Marketing plan calendar', 'Done: Marketing → Plan has Week and Month views, a filter, and drag-and-drop to move a post to another day.'],
  ['calendar', 'Site surveys on the dispatch map', 'Done: site surveys with an address show on Calendar → Map, numbered in the surveyor’s route, and can be dragged to someone else.'],
];
// once: shipped on Nov 16–17, 2026 (the Planned marketing suite posts with these titles move to Done)
const SHIPPED_2611_17 = [
  ['marketing', 'Client referral rewards', 'Done: turn on Referral rewards in App Settings → General. When a friend a client referred pays their first invoice, the client gets a credit on their next invoice, a dollar amount or a percentage you choose. You can give the friend a welcome offer too, and see your top referrers.'],
  ['marketing', 'Marketing dashboard & results', 'Done: Marketing opens a dashboard with every marketing tool in one place, and Performance shows where your new clients came from, what they paid, visits from your posts and your top referrers.'],
  ['marketing', 'AI marketing plan', 'Done: every Monday, Marketing → Plan suggests 3 to 5 posts for your business and season, each with a picture in your brand color. Change one if you like, approve it and it posts itself. Emails will join the plan with Email campaigns.'],
];
// once: planned on Nov 16, 2026: the marketing suite
const PLANNED_2611_16 = [
  ['marketing', 'Email campaigns', 'Planned: send an email to a group of your clients (say, everyone without a job in 6 months), written for you by AI and checked by you before it goes. Send now or schedule it, and see opens, clicks and the jobs that came from it. Every email has an unsubscribe link.'],
  ['marketing', 'Client referral rewards', 'Planned: each client gets a link to share. When someone they refer books, the client who referred them gets a credit on their next invoice, a dollar amount or a percentage you choose. See your top referrers.'],
  ['marketing', 'Marketing dashboard & results', 'Planned: one page showing where your leads come from (Google, Facebook, Instagram, referrals, flyers), your review stats, how your campaigns did, and a short list of what to do next.'],
  ['marketing', 'AI marketing plan', 'Planned: a weekly calendar of suggested posts and emails for your business and season. Review each one, change it if you like, and approve it in one tap.'],
  ['marketing', 'Website builder', 'Planned: a full website for your business, built for you from your services and service area, that you edit section by section. Your colors, request form and reviews, with SEO built in.'],
];
// once: planned on Nov 15, 2026
const PLANNED_2611_15 = [
  ['integrations', 'Manage every connection from the App Marketplace', 'Planned: connect, manage and disconnect every app and social account in one place, the App Marketplace, in place of a separate Account Connections page. Each app’s Manage window has everything it needs: Google reviews, posts and the Book button, changing the Facebook Page, Google location, LinkedIn page or Pinterest board, Reconnect when a network signs you out, and the Bluesky and X sign-in forms. Old Account Connections links and emails open the right app in the App Marketplace.'],
];
// once: planned on Nov 14, 2026, added as the team's posts in Planned (a post with the same title that's New or Under review moves to Planned instead)
const PLANNED_2611_14 = [
  ['team', 'See where my team is (GPS)', 'Planned: the app records where each person is when they clock in, clock out or tap On My Way, and the timesheet shows how far that was from the job. The Dispatch map shows everyone’s last known spot. Only while on the clock, with each person’s permission, and the owner can turn it off.'],
];
function addPlanned(flag, list) {
  const p = P(); if (p[flag]) return;
  const team = { team: true, adminId: null, name: `${productName()} team` }; const at = new Date().toISOString();
  for (const [category, title, body] of list) {
    const same = posts().filter((x) => x.kind === 'idea' && String(x.title || '').trim().toLowerCase() === title.toLowerCase());
    if (same.length) {
      for (const x of same) {
        if (!['open', 'review'].includes(x.status)) continue;
        x.status = 'planned'; x.statusAt = at;
        if (x.author && !x.author.team) notify(x.author, x, `marked “${STATUSES.planned}”:`, team, `Status: ${STATUSES.planned}`);
      }
      continue;
    }
    posts().unshift({ id: newId(), at, ...cleanPost({ kind: 'idea', category, title, body }), status: 'planned', statusAt: at, author: authorOf(team), likes: [], comments: [], lastAt: at, pinned: false });
  }
  p[flag] = true; save();
}
// Beta → Done on the Roadmap: the team's "Now in Beta: …" text becomes "Done: …", and people who posted the idea hear about it
const OUT_OF_BETA_2611_13 = ['Snap to quote', 'Good / Better / Best quote options', 'Service plans & memberships', 'Recurring jobs', 'Time tracking & timesheets', 'Dispatch map & route optimization', 'Job checklists & custom forms'];
function outOfBeta(flag, titles) {
  const p = P(); if (p[flag]) return;
  const at = new Date().toISOString(); const team = { team: true, adminId: null, name: `${productName()} team` };
  const want = new Set(titles.map((t) => t.toLowerCase()));
  for (const x of posts()) {
    if (x.kind !== 'idea' || x.status !== 'beta' || !want.has(String(x.title || '').trim().toLowerCase())) continue;
    if (x.author && x.author.team) x.body = String(x.body || '').replace(/^Now in Beta:\s*/, 'Done: ');
    x.status = 'done'; x.statusAt = at;
    if (x.author && !x.author.team) notify(x.author, x, `marked “${STATUSES.done}”:`, team, `Status: ${STATUSES.done}`);
  }
  p[flag] = true; save();
}
function shipToBeta(flag, list) {
  const p = P(); if (p[flag]) return;
  const now = new Date().toISOString(); const team = { team: true, adminId: null, name: `${productName()} team` };
  for (const [title, body] of list) {
    for (const x of posts()) {
      if (x.kind !== 'idea' || String(x.title || '').trim().toLowerCase() !== title.toLowerCase()) continue;
      if (body && x.author && x.author.team) x.body = cleanPost({ kind: 'idea', category: catOf(x), title: x.title, body }).body;
      if (!['open', 'review', 'planned', 'progress'].includes(x.status)) continue;
      x.status = 'beta'; x.statusAt = now;
      if (x.author && !x.author.team) notify(x.author, x, `marked “${STATUSES.beta}”:`, team, `Status: ${STATUSES.beta}`);
    }
  }
  p[flag] = true; save();
}

// The Roadmap follows the Beta boxes in Alpha (Plans, and App Marketplace in Integrations): while a feature is marked Beta there, its posts are in Beta here,
// and once it's unticked they move to Done. Runs at start and when either is saved. A Beta feature with no post gets one as the team's (once, so a deleted one stays deleted).
// A post belongs to a feature when its title is the feature's name in lib/tenancy.js or one of these. Improvements to a feature keep their own status.
const BETA_POSTS = {
  jobForms: ['Job checklists & custom forms'], zelle: ['Venmo, Cash App and PayPal payments'], reports: ['Financial reports', 'More reports, with charts and CSV export'], teamLocation: ['See where my team is (GPS)'],
  sms: ['Two-way texting inbox'], customDomain: ['Custom domains that set themselves up'], designCenter: ['Design Center: equipment on a blueprint or map', 'Design Center settings'], referrals: ['Client referral rewards'],
  equipment: ['Equipment history per property'], paymentSchedule: ['Payment schedules'],
  marketingSuite: ['Marketing dashboard & results', 'AI marketing plan', 'Marketing plan calendar', 'Email campaigns', 'Email marketing campaigns'],
};
const BETA_CATEGORY = { onlinePayments: 'payments', zelle: 'payments', servicePlans: 'payments', invoices: 'invoices', recurringJobs: 'jobs', jobForms: 'jobs', signatures: 'jobs', gallery: 'jobs', dispatchMap: 'calendar', clientPortal: 'client-portal', onlineBooking: 'booking',
  expenses: 'expenses', reports: 'reports', taxSummary: 'reports', accounting: 'integrations', connections: 'integrations', marketplace: 'integrations', marketingSuite: 'marketing', sms: 'notifications', emailTemplates: 'notifications' };
const BETA_GROUP = { Sales: 'quotes', Payments: 'payments', Team: 'team', Clients: 'clients' };
function syncBeta() {
  const p = P(); const at = new Date().toISOString(); const team = { team: true, adminId: null, name: `${productName()} team` }; const low = (t) => String(t || '').trim().toLowerCase();
  const before = JSON.stringify([p.roadmapBetaMade, posts().map((x) => [x.status, x.betaOf])]);
  const features = [...tenancy.FEATURES.filter((f) => !f.private).map((f) => ({ ...f, beta: tenancy.isBeta(f.key) })),
    { key: 'marketplace', label: 'App Marketplace', desc: 'Every app and account you can connect, in one place', beta: !!(p.settings.marketplace !== false && p.settings.marketplaceBeta) }];
  const made = new Set(p.roadmapBetaMade || []);
  for (const f of features) {
    if (!f.beta) { made.delete(f.key); continue; }
    const titles = new Set([f.label, ...(BETA_POSTS[f.key] || [])].map(low));
    const mine = posts().filter((x) => x.kind === 'idea' && titles.has(low(x.title)));
    for (const x of mine) {
      if (x.status === 'declined') continue;
      x.betaOf = f.key; if (x.status === 'beta') continue;
      const wasDone = x.status === 'done'; x.status = 'beta'; x.statusAt = at;
      if (x.author && x.author.team) x.body = String(x.body || '').replace(/^(Done|Planned):\s*/, 'Now in Beta: ');
      else if (x.author && !wasDone) notify(x.author, x, `marked “${STATUSES.beta}”:`, team, `Status: ${STATUSES.beta}`);
    }
    if (!mine.length && !f.partOf && !made.has(f.key)) {
      posts().unshift({ id: newId(), at, ...cleanPost({ kind: 'idea', category: BETA_CATEGORY[f.key] || BETA_GROUP[f.group] || 'other', title: f.label, body: `Now in Beta: ${f.desc}.` }), status: 'beta', statusAt: at, betaOf: f.key, author: authorOf(team), likes: [], comments: [], lastAt: at, pinned: false });
    }
    if (!f.partOf) made.add(f.key);
  }
  const on = new Set(features.filter((f) => f.beta).map((f) => f.key));
  for (const x of posts()) {
    if (!x.betaOf || on.has(x.betaOf)) continue;
    delete x.betaOf; if (x.status !== 'beta') continue; // moved by hand in Alpha → Board since: left there
    x.status = 'done'; x.statusAt = at;
    if (x.author && x.author.team) x.body = String(x.body || '').replace(/^Now in Beta:\s*/, 'Done: ').replace(/ In beta, on /, ' On ');
    else if (x.author) notify(x.author, x, `marked “${STATUSES.done}”:`, team, `Status: ${STATUSES.done}`);
  }
  p.roadmapBetaMade = [...made];
  if (JSON.stringify([p.roadmapBetaMade, posts().map((x) => [x.status, x.betaOf])]) !== before) save();
}

module.exports = { init, isOn, publicIdeas, CATEGORIES, list, get, create, edit, remove, like, likeComment, comment, removeComment, adminList, adminView, adminCreate, adminUpdate, adminRemove, saveSettings, newCount, KINDS, STATUSES, seedRoadmap, roadmapShipped, syncBeta };
