'use strict';
/* ===== Design Center: /design-center (the list) and /design-center/edit?id= (the drawing). Equipment on a blueprint (picture or PDF), an aerial
   photo, a street map or a blank grid; coverage that walls block; cable runs and areas measured to scale; and a draft quote from the list.
   A map becomes a picture with a known scale when it's added, so every plan works the same way. What can be placed: design-equipment.js.
   Server: lib/design-center.js. Everything on a plan is in plan pixels; floor.ft is how many feet one pixel is. ===== */
/* d.free: the free tool on the website (design-free.js), where maps, more plans, printing and quotes open what the full version does */
let DE = window.DesignEquipment.apply(); // with the business's settings (Settings → Design Center) once a design is open
const dcInk = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 172 ? '#0f172a' : '#fff'; }; // an icon that shows on that color
const DC_IC = {
  select: '<path d="m5 3 14 8-6 2-2.5 6z"/>', wall: '<path d="M3 5h18v14H3zM3 12h18M9 5v7M15 12v7"/>', run: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h6a3 3 0 0 0 3-3V9a3 3 0 0 1 1-2.2"/>',
  area: '<path d="M5 6l13-2 2 13-12 3z"/>', measure: '<path d="m3 16 13-13 5 5L8 21z"/><path d="m7 12 2 2M10 9l2 2M13 6l2 2"/>', scale: '<path d="M3 12h18M3 8v8M21 8v8M8 10v4M12 10v4M16 10v4"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', full: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>', upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>', grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/>', chat: '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', tag: '<path d="M20 12l-8 8-9-9V3h8z"/><path d="M7.5 7.5h.01"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};
const DC_FONT = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
const dcId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => b.toString(16).padStart(2, '0')).join('');
const dcFt = (n) => { if (n >= 100) return `${Math.round(n).toLocaleString('en-US')} ft`; const i = Math.round(n * 12); return `${Math.floor(i / 12)}′${i % 12 ? ` ${i % 12}″` : ''}`; };
const dcWhen = (at) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/* ----- the list ----- */
let dcQ = '';
const dcCanSet = () => memberCan('/settings/design-center');
PAGES['/design-center'] = {
  title: 'Design Center',
  async render(main) {
    const { designs } = await api('GET', '/api/designs');
    const card = (d) => {
      const who = d.clientId && byId(D.clients, d.clientId) ? clientName(d.clientId) : '';
      return `<article class="card dcl"><a href="/design-center/edit?id=${d.id}" data-link class="dcl-pic" aria-label="Open ${esc(d.name)}">${d.thumb ? `<img src="${esc(d.thumb)}" alt="" loading="lazy">` : svgIcon(DC_IC.grid, 40)}</a>
<div class="dcl-b"><a href="/design-center/edit?id=${d.id}" data-link class="dcl-n">${esc(d.name)}</a><span class="muted">${esc([who, d.address].filter(Boolean).join(' · ')) || 'No client yet'}</span>
<span class="muted">${d.items} item${d.items === 1 ? '' : 's'}${d.floors > 1 ? ` on ${d.floors} plans` : ''} · Edited ${dcWhen(d.updatedAt)}${d.shared ? ' · Shared' : ''}</span>${d.newComments ? `<a class="dcl-c" href="/design-center/edit?id=${d.id}&comments=1" data-link>${d.newComments} new comment${d.newComments === 1 ? '' : 's'}</a>` : ''}</div>
<div class="dcl-a">${d.quote ? `<a class="btn alt sm" href="/quotes/view?id=${d.quote.id}" data-link>Quote ${esc(d.quote.number)}</a>` : '<span></span>'}<span><button type="button" class="icon-btn" data-act="dcCopy" data-id="${d.id}" title="Make a copy" aria-label="Make a copy of ${esc(d.name)}">${svgIcon(DC_IC.copy, 17)}</button>${d.canDelete ? `<button type="button" class="icon-btn" data-act="dcDelete" data-id="${d.id}" data-name="${esc(d.name)}" title="Delete" aria-label="Delete ${esc(d.name)}">${svgIcon(DC_IC.trash, 17)}</button>` : ''}</span></div></article>`;
    };
    const rows = () => {
      const q = dcQ.trim().toLowerCase();
      return designs.filter((d) => !q || `${d.name} ${d.clientId ? clientName(d.clientId) : ''} ${d.address}`.toLowerCase().includes(q)).map(card).join('') || '<div class="card empty">No designs match that search.</div>';
    };
    main.innerHTML = `<div class="head"><div><h1>Design Center</h1><p class="sub">Place equipment on a blueprint or a map, check what it covers, and turn it into a quote.</p></div><div class="dcl-h">${dcCanSet() ? '<a class="btn alt" href="/settings/design-center" data-link>Settings</a>' : ''}${designs.length ? '<button type="button" class="btn" data-act="dcNew">New design</button>' : ''}</div></div>
${designs.length ? `${designs.length > 6 ? `<input type="search" id="dcSearch" class="dcl-q" placeholder="Search designs" aria-label="Search designs" value="${esc(dcQ)}">` : ''}<div class="dcl-g" id="dcList">${rows()}</div>`
    : `<div class="card dcl-0">${svgIcon(NAV_ICONS['/design-center'], 44)}<h2>Plan the job before you’re on site</h2><p>Upload a floor plan or find the property on a map. Then place cameras, access points, sprinklers, AC units or anything from your price list right where they’ll go.</p><button type="button" class="btn" data-act="dcNew">Start your first design</button></div>`}`;
    const s = $('#dcSearch', main);
    if (s) s.addEventListener('input', () => { dcQ = s.value; $('#dcList', main).innerHTML = rows(); }); else dcQ = '';
  },
};
A.dcNew = () => {
  const mb = modal('New design', `<form><label>Name<input name="name" maxlength="100" required placeholder="Camera layout, backyard irrigation…"></label>
<label>Client (optional)<select name="clientId">${clientOptions('')}</select></label><label>Address (optional, finds the property on the map)<input name="address" maxlength="300" autocomplete="off"></label>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Continue</button></div></form>`);
  const f = $('form', mb); const nameBox = f.elements.name;
  f.elements.clientId.addEventListener('change', () => { const c = byId(D.clients, f.elements.clientId.value); if (c) f.elements.address.value = c.address || ''; });
  nameBox.focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('button.btn:not(.alt)', f); b.disabled = true;
    try { const d = await api('POST', '/api/designs', { name: nameBox.value, clientId: f.elements.clientId.value, address: f.elements.address.value }); closeModal(); navigate('/design-center/edit?id=' + d.id); }
    catch (x) { b.disabled = false; toast(x.message, true); }
  });
};
A.dcCopy = async (d) => { await api('POST', `/api/designs/${d.id}/copy`, {}); toast('Copied'); refresh(); };
A.dcDelete = async (d) => { if (!confirm(`Delete “${d.name}”? This can’t be undone.`)) return; await api('DELETE', '/api/designs/' + d.id); toast('Deleted'); refresh(); };

/* ----- geometry ----- */
// how far along the ray (ox,oy)+(dx,dy) it meets the wall a–b, or null
const dcHit = (ox, oy, dx, dy, a, b) => {
  const ex = b[0] - a[0]; const ey = b[1] - a[1]; const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - ox) * ey - (a[1] - oy) * ex) / den; const u = ((a[0] - ox) * dy - (a[1] - oy) * dx) / den;
  return t > 0.01 && u >= -1e-6 && u <= 1 + 1e-6 ? t : null;
};
const dcSegDist = (p, a, b) => { const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1; const t = Math.max(0, Math.min(1, ((p.x - a[0]) * (b[0] - a[0]) + (p.y - a[1]) * (b[1] - a[1])) / l2)); return Math.hypot(a[0] + t * (b[0] - a[0]) - p.x, a[1] + t * (b[1] - a[1]) - p.y); };
// the outline of what a piece of equipment covers: rays from it, stopped by walls (cameras) or shortened by them (Wi-Fi)
function dcCover(it, cov, walls, ft) {
  const R = (it.r ?? cov.r) / ft; const fov = Math.min(360, it.f ?? cov.f); const from = (it.a || 0) - 90 - fov / 2; const rad = Math.PI / 180;
  const near = cov.t === 'arc' ? [] : walls.filter((w) => dcSegDist(it, w.a, w.b) < R);
  const ang = []; const n = Math.max(8, Math.ceil(fov / 3)); for (let i = 0; i <= n; i++) ang.push(from + (fov * i) / n);
  for (const w of near) for (const p of [w.a, w.b]) { // both sides of each corner, for crisp shadows
    let g = Math.atan2(p[1] - it.y, p[0] - it.x) / rad; while (g < from) g += 360; while (g - 360 >= from) g -= 360;
    for (const e of [-0.05, 0.05]) if (g + e > from && g + e < from + fov) ang.push(g + e);
  }
  ang.sort((a, b) => a - b);
  const pts = ang.map((g) => {
    const dx = Math.cos(g * rad); const dy = Math.sin(g * rad); let reach = R;
    const hits = []; for (const w of near) { const t = dcHit(it.x, it.y, dx, dy, w.a, w.b); if (t !== null && t < R) hits.push([t, w]); }
    hits.sort((a, b) => a[0] - b[0]);
    if (cov.t === 'view') { const h = hits.find(([, w]) => !w.see); if (h) reach = h[0]; }
    else { let last = -1; for (const [t, w] of hits) { if (t >= reach) break; if (t - last < 0.5) continue; last = t; reach = t + (reach - t) * w.pass; } } // two walls meeting at a corner count once
    return `${(it.x + dx * reach).toFixed(1)} ${(it.y + dy * reach).toFixed(1)}`;
  });
  return (fov >= 360 ? 'M' : `M${it.x} ${it.y}L`) + pts.join('L') + 'Z';
}
const dcLen = (pts) => { let n = 0; for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return n; };
const dcArea = (pts) => { let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a) / 2; };
const dcMid = (pts) => { // the point halfway along a line
  let half = dcLen(pts) / 2;
  for (let i = 1; i < pts.length; i++) { const l = dcLen([pts[i - 1], pts[i]]); if (l && l >= half) { const t = half / l; return [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])]; } half -= l; }
  return pts[0];
};
const dcTypes = (t) => ({ wall: DE.WALLS, run: DE.RUNS, area: DE.AREAS }[t]);
const dcSet = (s) => dcTypes(s.t)[s.k];
const dcOn = (t, now) => Object.entries(dcTypes(t)).filter(([k]) => !DE.OFF[t][k] || k === now); // the ones to choose from

/* ----- drawing a plan ----- */
let dcE = null; // the open design
// what's shown and hidden: the business's default, then what was picked on this device since that default last changed
const dcShown = () => { const d = DE.DEFAULTS.show; try { const { base, ...s } = JSON.parse(localStorage.getItem('dcShow')) || {}; return { ...d, ...((base || JSON.stringify(window.DesignEquipment.DEFAULTS.show)) === JSON.stringify(d) ? s : {}) }; } catch (e) { return { ...d }; } };
const dcKind = (k) => { // a kind of equipment, or an item from the price list
  if (k.startsWith('svc:')) { const s = dcE && dcE.d.catalog.find((x) => x.id === k.slice(4)); const G = DE.GROUPS.price; return { g: 'price', name: s ? s.name : 'Price list item', short: '', ic: G[3] || DC_IC.tag, o: {}, c: G[1], d: {} }; }
  const x = DE.KINDS[k] || DE.KINDS.pin; return { g: x[0], name: x[1], short: x[2], ic: x[3], o: x[4], c: x[5], d: x[7] };
};
const dcColor = (k) => dcKind(k).c;
const dcSize = () => ({ s: 0.8, l: 1.3 }[DE.DEFAULTS.size] || 1); // how big markers are

// the drawing as SVG markup. u: plan pixels per screen pixel, so pins, lines and text keep their size on screen at any zoom
function dcMarkup(f, u, show, cache, sel) {
  const segs = f.shapes.filter((s) => s.t === 'wall').flatMap((s) => s.pts.slice(1).map((p, i) => ({ a: s.pts[i], b: p, pass: DE.WALLS[s.k][2], see: DE.WALLS[s.k][3] })));
  const sig = f.ft + JSON.stringify(segs); if (cache.sig !== sig || cache.m.size > 4000) { cache.sig = sig; cache.m = new Map(); }
  const cover = (i, cov, part) => { const key = [i.x, i.y, i.a, i.r, i.f, i.k, part].join(); let d = cache.m.get(key); if (!d) { d = dcCover(part === 1 ? i : { ...i, r: (i.r ?? cov.r) * part }, cov, segs, f.ft); cache.m.set(key, d); } return d; };
  const has = (id) => !!sel && sel.has(id); const line = (s) => 'M' + s.pts.map((p) => p.join(' ')).join('L'); const o = [];
  const text = (x, y, t, size) => `<text x="${x}" y="${y}" font-family="${DC_FONT}" font-size="${size * u}" font-weight="600" text-anchor="middle" fill="#0f172a" stroke="#fff" stroke-width="${3 * u}" stroke-linejoin="round" paint-order="stroke">${esc(t)}</text>`;
  if (show.runs) for (const s of f.shapes) if (s.t === 'area') {
    const [name, c] = dcSet(s); const n = s.pts.length; const cx = s.pts.reduce((v, p) => v + p[0], 0) / n; const cy = s.pts.reduce((v, p) => v + p[1], 0) / n;
    o.push(`<g data-s="${s.id}"><path d="${line(s)}Z" fill="${c}" fill-opacity=".2" stroke="${c}" stroke-width="${(has(s.id) ? 3.5 : 2) * u}" stroke-linejoin="round"/>${show.labels ? text(cx, cy, `${s.label || name} · ${Math.ceil(dcArea(s.pts) * f.ft * f.ft - 0.05).toLocaleString('en-US')} sq ft`, 12) : ''}</g>`);
  }
  if (show.cover) o.push(`<clipPath id="dcclip"><rect width="${f.w}" height="${f.h}"/></clipPath><g clip-path="url(#dcclip)">`);
  if (show.cover) for (const i of f.items) {
    const K = dcKind(i.k); const cov = K.o.cov; if (!cov || i.hide) continue; const c = K.c;
    o.push(`<path d="${cover(i, cov, 1)}" fill="${c}" fill-opacity="${has(i.id) ? 0.24 : 0.14}" stroke="${c}" stroke-opacity=".55" stroke-width="${1.2 * u}" pointer-events="none"/>`);
    if (cov.t === 'wifi') o.push(`<path d="${cover(i, cov, 0.55)}" fill="${c}" fill-opacity=".16" pointer-events="none"/>`); // the stronger part
  }
  if (show.cover) o.push('</g>');
  for (const s of f.shapes) {
    if (s.t === 'area' || (s.t === 'wall' ? !show.walls : !show.runs)) continue;
    const [name, c, dash] = dcSet(s); const w = (s.t === 'wall' ? 5 : 2.5) + (has(s.id) ? 2 : 0); const m = dcMid(s.pts);
    o.push(`<g data-s="${s.id}"><path d="${line(s)}" fill="none" stroke="#000" stroke-opacity="0" stroke-width="${16 * u}" pointer-events="stroke"/><path d="${line(s)}" fill="none" stroke="${c}" stroke-width="${w * u}" stroke-linecap="${s.t === 'wall' ? 'square' : 'round'}" stroke-linejoin="round"${s.t === 'run' && dash ? ` stroke-dasharray="${8 * u} ${6 * u}"` : ''}/>${show.labels && (s.t === 'run' || has(s.id)) ? text(m[0], m[1] - 7 * u, `${s.label || name} · ${dcFt(dcLen(s.pts) * f.ft)}`, 11.5) : ''}</g>`);
  }
  for (const i of f.items) {
    const K = dcKind(i.k); const c = K.c; const S = K.o.size; const on = has(i.id); const m = dcSize(); let half = 15 * u * m; let body;
    if (K.o.free) { // a note: a small yellow card
      const lines = String(i.label || 'Note').split('\n'); const w = (Math.max(...lines.map((l) => l.length)) * 7 + 18) * u; const h = (lines.length * 16 + 10) * u;
      o.push(`<g data-i="${i.id}" transform="translate(${i.x} ${i.y})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${5 * u}" fill="#fef9c3" stroke="${on ? '#2563eb' : '#ca8a04'}" stroke-width="${(on ? 2.5 : 1) * u}"/>${lines.map((l, n) => `<text x="0" y="${-h / 2 + (17 + n * 16) * u}" font-family="${DC_FONT}" font-size="${12.5 * u}" text-anchor="middle" fill="#422006">${esc(l)}</text>`).join('')}</g>`); continue;
    }
    if (S) { // drawn to scale
      const w = (i.sw ?? S[0]) / f.ft; const h = (i.sh ?? S[1]) / f.ft; const ic = Math.max(11 * u, Math.min(w, h, 30 * u) * 0.8); half = Math.max(h / 2, ic * 0.72);
      const outline = K.o.round ? `<ellipse rx="${w / 2}" ry="${h / 2}"` : `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(3 * u, w / 6, h / 6)}"`;
      body = `${outline} transform="rotate(${i.a || 0})" fill="${c}" fill-opacity=".3" stroke="${c}" stroke-width="${2 * u}"/><circle r="${ic * 0.72}" fill="#fff" stroke="${c}" stroke-width="${1.2 * u}"/><g transform="scale(${ic / 24}) translate(-12 -12)" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${K.ic}</g>${on ? `<circle r="${Math.max(ic, Math.hypot(w, h) / 2) + 4 * u}" fill="none" stroke="#2563eb" stroke-width="${2 * u}" stroke-dasharray="${5 * u} ${4 * u}"/>` : ''}`;
    } else {
      const aim = show.cover && !i.hide && K.o.cov && (i.f ?? K.o.cov.f) < 360 ? `<path d="M${-6 * u} ${-13 * u}L0 ${-22 * u}L${6 * u} ${-13 * u}Z" transform="rotate(${i.a || 0})" fill="${c}"/>` : '';
      body = `<g transform="scale(${m})">${aim}${on ? `<circle r="${19 * u}" fill="none" stroke="#2563eb" stroke-width="${2.5 * u}"/>` : ''}<circle r="${15 * u}" fill="${c}" stroke="#fff" stroke-width="${2 * u}"/><g transform="scale(${0.8 * u}) translate(-12 -12)" fill="none" stroke="${dcInk(c)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${K.ic}</g></g>`;
    }
    o.push(`<g data-i="${i.id}" transform="translate(${i.x} ${i.y})">${body}${show.labels && i.label ? text(0, half + 14 * u, i.label, 11.5) : ''}</g>`);
  }
  return o.join('');
}
// the blank grid: a light line every foot, a darker one every 5
const dcGrid = (f, id) => { const p = 1 / f.ft; return `<defs><pattern id="${id}" width="${p * 5}" height="${p * 5}" patternUnits="userSpaceOnUse"><path d="${[1, 2, 3, 4].map((n) => `M${p * n} 0V${p * 5}M0 ${p * n}H${p * 5}`).join('')}" stroke="#e2e8f0" stroke-width="${p / 24}" fill="none"/><path d="M0 0V${p * 5}M0 0H${p * 5}" stroke="#cbd5e1" stroke-width="${p / 9}" fill="none"/></pattern></defs><rect width="${f.w}" height="${f.h}" fill="#fff"/><rect width="${f.w}" height="${f.h}" fill="url(#${id})"/>`; };

// comments on the plan: numbered pins, the same numbers as in the list beside it. The ones that are done show only while they're open
const dcPin = (c, u, t, on, id = '') => `<g ${id ? `data-c="${id}"` : 'pointer-events="none"'} transform="translate(${c.x} ${c.y}) scale(${u})" style="cursor:pointer"><path d="M0 0C-4 -9 -14 -13 -14 -24a14 14 0 1 1 28 0C14 -13 4 -9 0 0Z" fill="${on ? '#2563eb' : '#0f172a'}" stroke="#fff" stroke-width="2"/><text y="-19.5" text-anchor="middle" font-family="${DC_FONT}" font-size="13" font-weight="700" fill="#fff">${t}</text></g>`;
const dcPins = (list, floor, u, open) => (list || []).map((c, n) => (c.floor === floor && (!c.done || c.id === open) ? dcPin(c, u, n + 1, c.id === open, c.id) : '')).join('');

/* ----- the editor ----- */
PAGES['/design-center/edit'] = {
  title: 'Design',
  async render(main) {
    if (dcE) await dcE.leave();
    let d; try { d = await api('GET', '/api/designs/' + encodeURIComponent(qp('id') || '-')); }
    catch (e) { main.innerHTML = `<a class="back" href="/design-center" data-link>← Design Center</a><div class="card"><h2>We couldn’t open this design</h2><p class="muted">${esc(e.message)}</p></div>`; return; }
    dcOpen(main, d);
  },
};

function dcOpen(main, d) {
  DE = window.DesignEquipment.apply(d.settings); const first = (t) => { const k = DE.DEFAULTS[t]; const L = dcOn(t); return DE.OFF[t][k] && L.length ? L[0][0] : k; };
  const E = dcE = { d, fi: 0, sel: new Set(), tool: 'select', kind: '', sub: { wall: first('wall'), run: first('run'), area: first('area') }, pts: [], cur: null, z: 1, tx: 0, ty: 0, undo: [], redo: [], cache: { m: new Map() }, show: dcShown(), grp: 'all', q: '', dirty: false, cm: false, open: '', reply: '', text: '' };
  const usable = (t) => !dcTypes(t) || dcOn(t).length > 0; // every kind of wall, run or area turned off: no such tool
  const ib = (k, ic, l, cls = '') => `<button type="button" class="dc-ib ${cls}" data-dc="${k}" title="${l}" aria-label="${l}">${svgIcon(ic, 18)}</button>`;
  main.innerHTML = `<div class="dc" id="dc"><header class="dc-top"><a class="dc-back" ${d.free ? 'href="/tools/design-center" title="About this tool" aria-label="About this tool"' : 'href="/design-center" data-link title="All designs" aria-label="All designs"'}>${svgIcon(ICONS.back, 20)}</a>
<input class="dc-name" maxlength="100" aria-label="Design name" value="${esc(d.name)}"><button type="button" class="dc-client" data-dc="details"></button><span class="dc-st" role="status"></span>
<span class="dc-sp"></span>${ib('undo', DC_IC.undo, 'Undo')}${ib('redo', DC_IC.redo, 'Redo')}
<details class="menu dc-show"><summary class="dc-ib" title="Show and hide" aria-label="Show and hide">${svgIcon(DC_IC.eye, 18)}</summary><div class="menu-list">${[['cover', 'Coverage and direction'], ['walls', 'Walls'], ['runs', 'Runs and areas'], ['labels', 'Labels']].map(([k, l]) => `<label><input type="checkbox" data-show="${k}" ${E.show[k] ? 'checked' : ''}>${l}</label>`).join('')}</div></details>
${ib('full', DC_IC.full, 'Full screen', 'dc-fs')}
${d.free ? '' : `<button type="button" class="dc-ib dc-cm" data-dc="comments" title="Comments" aria-label="Comments" hidden></button><button type="button" class="btn alt dc-sh" data-dc="share">${svgIcon(DC_IC.share, 16)}Share</button>`}
<details class="menu dc-exp"><summary class="btn alt">Export</summary><div class="menu-list"><button type="button" class="mi" data-dc="png">Download picture</button><button type="button" class="mi" data-dc="print">Print or save as PDF</button></div></details>
<button type="button" class="btn ${d.free ? 'alt ' : ''}dc-lb" data-dc="list" aria-label="Equipment list">${svgIcon(DC_IC.list, 17)}<span>Equipment list</span></button>${d.free ? '<button type="button" class="btn dc-up" data-dc="quote">Make it a quote</button><a class="dc-login" href="/sign-in?next=%2Fdesign-center">Log in</a>' : ''}</header>
<div class="dc-mid"><aside class="dc-pal" aria-label="Equipment"><div class="dc-ph"><input type="search" placeholder="Search equipment" aria-label="Search equipment">${ib('pal', DC_IC.x, 'Close equipment', 'dc-pc')}</div><select aria-label="Type of equipment"><option value="all">All equipment</option>${Object.entries(DE.GROUPS).filter(([k, g]) => !g[2] && (k !== 'price' || d.catalog.length)).map(([k, [n]]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select><div class="dc-pl"></div>${dcCanSet() ? '<a class="dc-ps" href="/settings/design-center" data-link>Choose what shows here</a>' : ''}</aside>
<div class="dc-cv"><svg class="dc-svg" tabindex="0" role="application" aria-label="Plan"><g class="vp"><g class="bg"></g><g class="wd"></g><g class="ov"></g></g></svg>
<nav class="dc-fl" aria-label="Plans"></nav><div class="dc-tip" role="status" hidden></div>
<div class="dc-tb" role="toolbar" aria-label="Tools"><button type="button" class="dc-add" data-dc="pal">${svgIcon(DC_IC.plus, 18)}<span>Add</span></button>${[['select', 'Select', 'V'], ['wall', 'Wall', 'W'], ['run', 'Run', 'C'], ['area', 'Area', 'A'], ['measure', 'Measure', 'M'], ['scale', 'Scale', 'S']].filter(([k]) => usable(k)).map(([k, l, s]) => `<button type="button" data-tool="${k}" title="${l} (${s})">${svgIcon(DC_IC[k], 18)}<span>${l}</span></button>`).join('')}</div>
<div class="dc-zm">${[['in', DC_IC.plus, 'Zoom in'], ['out', DC_IC.minus, 'Zoom out'], ['fit', DC_IC.fit, 'Fit the plan']].map(([k, ic, l]) => `<button type="button" data-dc="${k}" title="${l}" aria-label="${l}">${svgIcon(ic, 17)}</button>`).join('')}</div>
<div class="dc-start" hidden></div></div><aside class="dc-in" aria-label="Details" hidden></aside></div></div>`;
  const root = $('#dc', main); const svg = $('.dc-svg', root); const vp = $('.vp', svg); const bg = $('.bg', svg); const wd = $('.wd', svg); const ov = $('.ov', svg);
  const side = $('.dc-in', root); const tip = $('.dc-tip', root); const stEl = $('.dc-st', root); const pal = $('.dc-pl', root);
  const F = () => d.floors[E.fi]; const item = (id) => F() && F().items.find((i) => i.id === id); const shape = (id) => F() && F().shapes.find((s) => s.id === id);
  const live = () => dcE === E && root.isConnected; const coarse = matchMedia('(pointer:coarse)').matches; const isFull = () => document.body.classList.contains('dc-full');

  /* size: the editor fills the window below whatever is above it, and above the phone's tab bar */
  const fitBox = () => {
    if (!live()) return; if (isFull()) { root.style.height = ''; return; }
    const nav = $('#bnav'); const r = nav && nav.getBoundingClientRect(); const low = r && r.height ? Math.max(0, innerHeight - r.top) : 0;
    root.style.height = Math.max(420, innerHeight - (root.getBoundingClientRect().top + scrollY) - low) + 'px';
  };
  // the details panel takes room on the right: slide the plan over if it would hide what was just picked, and back again when it closes
  let slid = null;
  const reveal = () => {
    if (!F() || g) return; const w = svg.clientWidth; const h = svg.clientHeight - (!side.hidden && getComputedStyle(side).position === 'absolute' ? side.offsetHeight - 60 : 0); const i = E.sel.size === 1 && item([...E.sel][0]);
    if (!i) { if (slid && side.hidden) { if (slid.tx === E.tx && slid.ty === E.ty && slid.z === E.z) { E.tx = slid.x; E.ty = slid.y; } slid = null; } return; }
    const x = i.x * E.z + E.tx; const y = i.y * E.z + E.ty; const nx = Math.max(50, Math.min(w - 60, x)); const ny = Math.max(60, Math.min(h - 110, y)); if (nx === x && ny === y) return;
    const from = slid || { x: E.tx, y: E.ty }; E.tx += nx - x; E.ty += ny - y; slid = { x: from.x, y: from.y, tx: E.tx, ty: E.ty, z: E.z };
  };
  const ro = new ResizeObserver(() => { const z = E.fitted; if (!g && !E.sel.size && z && z[0] === E.z && z[1] === E.tx && z[2] === E.ty) fit(); else reveal(); paint(); }); // a plan that filled the window still does
  ro.observe($('.dc-cv', root)); addEventListener('resize', fitBox);

  /* saving: a moment after each change */
  let timer = 0; let busy = null; let stopped = false;
  const status = (t, bad) => { stEl.textContent = d.free && t === 'Saved' && innerWidth > 900 ? 'Saved in this browser' : t; stEl.classList.toggle('bad', !!bad); };
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(flush, ms); };
  const touch = () => { E.dirty = true; if (!stopped) { status('Saving…'); later(1500); } };
  async function flush() {
    clearTimeout(timer); while (busy) await busy; if (!E.dirty || stopped) return;
    E.dirty = false; busy = save1(); await busy; busy = null;
  }
  async function save1() {
    try { const r = await api('PUT', '/api/designs/' + d.id, { rev: d.rev, name: d.name, clientId: d.clientId, address: d.address, floors: d.floors }); d.rev = r.rev; if (!E.dirty) status('Saved'); }
    catch (x) {
      E.dirty = true; if (!x.data || !x.data.stale) { status('Not saved. Trying again…', true); later(5000); return; }
      stopped = true; status('Not saved', true); if (!live()) return toast(x.message, true);
      const b = modal('This design changed somewhere else', `<p style="margin-top:0">${esc(x.message)}</p><p class="muted">Changes you made here since then can’t be saved.</p><div class="foot"><button type="button" class="btn" id="dcReload">Reload</button></div>`);
      $('#dcReload', b).onclick = () => { closeModal(); E.dirty = false; refresh(); };
    }
  }
  const warn = (e) => { if (E.dirty && !stopped) { flush(); e.preventDefault(); e.returnValue = ''; } }; addEventListener('beforeunload', warn);
  E.leave = async () => { if (dcE === E) dcE = null; gone.disconnect(); ro.disconnect(); removeEventListener('beforeunload', warn); removeEventListener('resize', fitBox); document.removeEventListener('keydown', keys); document.body.classList.remove('dc-full'); await flush(); };
  const gone = new MutationObserver(() => { if (!root.isConnected) E.leave(); }); gone.observe(main, { childList: true }); // went to another page

  /* undo: a copy of the plan before each change */
  const snap = () => JSON.stringify({ items: F().items, shapes: F().shapes, ft: F().ft, scaled: F().scaled });
  let lastKey = ''; let lastAt = 0;
  const mark = (key = '') => { // typing in one box is one step
    const again = key && key === lastKey && Date.now() - lastAt < 1200; lastKey = key; lastAt = Date.now(); if (again) return;
    E.undo.push([F().id, snap()]); if (E.undo.length > 80) E.undo.shift(); E.redo = [];
  };
  const step = (from, to) => {
    const x = from.pop(); if (!x) return; const i = d.floors.findIndex((f) => f.id === x[0]); if (i < 0) return;
    if (i !== E.fi) { E.fi = i; floors(); fit(); }
    to.push([F().id, snap()]); Object.assign(F(), JSON.parse(x[1])); lastKey = ''; E.pts = []; E.sel = new Set([...E.sel].filter((id) => item(id) || shape(id))); showTip(); changed(true);
  };
  const changed = (panel) => { touch(); paint(); if (panel) panelDraw(); else if (E.list && !E.sel.size) panelDraw(); };

  /* drawing */
  let raf = 0; let bgKey = '';
  const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (live()) draw(); }); };
  function draw() {
    const f = F(); $$('[data-tool]', root).forEach((b) => { b.classList.toggle('on', !!f && b.dataset.tool === E.tool); b.disabled = !f; });
    $('[data-dc=undo]', root).disabled = !E.undo.length; $('[data-dc=redo]', root).disabled = !E.redo.length; svg.dataset.tool = E.tool;
    if (!f) { bg.innerHTML = ''; wd.innerHTML = ''; ov.innerHTML = ''; bgKey = ''; return; }
    vp.setAttribute('transform', `translate(${E.tx} ${E.ty}) scale(${E.z})`); const u = 1 / E.z;
    const k = [f.id, f.bg, f.w, f.h, f.bg ? '' : f.ft].join('|'); if (k !== bgKey) { bgKey = k; bg.innerHTML = f.bg ? `<rect width="${f.w}" height="${f.h}" fill="#fff"/><image href="${esc(f.bg)}" width="${f.w}" height="${f.h}" preserveAspectRatio="none"/>` : dcGrid(f, 'dcgrid'); }
    wd.innerHTML = dcMarkup(f, u, E.show, E.cache, E.sel); ov.innerHTML = overlay(f, u) + dcPins(d.comments, f.id, u, E.open);
  }
  const dot = (p, u, extra = '', r = 5) => `<circle cx="${p[0]}" cy="${p[1]}" r="${r * u}" fill="#fff" stroke="#2563eb" stroke-width="${2 * u}" ${extra}/>`;
  const tag = (x, y, t, u) => `<g transform="translate(${x} ${y}) scale(${u})" pointer-events="none"><rect x="${-t.length * 3.8 - 8}" y="-12" width="${t.length * 7.6 + 16}" height="24" rx="6" fill="#0f172a"/><text y="4.5" text-anchor="middle" font-size="13" font-weight="600" fill="#fff">${esc(t)}</text></g>`;
  const turns = (i) => { const o = dcKind(i.k).o; return !!((o.cov && (i.f ?? o.cov.f) < 360) || (o.size && !o.round)); };
  const rotAt = (i, u) => { const S = dcKind(i.k).o.size; const r = S ? Math.max(20 * u, (i.sh ?? S[1]) / F().ft / 2) + 24 * u : 44 * u; const a = ((i.a || 0) - 90) * Math.PI / 180; return [i.x + Math.cos(a) * r, i.y + Math.sin(a) * r]; };
  function overlay(f, u) {
    const o = []; const one = E.sel.size === 1 && E.tool === 'select' ? [...E.sel][0] : ''; const s = one && shape(one); const i = one && item(one);
    if (s) s.pts.forEach((p, n) => o.push(dot(p, u, `data-v="${n}" class="grab"`, coarse ? 9 : 5.5)));
    if (i && turns(i)) { const p = rotAt(i, u); o.push(`<path d="M${i.x} ${i.y}L${p[0]} ${p[1]}" stroke="#2563eb" stroke-width="${1.5 * u}" stroke-dasharray="${4 * u} ${3 * u}" pointer-events="none"/>${dot(p, u, 'data-rot="1" class="grab"', coarse ? 10 : 7)}`); }
    for (const g of E.guide || []) o.push(`<path d="${g[0] === 'x' ? `M${g[1]} 0V${f.h}` : `M0 ${g[1]}H${f.w}`}" stroke="#db2777" stroke-width="${u}" stroke-dasharray="${4 * u} ${4 * u}" pointer-events="none"/>`);
    if (E.box) { const [a, b] = E.box; o.push(`<rect x="${Math.min(a[0], b[0])}" y="${Math.min(a[1], b[1])}" width="${Math.abs(a[0] - b[0])}" height="${Math.abs(a[1] - b[1])}" fill="#2563eb" fill-opacity=".1" stroke="#2563eb" stroke-width="${u}"/>`); }
    if (E.tool === 'place' && E.cur && !coarse) o.push(`<g transform="translate(${E.cur[0]} ${E.cur[1]}) scale(${u * dcSize()})" opacity=".75" pointer-events="none"><circle r="15" fill="${dcColor(E.kind)}" stroke="#fff" stroke-width="2"/><g transform="scale(.8) translate(-12 -12)" fill="none" stroke="${dcInk(dcColor(E.kind))}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${dcKind(E.kind).ic}</g></g>`);
    if (E.pts.length) {
      const two = E.tool === 'measure' || E.tool === 'scale'; const c = two ? '#db2777' : dcSet({ t: E.tool, k: E.sub[E.tool] })[1]; const pts = E.cur && !(two && E.pts.length > 1) ? [...E.pts, E.cur] : E.pts;
      o.push(`<path d="M${pts.map((p) => p.join(' ')).join('L')}${E.tool === 'area' && pts.length > 2 ? 'Z' : ''}" fill="${E.tool === 'area' ? c : 'none'}" fill-opacity=".15" stroke="${c}" stroke-width="${3 * u}" stroke-linejoin="round" pointer-events="none"/>${E.pts.map((p) => dot(p, u, 'pointer-events="none"')).join('')}`);
      if (pts.length > 1 && E.tool !== 'scale') { const [a, b] = pts.slice(-2); const l = dcLen([a, b]) * f.ft; if (l > 0) o.push(tag((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 20 * u, `${f.scaled ? '' : 'about '}${dcFt(l)}`, u)); }
    }
    return o.join('');
  }
  function fit() { const f = F(); const r = svg.getBoundingClientRect(); if (!f || !r.width) return; const p = r.width < 600 ? 14 : 44; E.z = Math.min((r.width - 2 * p) / f.w, (r.height - 2 * p - 70) / f.h); E.tx = (r.width - f.w * E.z) / 2; E.ty = (r.height - 40 - f.h * E.z) / 2; E.fitted = [E.z, E.tx, E.ty]; paint(); }
  const zoom = (k, cx, cy) => { const r = svg.getBoundingClientRect(); cx ??= r.width / 2; cy ??= r.height / 2; const z = Math.min(12, Math.max(0.03, E.z * k)); E.tx = cx - (cx - E.tx) * (z / E.z); E.ty = cy - (cy - E.ty) * (z / E.z); E.z = z; paint(); };
  const at = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - E.tx) / E.z, (e.clientY - r.top - E.ty) / E.z]; };
  const r1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];

  /* tools */
  const DRAWS = ['wall', 'run', 'area'];
  const TIPS = { place: () => `Click the plan to place: ${dcKind(E.kind).name}`, wall: () => 'Click along the wall, double-click to finish', run: () => 'Click along the route, double-click to finish', area: () => 'Click around the area, double-click to finish', measure: () => 'Click two points to measure', scale: () => 'Click both ends of something you know the length of, like a wall or a doorway' };
  function setTool(t, kind = '') {
    if (!F()) return; if (E.pts.length > 1 && DRAWS.includes(E.tool)) finish();
    Object.assign(E, { tool: t, kind, pts: [], cur: null, guide: null }); if (t !== 'select' && E.sel.size) { E.sel = new Set(); panelDraw(); }
    showTip(); palDraw(); paint();
  }
  function showTip() {
    const f = F(); const t = TIPS[E.tool]; tip.hidden = !f || (!t && f.scaled); tip.classList.toggle('warn', !t); if (tip.hidden) return;
    if (!t) { tip.innerHTML = '<span><strong>Set the scale</strong> so coverage and lengths are right.</span><button type="button" class="btn sm" data-tool="scale">Set scale</button>'; return; }
    let s = t(); if (coarse) s = s.replace('double-click to finish', 'then tap Done').replace(/\bClick\b/g, 'Tap'); const T = dcTypes(E.tool);
    tip.innerHTML = `${T ? `<select aria-label="Type">${dcOn(E.tool).map(([k, v]) => `<option value="${k}" ${E.sub[E.tool] === k ? 'selected' : ''}>${esc(v[0])}</option>`).join('')}</select>` : ''}<span>${esc(s)}</span><button type="button" class="btn alt sm" data-dc="done">Done</button>`;
  }
  tip.addEventListener('change', (e) => { if (e.target.matches('select')) { E.sub[E.tool] = e.target.value; paint(); } });
  function finish() {
    const t = E.tool; const pts = E.pts.map(r1); E.pts = []; if (pts.length < (t === 'area' ? 3 : 2)) return paint();
    mark(); F().shapes.push({ id: dcId(), t, k: E.sub[t], pts }); changed(true);
  }
  function snapPt(p, e) { // onto a nearby corner or end, or straight across, down or at 45° from the last point
    let bd = 11 / E.z; let best = null; const last = E.pts[E.pts.length - 1]; const tryPt = (q) => { const g = dcLen([p, q]); if (g < bd) { bd = g; best = q; } };
    for (const s of F().shapes) s.pts.forEach(tryPt); E.pts.slice(0, -1).forEach(tryPt); if (E.tool === 'run') for (const i of F().items) tryPt([i.x, i.y]);
    if (best) return [...best]; if (!last || (E.tool !== 'wall' && E.tool !== 'area' && !e.shiftKey)) return p;
    const dx = p[0] - last[0]; const dy = p[1] - last[1]; const a = Math.atan2(dy, dx); const sn = Math.round(a / (Math.PI / 4)) * (Math.PI / 4); const len = Math.hypot(dx, dy);
    return e.shiftKey || Math.abs(a - sn) < 0.07 ? [last[0] + Math.cos(sn) * len, last[1] + Math.sin(sn) * len] : p;
  }
  function autoLabel(k) { // AP 1, AP 2… across every plan in the design
    const K = dcKind(k); if (K.o.free) return 'Note'; if (k === 'pin') return K.name; const base = K.short || K.name.slice(0, 24); let n = 0; if (!DE.DEFAULTS.number) return base;
    for (const f of d.floors) for (const i of f.items) { const l = i.label || ''; if (l.startsWith(base + ' ') && /^\d+$/.test(l.slice(base.length + 1))) n = Math.max(n, +l.slice(base.length + 1)); }
    return `${base} ${n + 1}`;
  }
  function place(k, p, pick) {
    if (p[0] < 0 || p[1] < 0 || p[0] > F().w || p[1] > F().h) return toast('Place it on the plan itself', true);
    mark(); const [x, y] = r1(p); const i = { id: dcId(), k, x, y, a: 0, label: autoLabel(k), ...dcKind(k).d }; const o = dcKind(k).o; const free = o.free; // d: the sizes and range chosen in settings
    if (o.cov && (i.f ?? o.cov.f) < 360) i.a = (Math.round((Math.atan2(F().h / 2 - y, F().w / 2 - x) * 180 / Math.PI + 90) / 5) * 5 + 360) % 360; // cameras start out facing the middle of the plan
    F().items.push(i);
    if (free || pick) { if (E.tool !== 'select') setTool('select'); E.sel = new Set([i.id]); }
    changed(true); reveal(); if (free) { const t = $('textarea', side); if (t) { t.focus(); t.select(); } }
  }
  function click(p, e) {
    if (E.tool === 'place') return place(E.kind, p); const q = snapPt(p, e);
    if (E.tool === 'measure') { if (E.pts.length > 1) E.pts = []; E.pts.push(q); return paint(); }
    if (E.tool === 'scale') { if (E.pts.length > 1) return; E.pts.push(q); paint(); if (E.pts.length === 2) askScale(); return; }
    const last = E.pts[E.pts.length - 1]; if (last && dcLen([last, q]) < 4 / E.z) return finish(); // the second click of a double-click
    if (E.tool === 'area' && E.pts.length > 2 && dcLen([E.pts[0], q]) < 11 / E.z) return finish();
    E.pts.push(q); paint();
  }
  function askScale() {
    const px = dcLen(E.pts); if (px < 3) { E.pts = []; return paint(); } const now = F().scaled ? Math.round(px * F().ft * 12) : 0;
    const b = modal('How long is that?', `<form><p class="muted" style="margin-top:0">Type the real distance between the two points you picked. A longer distance gives a more exact scale.</p><div class="row"><label>Feet<input name="ft" type="number" min="0" step="any" inputmode="decimal" value="${now ? Math.floor(now / 12) : ''}"></label><label>Inches<input name="inch" type="number" min="0" step="any" inputmode="decimal" value="${now ? now % 12 : ''}"></label></div><div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Set scale</button></div></form>`);
    const f = $('form', b).elements; f.ft.focus();
    $('form', b).addEventListener('submit', (e) => {
      e.preventDefault(); const n = (Number(f.ft.value) || 0) + (Number(f.inch.value) || 0) / 12; if (!(n > 0)) return toast('Enter a length', true); if (n / px >= 1000) return toast('That length is too long for this plan', true);
      mark(); F().ft = n / px; F().scaled = true; closeModal(); setTool('select'); changed(true); toast('Scale set');
    });
    const o = $('#overlay'); const mo = new MutationObserver(() => { if (!o.isConnected) { mo.disconnect(); if (E.tool === 'scale') { E.pts = []; paint(); } } }); mo.observe(document.body, { childList: true }); // closed without setting it
  }

  /* pointer: one finger or the mouse draws, selects or moves the view; two fingers zoom */
  const ptr = new Map(); let g = null;
  const pair = () => { const [a, b] = [...ptr.values()]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
  svg.addEventListener('pointerdown', (e) => {
    if (!F() || e.button > 1) return; svg.focus({ preventScroll: true }); svg.setPointerCapture(e.pointerId); ptr.set(e.pointerId, e); const p = at(e);
    if (ptr.size === 2) { if (g && g.undo) step(E.undo, []); g = { m: 'pinch', ...pair() }; E.box = null; return; }
    if (ptr.size > 2) return; const base = { sx: e.clientX, sy: e.clientY, p, tx: E.tx, ty: E.ty, moved: false };
    const pin = E.tool === 'select' && !e.button && e.target.closest('[data-c]'); if (pin) { g = null; return DO.comments(null, pin.dataset.c); }
    if (E.tool !== 'select' || e.button === 1 || E.space) { g = { ...base, m: 'pan', tap: e.button === 0 && !E.space && E.tool !== 'select' }; return; }
    const h = e.target.closest('[data-rot],[data-v]'); const hit = e.target.closest('[data-i],[data-s]');
    if (h) { const id = [...E.sel][0]; g = h.dataset.rot ? { ...base, m: 'rot', i: item(id) } : { ...base, m: 'vert', s: shape(id), n: +h.dataset.v }; return; }
    if (!hit) { g = e.shiftKey ? { ...base, m: 'box' } : { ...base, m: 'pan', clear: true }; return; }
    const id = hit.dataset.i || hit.dataset.s;
    if (e.shiftKey) { if (!E.sel.delete(id)) E.sel.add(id); g = null; panelDraw(); return paint(); }
    if (!E.sel.has(id)) { E.sel = new Set([id]); panelDraw(); paint(); }
    g = { ...base, m: 'move', main: item(id), from: [...E.sel].map((x) => { const i = item(x); if (i) return { i, x: i.x, y: i.y }; const s = shape(x); return { s, pts: s.pts.map((q) => [...q]) }; }) };
  });
  function moveSel(dx, dy, free) { // lines up with other equipment as it goes (hold Alt to turn that off)
    let ax = dx; let ay = dy; E.guide = null;
    if (g.main && !free) {
      const m = g.from.find((o) => o.i === g.main); let bx = 6 / E.z; let by = bx; const gd = [];
      for (const o of F().items) { if (E.sel.has(o.id)) continue; const vx = o.x - (m.x + dx); const vy = o.y - (m.y + dy); if (Math.abs(vx) < bx) { bx = Math.abs(vx); ax = dx + vx; gd[0] = ['x', o.x]; } if (Math.abs(vy) < by) { by = Math.abs(vy); ay = dy + vy; gd[1] = ['y', o.y]; } }
      E.guide = gd.filter(Boolean);
    }
    for (const o of g.from) { if (o.i) [o.i.x, o.i.y] = r1([o.x + ax, o.y + ay]); else o.s.pts = o.pts.map((q) => r1([q[0] + ax, q[1] + ay])); }
  }
  svg.addEventListener('pointermove', (e) => {
    if (!F()) return; if (ptr.has(e.pointerId)) ptr.set(e.pointerId, e); const p = at(e);
    if (g && g.m === 'pinch') { if (ptr.size < 2) return; const n = pair(); const r = svg.getBoundingClientRect(); E.tx += n.x - g.x; E.ty += n.y - g.y; if (g.d) zoom(n.d / g.d, n.x - r.left, n.y - r.top); Object.assign(g, n); return; }
    if (!g) { if (E.tool !== 'select') { E.cur = E.tool === 'place' ? p : snapPt(p, e); paint(); } return; }
    if (!g.moved) { if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < (e.pointerType === 'touch' ? 8 : 4)) return; g.moved = true; if (['move', 'rot', 'vert'].includes(g.m)) { mark(); g.undo = true; } }
    if (g.m === 'pan') { E.tx = g.tx + e.clientX - g.sx; E.ty = g.ty + e.clientY - g.sy; }
    else if (g.m === 'move') moveSel(p[0] - g.p[0], p[1] - g.p[1], e.altKey);
    else if (g.m === 'rot') { const st = e.shiftKey ? 45 : 5; const a = Math.round((Math.atan2(p[1] - g.i.y, p[0] - g.i.x) * 180 / Math.PI + 90) / st) * st; g.i.a = ((a % 360) + 360) % 360; }
    else if (g.m === 'vert') { let q = p; let bd = 10 / E.z; for (const s of F().shapes) if (s !== g.s) for (const v of s.pts) { const l = dcLen([v, p]); if (l < bd) { bd = l; q = v; } } g.s.pts[g.n] = r1(q); }
    else if (g.m === 'box') E.box = [g.p, p];
    paint();
  });
  const up = (e) => {
    if (!ptr.delete(e.pointerId)) return; const was = g; if (was && was.m === 'pinch') { if (!ptr.size) g = null; return; }
    g = null; if (was && was.m === 'move' && !was.moved) reveal(); E.guide = null; const box = E.box; E.box = null; if (!was || !F()) return; if (was.undo) return changed(true); if (e.type === 'pointercancel') return paint();
    if (was.m === 'pan' && !was.moved) { if (was.tap) return click(was.p, e); if (was.clear && E.sel.size) { E.sel = new Set(); panelDraw(); } }
    if (box) { const [a, b] = box; const inn = (x, y) => x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1]); for (const i of F().items) if (inn(i.x, i.y)) E.sel.add(i.id); for (const s of F().shapes) if (s.pts.every((q) => inn(q[0], q[1]))) E.sel.add(s.id); panelDraw(); }
    paint();
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', (e) => { if (!F()) return; e.preventDefault(); const r = svg.getBoundingClientRect(); const dy = Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode ? 16 : 1))); zoom(Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.003)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

  /* keyboard */
  function back() { // Escape: one step out at a time
    if (E.pts.length) { E.pts = []; paint(); } else if (E.tool !== 'select') setTool('select'); else if (E.sel.size) { E.sel = new Set(); panelDraw(); paint(); } else if (isFull()) full();
  }
  const del = () => { if (!E.sel.size) return; mark(); F().items = F().items.filter((i) => !E.sel.has(i.id)); F().shapes = F().shapes.filter((s) => !E.sel.has(s.id)); E.sel = new Set(); changed(true); };
  const dup = () => {
    if (!E.sel.size) return; mark(); const o = 26 / E.z; const ids = [];
    for (const id of E.sel) { const i = item(id); const n = { ...(i || shape(id)), id: dcId() }; if (i) { n.x += o; n.y += o; if (!dcKind(i.k).o.free) n.label = autoLabel(i.k); F().items.push(n); } else { n.pts = n.pts.map((q) => [q[0] + o, q[1] + o]); F().shapes.push(n); } ids.push(n.id); }
    E.sel = new Set(ids); changed(true);
  };
  function nudge(k, big) {
    mark('nudge'); const n = (big ? 10 : 1) / E.z; const dx = { arrowleft: -n, arrowright: n }[k] || 0; const dy = { arrowup: -n, arrowdown: n }[k] || 0;
    for (const id of E.sel) { const i = item(id); if (i) { i.x += dx; i.y += dy; } else for (const q of shape(id).pts) { q[0] += dx; q[1] += dy; } } changed();
  }
  const HOT = { v: 'select', w: 'wall', c: 'run', a: 'area', m: 'measure', s: 'scale' };
  function keys(e) {
    if (!live() || !F() || $('#overlay') || e.target.closest('input,textarea,select,[contenteditable]')) return; const k = e.key.toLowerCase(); const onBtn = !!e.target.closest('button,summary,a');
    if (e.metaKey || e.ctrlKey) {
      const f = { z: () => (e.shiftKey ? step(E.redo, E.undo) : step(E.undo, E.redo)), y: () => step(E.redo, E.undo), d: dup, a: () => { E.sel = new Set([...F().items, ...F().shapes].map((x) => x.id)); panelDraw(); paint(); } }[k];
      if (f) { e.preventDefault(); f(); } return;
    }
    if (e.altKey) return;
    if (k === 'escape') back(); else if (k === 'enter') { if (E.pts.length && !onBtn && DRAWS.includes(E.tool)) finish(); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); if (E.pts.length) { E.pts.pop(); paint(); } else del(); }
    else if (k === ' ') { if (!onBtn) { e.preventDefault(); E.space = true; svg.classList.add('pan'); } }
    else if (k === '0') fit(); else if (k === '=' || k === '+') zoom(1.25); else if (k === '-') zoom(0.8);
    else if (k.startsWith('arrow')) { if (E.sel.size) { e.preventDefault(); nudge(k, e.shiftKey); } }
    else if (HOT[k] && usable(HOT[k])) setTool(HOT[k]);
  }
  document.addEventListener('keydown', keys); const unspace = () => { E.space = false; svg.classList.remove('pan'); }; svg.addEventListener('blur', unspace); root.addEventListener('keyup', (e) => { if (e.key === ' ') unspace(); });

  /* equipment: drag it onto the plan, or click it and then click the plan as many times as needed */
  function palDraw() {
    const q = E.q.trim().toLowerCase(); const G = { price: d.catalog.map((s) => ['svc:' + s.id, s.name]) }; for (const [k, v] of Object.entries(DE.KINDS)) if (!v[6]) (G[v[0]] = G[v[0]] || []).push([k, v[1]]);
    const top = pal.scrollTop; pal.innerHTML = Object.entries(DE.GROUPS).filter(([k, g]) => !g[2] && (E.grp === 'all' || E.grp === k)).map(([gk, [n]]) => {
      const hit = (G[gk] || []).filter(([, l]) => !q || `${l} ${n}`.toLowerCase().includes(q)); if (!hit.length) return '';
      return `<h4>${esc(n)}</h4><div class="dc-pg">${hit.slice(0, 60).map(([k, name]) => `<button type="button" data-k="${esc(k)}" class="${E.tool === 'place' && E.kind === k ? 'on' : ''}" title="${esc(name)}"><i style="background:${dcColor(k)};color:${dcInk(dcColor(k))}">${svgIcon(dcKind(k).ic, 18)}</i><span>${esc(name)}</span></button>`).join('')}</div>${hit.length > 60 ? `<p class="muted">Search to see the other ${hit.length - 60}.</p>` : ''}`;
    }).join('') || `<p class="muted">${!q ? 'No equipment is turned on.' : `Nothing matches.${DE.KINDS.pin[6] ? '' : ` Use “${esc(DE.KINDS.pin[1])}” under ${esc(DE.GROUPS.other[0])} and type its name.`}`}</p>`; pal.scrollTop = top;
  }
  $('.dc-ph input', root).addEventListener('input', (e) => { E.q = e.target.value; palDraw(); });
  $('.dc-pal>select', root).addEventListener('change', (e) => { E.grp = e.target.value; pal.scrollTop = 0; palDraw(); });
  let dragged = false;
  pal.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-k]'); if (!b || e.pointerType !== 'mouse' || e.button || !F()) return; const k = b.dataset.k; let ghost = null; dragged = false;
    const mv = (m) => { if (!ghost) { if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return; ghost = document.createElement('div'); ghost.className = 'dc-ghost'; ghost.style.background = dcColor(k); ghost.style.color = dcInk(dcColor(k)); ghost.innerHTML = svgIcon(dcKind(k).ic, 22); document.body.appendChild(ghost); } ghost.style.transform = `translate(${m.clientX - 18}px,${m.clientY - 18}px)`; };
    const end = (m) => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!ghost) return; ghost.remove(); dragged = true; setTimeout(() => { dragged = false; }); const t = document.elementFromPoint(m.clientX, m.clientY); if (m.type === 'pointerup' && live() && t && t.closest('.dc-svg')) place(k, at(m), true); };
    addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
  pal.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b || dragged) return; if (!F()) return toast('Choose what you’re drawing on first', true); root.classList.remove('pal-open'); if (E.tool === 'place' && E.kind === b.dataset.k) setTool('select'); else setTool('place', b.dataset.k); });

  /* right side: what's selected, or the equipment list */
  const priceSel = (key) => `<select data-price="${key}" aria-label="Price list item"><option value="">Not linked to your price list</option>${d.catalog.map((s) => `<option value="${esc(s.id)}" ${d.links[key] === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
  const head = (t) => `<div class="dc-ih"><h3>${esc(t)}</h3>${ib('close', DC_IC.x, 'Close')}</div>`;
  const acts = '<div class="dc-ia"><button type="button" class="btn alt sm" data-dc="dup">Duplicate</button><button type="button" class="btn alt sm dc-del" data-dc="del">Delete</button></div>';
  const slider = (k, l, v, lo, hi, u) => `<label>${l}<span class="dc-n"><input type="range" data-p="${k}" min="${lo}" max="${hi}" step="${k === 'r' ? 1 : 5}" value="${v}" aria-label="${l}"><input type="number" data-p="${k}" min="0" step="any" value="${Math.round(v * 10) / 10}" aria-label="${l}"><em>${u}</em></span></label>`;
  // hide what one piece of equipment, or everything selected, covers
  const hider = (list) => { const L = list.filter((i) => i && dcKind(i.k).o.cov); return L.length ? `<label class="dc-ck"><input type="checkbox" data-hide="1" ${L.some((i) => !i.hide) ? 'checked' : ''}>Show coverage and direction</label>${E.show.cover ? '' : '<p class="muted">Coverage is hidden for the whole plan. Turn it back on with the eye button at the top.</p>'}` : ''; };
  function itemPanel(i) {
    const K = dcKind(i.k); const c = K.o.cov; const S = K.o.size; const o = [head(K.name)];
    o.push(K.o.free ? `<label>Text<textarea data-p="label" rows="3" maxlength="80">${esc(i.label)}</textarea></label>` : `<label>${i.k === 'pin' ? 'What is it?' : 'Label'}<input data-p="label" maxlength="80" value="${esc(i.label)}"></label>`);
    if (c) o.push(hider([i]));
    if (c) o.push(slider('r', { wifi: 'Range with no walls', view: 'Sees up to', arc: 'Reach' }[c.t], i.r ?? c.r, 1, Math.max(150, i.r || 0), 'ft'));
    if (c && c.t !== 'wifi') o.push(slider('f', c.t === 'view' ? 'Field of view' : 'Spread', i.f ?? c.f, 10, 360, '°'));
    if (S) o.push(`<div class="row"><label>Width (ft)<input type="number" data-p="sw" min="0.1" step="any" value="${i.sw ?? S[0]}"></label><label>Depth (ft)<input type="number" data-p="sh" min="0.1" step="any" value="${i.sh ?? S[1]}"></label></div>`);
    if (turns(i)) o.push(slider('a', 'Direction', i.a || 0, 0, 355, '°'));
    if (!K.o.free && !d.free) o.push(`<label>Notes for the crew<textarea data-p="note" rows="3" maxlength="1000" placeholder="Mount height, model, where the cable goes…">${esc(i.note || '')}</textarea></label>`);
    if (c && c.t === 'wifi') o.push('<p class="muted">Walls you draw shorten the range. This is an estimate: real signal depends on the equipment and the building.</p>');
    if (c && c.t === 'view') o.push('<p class="muted">Walls you draw block the view. Glass doesn’t.</p>');
    if (!K.o.free && i.k !== 'pin' && !i.k.startsWith('svc:') && d.catalog.length) o.push(`<label>On quotes, use this price list item${priceSel(i.k)}</label>`);
    return o.join('') + acts;
  }
  function shapePanel(s) {
    const T = dcTypes(s.t); const f = F(); const o = [head({ wall: 'Wall', run: 'Run', area: 'Area' }[s.t])];
    o.push(`<p class="dc-big">${s.t === 'area' ? `${Math.ceil(dcArea(s.pts) * f.ft * f.ft - 0.05).toLocaleString('en-US')} sq ft` : dcFt(dcLen(s.pts) * f.ft)}</p><label>Type<select data-sk="1">${dcOn(s.t, s.k).map(([k, v]) => `<option value="${k}" ${k === s.k ? 'selected' : ''}>${esc(v[0])}</option>`).join('')}</select></label>`);
    if (s.t !== 'wall') { o.push(`<label>Label<input data-p="label" maxlength="80" value="${esc(s.label || '')}" placeholder="${esc(T[s.k][0])}"></label>`); if (d.catalog.length) o.push(`<label>On quotes, use this price list item (priced per ${s.t === 'run' ? 'foot' : 'square foot'})${priceSel(`${s.t}/${s.k}`)}</label>`); }
    return o.join('') + acts;
  }
  function panelDraw() {
    const ids = [...E.sel]; const top = side.scrollTop; if (!ids.length && E.cm) { side.hidden = false; side.innerHTML = commentsPanel(); side.scrollTop = top; return; } if (!F() || (!ids.length && !E.list)) { side.hidden = true; side.innerHTML = ''; return reveal(); }
    side.hidden = false; const i = item(ids[0]); side.innerHTML = !ids.length ? listPanel() : ids.length > 1 ? head(`${ids.length} selected`) + '<p class="muted">Drag any of them to move them together.</p>' + hider(ids.map(item)) + acts : i ? itemPanel(i) : shapePanel(shape(ids[0])); side.scrollTop = top;
  }
  /* what the client wrote on the shared design, and our answers */
  const cmBtn = () => { const b = $('.dc-cm', root); if (!b) return; const n = d.comments.filter((c) => !c.done).length; b.hidden = !d.comments.length && !(d.share && d.share.comments); b.innerHTML = svgIcon(DC_IC.chat, 18) + (n ? `<b>${n}</b>` : ''); b.setAttribute('aria-label', `Comments${n ? ` (${n} open)` : ''}`); };
  function commentsPanel() {
    const say = (c) => `<p class="dcc-m"><strong>${esc(c.name || 'Your team')}</strong><time>${dcWhen(c.at)}</time></p><p class="dcc-t">${esc(c.text)}</p>`; const on = d.share && d.share.comments;
    const rows = d.comments.map((c, n) => { const f = c.floor && d.floors.find((x) => x.id === c.floor); return `<li class="${c.done ? 'done' : ''} ${E.open === c.id ? 'on' : ''}" data-c="${c.id}"><i>${n + 1}</i><div>${say(c)}${!f || d.floors.length > 1 ? `<p class="muted">${f ? esc(f.name) : 'On the whole design'}</p>` : ''}${(c.replies || []).map((r) => `<div class="dcc-r">${say(r)}</div>`).join('')}
${E.reply === c.id ? `<form class="dcc-f"><textarea name="text" rows="3" maxlength="1000" required aria-label="Your reply">${esc(E.text)}</textarea><div><button class="btn sm">Reply</button><button type="button" class="btn alt sm" data-cm="cancel">Cancel</button></div></form>` : `<p class="dcc-a">${on ? '<button type="button" class="link-btn" data-cm="reply">Reply</button>' : ''}<button type="button" class="link-btn" data-cm="done">${c.done ? 'Reopen' : 'Mark as done'}</button><button type="button" class="link-btn" data-cm="remove">Delete</button></p>`}</div></li>`; }).join('');
    return head('Comments') + (rows ? `<ol class="dcc">${rows}</ol>` : '<p class="muted">No comments yet. You’ll get an alert when someone comments on this design.</p>') + (on ? `<p class="muted">${rows ? 'They see your replies on the shared page.' : ''}</p>` : '<p class="muted">Comments are off, so nobody can add new ones. Turn them on under <button type="button" class="link-btn" data-dc="share">Share</button>.</p>');
  }
  const cmPost = async (b) => { try { d.comments = (await api('POST', `/api/designs/${d.id}/comments`, b)).comments; return true; } catch (x) { toast(x.message, true); return false; } };
  side.addEventListener('click', async (e) => {
    const li = e.target.closest('.dcc [data-c]'); if (!li || e.target.closest('form') && !e.target.closest('[data-cm]')) return; const id = li.dataset.c; const k = (e.target.closest('[data-cm]') || { dataset: {} }).dataset.cm; const c = d.comments.find((x) => x.id === id);
    if (!k) return DO.comments(null, id, true); if (k === 'cancel') { E.reply = ''; E.text = ''; } if (k === 'reply') { E.reply = id; E.text = ''; }
    if (k === 'done' && !(await cmPost({ id, done: !c.done }))) return; if (k === 'remove' && (!confirm('Delete this comment and its replies? This can’t be undone.') || !(await cmPost({ id, remove: true })))) return;
    cmBtn(); panelDraw(); paint(); if (k === 'reply') $('.dcc-f textarea', side).focus();
  });
  side.addEventListener('submit', async (e) => { if (!e.target.matches('.dcc-f')) return; e.preventDefault(); const b = $('button', e.target); b.disabled = true; if (!(await cmPost({ id: E.reply, text: E.text }))) { b.disabled = false; return; } E.reply = ''; E.text = ''; panelDraw(); });
  const tally = () => {
    const T = new Map(); const add = (key, k, name, q, u, c) => { const x = T.get(key) || { key, k, name, q: 0, u, c }; x.q += q; T.set(key, x); };
    for (const f of d.floors) {
      for (const i of f.items) if (i.k === 'pin') add('pin:' + (i.label || '').toLowerCase(), 'pin', i.label || 'Other equipment', 1, '', dcColor('pin')); else if (i.k !== 'note') add(i.k, i.k, dcKind(i.k).name, 1, '', dcColor(i.k));
      for (const s of f.shapes) if (s.t !== 'wall') add(`${s.t}/${s.k}`, '', dcSet(s)[0], s.t === 'run' ? dcLen(s.pts) * f.ft : dcArea(s.pts) * f.ft * f.ft, s.t === 'run' ? 'ft' : 'sq ft', dcSet(s)[1]);
    }
    return [...T.values()];
  };
  function listPanel() {
    const T = tally(); const cl = d.clientId && byId(D.clients, d.clientId); const linkable = (x) => d.catalog.length && !/^(svc|pin):/.test(x.key);
    const list = T.map((x) => `<div><i style="background:${x.c};color:${dcInk(x.c)}">${x.k ? svgIcon(dcKind(x.k).ic, 15) : ''}</i><strong>${esc(x.name)}</strong><b>${x.u ? `${Math.ceil(x.q - 0.05).toLocaleString('en-US')} ${x.u}` : x.q}</b>${linkable(x) ? priceSel(x.key) : ''}</div>`).join('');
    const quote = d.free ? '<div class="dc-q"><button type="button" class="btn" data-dc="quote">Make it a quote</button><p class="muted">The full Design Center puts these quantities on a quote at your prices.</p></div>' : !d.canQuote ? '' : `<div class="dc-q">${d.quote ? `<p>Quoted: <a href="/quotes/view?id=${d.quote.id}" data-link>${esc(d.quote.number)}</a></p>` : ''}${cl ? '' : '<p class="muted">Choose a client to make a quote. <button type="button" class="link-btn" data-dc="details">Choose client</button></p>'}<button type="button" class="btn" data-dc="quote" ${T.length && cl ? '' : 'disabled'}>${d.quote ? 'Create another quote' : 'Create quote'}</button><p class="muted">Makes a draft with these quantities. Items linked to your price list come in with their price; you set the rest.</p></div>`;
    return head('Equipment list') + (list ? `<div class="dc-ls">${list}</div>` : '<p class="muted">Nothing placed yet.</p>') + quote + (d.free ? '' : '<button type="button" class="btn alt dc-only" data-dc="share">Share</button>') + '<button type="button" class="btn alt dc-only" data-dc="png">Download picture</button>'; // phones have no Export menu
  }
  side.addEventListener('input', (e) => {
    if (e.target.closest('.dcc-f')) { E.text = e.target.value; return; }
    const k = e.target.dataset.p; const id = [...E.sel][0]; const x = k && (item(id) || shape(id)); if (!x) return;
    if (k === 'label' || k === 'note') { mark(id + k); x[k] = e.target.value; return changed(); }
    const v = Number(e.target.value); if (e.target.value === '' || !Number.isFinite(v) || (v <= 0 && k !== 'a')) return;
    mark(id + k); x[k] = k === 'a' ? ((v % 360) + 360) % 360 : k === 'f' ? Math.min(360, Math.max(5, v)) : v; $$(`[data-p="${k}"]`, side).forEach((o) => { if (o !== e.target) o.value = v; }); changed();
  });
  side.addEventListener('change', async (e) => {
    const t = e.target; if (t.dataset.hide) { mark(); for (const id of E.sel) { const i = item(id); if (i && dcKind(i.k).o.cov) { if (t.checked) delete i.hide; else i.hide = true; } } return changed(true); }
    if (t.dataset.sk) { mark(); shape([...E.sel][0]).k = t.value; return changed(true); }
    if (!t.dataset.price) return;
    try { d.links = await api('PUT', '/api/designs/links', { kind: t.dataset.price, serviceId: t.value }); toast(t.value ? 'Saved. New quotes will use it' : 'Unlinked'); } catch (x) { toast(x.message, true); panelDraw(); }
  });

  /* plans */
  const pick3 = `<div class="dc-3">${[['upload', DC_IC.upload, 'Blueprint or floor plan', 'A PDF, a picture, or a photo of the plan'], ['map', DC_IC.map, 'Map', d.free ? 'The property from above. In the full version' : 'The property from above, or a street map'], ['blank', DC_IC.grid, 'Blank grid', 'Draw the space yourself']].map(([k, ic, t, s]) => `<button type="button" data-start="${k}">${svgIcon(ic, 28)}<strong>${t}</strong><span>${s}</span></button>`).join('')}</div>`;
  function floors() {
    const n = $('.dc-fl', root); n.hidden = !d.floors.length; n.innerHTML = d.floors.map((f, i) => `<button type="button" class="${i === E.fi ? 'on' : ''}" data-f="${i}">${esc(f.name)}</button>`).join('') + '<button type="button" data-dc="floor" aria-label="Rename or delete this plan" title="Rename or delete this plan">⋯</button><button type="button" data-dc="addfloor">+ Add plan</button>';
    const st = $('.dc-start', root); st.hidden = !!d.floors.length; if (!st.hidden && !st.innerHTML) st.innerHTML = `<h2>What are you drawing on?</h2>${pick3}${d.free ? '<button type="button" class="link-btn" data-start="example">Or look around an example</button>' : ''}`; showTip();
  }
  const goFloor = (i) => { Object.assign(E, { fi: i, sel: new Set(), pts: [], tool: 'select', cur: null }); floors(); fit(); palDraw(); panelDraw(); };
  function addFloor(f) { if (d.floors.length >= 20) return toast('Up to 20 plans in a design', true); const base = f.name; for (let n = 2; d.floors.some((x) => x.name === f.name); n++) f.name = `${base} ${n}`; d.floors.push({ id: dcId(), items: [], shapes: [], bg: '', credit: '', ...f }); goFloor(d.floors.length - 1); touch(); }
  const nextName = (n) => (d.floors.length && n === 'Plan 1' ? `Plan ${d.floors.length + 1}` : n);
  const upload = (file) => dcUpload(file, addFloor).catch((x) => { closeModal(); toast(x.message || 'That file couldn’t be opened', true); });
  function start(k) {
    closeModal(); if (k === 'example') return addFloor(window.dcFree.example()); if (k === 'map') return d.free ? window.dcFree.up('map') : dcMap(d, addFloor);
    if (k === 'upload') { const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,image/png,image/jpeg,image/webp'; i.onchange = () => { if (i.files[0]) upload(i.files[0]); }; return i.click(); }
    const b = modal('Blank grid', '<form><p class="muted" style="margin-top:0">How big is the space? Leave some room around it.</p><div class="row"><label>Width (feet)<input name="w" type="number" min="5" max="2000" value="' + DE.DEFAULTS.gridW + '" required></label><label>Length (feet)<input name="h" type="number" min="5" max="2000" value="' + DE.DEFAULTS.gridH + '" required></label></div><div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Create</button></div></form>');
    $('form', b).addEventListener('submit', (e) => {
      e.preventDefault(); const w = Number(e.target.elements.w.value); const h = Number(e.target.elements.h.value); if (Math.max(w, h) / Math.min(w, h) > 14) return toast('That’s too long and thin. Make the short side bigger.', true);
      const px = 2000 / Math.max(w, h); closeModal(); addFloor({ name: nextName('Plan 1'), src: 'blank', w: Math.round(w * px), h: Math.round(h * px), ft: 1 / px, scaled: true });
    });
  }
  root.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  root.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) { e.preventDefault(); upload(f); } });
  function floorMenu() {
    const f = F(); const b = modal('This plan', `<form><label>Name<input name="name" maxlength="60" required value="${esc(f.name)}"></label><div class="foot"><button type="button" class="btn danger" id="dcFd" style="margin-right:auto">Delete plan</button><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
    $('form', b).addEventListener('submit', (e) => { e.preventDefault(); f.name = e.target.elements.name.value.trim() || f.name; closeModal(); floors(); touch(); });
    $('#dcFd', b).onclick = () => { if (!confirm(`Delete “${f.name}” and everything on it? This can’t be undone.`)) return; d.floors.splice(E.fi, 1); E.undo = E.undo.filter((x) => x[0] !== f.id); E.redo = E.redo.filter((x) => x[0] !== f.id); closeModal(); goFloor(Math.max(0, E.fi - 1)); touch(); };
  }

  /* the rest of the top bar */
  const clientDraw = () => { const c = d.clientId && byId(D.clients, d.clientId); $('.dc-client', root).textContent = c ? c.name : 'Add client'; };
  function details() {
    const b = modal('Design details', `<form><label>Client<select name="clientId">${clientOptions(d.clientId)}</select></label><label>Address<input name="address" maxlength="300" autocomplete="off" value="${esc(d.address)}"></label><div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`); const f = $('form', b).elements;
    f.clientId.addEventListener('change', () => { const c = byId(D.clients, f.clientId.value); if (c && c.address) f.address.value = c.address; });
    $('form', b).addEventListener('submit', (e) => { e.preventDefault(); d.clientId = f.clientId.value; d.address = f.address.value.trim(); closeModal(); clientDraw(); touch(); panelDraw(); });
  }
  const full = () => { document.body.classList.toggle('dc-full'); fitBox(); setTimeout(fit, 30); };
  async function quote(btn) {
    if (d.free) return window.dcFree.up('quote'); if (d.quote && !confirm(`This design already has quote ${d.quote.number}. Create another one?`)) return; btn.disabled = true;
    try {
      await flush(); if (E.dirty) throw new Error('This design hasn’t saved yet. Check your connection and try again.');
      const q = await api('POST', `/api/designs/${d.id}/quote`, {}); toast(q.unpriced ? `Quote ${q.number} created. ${q.unpriced} item${q.unpriced === 1 ? ' needs' : 's need'} a price` : `Quote ${q.number} created`); navigate('/quotes/edit?id=' + q.id);
    } catch (x) { btn.disabled = false; toast(x.message, true); }
  }
  /* sharing: comments on or off first, then by email, by text, or the link itself */
  async function share() {
    try { await flush(); if (E.dirty) throw new Error('This design hasn’t saved yet. Check your connection and try again.'); if (!d.floors.length) throw new Error('Add a plan to this design before you share it'); } catch (x) { return toast(x.message, true); }
    const c = d.clientId ? byId(D.clients, d.clientId) : null; const S = () => d.share; const on = { comments: !!(S() && S().comments), save: !!(S() && S().save) }; const noText = phoneTexts() ? '' : !c ? 'To text it, choose the client for this design first.' : !c.phone ? `To text it, add a phone number for ${c.name} first.` : c.smsConsent ? '' : notAgreed;
    const post = async (b) => { const r = await api('POST', `/api/designs/${d.id}/share`, { show: E.show, ...b }); d.share = r.share; cmBtn(); if (E.cm) panelDraw(); return r.draft; };
    const mb = modal('Share design', ''); const sent = (o) => { if (o.share) d.share = o.share; };
    // for: without it the label belongs to the "i" button, the first control in it, and the switch opens the description
    const opt = (k, name, text) => `<label class="sw-row" for="dcOn-${k}"><span>${name} <button type="button" class="est-i" data-info aria-expanded="false" aria-label="What is ${name}?" title="What is ${name}?">i</button><small class="muted" hidden>${text}</small></span><input type="checkbox" class="sw" id="dcOn-${k}" data-on="${k}" ${on[k] ? 'checked' : ''}><i></i></label>`;
    const show = () => {
      const s = S(); const last = s && s.sent.length ? [...s.sent].reverse().filter((x, i, l) => l.findIndex((y) => y.to === x.to) === i).slice(0, 3) : [];
      mb.innerHTML = `<div class="dc-share"><p class="muted">People with the link can look at the plan and its equipment list, and see changes you make later. They can’t edit it, and they don’t see prices or notes for the crew.</p>
${opt('comments', 'Allow comments', 'They can point at a spot on the plan and write to you. You get an alert and can reply.')}${opt('save', 'Allow saving and printing', 'They can download a picture, print the plans or save them as a PDF.')}
<div class="dc-sb"><button type="button" class="btn" data-sh="email">Email it</button>${planHas('sms') ? `<button type="button" class="btn" data-sh="text" ${noText ? 'disabled' : ''}>Text it</button>` : ''}<button type="button" class="btn alt" data-sh="copy">Copy link</button></div>${planHas('sms') && noText ? `<p class="muted">${esc(noText)}</p>` : ''}
${s ? `<input class="dc-url" readonly aria-label="Link" value="${esc(s.url)}"><p class="muted">${last.length ? `Sent to ${last.map((x) => esc(/@/.test(x.to) ? x.to : fmtUsPhone(x.to))).join(', ')} on ${dcWhen(last[0].at)}. ` : ''}${s.viewedAt ? `First opened ${dcWhen(s.viewedAt)}.` : 'Not opened yet.'}</p><button type="button" class="link-btn dc-stop" data-sh="stop">Stop sharing</button>` : ''}</div>`;
    };
    show();
    mb.onchange = async (e) => { const k = e.target.dataset.on; if (!k) return; on[k] = e.target.checked; if (!S()) return; try { await post({ [k]: on[k] }); toast(`${k === 'save' ? 'Saving and printing are' : 'Comments are'} ${on[k] ? 'on' : 'off'}`); } catch (x) { on[k] = !on[k]; e.target.checked = on[k]; toast(x.message, true); } };
    mb.onclick = async (e) => {
      const q = e.target.closest('[data-info]'); if (q) { e.preventDefault(); const p = q.nextElementSibling; p.hidden = !p.hidden; q.setAttribute('aria-expanded', !p.hidden); return; }
      const u = e.target.closest('.dc-url'); if (u) return u.select(); const b = e.target.closest('[data-sh]'); if (!b) return; const k = b.dataset.sh; if (k === 'stop' && !confirm('Stop sharing this design? The link stops working for everyone who has it. Comments stay here.')) return; b.disabled = true;
      try {
        if (k === 'stop') { await post({ off: true }); toast('This design isn’t shared any more'); return show(); }
        const dr = await post({ ...on });
        if (k === 'copy') { show(); const i = $('.dc-url', mb); i.select(); try { await navigator.clipboard.writeText(S().url); toast('Link copied'); } catch (x) { toast('Copy the link from the box'); } return; }
        if (k === 'text') { closeModal(); return textPage({ title: 'Text this design', c, start: dr.text, stay: true, send: async (text, phones) => { const r = await api('POST', `/api/designs/${d.id}/text`, { text, phones }); sent(r); return r.results; } }); }
        const m = modal('Email this design', `<form><label>To<input name="to" type="text" inputmode="email" autocomplete="off" required value="${esc((c && c.email) || '')}" placeholder="name@example.com"></label><label>Subject<input name="subject" maxlength="200" required value="${esc(dr.subject)}"></label><label>Message<textarea name="message" rows="5" maxlength="4000" required>${esc(dr.message)}</textarea></label><p class="muted">A button that opens the design goes under your message.${on.comments ? ' Comments are on.' : ''} Separate several addresses with commas.</p><div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Send email</button></div></form>`);
        const f = $('form', m); if (!f.elements.to.value) f.elements.to.focus();
        f.addEventListener('submit', async (ev) => {
          ev.preventDefault(); const go = $('.foot .btn:not(.alt)', f); go.disabled = true;
          try { const r = await api('POST', `/api/designs/${d.id}/email`, { to: f.elements.to.value, subject: f.elements.subject.value, message: f.elements.message.value }); sent(r); closeModal(); const bad = r.results.filter((x) => x.status === 'failed'); toast(bad.length ? `Not sent to ${bad.map((x) => x.to).join(', ')}` : r.results.some((x) => x.status === 'simulated') ? 'Email recorded, not delivered (no email provider connected)' : 'Email sent', !!bad.length); }
          catch (x) { go.disabled = false; toast(x.message, true); }
        });
      } catch (x) { b.disabled = false; toast(x.message, true); }
    };
  }
  const exp = (print) => dcExport(E, print).catch((x) => toast(x.message, true));
  const DO = {
    share, comments: (b, id, stay) => { // from the button (open or close), a pin, or the comment itself: goes to its spot
      if (!id && E.cm && !side.hidden && !E.sel.size) return DO.close(); E.cm = true; E.list = false; E.sel = new Set(); E.open = id && !(stay && E.open === id) ? id : ''; const c = E.open && d.comments.find((x) => x.id === id);
      if (c && c.floor) { const i = d.floors.findIndex((f) => f.id === c.floor); if (i >= 0 && i !== E.fi) goFloor(i); }
      const all = E.fitted && E.fitted[0] === E.z && E.fitted[1] === E.tx && E.fitted[2] === E.ty; panelDraw(); if (c && c.floor && c.floor === (F() || {}).id && !(all && getComputedStyle(side).position !== 'absolute')) { const w = svg.clientWidth; const h = svg.clientHeight - (getComputedStyle(side).position === 'absolute' ? side.offsetHeight - 60 : 0); const x = c.x * E.z + E.tx; const y = c.y * E.z + E.ty; if (x < 40 || y < 60 || x > w - 40 || y > h - 100) { E.tx += w / 2 - x; E.ty += h / 2 - y; } }
      const li = E.open && $('.dcc .on', side); if (li && !stay) li.scrollIntoView({ block: 'nearest' }); paint(); if (d.comments.some((x) => !x.team)) cmPost({ read: true });
    },
    undo: () => step(E.undo, E.redo), redo: () => step(E.redo, E.undo), in: () => zoom(1.3), out: () => zoom(1 / 1.3), fit, full, del, dup, details, quote, floor: floorMenu, png: () => exp(false), print: () => (d.free ? window.dcFree.up('print') : exp(true)),
    done: () => { if (E.pts.length > 1 && DRAWS.includes(E.tool)) finish(); else setTool('select'); }, close: () => { E.list = false; E.cm = false; E.open = ''; E.sel = new Set(); panelDraw(); paint(); }, pal: () => root.classList.toggle('pal-open'),
    list: () => { E.list = side.hidden || E.sel.size > 0 || E.cm; E.cm = false; E.open = ''; E.sel = new Set(); panelDraw(); paint(); }, addfloor: () => { if (d.free) return window.dcFree.up('floors'); const m = modal('Add a plan', `<p class="muted" style="margin-top:0">Another floor, a different building, or the yard.</p>${pick3}`, true); m.addEventListener('click', (x) => { const y = x.target.closest('[data-start]'); if (y) start(y.dataset.start); }); },
  };
  root.addEventListener('click', (e) => {
    const s = e.target.closest('[data-start]'); if (s) return start(s.dataset.start); const f = e.target.closest('[data-f]'); if (f) return goFloor(+f.dataset.f);
    const t = e.target.closest('[data-tool]'); if (t && t !== svg) return setTool(t.dataset.tool); const b = e.target.closest('[data-dc]'); if (!b) return;
    const mn = b.closest('details.menu'); if (mn) mn.open = false; DO[b.dataset.dc](b);
  });
  root.addEventListener('change', (e) => { if (e.target.dataset.show) { E.show[e.target.dataset.show] = e.target.checked; try { localStorage.setItem('dcShow', JSON.stringify({ ...E.show, base: JSON.stringify(DE.DEFAULTS.show) })); } catch (x) { /* private window */ } paint(); panelDraw(); } if (e.target.matches('.dc-name')) { d.name = e.target.value.trim() || d.name; e.target.value = d.name; touch(); } });
  $('.dc-name', root).addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  d.comments = d.comments || []; cmBtn(); clientDraw(); palDraw(); floors(); status(d.floors.length ? 'Saved' : ''); setTimeout(() => { if (live()) { fitBox(); fit(); paint(); if (!d.free && qp('comments')) DO.comments(); } }, 30); // after the Beta bar goes in above
}

/* ----- a blueprint: a picture, or a page of a PDF (drawn here in the browser with pdf.js) ----- */
let dcPdf = null;
const dcLoadPdf = () => dcPdf || (dcPdf = new Promise((ok, no) => {
  const base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/'; const s = document.createElement('script'); s.src = base + 'pdf.min.js';
  s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js'; ok(window.pdfjsLib); }; s.onerror = () => { dcPdf = null; no(new Error('The PDF reader couldn’t load. Check your connection and try again.')); }; document.head.appendChild(s);
}));
const DC_MAX = 3200; // the longest side of a stored plan
async function dcStore(c, add, f) { const r = await api('POST', '/api/designs/plan', { dataUrl: c.toDataURL('image/jpeg', 0.86) }); add({ w: c.width, h: c.height, bg: r.url, ...f }); }
const dcCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return [c, x]; };
const dcImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That picture couldn’t be opened. Use a PDF, PNG, JPG or WebP.')); i.src = src; });
const dcBlobImg = async (blob) => { const u = URL.createObjectURL(blob); try { return await dcImg(u); } finally { URL.revokeObjectURL(u); } };
async function dcUpload(file, add) {
  const name = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Floor plan'; const plan = (c, n) => dcStore(c, add, { name: n, src: 'upload', ft: 60 / Math.max(c.width, c.height), scaled: false }); // until the scale is set: about 60 feet across
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    const i = await dcBlobImg(file); const k = Math.min(1, DC_MAX / Math.max(i.naturalWidth, i.naturalHeight)); if (Math.min(i.naturalWidth, i.naturalHeight) * k < 100) throw new Error('That picture is too small to draw on');
    const [c, x] = dcCanvas(i.naturalWidth * k, i.naturalHeight * k); x.drawImage(i, 0, 0, c.width, c.height); toast('Adding the plan…'); return plan(c, name);
  }
  const mb = modal('Choose a page', '<p class="muted">Opening the PDF…</p>', true); const lib = await dcLoadPdf(); let doc;
  try { doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise; } // isEvalSupported off: a PDF can't run scripts here
  catch (e) { throw new Error(e && e.name === 'PasswordException' ? 'That PDF has a password. Save a copy without one and try again.' : 'That PDF couldn’t be opened'); }
  const page = async (n, side) => { const p = await doc.getPage(n); const v = p.getViewport({ scale: 1 }); const vp = p.getViewport({ scale: side / Math.max(v.width, v.height) }); const [c, x] = dcCanvas(vp.width, vp.height); await p.render({ canvasContext: x, viewport: vp }).promise; return c; };
  const use = async (n) => { mb.innerHTML = '<p class="muted">Adding the plan…</p>'; await plan(await page(n, DC_MAX), doc.numPages > 1 ? `Page ${n}` : name); closeModal(); };
  if (doc.numPages === 1) return use(1);
  const max = Math.min(doc.numPages, 60); let picked = false;
  mb.innerHTML = `<p class="muted" style="margin-top:0">Pick the page to draw on. You can add more pages later with + Add plan.</p><div class="dc-pp">${Array.from({ length: max }, (_, i) => `<button type="button" data-n="${i + 1}"><span></span>Page ${i + 1}</button>`).join('')}</div>`;
  mb.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b && !picked) { picked = true; use(+b.dataset.n).catch((x) => { closeModal(); toast(x.message, true); }); } });
  for (let n = 1; n <= max && !picked && mb.isConnected; n++) { const c = await page(n, 260); const s = $(`[data-n="${n}"] span`, mb); if (s) s.appendChild(c); }
}

/* ----- a map: aerial photos from the US Geological Survey (public domain, US only) or OpenStreetMap streets. The part on screen is saved as the
   plan's picture, with its scale worked out from where it is ----- */
const DC_R = 20037508.342789244; const DC_Q = '?bboxSR=3857&imageSR=3857&format=jpg&f=image';
const DC_AIR = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export' + DC_Q; // quick: what the map shows
const DC_SHARP = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage' + DC_Q; // sharper, but slow at times: tried once for the saved picture
async function dcMap(d, add) {
  const mb = modal('Find the property', `<form class="dc-mf"><input name="q" placeholder="Street address, city, state" aria-label="Address" autocomplete="off" value="${esc(d.address)}"><button class="btn alt">Find</button></form><div class="dc-mt" role="group" aria-label="Map type">${[['aerial', 'Aerial photo'], ['street', 'Street map']].map(([k, l]) => `<button type="button" class="${k === DE.DEFAULTS.map ? 'on' : ''}" data-m="${k}">${l}</button>`).join('')}<span class="muted">Zoom until the property fills the box.${DE.DEFAULTS.map === 'aerial' ? ' The saved photo is sharper.' : ''}</span></div><div class="dc-map"></div><div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button type="button" class="btn" id="dcUse">Use this area</button></div>`, true);
  mb.closest('.modal').classList.add('dc-mw'); let L; try { L = await loadLeaflet(); } catch (e) { return toast(e.message, true); } if (!mb.isConnected) return;
  const map = L.map($('.dc-map', mb), { zoomSnap: 0.5, maxZoom: 21 }).setView([39.5, -98.35], 4); let mode = DE.DEFAULTS.map; const box = $('.dc-mf input', mb);
  const Air = L.TileLayer.extend({ getTileUrl(c) { const s = (2 * DC_R) / 2 ** c.z; if (c.z <= 16) return `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${c.z}/${c.y}/${c.x}`; return `${DC_AIR}&size=256,256&bbox=${[c.x * s - DC_R, DC_R - (c.y + 1) * s, (c.x + 1) * s - DC_R, DC_R - c.y * s].join(',')}`; } });
  const layers = { aerial: new Air('', { maxZoom: 21, attribution: 'Imagery: USGS, USDA' }), street: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 21, maxNativeZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }) };
  layers[mode].addTo(map); setTimeout(() => map.invalidateSize(), 60);
  $('.dc-mt', mb).addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === mode) return; map.removeLayer(layers[mode]); mode = b.dataset.m; layers[mode].addTo(map); $$('[data-m]', mb).forEach((x) => x.classList.toggle('on', x === b)); $('.dc-mt .muted', mb).textContent = 'Zoom until the property fills the box.' + (mode === 'aerial' ? ' The saved photo is sharper.' : ''); });
  let pin = null;
  const go = async () => {
    const q = box.value.trim(); if (!q) return; const b = $('.dc-mf .btn', mb); b.disabled = true;
    try { const p = await api('GET', '/api/designs/place?address=' + encodeURIComponent(q)); if (!mb.isConnected) return; if (pin) pin.remove(); pin = L.circleMarker([p.lat, p.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#dc2626', fillOpacity: 1 }).addTo(map); map.setView([p.lat, p.lng], 19); }
    catch (x) { toast(x.message, true); } b.disabled = false;
  };
  $('.dc-mf', mb).addEventListener('submit', (e) => { e.preventDefault(); go(); }); if (d.address) go(); else box.focus();
  async function grab() {
    const z = map.getZoom(); const sz = map.getSize(); const pb = map.getPixelBounds(); const k = Math.min(4, 2000 / Math.max(sz.x, sz.y)); const w = Math.round(sz.x * k); const h = Math.round(sz.y * k); const [c, x] = dcCanvas(w, h);
    const res = (2 * DC_R) / (256 * 2 ** z); // projected meters in one screen pixel
    if (mode === 'aerial') {
      const at = `&size=${w},${h}&bbox=${[pb.min.x * res - DC_R, DC_R - (pb.min.y + sz.y) * res, (pb.min.x + sz.x) * res - DC_R, DC_R - pb.min.y * res].join(',')}`; let got = false;
      for (const [base, ms] of [[DC_SHARP, 15e3], [DC_AIR, 30e3]]) {
        try {
          const stop = new AbortController(); const t = setTimeout(() => stop.abort(), ms); let b; try { const r = await fetch(base + at, { signal: stop.signal }); b = await r.blob(); if (!r.ok || !b.type.startsWith('image/')) continue; } finally { clearTimeout(t); }
          x.drawImage(await dcBlobImg(b), 0, 0, w, h); const [, px] = dcCanvas(12, 12); px.drawImage(c, 0, 0, 12, 12); const v = [...px.getImageData(0, 0, 12, 12).data].filter((_, n) => n % 4 !== 3);
          if (Math.max(...v) - Math.min(...v) > 12) { got = true; break; } // one flat color: no photo of this place there
        } catch (e) { /* too slow or not there: the next one */ }
      }
      if (!got) throw new Error('The aerial photo didn’t load. Try again, or use the street map.');
    } else {
      const tz = Math.min(19, Math.round(z)); const T = 256 * 2 ** (z - tz) * k; const x0 = pb.min.x * k; const y0 = pb.min.y * k; const n = 2 ** tz; const jobs = [];
      const tile = async (i, j) => { const im = new Image(); im.crossOrigin = 'anonymous'; await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('The map didn’t load. Try again in a moment.')); im.src = `https://tile.openstreetmap.org/${tz}/${((i % n) + n) % n}/${j}.png`; }); x.drawImage(im, i * T - x0, j * T - y0, T + 0.6, T + 0.6); };
      for (let i = Math.floor(x0 / T); i * T < x0 + w; i++) for (let j = Math.max(0, Math.floor(y0 / T)); j * T < y0 + h && j < n; j++) jobs.push(tile(i, j)); await Promise.all(jobs);
    }
    const credit = mode === 'aerial' ? 'Imagery: USGS, USDA' : '© OpenStreetMap contributors'; x.font = '20px system-ui,sans-serif'; const tw = x.measureText(credit).width; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(w - tw - 20, h - 32, tw + 20, 32); x.fillStyle = '#334155'; x.fillText(credit, w - tw - 10, h - 10);
    const ft = (res * Math.cos(map.getCenter().lat * Math.PI / 180) * 3.280839895) / k; await dcStore(c, add, { name: mode === 'aerial' ? 'Site' : 'Map', src: mode, credit, ft, scaled: true });
  }
  $('#dcUse', mb).addEventListener('click', async (e) => {
    if (map.getZoom() < 14) return toast('Zoom in closer to the property first', true); const btn = e.target; btn.disabled = true; btn.textContent = 'Getting the photo…';
    try { await grab(); map.remove(); closeModal(); } catch (err) { btn.disabled = false; btn.textContent = 'Use this area'; toast(err.message || 'The map didn’t load', true); }
  });
}

/* ----- a picture of the plan with a title and its equipment underneath: downloaded, or every plan printed ----- */
function dcSheetRows(f) {
  const T = new Map(); const row = (key, n, c, u) => { if (!T.has(key)) T.set(key, { n, c, u, q: 0, l: [] }); return T.get(key); };
  for (const i of f.items) { if (i.k === 'note') continue; const pin = i.k === 'pin'; const r = row(pin ? 'pin:' + i.label : i.k, pin ? i.label || 'Other equipment' : dcKind(i.k).name, dcColor(i.k), ''); r.q++; if (!pin && i.label) r.l.push(i.label); }
  for (const s of f.shapes) if (s.t !== 'wall') row(s.t + s.k, dcSet(s)[0], dcSet(s)[1], s.t === 'run' ? 'ft' : 'sq ft').q += s.t === 'run' ? dcLen(s.pts) * f.ft : dcArea(s.pts) * f.ft * f.ft;
  return [...T.values()];
}
const dcSay = (E, k) => (E.d.words && E.d.words[k]) || k; // in the client's language on a shared design
async function dcSheet(E, f) {
  const k = Math.min(2, 2400 / Math.max(f.w, f.h)); const W = Math.round(f.w * k); const H = Math.round(f.h * k); const u = Math.max(W, H) / 1300; const free = E.d.free; const rows = free ? [] : dcSheetRows(f);
  const cols = W > 1000 * u ? 2 : 1; const cw = W / cols; const rh = 26 * u; const top = 74 * u; const foot = rows.length ? Math.ceil(rows.length / cols) * rh + 34 * u : (free ? 40 : 20) * u; const [c, x] = dcCanvas(W, top + H + foot);
  const font = (s, b) => { x.font = `${b ? 700 : 400} ${s * u}px ${DC_FONT}`; }; const clip = (t, w) => { if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
  const cl = E.d.clientId && byId(D.clients, E.d.clientId); x.fillStyle = '#0f172a'; font(24, 1); x.fillText(clip(E.d.name + (E.d.floors.length > 1 ? ` · ${f.name}` : ''), W * 0.62), 20 * u, 34 * u);
  font(14); x.fillStyle = '#475569'; x.fillText(clip([cl && cl.name, E.d.address].filter(Boolean).join(' · '), W * 0.62), 20 * u, 57 * u);
  x.textAlign = 'right'; x.fillText(clip(company.name || '', W * 0.32), W - 20 * u, 34 * u); x.fillText(f.scaled ? dcSay(E, 'Plan is {width} wide').replace('{width}', dcFt(f.w * f.ft)) : dcSay(E, 'Not to scale'), W - 20 * u, 57 * u); x.textAlign = 'left';
  if (f.bg) x.drawImage(await dcImg(f.bg), 0, top, W, H);
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${f.w} ${f.h}">${f.bg ? '' : dcGrid(f, 'g')}${dcMarkup(f, u / k, E.show, { m: new Map() }, null)}</svg>`; x.drawImage(await dcImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)), 0, top, W, H);
  rows.forEach((r, i) => {
    const cx = (i % cols) * cw + 20 * u; const y = top + H + 34 * u + Math.floor(i / cols) * rh; x.fillStyle = r.c; x.beginPath(); x.arc(cx + 6 * u, y - 5 * u, 6 * u, 0, 7); x.fill();
    x.fillStyle = '#0f172a'; font(15, 1); const t = clip(`${r.u ? `${Math.ceil(r.q - 0.05).toLocaleString('en-US')} ${r.u}` : r.q}  ${r.n}`, cw - 50 * u); x.fillText(t, cx + 20 * u, y); const tw = x.measureText(t).width; const room = cw - tw - 70 * u;
    font(12); x.fillStyle = '#64748b'; if (r.l.length && room > 60 * u) x.fillText(clip(r.l.join(', '), room), cx + 30 * u + tw, y);
  });
  if (free) { font(14); x.fillStyle = '#475569'; x.fillText(`Made with ${window.dcFree.product} · ${window.dcFree.site}`, 20 * u, top + H + 26 * u); }
  return c;
}
async function dcExport(E, print) {
  const f = E.d.floors[E.fi]; if (!f) throw new Error('Choose what you’re drawing on first');
  if (!print) {
    const c = await dcSheet(E, f); const b = await new Promise((ok) => { c.toBlob(ok, 'image/png'); }); if (!b) throw new Error(dcSay(E, 'The picture couldn’t be made'));
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ((E.d.name + (E.d.floors.length > 1 ? ' ' + f.name : '')).replace(/[^\w -]+/g, '').trim() || 'design') + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); return;
  }
  const w = window.open('', '_blank'); if (!w) throw new Error(dcSay(E, 'Your browser blocked the print window. Allow pop-ups for this site and try again.'));
  w.document.write(`<!doctype html><title>${esc(E.d.name)}</title><style>@page{margin:10mm}body{margin:0}img{display:block;max-width:100%;max-height:96vh;margin:0 auto;page-break-after:always}img:last-child{page-break-after:auto}p{font:16px system-ui;padding:20px}</style><p>${esc(dcSay(E, 'Getting your design ready…'))}</p>`);
  try {
    const imgs = []; for (const x of E.d.floors) imgs.push((await dcSheet(E, x)).toDataURL('image/jpeg', 0.92));
    w.document.body.innerHTML = imgs.map((s) => `<img src="${s}" alt="">`).join(''); await Promise.all([...w.document.images].map((i) => i.decode().catch(() => {}))); w.focus(); w.print();
  } catch (x) { w.close(); throw x; }
}
