// Design Center (/design-center, and design.<platform domain>): equipment placed on a blueprint, an aerial photo, a street map or a blank grid,
// with what it covers, walls, cable runs and areas; then its equipment list becomes a draft quote. The page is public/design-center.js.
// Stored per account: db.designs [{ id, name, clientId, address, rev, createdBy, createdAt, updatedAt, updatedBy, quoteId, jobIds, offJobs, floors }], where floors is
// kept as text (JSON) so a drawing with thousands of points doesn't make every save of the account's data slower;
// jobIds: the jobs it was added to; a job made from its quote has it without being listed, unless it was taken off there (offJobs);
// invoice.designIds: the designs the client can open from that invoice's page (share.auto: shared only for that, so hiding it stops the link too);
// db.designLinks { kind: service id }: which price list item each kind of equipment is, remembered for the next design;
// d.share { token, comments, save (they can download, print or make a PDF), rack (they see what's in the racks and on their ports), at, viewedAt, sent: [{ at, to, by }] } while it's shared: /p/design/<token> shows it to the client, view only (public/design-view.js);
// d.comments [{ id, at, name, text, floor, x, y, done, team, replies: [{ id, at, name, text, team }] }]: what the client and the business wrote on it (x, y: a spot on that plan);
// db.designSettings { groups, kinds, runs, areas, walls, defaults }: Settings → Design Center, only what differs from public/design-equipment.js.
const fs = require('fs');
const path = require('path');
const EQ = require('../public/design-equipment');

const MAX_DESIGNS = 1000; const MAX_FLOORS = 20; const MAX_ITEMS = 1500; const MAX_SHAPES = 800; const MAX_PTS = 200;
const PLAN_RE = /^\/uploads\/(plan-[a-f0-9]{24}\.(?:jpg|png|webp))$/;
const SOURCES = ['upload', 'aerial', 'street', 'blank'];
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

module.exports = ({ db, save, uid, token, tenancy, uploadDir, findClient, computeTotals, nextNumber, iso, can, placeAddresses, placeOf, notify, renderEmail, sendEmail, pushTo, usersWhoCan, baseUrl, shortLink, inClientLang, tx, i18n, humanCheck, phoneTexts, poweredBy, esc }) => {
  const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });
  const list = () => (db.designs = db.designs || []);
  const links = () => (db.designLinks = db.designLinks || {});
  const settings = () => (db.designSettings = db.designSettings || {});
  const find = (id) => list().find((d) => d.id === id) || (() => { throw fail('Design not found', 404); })();
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100 : d; };
  const floorsOf = (d) => { try { return JSON.parse(d.floors || '[]'); } catch (e) { return []; } };
  const okId = (v) => (/^[a-z0-9]{4,16}$/.test(v || '') ? v : uid());
  const okKind = (k) => has(EQ.KINDS, k) || /^svc:[\w-]{1,40}$/.test(k);

  // only what the page draws, within limits
  function cleanFloor(f) {
    f = f || {}; const w = num(f.w, 100, 8000, 1600); const h = num(f.h, 100, 8000, 1200); const xy = (p) => [num(p && p[0], -w, 2 * w), num(p && p[1], -h, 2 * h)];
    const items = (Array.isArray(f.items) ? f.items : []).slice(0, MAX_ITEMS).filter((i) => i && okKind(String(i.k))).map((i) => {
      const [x, y] = xy([i.x, i.y]); const o = { id: okId(i.id), k: String(i.k), x, y, a: num(i.a, -360, 360), label: str(i.label, 80) };
      if (i.hide === true) o.hide = true; // its coverage isn't drawn
      if (i.note) o.note = str(i.note, 1000);
      if (i.r !== undefined) o.r = num(i.r, 1, 2000, 10); if (i.f !== undefined) o.f = num(i.f, 5, 360, 90);
      if (i.sw !== undefined) o.sw = num(i.sw, 0.1, 500, 1); if (i.sh !== undefined) o.sh = num(i.sh, 0.1, 500, 1);
      if (has(EQ.SENSORS, o.k) || o.k === 'keypad') { // its place on the alarm
        const z = Math.round(num(i.zone, 0, 999)); const p = Math.round(num(i.part, 0, 8)); if (z && o.k !== 'keypad') o.zone = z; if (p > 1) o.part = p; if (has(EQ.ZONES, String(i.zt)) && has(EQ.SENSORS, o.k)) o.zt = String(i.zt); if (i.wl === true) o.wl = true;
      }
      if (o.k === 'rack' && i.rack && typeof i.rack === 'object') { // what's in it. at: the lowest rack unit it takes, counted from the bottom; it: the same thing on the plan; pp: the patch panel ports it's on
        const size = Math.round(num(i.rack.size, 2, 60, 12)); o.rack = { size, units: (Array.isArray(i.rack.units) ? i.rack.units : []).slice(0, 60).filter((x) => x && (has(EQ.RACK, String(x.k)) || /^svc:[\w-]{1,40}$/.test(x.k))).map((x) => {
          const h = Math.round(num(x.u, 1, Math.min(20, size), 1)); const y = { id: okId(x.id), k: String(x.k), u: h, at: Math.round(num(x.at, 1, size - h + 1, 1)) }; const n = str(x.n, 60); const p = Math.round(num(x.p, 0, 96)); if (n) y.n = n; if (p) y.p = p; if (Array.isArray(x.pp) && y.k !== 'patch') { const pp = [...new Set(x.pp.slice(0, 48).map((v) => Math.round(num(v, 0, 999))).filter(Boolean))]; if (pp.length) y.pp = pp; } if (/^[a-z0-9]{4,16}$/.test(x.it || '')) y.it = x.it; return y; }) };
      }
      return o; });
    const shapes = (Array.isArray(f.shapes) ? f.shapes : []).slice(0, MAX_SHAPES).map((s) => {
      const t = s && { wall: 'wall', run: 'run', area: 'area', room: 'room' }[s.t]; const set = { wall: EQ.WALLS, run: EQ.RUNS, area: EQ.AREAS, room: EQ.ROOMS }[t]; if (!t || !has(set, String(s.k))) return null;
      const pts = (Array.isArray(s.pts) ? s.pts : []).slice(0, MAX_PTS).map(xy); if (pts.length < (t === 'area' || t === 'room' ? 3 : 2)) return null;
      const tied = {}; if (t === 'run') { for (const e of ['from', 'to']) if (/^[a-z0-9]{4,16}$/.test(s[e] || '')) tied[e] = s[e]; if (s.auto === true && tied.from && tied.to) tied.auto = true; const port = Math.round(num(s.port, 0, 999)); if (port) tied.port = port; } // the equipment at each end; auto: the page keeps its route
      return { id: okId(s.id), t, k: String(s.k), pts, ...tied, ...(s.label ? { label: str(s.label, 80) } : {}) }; }).filter(Boolean);
    const m = PLAN_RE.exec(String(f.bg || ''));
    return { id: okId(f.id), name: str(f.name, 60) || 'Plan', src: SOURCES.includes(f.src) ? f.src : 'blank', bg: m ? m[0] : '', w, h, credit: str(f.credit, 120),
      ft: Number(f.ft) > 0 && Number(f.ft) < 1000 ? Number(Number(f.ft).toPrecision(8)) : 0.05, scaled: !!f.scaled, items, shapes }; // ft: feet in one plan pixel
  }
  const planFiles = (d) => floorsOf(d).map((f) => f.bg).filter(Boolean);
  // plan pictures no design uses any more (a copied design shares its original's)
  function dropFiles(urls) {
    const used = new Set(list().flatMap(planFiles));
    for (const u of new Set(urls)) { const m = PLAN_RE.exec(u); if (m && !used.has(u)) fs.rm(path.join(uploadDir(), m[1]), { force: true }, () => {}); }
  }
  const unread = (d) => (d.comments || []).flatMap((c) => [c, ...(c.replies || [])]).filter((c) => !c.team && c.at > (d.commentsReadAt || '')).length;
  const linkOf = (d) => `${baseUrl()}/p/design/${d.share.token}`;
  const shareOf = (d) => (d.share ? { comments: !!d.share.comments, save: !!d.share.save, rack: !!d.share.rack, url: linkOf(d), viewedAt: d.share.viewedAt || '', sent: (d.share.sent || []).slice(-5) } : null);
  const canDelete = (d, u) => can(u, 'jobs.edit') || (!!u && d.createdById === u.id);
  const quoteOf = (d) => { const q = d.quoteId && (db.quotes || []).find((x) => x.id === d.quoteId); return q ? { id: q.id, number: q.number } : null; };
  // ----- jobs and invoices. A design is on a job of its own client only, so moving either to another client takes it off
  const sameClient = (d, x) => !d.clientId || d.clientId === x.clientId;
  const jobsByQuote = () => { const Q = new Map((db.quotes || []).filter((q) => q.designId).map((q) => [q.id, q.designId])); const m = new Map(); if (Q.size) for (const j of db.jobs || []) { const id = j.quoteId && Q.get(j.quoteId); if (id) m.set(id, [...(m.get(id) || []), j]); } return m; };
  const jobsOf = (d, idx = jobsByQuote()) => { const own = (d.jobIds || []).map((id) => (db.jobs || []).find((j) => j.id === id)); const auto = (idx.get(d.id) || []).filter((j) => !(d.offJobs || []).includes(j.id)); return [...new Set([...own, ...auto])].filter((j) => j && sameClient(d, j)); };
  const invoiceJobs = (i) => new Set([i.jobId, ...(i.jobIds || [])].filter(Boolean));
  const onInvoiceOf = (i) => { const J = invoiceJobs(i); if (!J.size) return []; const idx = jobsByQuote(); return list().filter((d) => sameClient(d, i) && jobsOf(d, idx).some((j) => J.has(j.id))); };
  const clientSees = (d, i) => (i.designIds || []).includes(d.id) && !!d.share && d.clientId === i.clientId;
  function forDoc(q, u) {
    if (q.job) { const j = (db.jobs || []).find((x) => x.id === q.job); if (!j || !can(u, 'jobs.view')) throw fail('Job not found', 404); const idx = jobsByQuote(); return { designs: list().filter((d) => jobsOf(d, idx).includes(j)).map((d) => row(d, u, idx)) }; }
    const i = (db.invoices || []).find((x) => x.id === q.invoice); if (!i || !(can(u, 'invoices') || can(u, 'payments'))) throw fail('Invoice not found', 404);
    return { designs: onInvoiceOf(i).map((d) => ({ ...row(d, u), onInvoice: clientSees(d, i) })) };
  }
  function addToJob(d, jobId, u) {
    const j = (db.jobs || []).find((x) => x.id === jobId); if (!j || !can(u, 'jobs.view')) throw fail('Job not found', 404);
    if (!sameClient(d, j)) throw fail('This design is for another client. Make a copy of it for this job’s client.');
    if (!d.clientId && j.clientId) { d.clientId = j.clientId; if (!d.address) d.address = str(j.address, 300); d.rev += 1; } // a design without a client takes the job's
    d.offJobs = (d.offJobs || []).filter((x) => x !== j.id); d.jobIds = [...new Set([...(d.jobIds || []), j.id])];
  }
  function linkJob(id, b, u) {
    const d = find(id); b = b || {}; if (b.on !== false) addToJob(d, b.jobId, u);
    else { if (!can(u, 'jobs.view')) throw fail('Job not found', 404); d.jobIds = (d.jobIds || []).filter((x) => x !== b.jobId); d.offJobs = [...new Set([...(d.offJobs || []), str(b.jobId, 40)])]; dropAuto(d); }
    save(); return { ok: true };
  }
  // a link made only for an invoice stops once no invoice shows it any more
  const dropAuto = (d) => { for (const i of db.invoices || []) if ((i.designIds || []).includes(d.id) && !(d.clientId === i.clientId && onInvoiceOf(i).includes(d))) i.designIds = i.designIds.filter((x) => x !== d.id); if (d.share && d.share.auto && !(db.invoices || []).some((i) => clientSees(d, i))) delete d.share; };
  function onInvoice(id, b, u) {
    const d = find(id); b = b || {}; const i = (db.invoices || []).find((x) => x.id === b.invoiceId); if (!i || !can(u, 'invoices')) throw fail('Invoice not found', 404);
    if (b.on === true) {
      if (!onInvoiceOf(i).includes(d) || d.clientId !== i.clientId) throw fail('This design isn’t on this invoice’s job');
      if (!floorsOf(d).length) throw fail('Add a plan to this design before you show it to the client');
      d.share = d.share || { token: token(), at: new Date().toISOString(), by: u ? u.name : '', sent: [], auto: true }; i.designIds = [...new Set([...(i.designIds || []), d.id])];
    } else { i.designIds = (i.designIds || []).filter((x) => x !== d.id); if (!i.designIds.length) delete i.designIds; dropAuto(d); }
    save(); return { onInvoice: clientSees(d, i) };
  }
  const clientLinks = (i) => (!(i.designIds || []).length || !tenancy.has('designCenter') ? [] : onInvoiceOf(i).filter((d) => clientSees(d, i)).map((d) => ({ name: d.name, url: linkOf(d) })));
  const row = (d, u, idx) => { const F = floorsOf(d); return { id: d.id, name: d.name, clientId: d.clientId, address: d.address, updatedAt: d.updatedAt, updatedBy: d.updatedBy || '', createdAt: d.createdAt,
    floors: F.length, items: F.reduce((n, f) => n + f.items.filter((i) => i.k !== 'note').length, 0), thumb: (F.find((f) => f.bg) || {}).bg || '', shared: !!d.share, newComments: unread(d), quote: can(u, 'quotes') ? quoteOf(d) : null, jobs: can(u, 'jobs.view') ? jobsOf(d, idx).map((j) => ({ id: j.id, number: j.number, title: j.title || '' })) : [], canDelete: canDelete(d, u) }; };
  const full = (d, u) => ({ ...row(d, u), rev: d.rev, floors: floorsOf(d), links: links(), settings: settings(), share: shareOf(d), comments: d.comments || [], canQuote: tenancy.has('quotes') && can(u, 'quotes'), catalog: catalog(), ...(tenancy.has('quotes') && can(u, 'quotes') ? { prices: prices() } : {}) });
  const prices = () => Object.fromEntries((db.services || []).filter((s) => s && s.name).map((s) => [s.id, Math.max(0, Number(s.price) || 0)])); // only for people who may see prices
  // the price list to choose from: names only, as not everyone who draws may see prices
  const catalog = () => (db.services || []).filter((s) => s && s.name).map((s) => ({ id: s.id, name: s.name, category: s.category || '', type: s.type || '' }));
  const details = (b) => { const c = b.clientId ? findClient(b.clientId) : null; if (b.clientId && !c) throw fail('Client not found', 404);
    return { name: str(b.name, 100) || (c ? c.company || c.name : '') || 'Untitled design', clientId: c ? c.id : '', address: str(b.address, 300) }; };

  function create(b, u) {
    if (list().length >= MAX_DESIGNS) throw fail(`You can keep up to ${MAX_DESIGNS} designs. Delete old ones to add more.`);
    const now = new Date().toISOString(); const d = { id: uid(), ...details(b), rev: 1, createdAt: now, updatedAt: now, createdById: u ? u.id : '', updatedBy: u ? u.name : '', floors: '[]' };
    if (b.jobId) addToJob(d, b.jobId, u);
    list().push(d); save(); return full(d, u);
  }
  function update(id, b, u) {
    const d = find(id);
    // two people (or two tabs) in one design: the later save is refused instead of wiping out the other's work
    if (Number(b.rev) !== d.rev) throw fail(`${d.updatedBy || 'Someone'} changed this design somewhere else. Reload it to see their changes.`, 409);
    const was = planFiles(d); const of = d.clientId;
    if (Array.isArray(b.floors)) { if (b.floors.length > MAX_FLOORS) throw fail(`Up to ${MAX_FLOORS} plans in a design`); d.floors = JSON.stringify(b.floors.map(cleanFloor)); }
    Object.assign(d, details({ name: b.name ?? d.name, clientId: b.clientId ?? d.clientId, address: b.address ?? d.address }), { rev: d.rev + 1, updatedAt: new Date().toISOString(), updatedBy: u ? u.name : '' });
    if (d.clientId !== of) dropAuto(d); // another client: off the old one's invoices
    save(); dropFiles(was); return { rev: d.rev, updatedAt: d.updatedAt, name: d.name };
  }
  // a plan drawn in the free tool on the website, handed over with the sign-up (lib/platform.js): the new account's first design
  function bring(b, u) {
    if (!b || typeof b !== 'object' || !b.floor || !tenancy.has('designCenter')) return '';
    fs.mkdirSync(uploadDir(), { recursive: true }); const bg = b.picture ? savePlan({ dataUrl: b.picture }).url : '';
    const d = create({ name: b.name }, u); update(d.id, { rev: d.rev, floors: [{ ...b.floor, bg }] }, u); return d.id;
  }
  function savePlan(b) {
    const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String((b || {}).dataUrl || '')); if (!m) throw fail('Use a PDF, or a PNG, JPG or WebP picture');
    const buf = Buffer.from(m[2], 'base64'); if (buf.length > 12e6) throw fail('That plan is too large. Try a smaller picture.');
    const file = `plan-${token()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`; fs.writeFileSync(path.join(uploadDir(), file), buf); return { url: `/uploads/${file}` }; // unguessable: uploads are served without login
  }
  function copy(id, u) {
    const d = find(id); if (list().length >= MAX_DESIGNS) throw fail(`You can keep up to ${MAX_DESIGNS} designs. Delete old ones to add more.`);
    const now = new Date().toISOString(); const c = { ...d, id: uid(), name: `${d.name} (copy)`.slice(0, 100), rev: 1, createdAt: now, updatedAt: now, createdById: u ? u.id : '', updatedBy: u ? u.name : '' }; for (const k of ['quoteId', 'jobIds', 'offJobs', 'share', 'comments', 'commentsReadAt']) delete c[k];
    list().push(c); save(); return row(c, u);
  }
  function remove(id, u) {
    const d = find(id); if (!canDelete(d, u)) throw fail('Only the person who made this design, or someone who can edit jobs, can delete it', 403);
    const was = planFiles(d); db.designs = list().filter((x) => x.id !== id); save(); dropFiles(was); return { ok: true };
  }
  /* sharing: a link that shows the design as it is now, view only. Stopping throws the link away, so an old one never opens it again */
  const first = (c) => String((c && c.name) || '').trim();
  const draft = (d) => inClientLang(d.clientId, () => { const v = { name: first(findClient(d.clientId)), company: db.company.name || '', title: d.name, link: shortLink(linkOf(d)) }; return {
    subject: tx('{title}: your design from {company}', v), message: `${v.name ? tx('Hello {name},', v) : tx('Hello,')}\n\n${tx('Here’s the design for {title}. Open it to see where everything goes.', v)}`,
    text: v.name ? tx('Hi {name}, here’s your design from {company}: {link}', v) : tx('Here’s your design from {company}: {link}', v) }; });
  function share(id, b, u) {
    const d = find(id); b = b || {};
    if (b.off === true) { delete d.share; for (const i of db.invoices || []) if ((i.designIds || []).includes(d.id)) i.designIds = i.designIds.filter((x) => x !== d.id); save(); return { share: null }; }
    if (!floorsOf(d).length) throw fail('Add a plan to this design before you share it');
    d.share = d.share || { token: token(), at: new Date().toISOString(), by: u ? u.name : '', sent: [] }; delete d.share.auto; if (b.comments !== undefined) d.share.comments = b.comments === true; if (b.save !== undefined) d.share.save = b.save === true; if (b.rack !== undefined) d.share.rack = b.rack === true;
    if (b.show && typeof b.show === 'object') d.share.show = Object.fromEntries(['cover', 'walls', 'rooms', 'runs', 'labels'].map((k) => [k, b.show[k] !== false])); // the client starts with what's shown and hidden here
    save(); return { share: shareOf(d), draft: draft(d) };
  }
  const shared = (id) => { const d = find(id); if (!d.share) throw fail('This design isn’t shared any more. Open Share again.'); return d; };
  const sentTo = (d, results, u) => { for (const r of results) if (r.status !== 'failed') (d.share.sent = d.share.sent || []).push({ at: r.at, to: r.to, by: u ? u.name : '' }); d.share.sent = (d.share.sent || []).slice(-50); save(); return { results, share: shareOf(d) }; };
  async function email(id, b, u) {
    const d = shared(id); const to = [...new Set(str(b.to, 1000).split(/[,;\s]+/).filter(Boolean))]; if (!to.length) throw fail('Enter an email address'); if (to.length > 5) throw fail('Send to 5 email addresses at most');
    const bad = to.find((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)); if (bad) throw fail(`${bad} isn’t an email address`); const subject = str(b.subject, 200); const message = str(b.message, 4000); if (!subject) throw fail('Write a subject'); if (!message) throw fail('Write a message');
    // what was typed goes in as values, so nothing in it is read as a link, a button or a {{placeholder}}
    const m = inClientLang(d.clientId, () => renderEmail('', { subject, message, note: d.share.comments ? tx('You can leave comments right on the plan.') : '', link: linkOf(d) }, { subject: '{{subject}}', body: `{{message}}\n\n[${tx('View the design')}]({{link}})\n\n{{note}}` }));
    const results = []; for (const x of to) { const r = await notify({ clientId: d.clientId, channel: 'email', kind: 'design', refId: d.id, refNumber: '', subject: m.subject, body: m.body, html: m.html, to: x }); if (!findClient(d.clientId)) r.clientName = x; results.push(r); }
    const out = sentTo(d, results, u); if (results.every((r) => r.status === 'failed')) throw fail(results[0].detail || 'The email didn’t go out. Try again.', 502); return out;
  }
  async function text(id, body, phones, u) {
    const d = shared(id); if (!body) throw fail('Write a message first'); if (!d.clientId && !phoneTexts()) throw fail('Choose the client for this design first. Texts only go to clients who agreed to them.');
    const results = []; for (const phone of phones) { const r = await notify({ clientId: d.clientId, channel: 'sms', kind: 'design', device: true, refId: d.id, refNumber: '', body, phone }); if (!findClient(d.clientId)) r.clientName = r.to; results.push(r); } return sentTo(d, results, u);
  }
  // the business answers, marks as done, deletes, or has read them
  function comment(id, b, u) {
    const d = find(id); b = b || {}; d.comments = d.comments || []; const now = new Date().toISOString();
    if (b.read === true) d.commentsReadAt = now;
    else {
      const c = d.comments.find((x) => x.id === b.id); if (!c) throw fail('That comment was deleted', 404);
      if (b.remove === true) d.comments = d.comments.filter((x) => x !== c); else if (b.done !== undefined) c.done = b.done === true;
      else { const t = str(b.text, 1000); if (!t) throw fail('Write a reply'); (c.replies = c.replies || []).push({ id: uid(), at: now, name: u ? u.name : '', text: t, team: true }); c.replies = c.replies.slice(-50); }
    }
    save(); return { comments: d.comments };
  }

  /* what the client sees */
  const byToken = (t) => (tenancy.has('designCenter') && t && list().find((d) => d.share && d.share.token === t)) || null;
  const pub = (c) => ({ id: c.id, at: c.at, name: c.team ? db.company.name || '' : c.name, text: c.text, team: !!c.team, ...(c.replies ? { replies: c.replies.map(pub) } : {}), ...(c.floor ? { floor: c.floor, x: c.x, y: c.y } : {}), done: !!c.done });
  const pubComments = (d) => (d.share.comments ? (d.comments || []).map(pub) : []);
  const seen = (d) => { if (!d.share.viewedAt) { d.share.viewedAt = new Date().toISOString(); save(); } };
  function clientData(d) { // no crew notes, alarm zones, prices or links to the price list; only the names of the items that are on it. What's in the racks, and which cable goes to which port, only when that's switched on
    const R = !!d.share.rack;
    const F = floorsOf(d).map((f) => ({ ...f, items: f.items.map(({ note, zone, part, zt, wl, rack, ...i }) => (R && rack ? { ...i, rack } : i)), shapes: f.shapes.map(({ note, from, to, auto, port, ...s }) => (R && s.t === 'run' ? { ...s, from, to, port } : s)) })); const used = new Set(F.flatMap((f) => f.items.flatMap((i) => [i.k, ...(i.rack ? i.rack.units.map((x) => x.k) : [])])));
    return { name: d.name, address: d.address, floors: F, settings: settings(), catalog: catalog().filter((s) => used.has('svc:' + s.id)).map((s) => ({ id: s.id, name: s.name })), allow: !!d.share.comments, rack: R, save: !!d.share.save, company: db.company.name || '', show: d.share.show || null, comments: pubComments(d) };
  }
  const WORDS = ['Comments', 'Equipment', 'Add a comment', 'Zoom in', 'Zoom out', 'Fit the plan', 'Coverage', 'Tap the spot on the plan', 'Click the spot on the plan', 'Comment on the whole design', 'Cancel', 'Your name', 'Your comment', 'Send', 'Reply', 'Done', 'No comments yet. Point out anything you’d like changed.', 'On the whole design', 'Thank you. Your comment was sent.', 'Couldn’t send. Check your connection and try again.', 'Nothing placed yet.', 'Coverage is an estimate.', 'Download picture', 'Print or save as PDF', 'Getting your design ready…', 'Plan is {width} wide', 'Not to scale', 'Your browser blocked the print window. Allow pop-ups for this site and try again.', 'The picture couldn’t be made', 'Qty', 'Rack layout', 'In this rack', 'Rack unit', 'Label', 'Ports', 'Patch panel', 'Port', 'Room', 'Cable', 'In the rack', 'End of the cable'];
  function page(d) {
    const co = db.company; const json = (x) => JSON.stringify(x).replace(/</g, '\\u003c'); const color = /^#[0-9a-f]{6}$/i.test(co.brandColor || '') ? co.brandColor : '#2563eb';
    return `<!doctype html><html lang="${i18n.current()}" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="referrer" content="same-origin"><title>${esc(d.name)} · ${esc(co.name)}</title><link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/styles.css?v=335"><link rel="stylesheet" href="/design-center.css?v=14"><style>:root{--brand:${color}}</style></head>
<body class="dc-pub${d.share.save ? '' : ' no-save'}"><div class="dcv"><header class="dcv-top">${co.logo ? `<img src="${esc(co.logo)}" alt="${esc(co.name)}">` : ''}<div><h1>${esc(d.name)}</h1><p>${esc([co.name, d.address].filter(Boolean).join(' · '))}</p></div></header><main id="main"></main><footer>${poweredBy.html('page', tx, { style: 'margin:0' })}</footer></div><div id="toast" aria-live="polite"></div>
<script>window.DCV=${json({ ...clientData(d), locale: i18n.locale(), words: Object.fromEntries(WORDS.map((w) => [w, tx(w)])) })}</script><script src="/design-view.js?v=3"></script><script src="/design-equipment.js?v=6"></script><script src="/design-center.js?v=21"></script></body></html>`;
  }
  const hits = new Map(); // ip -> times, so nobody can flood a business
  function clientComment(d, b, ip) {
    b = b || {}; if (!d.share.comments) throw fail(tx('Comments are turned off for this design.'), 403);
    const spam = humanCheck.check(b, { form: 'design comment', ip, orgs: [], texts: ['text'], min: 1500 }); if (spam && spam.bot) return { comments: pubComments(d) }; if (spam) throw fail(spam.error);
    const name = str(b.name, 80); const t = str(b.text, 1000); if (!name) throw fail(tx('Enter your name')); if (!t) throw fail(tx('Write your comment'));
    const now = Date.now(); const h = (hits.get(ip) || []).filter((x) => now - x < 36e5); if (h.length >= 30) throw fail(tx('Too many comments at once. Try again later.'), 429); if (hits.size > 5000) hits.clear(); hits.set(ip, [...h, now]);
    const one = { id: uid(), at: new Date().toISOString(), name, text: t }; d.comments = d.comments || []; const re = b.re && d.comments.find((c) => c.id === b.re); if (b.re && !re) throw fail(tx('That comment was deleted'), 404);
    if (re) { (re.replies = re.replies || []).push(one); re.replies = re.replies.slice(-50); re.done = false; }
    else {
      if (d.comments.length >= 300) throw fail(tx('This design has too many comments. Please contact us instead.'));
      const f = floorsOf(d).find((x) => x.id === b.floor); if (f && Number.isFinite(b.x) && Number.isFinite(b.y)) Object.assign(one, { floor: f.id, x: num(b.x, 0, f.w), y: num(b.y, 0, f.h) }); d.comments.push(one);
    }
    save(); const url = `/design-center/edit?id=${d.id}&comments=1`; const title = `${name} commented on ${d.name}`;
    pushTo((db.users || []).filter((x) => can(x, 'designs') && (can(x, 'jobs.edit') || x.id === d.createdById)), 'designComment', { title, body: t.slice(0, 180), url });
    if (db.company.email) sendEmail(db.company.email, title, `${name} commented on the design “${d.name}”:\n\n${t}\n\nRead it and reply: ${baseUrl()}${url}`).catch(() => {});
    return { comments: pubComments(d) };
  }
  function link(b) {
    const k = String((b || {}).kind || ''); const [t, r] = k.split('/'); const ok = has(EQ.KINDS, k) || (t === 'run' && has(EQ.RUNS, r)) || (t === 'area' && has(EQ.AREAS, r)) || (t === 'rack' && has(EQ.RACK, r)); if (!ok) throw fail('Unknown equipment');
    const s = b.serviceId ? (db.services || []).find((x) => x.id === b.serviceId) : null; if (b.serviceId && !s) throw fail('That price list item no longer exists', 404);
    if (s) links()[k] = s.id; else delete links()[k]; save(); return links();
  }

  /* Settings → Design Center: one category, piece of equipment, line type or the defaults at a time, so two people changing different things don't undo each other */
  const PARTS = { groups: EQ.GROUPS, kinds: EQ.KINDS, runs: EQ.RUNS, areas: EQ.AREAS, walls: EQ.WALLS };
  const color = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : ''); // goes into the drawing as is, so nothing else gets through
  function cleanSetting(part, key, v) {
    const x = PARTS[part][key]; const kind = part === 'kinds'; const o = {}; const name = str(v.name, 40); const c = color(v.color);
    if (v.off === true) o.off = true; if (name && name !== x[kind ? 1 : 0]) o.name = name; if (c && (kind || c !== x[1])) o.color = c;
    if (kind || (part === 'groups' && key === 'price')) { const i = String(v.icon || ''); if (i !== key && (has(EQ.KINDS, i) || has(EQ.ICONS, i))) o.icon = i; }
    if (!kind) return o;
    const short = str(v.short, 12); if (short && short !== x[2]) o.short = short; const { cov, size } = x[4] || {};
    const put = (p, lo, hi, was) => { if (v[p] === undefined || v[p] === '' || v[p] === null) return; const n = num(v[p], lo, hi, was); if (n !== was) o[p] = n; };
    if (cov) { put('r', 1, 2000, cov.r); if (cov.t !== 'wifi') put('f', 5, 360, cov.f); if (v.hide === true) o.hide = true; }
    if (size) { put('sw', 0.1, 500, size[0]); put('sh', 0.1, 500, size[1]); }
    return o;
  }
  function cleanDefaults(v) {
    const D = EQ.DEFAULTS; const s = v.show || {}; const pick = (x, list, d) => (list.includes(x) ? x : d); const side = (x, d) => Math.round(num(x, 5, 2000, d)); const o = { show: Object.fromEntries(Object.keys(D.show).map((k) => [k, s[k] !== false])), gridW: side(v.gridW, D.gridW), gridH: side(v.gridH, D.gridH),
      map: pick(v.map, ['aerial', 'street'], D.map), size: pick(v.size, ['s', 'm', 'l'], D.size), number: v.number !== false, wall: has(EQ.WALLS, v.wall) ? v.wall : D.wall, run: has(EQ.RUNS, v.run) ? v.run : D.run, area: has(EQ.AREAS, v.area) ? v.area : D.area };
    if (Math.max(o.gridW, o.gridH) / Math.min(o.gridW, o.gridH) > 14) throw fail('That blank grid is too long and thin. Make the short side bigger.'); return o;
  }
  const settingsPage = () => ({ settings: settings(), links: links(), catalog: catalog() });
  function saveSettings(b, u) {
    if (!can(u, 'jobs.edit')) throw fail('Your access level doesn’t include Design Center settings', 403); b = b || {}; const v = b.value && typeof b.value === 'object' ? b.value : {}; const S = settings();
    if (b.part === 'all') db.designSettings = {}; // everything back to how it came
    else if (b.part === 'defaults') S.defaults = cleanDefaults(v);
    else { if (!has(PARTS, String(b.part)) || !has(PARTS[b.part], String(b.key))) throw fail('Unknown equipment'); const o = cleanSetting(b.part, b.key, v); const P = (S[b.part] = S[b.part] || {}); if (Object.keys(o).length) P[b.key] = o; else delete P[b.key]; }
    save(); return { settings: settings() };
  }

  // what the design needs: one line per kind of equipment, plus feet of each run and square feet of each area (walls and notes aren't sold)
  function tally(d) {
    const T = new Map(); const add = (key, name, unit, qty, floor) => { const x = T.get(key) || { key, name, unit, qty: 0, by: new Map() }; x.qty += qty; x.by.set(floor, (x.by.get(floor) || 0) + qty); T.set(key, x); };
    const svc = new Map((db.services || []).map((s) => [s.id, s])); const N = EQ.apply(settings()); // the names the business uses
    const F = floorsOf(d); const spot = (f, i) => { const r = EQ.inRoom(f.shapes, i.x, i.y); return F.length > 1 ? (r ? `${f.name}, ${r}` : f.name) : r || 'No room'; }; // where it goes, for the quote
    for (const f of F) {
      for (const i of f.items) { if (i.k === 'note') continue; const at = spot(f, i); const s = i.k.startsWith('svc:') && svc.get(i.k.slice(4)); if (i.k === 'pin') add('pin:' + i.label.toLowerCase(), i.label || 'Other equipment', '', 1, at); else add(i.k, s ? s.name : i.k.startsWith('svc:') ? i.label || 'Removed item' : N.KINDS[i.k][1], '', 1, at);
        for (const x of (i.rack && i.rack.units) || []) { if (x.it) continue; const s = x.k.startsWith('svc:') && svc.get(x.k.slice(4)); if (x.k === 'other') add('pin:' + (x.n || 'Other equipment').toLowerCase(), x.n || 'Other equipment', '', 1, at); else if (has(EQ.IN_RACK, x.k)) add(x.k, N.KINDS[x.k][1], '', 1, at); else add(x.k.startsWith('svc:') ? x.k : 'rack/' + x.k, s ? s.name : x.k.startsWith('svc:') ? x.n || 'Removed item' : EQ.RACK[x.k][0], '', 1, at); } }
      for (const s of f.shapes) {
        if (s.t === 'run') { let n = 0; for (let i = 1; i < s.pts.length; i++) n += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]); add('run/' + s.k, N.RUNS[s.k][0], 'ft', n * f.ft, f.name); }
        if (s.t === 'area') { let a = 0; s.pts.forEach((p, i) => { const q = s.pts[(i + 1) % s.pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); add('area/' + s.k, N.AREAS[s.k][0], 'sq ft', Math.abs(a) / 2 * f.ft * f.ft, f.name); }
      }
    }
    return [...T.values()];
  }
  function quote(id, u) {
    const d = find(id); if (!tenancy.has('quotes') || !can(u, 'quotes')) throw fail('Your access level doesn’t include quotes', 403);
    const c = d.clientId && findClient(d.clientId); if (!c) throw fail('Choose the client for this design first');
    const F = floorsOf(d); const T = tally(d); if (!T.length) throw fail('Place some equipment first');
    if (T.some((x) => x.unit) && F.some((f) => !f.scaled && f.shapes.some((s) => s.t === 'run' || s.t === 'area'))) throw fail('Set the scale on each plan with cable runs or areas first, so their sizes are right');
    const svc = new Map((db.services || []).map((s) => [s.id, s])); const lines = new Map(); const n = (v) => Math.round(v).toLocaleString('en-US'); const rooms = F.some((f) => f.shapes.some((s) => s.t === 'room'));
    for (const x of T) {
      const s = x.key.startsWith('svc:') ? svc.get(x.key.slice(4)) : svc.get(links()[x.key]); const qty = x.unit ? Math.max(1, Math.ceil(x.qty - 0.05)) : x.qty;
      const where = F.length > 1 || (!x.unit && rooms) ? [...x.by].map(([f, q]) => `${f}: ${n(q)}${x.unit ? ' ' + x.unit : ''}`).join(', ') : '';
      const key = s ? `${s.id}|${x.unit}` : x.key; const l = lines.get(key);
      if (l) { l.qty += qty; if (where) l.where.push(`${x.name}: ${where}`); continue; } // two kinds sold as the same item: one line
      lines.set(key, { desc: s ? s.name : x.unit ? `${x.name} (per ${x.unit === 'ft' ? 'foot' : 'square foot'})` : x.name, about: (s && s.description) || '', where: where ? [where] : [], qty, cost: s ? Math.max(0, Number(s.price) || 0) : 0, needs: !s });
    }
    const items = [...lines.values()].map((l) => ({ desc: l.desc, details: [l.about, l.where.join('\n')].filter(Boolean).join('\n').slice(0, 2000), qty: l.qty, cost: l.cost, markup: 0, markupType: 'percent', price: l.cost, ...(l.needs ? { needsPrice: true } : {}) }));
    const q = { id: uid(), createdAt: iso(new Date()), number: nextNumber('quotes'), status: 'draft', token: token(), clientId: c.id, title: d.name, address: d.address || c.address || '', notes: '', items, designId: d.id,
      taxRate: db.company.taxRate, disclaimer: db.company.quoteDisclaimer ?? 'This quote is valid for the next 30 days, after which values may be subject to change.',
      discountType: 'flat', discountValue: 0, depositType: db.company.quoteDepositType || 'flat', depositValue: Number(db.company.quoteDepositValue) || 0, internalNotes: '' };
    computeTotals(q); db.quotes.push(q); d.quoteId = q.id; save();
    return { id: q.id, number: q.number, unpriced: q.items.filter((i) => i.needsPrice).length };
  }
  async function place(address) {
    const a = str(address, 300); if (!a) throw fail('Enter an address'); await placeAddresses([a]);
    const p = placeOf(a); if (!p) throw fail('We couldn’t find that address. Check it, or drag the map there yourself.', 404); return p;
  }
  return { list: (u) => ({ designs: ((idx) => list().map((d) => row(d, u, idx)))(jobsByQuote()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) }), one: (id, u) => full(find(id), u), settingsPage, saveSettings, bring, create, update, savePlan, copy, remove, link, quote, place, share, email, text, comment, byToken, seen, page, clientComment, forDoc, linkJob, onInvoice, clientLinks };
};
