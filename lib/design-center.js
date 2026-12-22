// Design Center (/design-center, and design.<platform domain>): equipment placed on a blueprint, an aerial photo, a street map or a blank grid,
// with what it covers, walls, cable runs and areas; then its equipment list becomes a draft quote. The page is public/design-center.js.
// Stored per account: db.designs [{ id, name, clientId, address, rev, createdBy, createdAt, updatedAt, updatedBy, quoteId, floors }], where floors is
// kept as text (JSON) so a drawing with thousands of points doesn't make every save of the account's data slower;
// db.designLinks { kind: service id }: which price list item each kind of equipment is, remembered for the next design;
// db.designSettings { groups, kinds, runs, areas, walls, defaults }: Settings → Design Center, only what differs from public/design-equipment.js.
const fs = require('fs');
const path = require('path');
const EQ = require('../public/design-equipment');

const MAX_DESIGNS = 1000; const MAX_FLOORS = 20; const MAX_ITEMS = 1500; const MAX_SHAPES = 800; const MAX_PTS = 200;
const PLAN_RE = /^\/uploads\/(plan-[a-f0-9]{24}\.(?:jpg|png|webp))$/;
const SOURCES = ['upload', 'aerial', 'street', 'blank'];
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

module.exports = ({ db, save, uid, token, tenancy, uploadDir, findClient, computeTotals, nextNumber, iso, can, placeAddresses, placeOf }) => {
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
      return o; });
    const shapes = (Array.isArray(f.shapes) ? f.shapes : []).slice(0, MAX_SHAPES).map((s) => {
      const t = s && { wall: 'wall', run: 'run', area: 'area' }[s.t]; const set = { wall: EQ.WALLS, run: EQ.RUNS, area: EQ.AREAS }[t]; if (!t || !has(set, String(s.k))) return null;
      const pts = (Array.isArray(s.pts) ? s.pts : []).slice(0, MAX_PTS).map(xy); if (pts.length < (t === 'area' ? 3 : 2)) return null;
      return { id: okId(s.id), t, k: String(s.k), pts, ...(s.label ? { label: str(s.label, 80) } : {}) }; }).filter(Boolean);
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
  const canDelete = (d, u) => can(u, 'jobs.edit') || (!!u && d.createdById === u.id);
  const quoteOf = (d) => { const q = d.quoteId && (db.quotes || []).find((x) => x.id === d.quoteId); return q ? { id: q.id, number: q.number } : null; };
  const row = (d, u) => { const F = floorsOf(d); return { id: d.id, name: d.name, clientId: d.clientId, address: d.address, updatedAt: d.updatedAt, updatedBy: d.updatedBy || '', createdAt: d.createdAt,
    floors: F.length, items: F.reduce((n, f) => n + f.items.filter((i) => i.k !== 'note').length, 0), thumb: (F.find((f) => f.bg) || {}).bg || '', quote: can(u, 'quotes') ? quoteOf(d) : null, canDelete: canDelete(d, u) }; };
  const full = (d, u) => ({ ...row(d, u), rev: d.rev, floors: floorsOf(d), links: links(), settings: settings(), canQuote: tenancy.has('quotes') && can(u, 'quotes'), catalog: catalog() });
  // the price list to choose from: names only, as not everyone who draws may see prices
  const catalog = () => (db.services || []).filter((s) => s && s.name).map((s) => ({ id: s.id, name: s.name, category: s.category || '', type: s.type || '' }));
  const details = (b) => { const c = b.clientId ? findClient(b.clientId) : null; if (b.clientId && !c) throw fail('Client not found', 404);
    return { name: str(b.name, 100) || (c ? c.company || c.name : '') || 'Untitled design', clientId: c ? c.id : '', address: str(b.address, 300) }; };

  function create(b, u) {
    if (list().length >= MAX_DESIGNS) throw fail(`You can keep up to ${MAX_DESIGNS} designs. Delete old ones to add more.`);
    const now = new Date().toISOString(); const d = { id: uid(), ...details(b), rev: 1, createdAt: now, updatedAt: now, createdById: u ? u.id : '', updatedBy: u ? u.name : '', floors: '[]' };
    list().push(d); save(); return full(d, u);
  }
  function update(id, b, u) {
    const d = find(id);
    // two people (or two tabs) in one design: the later save is refused instead of wiping out the other's work
    if (Number(b.rev) !== d.rev) throw fail(`${d.updatedBy || 'Someone'} changed this design somewhere else. Reload it to see their changes.`, 409);
    const was = planFiles(d);
    if (Array.isArray(b.floors)) { if (b.floors.length > MAX_FLOORS) throw fail(`Up to ${MAX_FLOORS} plans in a design`); d.floors = JSON.stringify(b.floors.map(cleanFloor)); }
    Object.assign(d, details({ name: b.name ?? d.name, clientId: b.clientId ?? d.clientId, address: b.address ?? d.address }), { rev: d.rev + 1, updatedAt: new Date().toISOString(), updatedBy: u ? u.name : '' });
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
    const now = new Date().toISOString(); const c = { ...d, id: uid(), name: `${d.name} (copy)`.slice(0, 100), rev: 1, createdAt: now, updatedAt: now, createdById: u ? u.id : '', updatedBy: u ? u.name : '' }; delete c.quoteId;
    list().push(c); save(); return row(c, u);
  }
  function remove(id, u) {
    const d = find(id); if (!canDelete(d, u)) throw fail('Only the person who made this design, or someone who can edit jobs, can delete it', 403);
    const was = planFiles(d); db.designs = list().filter((x) => x.id !== id); save(); dropFiles(was); return { ok: true };
  }
  function link(b) {
    const k = String((b || {}).kind || ''); const [t, r] = k.split('/'); const ok = has(EQ.KINDS, k) || (t === 'run' && has(EQ.RUNS, r)) || (t === 'area' && has(EQ.AREAS, r)); if (!ok) throw fail('Unknown equipment');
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
    for (const f of floorsOf(d)) {
      for (const i of f.items) { if (i.k === 'note') continue; const s = i.k.startsWith('svc:') && svc.get(i.k.slice(4)); if (i.k === 'pin') add('pin:' + i.label.toLowerCase(), i.label || 'Other equipment', '', 1, f.name); else add(i.k, s ? s.name : i.k.startsWith('svc:') ? i.label || 'Removed item' : N.KINDS[i.k][1], '', 1, f.name); }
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
    if (T.some((x) => x.unit) && F.some((f) => !f.scaled && f.shapes.some((s) => s.t !== 'wall'))) throw fail('Set the scale on each plan with cable runs or areas first, so their sizes are right');
    const svc = new Map((db.services || []).map((s) => [s.id, s])); const lines = new Map(); const n = (v) => Math.round(v).toLocaleString('en-US');
    for (const x of T) {
      const s = x.key.startsWith('svc:') ? svc.get(x.key.slice(4)) : svc.get(links()[x.key]); const qty = x.unit ? Math.max(1, Math.ceil(x.qty - 0.05)) : x.qty;
      const where = F.length > 1 ? [...x.by].map(([f, q]) => `${f}: ${n(q)}${x.unit ? ' ' + x.unit : ''}`).join(', ') : '';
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
  return { list: (u) => ({ designs: list().map((d) => row(d, u)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) }), one: (id, u) => full(find(id), u), settingsPage, saveSettings, bring, create, update, savePlan, copy, remove, link, quote, place };
};
