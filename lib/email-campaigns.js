// Email campaigns (Marketing → Email campaigns, part of the Marketing suite): one email to a group of the business's clients, such as
// everyone without a job in 6 months. Pick who gets it, write it (or have AI write it), check it, then send now or at a set time.
// Nobody approves a campaign: it goes out as soon as it's due. What keeps everyone's mail safe instead:
//  - It's sent through Amazon SES (lib/ses.js), apart from the mail server that sends quotes and invoices.
//  - Unsubscribed clients (the same list as Automations), bounced addresses and clients who marked an email as spam are always left out.
//  - If too many emails of one campaign bounce or are marked as spam, the rest of it pauses (Alpha can let it carry on).
//  - Each business can send so many campaign emails a month (Alpha → Settings → Integrations → Email campaigns).
// Emails go out a few at a time from a queue checked every minute, at the speed SES allows, sharing it fairly between businesses.
// Stored per account: campaigns (each with its recipients in `to`), campaignUsage { month, sent }, campaignBounced { email: at }.
// Opens (a 1×1 picture) and clicks (each link goes through /p/em/…) are counted here; "booked" and "paid" are clients who got it and
// then booked work or paid within 30 days.
const crypto = require('crypto');
const ses = require('./ses');

const DAY = 864e5;
const fail = (m, status = 400) => Object.assign(new Error(m), { status });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fill = (s, v) => String(s || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => v[k] ?? '');
const addDays = (ymd, n) => new Date(Date.parse(String(ymd).slice(0, 10) + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const LIMIT_DEFAULT = 2000; // campaign emails a month per business, unless Alpha sets another number
const MAX_TO = 10000; // one campaign's recipients
// pausing: only once enough emails have gone out to judge, so one bad address in a small list doesn't stop it
const PAUSE = { bounceMin: 5, bounceRate: 0.08, complaintMin: 2, complaintRate: 0.01 };

// who it goes to. months: for "quiet"; tag / service: the one picked
const AUDIENCES = {
  all: { label: 'All clients', note: 'Everyone with an email address' },
  quiet: { label: 'Clients without a job lately', note: 'Their last job was this long ago, and nothing is booked' },
  never: { label: 'Leads who never booked', note: 'Clients with no job yet, such as quote requests that went nowhere' },
  tag: { label: 'Clients with a tag', note: 'Everyone you’ve given this tag' },
  service: { label: 'Clients who had a service', note: 'Anyone with this service on a job or invoice' },
};
// ready-made campaigns: who it goes to and a first draft that works without AI (AI writes a fresh one when it's on)
const STARTERS = {
  missYou: { name: 'We miss you', audience: { kind: 'quiet', months: 6 }, goal: 'win back clients who haven’t booked in a while: a friendly check-in that reminds them what the business does and invites them to book',
    subject: 'It’s been a while, {{first_name}}', body: `Hi {{first_name}},

It’s been a little while since we last worked together, and we wanted to check in.

If anything around the house needs attention, we’d love to help again. Just reply to this email or give us a call at {{company_phone}}.

Thanks again for choosing {{company_name}}.` },
  seasonal: { name: 'Seasonal reminder', audience: { kind: 'all' }, goal: 'a seasonal reminder: what clients should think about at this time of year for the services this business offers, and an invitation to book before the schedule fills up',
    subject: 'Getting ready for the season', body: `Hi {{first_name}},

The season is changing, and now is a good time to take care of the things that are easy to put off.

Our schedule fills up quickly this time of year, so if you’d like to get on the calendar, reply to this email or call us at {{company_phone}}.

Thanks,
{{company_name}}` },
  tuneUp: { name: 'Time for your yearly service', audience: { kind: 'quiet', months: 11 }, goal: 'a reminder that it has been about a year since their last service, why regular service matters for this trade, and an invitation to book this year’s visit',
    subject: '{{first_name}}, it’s about time for your yearly service', body: `Hi {{first_name}},

It’s been about a year since your last service with us. Regular service keeps small problems from turning into big ones.

Reply to this email or call {{company_phone}} and we’ll find a time that works for you.

Thanks,
{{company_name}}` },
  referral: { name: 'Ask for referrals', audience: { kind: 'all' }, goal: 'thank clients for their business and ask them to recommend the business to friends, family and neighbors',
    subject: 'A quick favor, {{first_name}}?', body: `Hi {{first_name}},

Thank you for trusting {{company_name}} with your home. Most of our new clients come from people like you telling a friend.

If you know someone who could use our help, we’d be grateful if you passed our name along.

Thanks,
{{company_name}}` },
  holiday: { name: 'Holiday hours', audience: { kind: 'all' }, goal: 'let clients know about holiday hours or closures, wish them happy holidays, and say how to reach the business in an emergency',
    subject: 'Our holiday hours', body: `Hi {{first_name}},

Happy holidays from all of us at {{company_name}}!

We’ll have reduced hours over the holidays. If you need us, reply to this email or call {{company_phone}} and we’ll get back to you as soon as we can.

Thanks for a great year,
{{company_name}}` },
  newService: { name: 'Announce a new service', audience: { kind: 'all' }, goal: 'announce a new service the business now offers, what it includes and who it is for, and invite clients to ask about it',
    subject: 'Something new at {{company_name}}', body: `Hi {{first_name}},

We have some news: we now offer a new service, and we think you’ll find it useful.

Reply to this email or call {{company_phone}} to ask about it or to book.

Thanks,
{{company_name}}` },
};

// H: db, save, uid, tenancy, localNow, baseUrl, renderEmail, portalLink, findClient, aiClient, sendEmail, paidByClient, pushTo, bookingUrl, isOptedOut, setOptOut, platformUrl
module.exports = (H) => {
  const { db, tenancy } = H;
  const list = () => (db.campaigns = db.campaigns || []);
  const bounced = () => (db.campaignBounced = db.campaignBounced || {});
  const P = () => tenancy.platform();
  const month = () => H.localNow().date.slice(0, 7);
  const nowKey = () => { const n = H.localNow(); return `${n.date}T${n.time}`; };
  const limit = () => { const v = Number(P().settings.campaignLimit); return v > 0 ? v : LIMIT_DEFAULT; };
  const usedThisMonth = () => (db.campaignUsage && db.campaignUsage.month === month() ? db.campaignUsage.sent || 0 : 0);
  const useOne = () => { if (!db.campaignUsage || db.campaignUsage.month !== month()) db.campaignUsage = { month: month(), sent: 0 }; db.campaignUsage.sent++; };
  const isLocal = () => !tenancy.PLATFORM_DOMAIN || /localhost|127\.0\.0\.1/.test(H.platformUrl()); // developing: no PLATFORM_DOMAIN (lib/tenancy.js)
  // Alpha → Settings → Integrations → Email campaigns → Offer Email campaigns: off, businesses see Coming soon
  const offered = () => P().campaignsOn === true;
  // nothing is delivered without SES, except while developing, where sends are recorded as "simulated"
  const canSend = () => ses.ready() || isLocal();
  const find = (id) => { const c = list().find((x) => x.id === id); if (!c) throw fail('Campaign not found', 404); return c; };
  const firstName = (c) => String(c.name || '').trim().split(/\s+/)[0] || '';
  // the mailing address at the bottom of each email: Company Profile's "Mailing address for marketing emails" (a PO box, say), else the company address
  const mailing = () => { const c = db.company || {}; if (String(c.marketingAddress || '').trim()) return String(c.marketingAddress).replace(/\s*\n\s*/g, ', ').trim(); const line = [c.addrStreet1, c.addrStreet2, [c.addrCity, [c.addrState, c.addrZip].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(', '); return line || String(c.address || '').replace(/\s*\n\s*/g, ', ').trim(); };

  // ---------- who gets it ----------
  const itemNames = (d) => (d.items || []).map((i) => i && String(i.name || i.desc || '').split('\n')[0].trim().toLowerCase()).filter(Boolean);
  function serviceClients(service) {
    const s = String(service || '').trim().toLowerCase(); const out = new Set(); if (!s) return out;
    for (const d of [...db.jobs, ...db.invoices]) if (d.clientId && d.status !== 'cancelled' && d.status !== 'draft' && itemNames(d).some((n) => n === s || n.startsWith(s))) out.add(d.clientId);
    return out;
  }
  function matches(a) {
    const today = H.localNow().date; const live = db.clients.filter((c) => !c.archived);
    if (a.kind === 'tag') return live.filter((c) => (c.tags || []).includes(a.tag));
    if (a.kind === 'service') { const ids = serviceClients(a.service); return live.filter((c) => ids.has(c.id)); }
    const jobs = new Map(); for (const j of db.jobs) if (j.clientId && j.status !== 'cancelled') { const l = jobs.get(j.clientId) || []; l.push(j); jobs.set(j.clientId, l); }
    if (a.kind === 'never') return live.filter((c) => !jobs.has(c.id) && !db.invoices.some((i) => i.clientId === c.id && i.status !== 'draft'));
    if (a.kind === 'quiet') {
      const before = addDays(today, -Math.round((Number(a.months) || 6) * 30.4));
      return live.filter((c) => { const l = jobs.get(c.id) || []; const dates = l.map((j) => String(j.date || j.completedAt || '').slice(0, 10)).filter(Boolean).sort(); const last = dates[dates.length - 1];
        return last && last <= before && !l.some((j) => j.status === 'scheduled' && String(j.date || '') >= today); });
    }
    return live;
  }
  const why = (c, seen) => {
    const e = String(c.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(e)) return 'noEmail';
    if (H.isOptedOut(c)) return 'unsubscribed';
    if (bounced()[e]) return 'bounced';
    if (seen.has(e)) return 'duplicate';
    return '';
  };
  // everyone the audience matches, and who of them it can't go to and why
  function audience(a) {
    const seen = new Set(); const to = []; const skip = { noEmail: 0, unsubscribed: 0, bounced: 0, duplicate: 0 };
    for (const c of matches(a)) { const w = why(c, seen); if (w) { skip[w]++; continue; } const e = c.email.trim().toLowerCase(); seen.add(e); to.push({ c, e }); }
    return { to, skip, matched: to.length + Object.values(skip).reduce((n, x) => n + x, 0) };
  }
  function cleanAudience(x) {
    const kind = AUDIENCES[x && x.kind] ? x.kind : 'all'; const a = { kind };
    if (kind === 'quiet') a.months = [3, 6, 9, 11, 12, 18, 24].includes(Number(x.months)) ? Number(x.months) : 6;
    if (kind === 'tag') { a.tag = String(x.tag || '').trim().slice(0, 60); if (!a.tag) throw fail('Choose the tag'); }
    if (kind === 'service') { a.service = String(x.service || '').trim().slice(0, 120); if (!a.service) throw fail('Choose the service'); }
    return a;
  }
  const audienceText = (a) => (a.kind === 'quiet' ? `Clients without a job in ${a.months} months` : a.kind === 'tag' ? `Clients tagged ${a.tag}` : a.kind === 'service' ? `Clients who had ${a.service}` : AUDIENCES[a.kind].label);

  // ---------- the email ----------
  const VARS = { first_name: 'Client’s first name', client_name: 'Client name', company_name: 'Your business name', company_phone: 'Your phone number', company_email: 'Your email' };
  const varsOf = () => ({ ...VARS, ...(tenancy.has('onlineBooking') ? { booking_link: 'Your online booking page' } : {}) });
  const unsubUrl = (c, cid) => { H.portalLink(c); return `${H.baseUrl()}/p/automations/${c.portalToken}?m=${cid}`; };
  const valuesFor = (c) => ({ first_name: firstName(c), client_name: c.name || '', company_name: db.company.name || '', company_phone: db.company.phone || '', company_email: db.company.email || '', booking_link: tenancy.has('onlineBooking') ? H.bookingUrl() : '' });
  const footer = (unsub) => `You’re getting this email because you’re a client of {{company_name}}${mailing() ? `, ${mailing()}` : ''}. [Unsubscribe](${unsub})`;
  const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // one client's email. track: { cid, k } adds the open picture and sends each link through the click counter
  function compose(camp, c, track) {
    const vars = valuesFor(c); const unsub = track ? unsubUrl(c, camp.id) : `${H.baseUrl()}/p/automations/preview`;
    const body = `${camp.body}\n\n${footer(unsub)}`;
    const m = H.renderEmail('automation', vars, { subject: camp.subject, body });
    let html = m.html;
    if (track) {
      const base = `${H.baseUrl()}/p/em/${camp.id}/${track.k}`;
      (camp.links || []).forEach((u, n) => { html = html.split(`href="${escAttr(u)}"`).join(`href="${base}/l/${n}"`); });
      html = html.replace(/<\/body>/i, `<img src="${base}/o.gif" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0">$&`);
    }
    return { subject: m.subject, text: m.text, html, unsubscribe: track ? unsub : '' };
  }
  // the links in a campaign (after its {{values}}, which are the same for everyone except the client's name), counted by click
  const linksOf = (camp) => [...new Set([...fill(camp.body, valuesFor({ name: '' })).matchAll(/https?:\/\/[^\s)<>"]+/g)].map((m) => m[0]))].slice(0, 30);

  // ---------- editing ----------
  function clean(x, was) {
    const c = { ...(was || {}) };
    c.name = String(x.name || '').trim().slice(0, 80) || 'Untitled campaign';
    c.subject = String(x.subject || '').trim().slice(0, 150);
    c.body = String(x.body || '').trim().slice(0, 10000);
    c.audience = cleanAudience(x.audience || {});
    c.starter = STARTERS[x.starter] ? x.starter : c.starter || '';
    const known = varsOf();
    for (const m of `${c.subject} ${c.body}`.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) if (!(m[1] in known)) throw fail(`{{${m[1]}}} isn’t a value you can use. Use the ones listed under the message.`);
    c.updatedAt = new Date().toISOString();
    return c;
  }
  const editable = (c) => c.status === 'draft' || c.status === 'scheduled';
  function save(x, user) {
    if (x.id) {
      const was = find(x.id); if (!editable(was)) throw fail('This campaign has already gone out, so it can’t be changed. Copy it to send a new one.');
      Object.assign(was, clean(x, was)); H.save(); return was;
    }
    if (list().length >= 500) throw fail('You can keep up to 500 campaigns. Delete old ones to add more.');
    const c = { id: H.uid(), ...clean(x), status: 'draft', createdAt: new Date().toISOString(), createdBy: (user && user.name) || '', to: [] };
    list().unshift(c); H.save(); return c;
  }
  function remove(id) {
    const c = find(id); if (c.status === 'sending') throw fail('It’s sending right now. Stop it first, then delete it.');
    db.campaigns = list().filter((x) => x.id !== id); H.save();
  }
  function copy(id, user) {
    const c = find(id);
    const n = { id: H.uid(), name: `${c.name} (copy)`.slice(0, 80), subject: c.subject, body: c.body, audience: { ...c.audience }, starter: c.starter || '', status: 'draft', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), createdBy: (user && user.name) || '', to: [] };
    list().unshift(n); H.save(); return n;
  }

  // ---------- sending ----------
  const ready = (c) => {
    if (!offered()) throw fail('Email campaigns aren’t available yet.', 403);
    if (!canSend()) throw fail('Email campaigns can’t send right now. Please try again later.', 503);
    if (!c.subject) throw fail('Write a subject');
    if (!c.body) throw fail('Write the message');
    if (!db.company.name) throw fail('Add your business name first: Settings → Company Profile → Company details → Business name.');
    if (!mailing()) throw fail('Add your business mailing address first: Settings → Company Profile → Company details → Address (or Mailing address for marketing emails, such as a PO box). The law (CAN-SPAM) requires it at the bottom of marketing emails.');
  };
  // send now (at: '') or at a local date and time ('YYYY-MM-DDTHH:MM')
  function schedule(id, at) {
    const c = find(id); if (!editable(c)) throw fail('This campaign has already gone out');
    ready(c);
    const when = String(at || '').trim();
    if (when) {
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) throw fail('Choose a date and time');
      if (when <= nowKey()) throw fail('Choose a time later than now, or send it now');
      if (when.slice(0, 10) > addDays(H.localNow().date, 365)) throw fail('Schedule it within the next year');
    }
    const n = audience(c.audience).to.length;
    if (!n) throw fail('Nobody in this group can get it. Choose another group of clients.');
    const left = limit() - usedThisMonth();
    if (!when && n > left) throw fail(left > 0 ? `This goes to ${n.toLocaleString('en-US')} clients, but ${left.toLocaleString('en-US')} campaign emails are left this month. Choose a smaller group, or schedule it for next month.` : `You’ve sent this month’s ${limit().toLocaleString('en-US')} campaign emails. Schedule it for next month.`);
    c.status = 'scheduled'; c.sendAt = when || nowKey(); c.scheduledAt = new Date().toISOString(); H.save();
    return c;
  }
  // Send now: starts here and then, so the campaign is already sending when the page shows it (the queue sends the emails)
  function startNow(id) { const c = find(id); if (c.status === 'scheduled' && c.sendAt <= nowKey()) start(c); return c; }
  function unschedule(id) { const c = find(id); if (c.status !== 'scheduled') throw fail('It isn’t scheduled'); c.status = 'draft'; delete c.sendAt; H.save(); return c; }
  // stops what hasn't gone out yet (a sending or paused campaign)
  function stop(id) {
    const c = find(id); if (!['sending', 'paused'].includes(c.status)) throw fail('It isn’t sending');
    for (const r of c.to) if (r.s === 'queued') { r.s = 'stopped'; }
    c.status = 'sent'; c.finishedAt = new Date().toISOString(); c.stopped = true; H.save(); return c;
  }
  // the moment it starts: who's in the group right now, within this month's emails
  function start(c) {
    const { to } = audience(c.audience); const left = Math.max(0, limit() - usedThisMonth());
    c.links = linksOf(c); c.startedAt = new Date().toISOString(); c.status = 'sending';
    c.to = to.slice(0, MAX_TO).map(({ c: cl, e }) => ({ k: crypto.randomBytes(6).toString('hex'), c: cl.id, e, s: 'queued' }));
    if (c.to.length > left) { for (const r of c.to.slice(left)) r.s = 'over'; c.over = c.to.length - left; }
    if (!c.to.some((r) => r.s === 'queued')) { c.status = 'sent'; c.finishedAt = new Date().toISOString(); }
    H.save();
    if (c.over) tellOwner(c, `${c.name}: ${c.over.toLocaleString('en-US')} emails didn’t go out`, `This month’s ${limit().toLocaleString('en-US')} campaign emails ran out, so ${c.over.toLocaleString('en-US')} clients in this campaign didn’t get it.`);
  }
  async function sendOne(c, r) {
    const cl = H.findClient(r.c);
    // checked again at send time: they may have unsubscribed or bounced since it started
    if (!cl || H.isOptedOut(cl) || bounced()[r.e]) { r.s = 'skipped'; r.d = !cl ? 'Client deleted' : H.isOptedOut(cl) ? 'Unsubscribed' : 'Bounced before'; return; }
    const m = compose(c, cl, { k: r.k });
    try {
      if (ses.ready()) r.m = await ses.send({ fromName: db.company.name, to: r.e, replyTo: db.company.email || '', ...m }, { t: tenancy.current().id, c: c.id, r: r.k });
      else r.sim = true; // developing: recorded, not delivered
      r.s = 'sent'; r.at = new Date().toISOString(); useOne();
    } catch (e) {
      // SES turned this one message down (a bad address): only it fails. Anything else (keys, sending limits, SES paused the account)
      // stops the queue until the next minute, and the email stays queued
      if (e.status === 400 && /MessageRejected|BadRequest/i.test(e.code || '') && !/sending paused|not authorized|identity .* not verified|MailFromDomainNotVerified/i.test(e.message)) { r.s = 'failed'; r.d = e.message.slice(0, 200); return; }
      throw e;
    }
  }
  function finishIfDone(c) {
    if (c.status === 'sending' && !c.to.some((r) => r.s === 'queued')) { c.status = 'sent'; c.finishedAt = new Date().toISOString(); tellOwner(c, `${c.name} has gone out`, `It went to ${count(c).sent.toLocaleString('en-US')} clients. See opens, clicks and the work it brings in under Marketing → Email campaigns.`, true); }
  }
  function tellOwner(c, title, body, push) {
    if (push) H.pushTo(db.users.filter((u) => u.role === 'owner' || u.role === 'admin'), 'automation', { title, body, url: `/marketing/email?id=${c.id}` });
  }
  // every minute: start what's due, then send queued emails at SES's speed, a fair share per business
  let running = false; let lastError = '';
  async function tick() {
    if (running || !offered() || !canSend()) return; running = true;
    try {
      const work = [];
      for (const t of P().tenants) {
        if (t.status !== 'active') continue;
        tenancy.run(t, () => {
          if (!tenancy.has('marketingSuite')) return;
          for (const c of list()) {
            if (c.status === 'scheduled' && c.sendAt <= nowKey()) start(c);
            if (c.status === 'sending') work.push({ t, id: c.id });
          }
        });
      }
      if (!work.length) return;
      const perSec = ses.ready() ? await ses.rate() : 20; let budget = Math.min(1200, perSec * 50); const gap = 1000 / perSec;
      while (budget > 0 && work.length) {
        for (let i = 0; i < work.length && budget > 0; i++) {
          const w = work[i]; let left = true;
          await tenancy.run(w.t, async () => {
            const c = list().find((x) => x.id === w.id); if (!c || c.status !== 'sending') { left = false; return; }
            const batch = c.to.filter((r) => r.s === 'queued').slice(0, Math.min(25, budget));
            for (const r of batch) { await sendOne(c, r); budget--; if (gap > 1) await new Promise((ok) => setTimeout(ok, gap)); }
            finishIfDone(c); H.save(); left = c.status === 'sending';
          }).catch((e) => { lastError = e.message; console.error('email campaigns:', w.t.id, e.message); budget = 0; });
          if (!left) { work.splice(i, 1); i--; }
        }
      }
      lastError = '';
    } finally { running = false; }
  }

  // ---------- results ----------
  function count(c) {
    const n = { total: c.to.length, queued: 0, sent: 0, failed: 0, skipped: 0, over: 0, stopped: 0, opened: 0, clicked: 0, bounced: 0, complained: 0, unsubscribed: 0 };
    for (const r of c.to) {
      if (r.s === 'sent' || r.s === 'bounced') n.sent++; else if (n[r.s] !== undefined) n[r.s]++;
      if (r.o) n.opened++; if (r.ck) n.clicked++; if (r.s === 'bounced') n.bounced++; if (r.x) n.complained++; if (r.u) n.unsubscribed++;
    }
    return n;
  }
  // clients who got it and then booked (a job, quote request or approved quote) or paid within 30 days
  function brought(c) {
    if (!c.startedAt) return { booked: 0, revenue: 0, clients: [] };
    const from = c.startedAt; const to = new Date(Date.parse(from) + 30 * DAY).toISOString(); const got = new Set(c.to.filter((r) => r.s === 'sent').map((r) => r.c));
    const inWin = (x) => x && x >= from && x <= to;
    const booked = new Set();
    for (const j of db.jobs) if (got.has(j.clientId) && inWin(j.createdAt)) booked.add(j.clientId);
    for (const q of db.quotes) if (got.has(q.clientId) && (inWin(q.respondedAt) && q.status === 'approved')) booked.add(q.clientId);
    for (const r of db.requests || []) if (got.has(r.clientId) && inWin(r.createdAt)) booked.add(r.clientId);
    const paid = H.paidByClient(from.slice(0, 10), to.slice(0, 10)); let revenue = 0;
    for (const id of got) if (paid[id] > 0) revenue += paid[id];
    return { booked: booked.size, revenue: Math.round(revenue * 100) / 100, clients: [...booked].slice(0, 50).map((id) => { const cl = H.findClient(id); return cl ? { id, name: cl.name } : null; }).filter(Boolean) };
  }
  const summary = (c) => ({ id: c.id, name: c.name, subject: c.subject, status: c.status, audience: c.audience, audienceText: audienceText(c.audience), sendAt: c.sendAt || '', startedAt: c.startedAt || '', finishedAt: c.finishedAt || '',
    createdAt: c.createdAt, updatedAt: c.updatedAt, createdBy: c.createdBy || '', paused: c.paused || null, stopped: !!c.stopped, over: c.over || 0, counts: count(c), ...(c.startedAt ? brought(c) : {}) });
  function view() {
    const tags = [...new Set(db.clients.flatMap((c) => c.tags || []))].sort();
    const services = [...new Set(db.services.filter((s) => s.type !== 'product').map((s) => String(s.name || '').trim()).filter(Boolean))].sort().slice(0, 300);
    return { campaigns: list().map(summary), audiences: AUDIENCES, starters: Object.fromEntries(Object.entries(STARTERS).map(([k, s]) => [k, { name: s.name, audience: s.audience, subject: s.subject, body: s.body }])),
      vars: varsOf(), tags, services, limit: limit(), used: usedThisMonth(), offered: offered(), canSend: canSend(), simulated: !ses.ready(), ai: aiReady(), mailing: mailing(), companyName: db.company.name || '', replyTo: db.company.email || '' };
  }
  const one = (id) => { const c = find(id); return { ...summary(c), body: c.body, starter: c.starter || '', links: (c.links || []).map((u, n) => ({ url: u, clicks: c.to.filter((r) => (r.cl || []).includes(n)).length })),
    recent: c.to.filter((r) => r.s !== 'queued').sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))).slice(0, 200).map((r) => { const cl = H.findClient(r.c); return { name: cl ? cl.name : 'Deleted client', email: r.e, s: r.s, at: r.at || '', o: !!r.o, ck: !!r.ck, x: !!r.x, u: !!r.u, d: r.d || '' }; }) }; };
  // who it would go to right now
  function preview(x) {
    const a = cleanAudience(x.audience || {}); const r = audience(a);
    return { count: r.to.length, matched: r.matched, skip: r.skip, sample: r.to.slice(0, 8).map(({ c }) => c.name), text: audienceText(a), left: Math.max(0, limit() - usedThisMonth()) };
  }
  // what the client sees, for one real client in the group (or a made-up one)
  function render(x) {
    const c = clean({ ...x, audience: x.audience || { kind: 'all' } }); c.id = x.id || 'preview';
    const first = audience(c.audience).to[0];
    const cl = first ? first.c : { name: 'Sam Rivera', portalToken: 'preview' };
    const m = compose(c, cl, null);
    return { subject: m.subject, html: m.html, as: cl.name };
  }
  async function test(x, email) {
    if (!EMAIL_RE.test(email || '')) throw fail('Your login has no email address');
    const c = clean({ ...x, audience: x.audience || { kind: 'all' } }); c.id = x.id || 'preview';
    if (!c.subject || !c.body) throw fail('Write a subject and a message first');
    const m = compose(c, { name: 'Sam Rivera', portalToken: 'preview' }, null);
    const r = await H.sendEmail(email, `[Test] ${m.subject}`, m.text, { html: m.html });
    if (r.status === 'failed') throw fail(r.detail || 'The test email didn’t send');
    return { to: email, status: r.status };
  }

  // ---------- opens, clicks, unsubscribes, bounces and complaints ----------
  const recipient = (cid, k) => { const c = list().find((x) => x.id === cid); const r = c && c.to.find((x) => x.k === k); return r ? { c, r } : null; };
  function opened(cid, k) { const f = recipient(cid, k); if (f && !f.r.o) { f.r.o = new Date().toISOString(); H.save(); } }
  // where a link goes: the campaign's own link n, so this can't send anyone anywhere else
  function clicked(cid, k, n) {
    const c = list().find((x) => x.id === cid); const url = c && (c.links || [])[Number(n)]; if (!url) return '';
    const r = c.to.find((x) => x.k === k);
    if (r) { r.ck = r.ck || new Date().toISOString(); r.o = r.o || r.ck; r.cl = [...new Set([...(r.cl || []), Number(n)])]; H.save(); }
    return url;
  }
  function unsubscribed(cid, client) { const c = list().find((x) => x.id === cid); const r = c && c.to.find((x) => x.c === client.id); if (r && !r.u) { r.u = new Date().toISOString(); H.save(); } }
  // a bounce or complaint from SES (lib/ses.js snsEvent), already in the right account
  function event(ev) {
    let c = ev.tags.c && list().find((x) => x.id === ev.tags.c);
    let r = c && ev.tags.r && c.to.find((x) => x.k === ev.tags.r);
    if (!r && ev.messageId) for (const x of list()) { const y = x.to.find((z) => z.m === ev.messageId); if (y) { c = x; r = y; break; } }
    const at = new Date().toISOString();
    for (const e of ev.emails) {
      if (ev.type === 'bounce') bounced()[e] = at;
      if (ev.type === 'complaint') for (const cl of db.clients) if (String(cl.email || '').trim().toLowerCase() === e) H.setOptOut(cl, true); // marked it as spam: no more marketing emails
    }
    if (r) { if (ev.type === 'bounce') { r.s = 'bounced'; r.d = 'The address doesn’t exist or doesn’t accept email'; } else r.x = at; }
    if (c && c.status === 'sending') guard(c);
    H.save();
  }
  // too many bounces or spam reports: pause what's left, tell the business, and list it in Alpha
  function guard(c) {
    const n = count(c); if (!n.sent) return;
    const bad = n.bounced >= PAUSE.bounceMin && n.bounced / n.sent > PAUSE.bounceRate ? 'bounce' : n.complained >= PAUSE.complaintMin && n.complained / n.sent > PAUSE.complaintRate ? 'complaint' : '';
    if (!bad) return;
    c.status = 'paused'; c.paused = { why: bad, at: new Date().toISOString(), bounced: n.bounced, complained: n.complained, sent: n.sent };
    const t = tenancy.current();
    P().campaignPauses = [{ tenant: t.id, business: db.company.name || t.name, campaign: c.id, name: c.name, why: bad, at: c.paused.at, sent: n.sent, bounced: n.bounced, complained: n.complained }, ...(P().campaignPauses || []).filter((x) => !(x.tenant === t.id && x.campaign === c.id))].slice(0, 50);
    tenancy.savePlatform();
    tellOwner(c, `${c.name} is paused`, bad === 'bounce' ? 'Too many of its emails bounced, so the rest are on hold. Check the email addresses of the clients in it.' : 'Too many people marked it as spam, so the rest are on hold.', true);
  }
  // Alpha lets a paused campaign carry on (or stops it)
  function alphaResume(on) {
    const c = list().find((x) => x.status === 'paused' && x.id === on.campaign); if (!c) throw fail('That campaign isn’t paused any more', 404);
    if (on.resume) { c.status = 'sending'; c.resumedAt = new Date().toISOString(); c.paused = { ...c.paused, resumed: true }; } else stop(c.id);
    P().campaignPauses = (P().campaignPauses || []).filter((x) => !(x.tenant === tenancy.current().id && x.campaign === c.id)); tenancy.savePlatform(); H.save();
  }

  // ---------- AI: writes the subject and message ----------
  const aiReady = () => !!H.aiClient() && tenancy.aiOn('aiCaptions');
  const SCHEMA = { type: 'object', additionalProperties: false, required: ['subject', 'body'], properties: { subject: { type: 'string' }, body: { type: 'string' } } };
  async function write(x) {
    if (!aiReady()) throw fail('AI writing isn’t available right now. Start from a ready-made campaign instead.', 503);
    const s = STARTERS[x.starter]; const notes = String(x.notes || '').trim().slice(0, 1500); const a = cleanAudience(x.audience || {});
    const goal = s ? s.goal : 'an email the business wants to send its clients';
    const c = db.company || {}; const services = (db.services || []).filter((v) => v.type !== 'product').map((v) => v.name).filter(Boolean).slice(0, 25);
    const facts = [`Business: ${c.name || 'a local home service business'}`, c.industry ? `Trade: ${c.industryOther || c.industry}` : '', [c.addrCity, c.addrState].filter(Boolean).length ? `Area: ${[c.addrCity, c.addrState].filter(Boolean).join(', ')}` : '',
      services.length ? `Services: ${services.join(', ')}` : '', `Today: ${H.localNow().date}`, `Who gets it: ${audienceText(a)}`, `Goal: ${goal}`, notes ? `What the owner wants to say (use every fact in it):\n${notes}` : ''].filter(Boolean).join('\n');
    const system = `You write marketing emails that a local home service business sends to its own clients. Write like the owner, plain and friendly, the way a real person writes to a client they know: short sentences, no hype, no exclamation marks in every line, no emoji in the subject.
Rules:
- Use only the facts given. Don't invent prices, discounts, offers, deadlines, guarantees, awards, years in business or details that aren't given.
- Start with "Hi {{first_name}}," on its own line. End with a short sign-off and {{company_name}} on its own line.
- To invite them to get in touch, say to reply to the email or call {{company_phone}}${tenancy.has('onlineBooking') ? ', or book online at [our booking page]({{booking_link}})' : ''}. Don't write any other phone number, link or email address.
- Under 140 words. Blank lines between paragraphs. **bold** is allowed for one key phrase; no headings, lists or other formatting.
- Don't mention unsubscribing or the business address: they're added below the email.
- subject: under 60 characters, specific and human, not salesy. It may use {{first_name}}.`;
    const Anthropic = require('@anthropic-ai/sdk'); let r;
    try {
      r = await H.aiClient().beta.messages.create({ model: 'claude-opus-5-5', max_tokens: 16000, output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', system, messages: [{ role: 'user', content: facts }] });
    } catch (e) {
      console.error('AI email campaign failed:', e.message);
      if (e instanceof Anthropic.RateLimitError) throw fail('The AI is busy right now. Try again in a minute.', 503);
      throw fail('Couldn’t reach the AI service. Try again.', 502);
    }
    if (r.stop_reason === 'refusal') throw fail('The AI couldn’t write this one. Try different notes, or write it yourself.', 422);
    let out; try { out = JSON.parse(r.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); } catch (e) { throw fail('The AI’s answer didn’t come through. Try again.', 502); }
    const known = varsOf(); const strip = (s) => String(s || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in known ? m : ''));
    return { subject: strip(out.subject).trim().slice(0, 150), body: strip(out.body).trim().slice(0, 10000) };
  }

  // the Marketing dashboard's tile
  const counts = () => ({ sent: list().filter((c) => c.status === 'sent').length, scheduled: list().filter((c) => c.status === 'scheduled').length, sending: list().filter((c) => c.status === 'sending').length });
  // Alpha: the card's numbers
  const alphaView = () => ({ offered: offered(), ses: ses.ready(), limit: limit(), lastError, pauses: P().campaignPauses || [] });

  return { AUDIENCES, STARTERS, counts, view, one, save, remove, copy, schedule, startNow, unschedule, stop, preview, render, test, write, tick, opened, clicked, unsubscribed, event, alphaResume, alphaView, offered };
};
