// Client equipment (/api/equipment): what's installed at each client property, with its make, model, serial number, warranty, photos and service history.
// Shown on the property's page, the client's page and the jobs at that property (public/equipment.js).
// Stored per account: db.equipment [{ id, clientId, propertyId, name, location, make, model, serial, installDate, warrantyEnd, notes, status: active | removed, removedAt,
//   photos: [{ id, url, at, by }], log: [{ id, date, text, jobId, by, byId, at }], designId, designItem, jobId (the job it was added from), createdAt, createdBy, createdById, updatedAt }]
// propertyId is the client's property (c.properties). A client from before properties has one, 'p0', made from their address.
// designId and designItem: the piece on a Design Center plan it came from, so adding from the same design again never makes a second one.
const fs = require('fs');
const path = require('path');
const EQ = require('../public/design-equipment');

const MAX = 20000; const MAX_PHOTOS = 12; const MAX_LOG = 300;
const PHOTO_RE = /^\/uploads\/(equip-[a-f0-9]+\.(?:png|jpg|webp))$/;
const TEXT = { name: 100, location: 100, make: 80, model: 80, serial: 80, notes: 3000 };

module.exports = ({ db, save, uid, token, uploadDir, findClient, can, today }) => {
  const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });
  const list = () => (db.equipment = db.equipment || []);
  const find = (id) => list().find((x) => x.id === id) || (() => { throw fail('Equipment not found', 404); })();
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  const day = (v, what) => { const s = str(v, 10); if (!s) return ''; const t = new Date(`${s}T12:00:00Z`); if (!/^\d{4}-\d\d-\d\d$/.test(s) || Number.isNaN(+t) || t.toISOString().slice(0, 10) !== s) throw fail(`Check the ${what}`); return s; };
  const propsOf = (c) => (Array.isArray(c.properties) ? c.properties : String(c.address || '').trim() ? [{ id: 'p0', street1: c.address }] : []);
  const addrOf = (p) => [p.street1, p.street2, p.city, [p.state, p.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ').toLowerCase();
  const now = () => new Date().toISOString();

  // the client and property something is at: both have to exist
  function place(b) {
    const c = findClient(b.clientId); if (!c) throw fail('Client not found', 404);
    const P = propsOf(c); const p = b.propertyId ? P.find((x) => x.id === b.propertyId) : P.length === 1 ? P[0] : null;
    if (!p) throw fail(P.length ? 'Choose the property this is at' : 'Add a property to this client first');
    return { clientId: c.id, propertyId: p.id };
  }
  function fields(b, was = {}) {
    const o = {}; for (const [k, n] of Object.entries(TEXT)) o[k] = b[k] === undefined ? was[k] || '' : str(b[k], n);
    o.installDate = b.installDate === undefined ? was.installDate || '' : day(b.installDate, 'install date');
    o.warrantyEnd = b.warrantyEnd === undefined ? was.warrantyEnd || '' : day(b.warrantyEnd, 'warranty date');
    if (!o.name) throw fail('Enter what it is, e.g. Water heater');
    if (o.installDate && o.warrantyEnd && o.warrantyEnd < o.installDate) throw fail('The warranty can’t end before the install date');
    return o;
  }
  const make = (at, f, u, extra = {}) => ({ id: uid(), ...at, ...f, status: 'active', photos: [], log: [], ...extra, createdAt: now(), createdBy: u ? u.name : '', createdById: u ? u.id : '', updatedAt: now() });
  const room = (n) => { if (list().length + n > MAX) throw fail(`You can keep up to ${MAX.toLocaleString('en-US')} pieces of equipment`); };
  const jobAt = (id, clientId) => { const j = id && (db.jobs || []).find((x) => x.id === id); return j && j.clientId === clientId ? j.id : ''; };
  const done = (x) => { x.updatedAt = now(); save(); return x; };
  const boss = (u) => can(u, 'jobs.edit') || can(u, 'clients.edit');
  const dropPhoto = (p) => { const m = PHOTO_RE.exec((p && p.url) || ''); if (m) fs.rm(path.join(uploadDir(), m[1]), { force: true }, () => {}); };

  function create(b, u) { const x = make(place(b), fields(b), u, { jobId: jobAt(b.jobId, b.clientId) }); room(1); list().push(x); save(); return x; }
  function update(id, b, u) {
    const x = find(id); const f = fields(b, x);
    const at = b.propertyId !== undefined && b.propertyId !== x.propertyId ? place({ clientId: x.clientId, propertyId: b.propertyId }) : {}; // moved to another of this client's properties
    Object.assign(x, f, at);
    if (['active', 'removed'].includes(b.status) && b.status !== x.status) { x.status = b.status; if (b.status === 'removed') x.removedAt = today(); else delete x.removedAt; }
    return done(x);
  }
  function remove(id, u) {
    const x = find(id); if (!boss(u) && !(u && x.createdById === u.id)) throw fail('Only the person who added this, or someone who can edit jobs or clients, can delete it', 403);
    (x.photos || []).forEach(dropPhoto); db.equipment = list().filter((y) => y.id !== id); save(); return { ok: true };
  }
  function addPhoto(id, b, u) {
    const x = find(id); if (x.photos.length >= MAX_PHOTOS) throw fail(`Up to ${MAX_PHOTOS} photos on each piece of equipment`);
    const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(b.dataUrl || ''); if (!m) throw fail('Add a photo (PNG, JPG or WebP)'); if (m[2].length > 12e6) throw fail('That photo is too large');
    const file = `equip-${token()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`; fs.writeFileSync(path.join(uploadDir(), file), Buffer.from(m[2], 'base64')); // unguessable: uploads are served without login
    x.photos.push({ id: uid(), url: `/uploads/${file}`, at: now(), by: u ? u.name : '' }); return done(x);
  }
  function delPhoto(id, pid) { const x = find(id); const p = x.photos.find((y) => y.id === pid); if (!p) throw fail('Photo not found', 404); x.photos = x.photos.filter((y) => y !== p); dropPhoto(p); return done(x); }
  function addLog(id, b, u) {
    const x = find(id); const text = str(b.text, 2000); if (!text) throw fail('Write what was done'); if (x.log.length >= MAX_LOG) throw fail('This service history is full');
    x.log.push({ id: uid(), date: day(b.date, 'date') || today(), text, jobId: jobAt(b.jobId, x.clientId), by: u ? u.name : '', byId: u ? u.id : '', at: now() }); return done(x);
  }
  function delLog(id, lid, u) {
    const x = find(id); const e = x.log.find((y) => y.id === lid); if (!e) throw fail('Entry not found', 404); if (!boss(u) && !(u && e.byId === u.id)) throw fail('Only the person who wrote this, or someone who can edit jobs or clients, can delete it', 403);
    x.log = x.log.filter((y) => y !== e); return done(x);
  }

  // ---- from a Design Center plan: each piece placed on it becomes its own record. Notes, walls, cable runs and areas aren't equipment ----
  function onDesign(id) {
    const d = (db.designs || []).find((x) => x.id === id); if (!d) throw fail('Design not found', 404);
    let floors = []; try { floors = JSON.parse(d.floors || '[]'); } catch (e) { /* no plans yet */ }
    const N = EQ.apply(db.designSettings || {}); const svc = new Map((db.services || []).map((s) => [s.id, s])); const kinds = new Map();
    const add = (key, name, item) => { const K = kinds.get(key) || { key, name: str(name, 100), items: [] }; K.items.push({ id: item.id, location: str(item.at.filter(Boolean).join(' · '), 100), notes: str(item.note, 1000) }); kinds.set(key, K); };
    const svcName = (k, label) => (svc.get(k.slice(4)) || {}).name || label || 'Removed item';
    for (const f of floors) for (const i of f.items || []) {
      if (i.k === 'note') continue; const at = [floors.length > 1 ? f.name : '', EQ.inRoom(f.shapes || [], i.x, i.y)]; const pin = i.k === 'pin'; const name = pin ? i.label || 'Other equipment' : i.k.startsWith('svc:') ? svcName(i.k, i.label) : (N.KINDS[i.k] || [])[1] || 'Equipment';
      add(pin ? `pin:${name.toLowerCase()}` : i.k, name, { id: `${f.id}/${i.id}`, at: [...at, pin ? '' : i.label, i.zone ? `Zone ${i.zone}` : ''], note: i.note });
      for (const x of (i.rack && i.rack.units) || []) { // what's in a rack, except what's also on the plan (x.it) and the parts nobody services
        if (x.it || ['shelf', 'cable', 'blank'].includes(x.k)) continue; const own = x.k === 'other' ? x.n || 'Other equipment' : x.k.startsWith('svc:') ? svcName(x.k, x.n) : EQ.IN_RACK[x.k] ? N.KINDS[x.k][1] : EQ.RACK[x.k][0];
        add(x.k === 'other' ? `pin:${own.toLowerCase()}` : x.k.startsWith('svc:') || EQ.IN_RACK[x.k] ? x.k : `rack/${x.k}`, own, { id: `${f.id}/${i.id}/${x.id}`, at: [...at, i.label || 'Rack', x.k === 'other' ? '' : x.n] });
      }
    }
    const have = new Set(list().filter((x) => x.designId === d.id).map((x) => x.designItem));
    return { d, kinds: [...kinds.values()].map((K) => ({ ...K, left: K.items.filter((i) => !have.has(i.id)) })) };
  }
  function design(id) {
    const { d, kinds } = onDesign(id); const c = d.clientId && findClient(d.clientId); if (!c) throw fail('Choose the client for this design first');
    const P = propsOf(c); const at = P.find((p) => d.address && addrOf(p) === d.address.trim().toLowerCase()) || (P.length === 1 ? P[0] : null);
    return { id: d.id, name: d.name, clientId: c.id, propertyId: at ? at.id : '', kinds: kinds.map((K) => ({ key: K.key, name: K.name, count: K.items.length, left: K.left.length })) };
  }
  function addDesign(id, b, u) {
    const { d, kinds } = onDesign(id); const at = place({ clientId: d.clientId, propertyId: b.propertyId }); const want = new Set(Array.isArray(b.kinds) ? b.kinds : []);
    const pick = kinds.filter((K) => want.has(K.key)); const n = pick.reduce((s, K) => s + K.left.length, 0); if (!n) throw fail('Choose the equipment to add'); room(n);
    const dates = { installDate: b.installDate, warrantyEnd: b.warrantyEnd }; const jobId = jobAt(b.jobId, d.clientId);
    const made = pick.flatMap((K) => K.left.map((i) => make(at, fields({ name: K.name, location: i.location, notes: i.notes, ...dates }), u, { designId: d.id, designItem: i.id, jobId })));
    list().push(...made); save(); return { added: made.length };
  }

  // clients merged into one: their equipment follows. moved: Map('client id|property id' → the property's id on the kept client)
  function merged(ids, keepId, moved) { for (const x of list()) if (ids.has(x.clientId)) { x.propertyId = moved.get(`${x.clientId}|${x.propertyId}`) || x.propertyId; x.clientId = keepId; } }

  return { list, create, update, remove, addPhoto, delPhoto, addLog, delLog, design, addDesign, merged };
};
