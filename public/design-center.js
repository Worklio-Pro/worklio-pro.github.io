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
  room: '<path d="M4 4h16v16h-7M4 4v16h4"/><path d="M8 20a5 5 0 0 1 5-5v5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>', print: '<path d="M7 8V3h10v5M7 17H4V8h16v9h-3"/><path d="M7 14h10v7H7z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.600-1.700"/>', off: '<path d="M3 3l18 18M10.600 5.100A10 10 0 0 1 12 5c6.500 0 10 7 10 7a17 17 0 0 1-3 3.800M6.300 6.300A17 17 0 0 0 2 12s3.500 7 10 7a10 10 0 0 0 5-1.400"/>',
  rack: '<rect x="4" y="3" width="16" height="18" rx="1.500"/><path d="M4 9h16M4 15h16M7.500 6h.01M7.500 12h.01M7.500 18h.01"/>', alarm: '<path d="M12 3l7.500 3v5.500c0 4.500-3 8-7.500 9.500-4.500-1.500-7.500-5-7.500-9.500V6zM12 8v4M12 15.500h.01"/>',
  down: '<path d="m6 9 6 6 6-6"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', price: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>', keys: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', full: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>', upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>', grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/>', chat: '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', tag: '<path d="M20 12l-8 8-9-9V3h8z"/><path d="M7.5 7.5h.01"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};
const dcLum = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114; };
// a color bright enough to read on the dark canvas
const dcLift = (c) => { const l = dcLum(c); if (l >= 145) return c; const t = (145 - l) / (255 - l); const n = parseInt(c.slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join(''); };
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
<div class="dcl-a"><span class="dcl-l">${d.quote ? `<a class="btn alt sm" href="/quotes/view?id=${d.quote.id}" data-link>Quote ${esc(d.quote.number)}</a>` : ''}${d.jobs.length === 1 ? `<a class="btn alt sm" href="/jobs/edit?id=${d.jobs[0].id}" data-link>Job ${esc(d.jobs[0].number)}</a>` : d.jobs.length ? `<span class="muted">On ${d.jobs.length} jobs</span>` : ''}</span><span><button type="button" class="icon-btn" data-act="dcCopy" data-id="${d.id}" title="Make a copy" aria-label="Make a copy of ${esc(d.name)}">${svgIcon(DC_IC.copy, 17)}</button>${d.canDelete ? `<button type="button" class="icon-btn" data-act="dcDelete" data-id="${d.id}" data-name="${esc(d.name)}" title="Delete" aria-label="Delete ${esc(d.name)}">${svgIcon(DC_IC.trash, 17)}</button>` : ''}</span></div></article>`;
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
A.dcNew = (o) => { // o.job: from a job's page, for that job
  const j = o && o.job ? byId(D.jobs, o.job) : null;
  const mb = modal('New design', `<form><label>Name<input name="name" maxlength="100" required placeholder="Camera layout, backyard irrigation…" value="${esc(j ? j.title || '' : '')}"></label>
${j ? `<input type="hidden" name="clientId" value="${esc(j.clientId || '')}"><p class="muted">For job ${esc(j.number)}${j.clientId ? ` · ${esc(clientName(j.clientId))}` : ''}</p>` : `<label>Client (optional)<select name="clientId">${clientOptions('')}</select></label>`}<label>Address (optional, finds the property on the map)<input name="address" maxlength="300" autocomplete="off" value="${esc(j ? j.address || (byId(D.clients, j.clientId) || {}).address || '' : '')}"></label>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Continue</button></div></form>`);
  const f = $('form', mb); const nameBox = f.elements.name;
  f.elements.clientId.addEventListener('change', () => { const c = byId(D.clients, f.elements.clientId.value); if (c) f.elements.address.value = c.address || ''; });
  nameBox.focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('button.btn:not(.alt)', f); b.disabled = true;
    try { const d = await api('POST', '/api/designs', { name: nameBox.value, clientId: f.elements.clientId.value, address: f.elements.address.value, ...(j ? { jobId: j.id } : {}) }); closeModal(); navigate('/design-center/edit?id=' + d.id); }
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
const dcCenter = (pts) => { // the middle of a room, weighted by area; the average corner when it has none
  let a = 0; let x = 0; let y = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; const k = p[0] * q[1] - q[0] * p[1]; a += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k; });
  return Math.abs(a) > 1 ? [x / (3 * a), y / (3 * a)] : [pts.reduce((v, p) => v + p[0], 0) / pts.length, pts.reduce((v, p) => v + p[1], 0) / pts.length];
};
const dcMid = (pts) => { // the point halfway along a line
  let half = dcLen(pts) / 2;
  for (let i = 1; i < pts.length; i++) { const l = dcLen([pts[i - 1], pts[i]]); if (l && l >= half) { const t = half / l; return [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])]; } half -= l; }
  return pts[0];
};
const dcTypes = (t) => ({ wall: DE.WALLS, run: DE.RUNS, area: DE.AREAS, room: DE.ROOMS }[t]);
const dcClosed = (t) => t === 'area' || t === 'room'; const dcSold = (s) => s.t === 'run' || s.t === 'area'; // measured and put on the quote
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
// show: cover, walls, rooms, runs, labels; and from the editor: dark (the dark canvas), hid and nocov (categories hidden, or without their coverage), heat (Wi-Fi as a heat map), lock (what can't be picked)
function dcMarkup(f, u, show, cache, sel) {
  const segs = f.shapes.filter((s) => s.t === 'wall').flatMap((s) => s.pts.slice(1).map((p, i) => ({ a: s.pts[i], b: p, pass: DE.WALLS[s.k][2], see: DE.WALLS[s.k][3] })));
  const sig = f.ft + JSON.stringify(segs); if (cache.sig !== sig || cache.m.size > 4000) { cache.sig = sig; cache.m = new Map(); }
  const cover = (i, cov, part) => { const key = [i.x, i.y, i.a, i.r, i.f, i.k, part].join(); let d = cache.m.get(key); if (!d) { d = dcCover(part === 1 ? i : { ...i, r: (i.r ?? cov.r) * part }, cov, segs, f.ft); cache.m.set(key, d); } return d; };
  const has = (id) => !!sel && sel.has(id); const line = (s) => 'M' + s.pts.map((p) => p.join(' ')).join('L'); const o = [];
  const dark = !!show.dark; const hid = show.hid || {}; const nocov = show.nocov || {}; const lock = show.lock || {}; const lift = dark ? dcLift : (c) => c; const items = f.items.filter((i) => !hid[dcKind(i.k).g]);
  const id = (s, layer) => (lock[layer] ? 'pointer-events="none"' : `data-s="${s.id}"`);
  // a label: dark letters with a white edge on paper, a small dark plate on the dark canvas
  const text = (x, y, t, size, c = '#94a3b8') => { if (dark) { const w = (t.length * size * 0.57 + 13) * u; const h = (size + 7) * u; return `<rect x="${x - w / 2}" y="${y - (size * 0.36 + (size + 7) / 2) * u}" width="${w}" height="${h}" rx="${h / 2}" fill="#0b1114" fill-opacity=".92" stroke="${c}" stroke-opacity=".7" stroke-width="${u}"/><text x="${x}" y="${y}" font-family="${DC_FONT}" font-size="${size * u}" font-weight="600" text-anchor="middle" fill="#f4f7f8">${esc(t)}</text>`; }
    return `<text x="${x}" y="${y}" font-family="${DC_FONT}" font-size="${size * u}" font-weight="600" text-anchor="middle" fill="#0f172a" stroke="#fff" stroke-width="${3 * u}" stroke-linejoin="round" paint-order="stroke">${esc(t)}</text>`; };
  if (show.rooms !== false) for (const s of f.shapes) if (s.t === 'room') { // picked by its name or its outline, so the plan can still be dragged from inside it
    const c = lift(dcSet(s)[1]); const xs = s.pts.map((p) => p[0]); const w = Math.max(...xs) - Math.min(...xs); const name = (s.label || 'Room').toUpperCase(); const [cx, cy] = dcCenter(s.pts); const size = Math.min(13 * u, (w * 0.9) / (name.length * 0.74)); const on = has(s.id);
    o.push(`<g ${id(s, 'rooms')}><path d="${line(s)}Z" fill="${c}" fill-opacity="${on ? 0.16 : 0.06}" stroke="${c}" stroke-opacity="${on ? 1 : 0.55}" stroke-width="${(on ? 2.5 : 1.2) * u}"${on ? '' : ` stroke-dasharray="${5 * u} ${4 * u}"`} pointer-events="none"/><path d="${line(s)}Z" fill="none" stroke="#000" stroke-opacity="0" stroke-width="${10 * u}" pointer-events="stroke"/><text x="${cx}" y="${cy + size * 0.35}" font-family="${DC_FONT}" font-size="${size}" font-weight="700" letter-spacing="${size * 0.1}" text-anchor="middle" fill="${dark ? '#7fb0c0' : '#47707d'}">${esc(name)}</text></g>`);
  }
  if (show.runs) for (const s of f.shapes) if (s.t === 'area') {
    const [name, c0] = dcSet(s); const c = lift(c0); const n = s.pts.length; const cx = s.pts.reduce((v, p) => v + p[0], 0) / n; const cy = s.pts.reduce((v, p) => v + p[1], 0) / n;
    o.push(`<g ${id(s, 'runs')}><path d="${line(s)}Z" fill="${c}" fill-opacity=".2" stroke="${c}" stroke-width="${(has(s.id) ? 3.5 : 2) * u}" stroke-linejoin="round"/>${show.labels ? text(cx, cy, `${s.label || name} · ${Math.ceil(dcArea(s.pts) * f.ft * f.ft - 0.05).toLocaleString('en-US')} sq ft`, 12, c) : ''}</g>`);
  }
  if (show.cover) {
    o.push(`<clipPath id="dcclip"><rect width="${f.w}" height="${f.h}"/></clipPath><g clip-path="url(#dcclip)">`);
    for (const i of items) {
      const K = dcKind(i.k); const cov = K.o.cov; if (!cov || i.hide || nocov[K.g]) continue; const c = lift(K.c);
      if (cov.t === 'wifi' && show.heat) { const stop = (at, col, op) => `<stop offset="${at}" stop-color="${col}" stop-opacity="${op}"/>`; o.push(`<radialGradient id="dch${i.id}" gradientUnits="userSpaceOnUse" cx="${i.x}" cy="${i.y}" r="${(i.r ?? cov.r) / f.ft}">${stop(0, '#22c55e', 0.6)}${stop(0.4, '#a3e635', 0.48)}${stop(0.68, '#facc15', 0.4)}${stop(0.88, '#f97316', 0.32)}${stop(1, '#ef4444', 0.2)}</radialGradient><path d="${cover(i, cov, 1)}" fill="url(#dch${i.id})" pointer-events="none"/>`); continue; }
      o.push(`<path d="${cover(i, cov, 1)}" fill="${c}" fill-opacity="${has(i.id) ? 0.24 : 0.14}" stroke="${c}" stroke-opacity=".55" stroke-width="${1.2 * u}" pointer-events="none"/>`);
      if (cov.t === 'wifi') o.push(`<path d="${cover(i, cov, 0.55)}" fill="${c}" fill-opacity=".16" pointer-events="none"/>`); // the stronger part
    }
    o.push('</g>');
  }
  const tags = []; // names and lengths go over every line, so a bundle of cable doesn't cover them
  // cables that take the same route are drawn side by side, with one label for them all
  const same = new Map(); for (const s of f.shapes) if (s.t === 'run') { const k = s.pts.join(' '); same.set(k, [...(same.get(k) || []), s]); }
  for (const s of f.shapes) {
    if (dcClosed(s.t) || (s.t === 'wall' ? !show.walls : !show.runs)) continue; const run = s.t === 'run';
    const [name, c0, dash] = dcSet(s); const c = lift(c0); const w = (run ? 2.5 : 5) + (has(s.id) ? 2 : 0); const m = dcMid(s.auto && dcLen(s.pts.slice(0, 2)) > 40 * u ? s.pts.slice(0, 2) : s.pts); const len = dcFt(dcLen(s.pts) * f.ft);
    const all = run ? same.get(s.pts.join(' ')) : [s]; const many = all.length > 1; const nth = all.indexOf(s); let by = ''; const picked = many && all.some((x) => has(x.id));
    if (many) { const a = s.pts[0]; const b = s.pts[s.pts.length - 1]; const off = (nth - (all.length - 1) / 2) * Math.min(4.5, 27 / all.length) * u; by = ` transform="translate(${off} ${(b[0] - a[0]) * (b[1] - a[1]) > 0 ? -off : off})"`; }
    if (show.labels && many && !picked) { if (!nth) tags.push(`<g ${id(s, 'runs')}>${text(m[0], m[1] + (dark ? 4 : -7) * u, `${all.length} × ${!dark && all.every((x) => x.k === s.k) ? name + ' · ' : ''}${len}`, dark ? 10.5 : 11.5, c)}</g>`); } else if (show.labels && (many ? has(s.id) : run || has(s.id))) tags.push(`<g ${id(s, run ? 'runs' : 'walls')}>${text(m[0], m[1] + (run && has(s.id) ? -20 : dark ? 4 : -7) * u, dark && run && !s.label && !has(s.id) ? len : `${s.label || name} · ${len}`, dark ? 10.5 : 11.5, c)}</g>`);
    o.push(`<g ${id(s, run ? 'runs' : 'walls')}${by}><path d="${line(s)}" fill="none" stroke="#000" stroke-opacity="0" stroke-width="${16 * u}" pointer-events="stroke"/>${dark && run ? `<path d="${line(s)}" fill="none" stroke="${c}" stroke-opacity=".2" stroke-width="${(w + 6) * u}" stroke-linecap="round" stroke-linejoin="round"/>` : ''}<path d="${line(s)}" fill="none" stroke="${c}" stroke-width="${w * u}" stroke-linecap="${run ? 'round' : 'square'}" stroke-linejoin="round"${run && dash ? ` stroke-dasharray="${8 * u} ${6 * u}"` : ''}/></g>`);
  }
  o.push(...tags);
  for (const i of items) {
    const K = dcKind(i.k); const c = K.c; const S = K.o.size; const on = has(i.id); const m = dcSize(); let half = 15 * u * m; let body; const who = lock[K.g] ? 'pointer-events="none"' : `data-i="${i.id}"`; const ring = dark ? '#fff' : '#2563eb';
    if (K.o.free) { // a note: a small yellow card
      const lines = String(i.label || 'Note').split('\n'); const w = (Math.max(...lines.map((l) => l.length)) * 7 + 18) * u; const h = (lines.length * 16 + 10) * u;
      o.push(`<g ${who} transform="translate(${i.x} ${i.y})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${5 * u}" fill="#fef9c3" stroke="${on ? '#2563eb' : '#ca8a04'}" stroke-width="${(on ? 2.5 : 1) * u}"/>${lines.map((l, n) => `<text x="0" y="${-h / 2 + (17 + n * 16) * u}" font-family="${DC_FONT}" font-size="${12.5 * u}" text-anchor="middle" fill="#422006">${esc(l)}</text>`).join('')}</g>`); continue;
    }
    if (S) { // drawn to scale
      const w = (i.sw ?? S[0]) / f.ft; const h = (i.sh ?? S[1]) / f.ft; const ic = Math.max(11 * u, Math.min(w, h, 30 * u) * 0.8); half = Math.max(h / 2, ic * 0.72); const l = lift(c);
      const outline = K.o.round ? `<ellipse rx="${w / 2}" ry="${h / 2}"` : `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(3 * u, w / 6, h / 6)}"`;
      body = `${outline} transform="rotate(${i.a || 0})" fill="${l}" fill-opacity=".3" stroke="${l}" stroke-width="${2 * u}"/><circle r="${ic * 0.72}" fill="${dark ? '#0b1114' : '#fff'}" stroke="${l}" stroke-width="${1.2 * u}"/><g transform="scale(${ic / 24}) translate(-12 -12)" fill="none" stroke="${l}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${K.ic}</g>${on ? `<circle r="${Math.max(ic, Math.hypot(w, h) / 2) + 4 * u}" fill="none" stroke="${ring}" stroke-width="${2 * u}" stroke-dasharray="${5 * u} ${4 * u}"/>` : ''}`;
    } else {
      const aim = show.cover && !i.hide && !nocov[K.g] && K.o.cov && (i.f ?? K.o.cov.f) < 360 ? `<path d="M${-6 * u} ${-13 * u}L0 ${-22 * u}L${6 * u} ${-13 * u}Z" transform="rotate(${i.a || 0})" fill="${lift(c)}"/>` : '';
      body = `<g transform="scale(${m})">${aim}${on ? `<circle r="${19 * u}" fill="none" stroke="${ring}" stroke-width="${2.5 * u}"/>` : ''}${dark ? `<circle r="${18 * u}" fill="${lift(c)}" fill-opacity=".25"/>` : ''}<circle r="${15 * u}" fill="${c}" stroke="${dark ? lift(c) : '#fff'}" stroke-width="${(dark ? 1.2 : 2) * u}"/><g transform="scale(${0.8 * u}) translate(-12 -12)" fill="none" stroke="${dcInk(c)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${K.ic}</g></g>`;
    }
    o.push(`<g ${who} transform="translate(${i.x} ${i.y})">${body}${show.labels && i.label ? text(0, half + (dark ? 17 : 14) * u, i.label, dark ? 10.5 : 11.5, lift(c)) : ''}${show.labels && i.zone ? `<g transform="translate(${15 * u * m} ${-14 * u * m}) scale(${u})"><circle r="9" fill="#0b1114" stroke="${dcLift(c)}" stroke-width="1.5"/><text y="3.6" font-family="${DC_FONT}" font-size="${i.zone > 99 ? 8 : 10}" font-weight="700" text-anchor="middle" fill="#fff">${i.zone}</text></g>` : ''}</g>`);
  }
  return o.join('');
}
// the blank grid: a light line every foot, a darker one every 5
const dcGrid = (f, id, dark) => { const p = 1 / f.ft; return `<defs><pattern id="${id}" width="${p * 5}" height="${p * 5}" patternUnits="userSpaceOnUse"><path d="${[1, 2, 3, 4].map((n) => `M${p * n} 0V${p * 5}M0 ${p * n}H${p * 5}`).join('')}" stroke="${dark ? '#152025' : '#e2e8f0'}" stroke-width="${p / 24}" fill="none"/><path d="M0 0V${p * 5}M0 0H${p * 5}" stroke="${dark ? '#223036' : '#cbd5e1'}" stroke-width="${p / 9}" fill="none"/></pattern></defs><rect width="${f.w}" height="${f.h}" fill="${dark ? '#101a1e' : '#fff'}"/><rect width="${f.w}" height="${f.h}" fill="url(#${id})"/>`; };
// the dark canvas shows a paper plan as light lines on dark, like a blueprint. Aerial photos stay as they are
async function dcNight(src) {
  const i = await dcImg(src); const [c, x] = dcCanvas(i.naturalWidth, i.naturalHeight); x.drawImage(i, 0, 0); const wash = (how, col) => { x.globalCompositeOperation = how; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); };
  wash('difference', '#fff'); wash('multiply', '#a5d3e2'); wash('lighten', '#101a1e');
  const b = await new Promise((ok) => { c.toBlob(ok, 'image/jpeg', 0.88); }); return b ? URL.createObjectURL(b) : src;
}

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

const dcPref = (k, or) => { try { return localStorage.getItem(k) ?? or; } catch (e) { return or; } }; const dcPut = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } };
// what cable each kind of equipment usually takes, for one that's connected to a rack, switch or panel (DC_HEADS)
const DC_HEADS = ['rack', 'switch', 'router', 'nvr', 'panel', 'controller', 'alarmpanel']; const DC_ALARM = ['contact', 'motion', 'glassbreak', 'keypad', 'siren'];
const DC_WIRE = { ...Object.fromEntries(['ap', 'apout', 'router', 'switch', 'nvr', 'jack', 'computer', 'pos', 'dome', 'bullet', 'ptz', 'doorbell', 'reader', 'tv', 'projector'].map((k) => [k, 'cat6'])), ...Object.fromEntries(['glassbreak', 'motion', 'contact', 'keypad', 'siren', 'ceilspk', 'wallspk', 'volume', 'tstat', 'irrvalve'].map((k) => [k, 'lowv'])), ...Object.fromEntries(['outlet', 'lswitch', 'light', 'fan', 'ev', 'smoke', 'condenser', 'airhandler', 'minisplit', 'heater', 'pump'].map((k) => [k, 'power'])) };
/* ----- what's in a rack and on its ports: for the editor's Rack layout, and for the client when the business shows it (design-view.js). T: puts the words in the client's language ----- */
function dcRacks(d, T = (k) => k) {
  const into = (f, r) => f.shapes.filter((s) => s.t === 'run' && s.k === 'cat6' && (s.to === r.id || s.from === r.id));
  const boxOf = (r) => r.rack || { size: 12, units: [] };
  const unitOf = (f, x) => { const i = x.it && f.items.find((y) => y.id === x.it); const s = x.k.startsWith('svc:') && d.catalog.find((y) => y.id === x.k.slice(4)); const K = DE.RACK[x.k]; const kind = K ? K[0] : s ? s.name : 'Price list item'; return { ...x, kind, name: i ? i.label || kind : x.n || kind, c: K ? K[2] : '#334155', ports: x.p || (K ? K[3] : 0) }; };
  // ports, panel by panel from the top: [{ panel, no, port }]
  const patchPorts = (f, r) => { let n = 0; return boxOf(r).units.filter((x) => x.k === 'patch').sort((a, b) => b.at - a.at).flatMap((x, i) => Array.from({ length: x.p || 24 }, (_, j) => ({ unit: x.id, panel: x.n || `Patch panel ${i + 1}`, no: j + 1, port: ++n }))); };
  // everything on this rack's ports: the plan's network cables, and equipment in the rack (its ports are in x.pp)
  const holds = (f, r) => [...into(f, r).map((s) => ({ id: s.id, s, port: s.port, set: (v) => { s.port = v; } })), ...boxOf(r).units.flatMap((x) => (x.pp || []).map((port, n) => ({ id: `${x.id}-${n}`, x, port, set: (v) => { x.pp = x.pp.map((y, m) => (m === n ? v : y)); } })))];
  const RW = 430; const RH = 30;
  function rackSvg(f, r, pick) { // pick: the one that's selected
    const R = boxOf(r); const H = R.size * RH + 28; const live1 = new Map(holds(f, r).map((h) => [h.port, h])); const P = patchPorts(f, r); const o = [];
    for (let n = R.size; n >= 1; n--) { const y = 14 + (R.size - n) * RH; o.push(`<rect x="46" y="${y}" width="${RW - 60}" height="${RH}" fill="${n % 2 ? '#12191c' : '#161e22'}"/><text x="26" y="${y + 19}" text-anchor="end" font-size="11" fill="#8a969c">${n}</text>`); for (const x of [38, RW - 6]) o.push(`<circle cx="${x}" cy="${y + 8}" r="2" fill="#8a969c"/><circle cx="${x}" cy="${y + 22}" r="2" fill="#8a969c"/>`); }
    for (const x0 of R.units) {
      const x = unitOf(f, x0); const y = 14 + (R.size - x.at - x.u + 1) * RH; const h = x.u * RH; const on = pick === x.id; const g = []; const X = RW - 24;
      if (x.ports) { const rows = x.ports > 24 ? 2 : 1; const per = Math.ceil(x.ports / rows); const w = Math.min(9, 212 / per); const mine = x.k === 'patch' ? P.filter((p) => p.unit === x.id) : []; for (let i = 0; i < x.ports; i++) { const s = mine[i] && live1.get(mine[i].port); g.push(`<rect x="${X - (per - (i % per)) * w}" y="${h / 2 + (rows === 2 ? (i < per ? -10 : 2) : -4)}" width="${w - 2}" height="8" rx="1" fill="${s ? '#60a5fa' : '#0b1114'}" stroke="#7b878d" stroke-width=".6"/>`); } }
      else if (x.k === 'nvr' || x.k === 'server') for (let i = 0; i < 4; i++) g.push(`<rect x="${X - 180 + i * 46}" y="6" width="42" height="${h - 12}" rx="2" fill="#1b2326" stroke="#66737a"/><circle cx="${X - 144 + i * 46}" cy="${h - 12}" r="1.8" fill="#4ade80"/>`);
      else if (x.k === 'ups') g.push(`<rect x="${X - 74}" y="${h / 2 - 11}" width="50" height="22" rx="2" fill="#0b2a33" stroke="#66737a"/><circle cx="${X - 9}" cy="${h / 2}" r="6" fill="none" stroke="#9aa6ab" stroke-width="1.500"/>`);
      else if (x.k === 'pdu') for (let i = 0; i < 8; i++) g.push(`<rect x="${X - 176 + i * 22}" y="8" width="15" height="14" rx="3" fill="#0b1114" stroke="#7b878d" stroke-width=".7"/>`);
      else if (x.k === 'amp') for (let i = 0; i < 4; i++) g.push(`<circle cx="${X - 110 + i * 34}" cy="${h / 2}" r="9" fill="#1b2326" stroke="#9aa6ab"/>`);
      else if (x.k === 'cable') for (let i = 0; i < 5; i++) g.push(`<rect x="${X - 190 + i * 40}" y="6" width="24" height="18" rx="5" fill="none" stroke="#7b878d" stroke-width="1.500"/>`);
      const max = x.k === 'blank' || x.k === 'shelf' || x.k === 'other' || x.k === 'router' || x.k.startsWith('svc:') ? 46 : x.k === 'ups' ? 32 : 19; const nm = x.k === 'patch' ? (P.find((p) => p.unit === x.id) || x).panel || x.name : x.name; const t = nm.length > max ? nm.slice(0, max - 1) + '…' : nm;
      o.push(`<g data-ru="${x.id}" transform="translate(32 ${y})"><rect x="0" y="1" width="${RW - 32}" height="${h - 2}" rx="3" fill="#39444a" stroke="${on ? '#fff' : '#59666c'}" stroke-width="${on ? 2 : 1}"/><rect x="0" y="1" width="5" height="${h - 2}" rx="2" fill="${x.c}"/><g transform="translate(-24 0)">${g.join('')}</g><text x="16" y="${h / 2 + 4.500}" font-size="12.500" font-weight="600" fill="#f4f7f8">${esc(t)}</text></g>`);
    }
    return `<svg class="dc-rk" viewBox="0 0 ${RW + 4} ${H}" width="${RW + 4}" height="${H}" font-family="${DC_FONT}" role="img" aria-label="${esc(r.label || 'Rack')}, ${R.size} rack units"><rect x="31" y="2" width="${RW - 30}" height="${H - 4}" rx="5" fill="#242d31" stroke="#59666c" stroke-width="1.500"/>${o.join('')}</svg>`;
  }
  // what's in the rack, from the top: where it sits, what it is and its name
  const rackList = (f, R, P) => (R.units.length ? `<h3 class="dc-r3">${esc(T('In this rack'))}</h3><div class="dc-tw"><table><thead><tr><th>${esc(T('Rack unit'))}</th><th>${esc(T('Equipment'))}</th><th>${esc(T('Label'))}</th></tr></thead><tbody>${[...R.units].sort((a, b) => b.at - a.at).map((x) => { const i = x.it && f.items.find((y) => y.id === x.it); const p = x.k === 'patch' && P.find((y) => y.unit === x.id); return `<tr><td>${x.u > 1 ? `${x.at}–${x.at + x.u - 1}` : x.at}</td><td>${esc(unitOf(f, x).kind)}</td><td>${esc((i ? i.label : x.n) || (p && p.panel) || '–')}</td></tr>`; }).join('')}</tbody></table></div>` : '');
  // what's on each port. cell(h): what to put in the Port column instead of the number
  function rackPorts(f, r, cell) {
    const L = into(f, r); const far = (s) => f.items.find((i) => i.id === (s.to === r.id ? s.from : s.to)); const by = new Map(patchPorts(f, r).map((p) => [p.port, p])); const room = (i) => esc((i && DE.inRoom(f.shapes, i.x, i.y)) || '–');
    return `<div class="dc-tw"><table><thead><tr>${['Patch panel', 'Port', 'Equipment', 'Label', 'Room'].map((w) => `<th>${esc(T(w))}</th>`).join('')}<th class="num">${esc(T('Cable'))}</th></tr></thead><tbody>${holds(f, r).sort((a, b) => a.port - b.port).map((h) => {
      const p = by.get(h.port); const ps = `<td>${p ? esc(p.panel) : '–'}</td><td>${cell ? cell(h) : p ? p.no : '–'}</td>`;
      if (h.x) { const it = h.x.it && f.items.find((i) => i.id === h.x.it); return `<tr>${ps}<td>${esc(unitOf(f, h.x).kind)}</td><td>${esc((it ? it.label : h.x.n) || '–')}</td><td>${room(r)}</td><td class="num">${esc(T('In the rack'))}</td></tr>`; }
      const s = h.s; const i = far(s); const mine = i ? L.filter((y) => far(y) === i) : []; const more = i && (s.label || (mine.length > 1 ? `${T('Cable')} ${mine.indexOf(s) + 1}` : ''));
      return `<tr>${ps}<td>${i ? esc(dcKind(i.k).name) : '–'}</td><td>${i ? esc(i.label || '–') + (more ? `<small>${esc(more)}</small>` : '') : esc(s.label || T('End of the cable'))}</td><td>${room(i)}</td><td class="num">${Math.ceil(dcLen(s.pts) * f.ft - 0.05)} ft</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  return { into, boxOf, unitOf, patchPorts, holds, rackSvg, rackList, rackPorts, RH };
}
function dcOpen(main, d) {
  const { into, boxOf, unitOf, patchPorts, holds, rackSvg, rackList, rackPorts, RH } = dcRacks(d);
  DE = window.DesignEquipment.apply(d.settings); const first = (t) => { const k = DE.DEFAULTS[t]; const L = dcOn(t); return DE.OFF[t][k] && L.length ? L[0][0] : k; };
  const E = dcE = { d, fi: 0, sel: new Set(), tool: 'select', kind: '', sub: { wall: first('wall'), run: first('run'), area: first('area'), room: 'room' }, pts: [], cur: null, z: 1, tx: 0, ty: 0, undo: [], redo: [], cache: { m: new Map() }, show: dcShown(), q: '', view: 'plan', by: 'room', hid: {}, lock: {}, nocov: {}, heat: false, shut: new Set(), open1: new Set(), night: new Map(), dark: dcPref('dcDark', '1') === '1', legend: dcPref('dcLegend', '1') === '1', op: Number(dcPref('dcOp', '')) || 0, dirty: false, cm: false, open: '', reply: '', text: '' };
  const usable = (t) => !dcTypes(t) || dcOn(t).length > 0; // every kind of wall, run or area turned off: no such tool
  const ib = (k, ic, l, cls = '') => `<button type="button" class="dc-ib ${cls}" data-dc="${k}" title="${l}" aria-label="${l}">${svgIcon(ic, 18)}</button>`;
  const VIEWS = [['plan', DC_IC.map, 'Floor plan'], ['price', DC_IC.price, 'Equipment and pricing'], ['cable', DC_IC.run, 'Cable schedule'], ['rack', DC_IC.rack, 'Rack layout'], ['alarm', DC_IC.alarm, 'Alarm zones']];
  main.innerHTML = `<div class="dc" id="dc"><header class="dc-top"><a class="dc-back" ${d.free ? 'href="/tools/design-center" title="About this tool" aria-label="About this tool"' : 'href="/design-center" data-link title="All designs" aria-label="All designs"'}>${svgIcon(ICONS.back, 20)}</a>
<input class="dc-name" maxlength="100" aria-label="Design name" value="${esc(d.name)}"><span class="dc-st" role="status"></span>
<span class="dc-sp"></span>
${d.free ? '' : `<button type="button" class="dc-ib dc-cm" data-dc="comments" title="Comments" aria-label="Comments" hidden></button><button type="button" class="btn alt dc-sh" data-dc="share">${svgIcon(DC_IC.share, 16)}Share</button>`}
<details class="menu dc-exp"><summary class="btn alt">Export</summary><div class="menu-list"><button type="button" class="mi" data-dc="png">Download picture</button><button type="button" class="mi" data-dc="print">Print or save as PDF</button><button type="button" class="mi" data-dc="csv">Cable schedule (CSV)</button></div></details>
<button type="button" class="btn alt dc-lb" data-dc="list" aria-label="Equipment list">${svgIcon(DC_IC.list, 17)}<span>Equipment list</span></button>${d.free ? '<button type="button" class="btn dc-up" data-dc="quote">Make it a quote</button><a class="dc-login" href="/sign-in?next=%2Fdesign-center">Log in</a>' : d.canQuote ? '<button type="button" class="btn dc-mq" data-dc="quote">Create quote</button>' : ''}</header>
<div class="dc-mid"><aside class="dc-pal" aria-label="Project and equipment"><div class="dc-hd"><h2>Design Center</h2><span class="dc-vn"></span>${ib('pal', DC_IC.x, 'Close', 'dc-pc')}</div>
<div class="dc-vt" role="group" aria-label="View">${VIEWS.map(([k, ic, l]) => `<button type="button" data-view="${k}" title="${l}" aria-label="${l}">${svgIcon(ic, 18)}</button>`).join('')}</div>
<div class="dc-pl"><div class="dc-pj"></div><div class="dc-tree"></div><div class="dc-ah"><h3>Add equipment</h3></div><div class="dc-ph"><input type="search" placeholder="Search equipment" aria-label="Search equipment"></div><div class="dc-eq"></div>${dcCanSet() ? '<a class="dc-ps" href="/settings/design-center" data-link>Choose what shows here</a>' : ''}</div></aside>
<div class="dc-col"><div class="dc-bar"><span class="dc-g">${ib('undo', DC_IC.undo, 'Undo')}${ib('redo', DC_IC.redo, 'Redo')}</span><span class="dc-g dc-zg">${ib('fit', DC_IC.fit, 'Fit the plan (0)')}${ib('out', DC_IC.minus, 'Zoom out (−)')}<button type="button" class="dc-zp" data-dc="fit" title="Fit the plan"></button>${ib('in', DC_IC.plus, 'Zoom in (+)')}</span>
<div class="dc-tb dc-g" role="toolbar" aria-label="Tools"><button type="button" class="dc-add" data-dc="pal">${svgIcon(DC_IC.plus, 18)}<span>Add</span></button>${[['select', 'Select', 'V'], ['wall', 'Wall', 'W'], ['room', 'Room', 'R'], ['run', 'Cable', 'C'], ['area', 'Area', 'A'], ['measure', 'Measure', 'M'], ['scale', 'Scale', 'S']].filter(([k]) => usable(k)).map(([k, l, s]) => `<button type="button" data-tool="${k}" title="${l} (${s})">${svgIcon(DC_IC[k], 18)}<span>${l}</span></button>`).join('')}</div>
<span class="dc-sp"></span><span class="dc-g dc-rg"><details class="menu dc-show"><summary class="dc-ib" title="Show and hide" aria-label="Show and hide">${svgIcon(DC_IC.eye, 18)}</summary><div class="menu-list">${[['cover', 'Coverage and direction'], ['walls', 'Walls'], ['rooms', 'Rooms'], ['runs', 'Cable and areas'], ['labels', 'Labels']].map(([k, l]) => `<label><input type="checkbox" data-show="${k}" ${E.show[k] ? 'checked' : ''}>${l}</label>`).join('')}</div></details>
<button type="button" class="dc-ib dc-pr" data-dc="print" title="Print or save as PDF" aria-label="Print or save as PDF">${svgIcon(DC_IC.print, 18)}</button>
<details class="menu dc-show dc-gear"><summary class="dc-ib" title="Canvas settings" aria-label="Canvas settings">${svgIcon(DC_IC.gear, 18)}</summary><div class="menu-list"><label><input type="checkbox" data-pref="dark" ${E.dark ? 'checked' : ''}>Dark workspace</label><label><input type="checkbox" data-pref="legend" ${E.legend ? 'checked' : ''}>Legend</label><button type="button" class="mi" data-dc="keys">Keyboard shortcuts</button>${dcCanSet() ? '<a class="mi" href="/settings/design-center" data-link>Design Center settings</a>' : ''}</div></details>
${ib('full', DC_IC.full, 'Full screen', 'dc-fs')}</span></div>
<div class="dc-cv"><svg class="dc-svg" tabindex="0" role="application" aria-label="Plan"><g class="vp"><g class="bg"></g><g class="wd"></g><g class="ov"></g></g></svg>
<nav class="dc-fl" aria-label="Plans"></nav><div class="dc-tip" role="status" hidden></div><div class="dc-lg"><div class="dc-lgb" hidden></div><button type="button" class="dc-kb" data-dc="keys">${svgIcon(DC_IC.keys, 15)}Shortcuts</button></div>
<div class="dc-zm">${[['in', DC_IC.plus, 'Zoom in'], ['out', DC_IC.minus, 'Zoom out'], ['fit', DC_IC.fit, 'Fit the plan']].map(([k, ic, l]) => `<button type="button" data-dc="${k}" title="${l}" aria-label="${l}">${svgIcon(ic, 17)}</button>`).join('')}</div>
<div class="dc-vw" hidden></div><div class="dc-start" hidden></div></div>
<footer class="dc-bot"><span class="dc-si"></span><span class="dc-sp"></span><label class="dc-op">Plan opacity<input type="range" min="10" max="100" step="5" aria-label="Plan opacity"><b></b></label><button type="button" class="dc-sc" data-tool="scale" title="Click to set the scale"></button></footer></div>
<aside class="dc-in" aria-label="Details" hidden></aside></div></div>`;
  const root = $('#dc', main); const svg = $('.dc-svg', root); const vp = $('.vp', svg); const bg = $('.bg', svg); const wd = $('.wd', svg); const ov = $('.ov', svg);
  const side = $('.dc-in', root); const tip = $('.dc-tip', root); const stEl = $('.dc-st', root); const pal = $('.dc-eq', root); const tree = $('.dc-tree', root); const vw = $('.dc-vw', root);
  if (!d.free && innerWidth > 900 && dcPref('dcFull', '1') === '1') document.body.classList.add('dc-full'); // the workspace takes the whole window until it's turned off
  const theme = () => document.body.classList.toggle('dc-dk', E.dark); theme(); const see = () => ({ ...E.show, hid: E.hid, nocov: E.nocov, heat: E.heat });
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
  E.leave = async () => { if (dcE === E) dcE = null; gone.disconnect(); ro.disconnect(); removeEventListener('beforeunload', warn); removeEventListener('resize', fitBox); document.removeEventListener('keydown', keys); document.body.classList.remove('dc-full', 'dc-dk'); for (const v of E.night.values()) if (/^blob:/.test(v)) URL.revokeObjectURL(v); E.night.clear(); await flush(); };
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
  const changed = (panel) => { tie(); touch(); paint(); if (panel || (E.list && !E.sel.size)) panelDraw(); else { treeDraw(); viewDraw(); } };
  /* a cable between two pieces of equipment follows them. auto: across, then along the rack's own line, so the cables into one rack run together */
  const elbow = (a, b) => (Math.abs(a.x - b.x) < 1 || Math.abs(a.y - b.y) < 1 ? [[a.x, a.y], [b.x, b.y]] : [[a.x, a.y], [b.x, a.y], [b.x, b.y]]);
  function tie() {
    const f = F(); if (!f) return; const P = new Map(f.items.map((i) => [i.id, i]));
    f.shapes = f.shapes.filter((s) => {
      if (s.t !== 'run' || (!s.from && !s.to)) return true; const a = P.get(s.from); const b = P.get(s.to);
      if (s.auto) { if (!a || !b) return false; s.pts = elbow(a, b); return true; }
      if (a) s.pts[0] = [a.x, a.y]; else delete s.from; if (b) s.pts[s.pts.length - 1] = [b.x, b.y]; else delete s.to; return true;
    }); ports(f);
  }
  // every network cable into a rack keeps its own port number, so labels made from the list stay right when others come and go
  function ports(f) {
    for (const r of f.items) if (r.k === 'rack') {
      if (r.rack) r.rack.units = r.rack.units.filter((x) => !x.it || f.items.some((i) => i.id === x.it)); const L = into(f, r); const used = new Set(); for (const x of r.rack ? r.rack.units : []) if (x.pp) { x.pp = x.pp.filter((v) => v >= 1 && !used.has(v) && used.add(v)); if (!x.pp.length) delete x.pp; } for (const s of L) { if (used.has(s.port)) delete s.port; if (s.port) used.add(s.port); }
      let n = 1; for (const s of L) if (!s.port) { while (used.has(n)) n++; s.port = n; used.add(n); }
    }
    for (const s of f.shapes) if (s.port && (s.k !== 'cat6' || !f.items.some((i) => i.k === 'rack' && (i.id === s.to || i.id === s.from)))) delete s.port;
  }
  const wireOf = (id) => F().shapes.find((s) => s.t === 'run' && s.from === id && s.to);
  const wireKind = (k) => { const w = DC_WIRE[k] || E.sub.run; return DE.OFF.run[w] ? E.sub.run : w; };
  // a piece of equipment can have several cables to the same rack (or whatever it connects to): each is its own run, with its own port, type and length
  const wiresOf = (id) => { const w = wireOf(id); return w ? F().shapes.filter((s) => s.t === 'run' && s.from === id && s.to === w.to) : []; };
  const MAX_WIRES = 48;
  function wire(i, to, k) { const was = wiresOf(i.id); const b = to && item(to); if (!b) F().shapes = F().shapes.filter((s) => !was.includes(s)); else if (was.length) for (const s of was) { if (s.to !== to) delete s.port; Object.assign(s, { to, auto: true, pts: elbow(i, b) }); if (k) s.k = k; } else F().shapes.push({ id: dcId(), t: 'run', k: k || wireKind(i.k), pts: elbow(i, b), from: i.id, to, auto: true }); }
  const loose = (head) => (usable('run') ? F().items.filter((i) => i.id !== head.id && !DC_HEADS.includes(i.k) && (DC_ALARM.includes(i.k) ? head.k === 'alarmpanel' || !F().items.some((x) => x.k === 'alarmpanel') : head.k !== 'alarmpanel') && ['cat6', 'lowv'].includes(DC_WIRE[i.k]) && !F().shapes.some((s) => s.t === 'run' && (s.from === i.id || s.to === i.id))) : []); // what a head end can still pick up

  /* drawing */
  let raf = 0; let bgKey = '';
  const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (live()) draw(); }); };
  function draw() {
    const f = F(); $$('[data-tool]', root).forEach((b) => { b.classList.toggle('on', !!f && b.dataset.tool === E.tool); b.disabled = !f; });
    $('[data-dc=undo]', root).disabled = !E.undo.length; $('[data-dc=redo]', root).disabled = !E.redo.length; svg.dataset.tool = E.tool;
    $$('[data-view]', root).forEach((b) => { const on = b.dataset.view === E.view; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $('.dc-vn', root).textContent = VIEWS.find((v) => v[0] === E.view)[2]; $('.dc-lg', root).hidden = !f; if (!f) { $('.dc-si', root).textContent = d.name; $('.dc-sc', root).innerHTML = ''; $('.dc-op', root).hidden = true; $('.dc-zp', root).textContent = '–'; bg.innerHTML = ''; wd.innerHTML = ''; ov.innerHTML = ''; bgKey = ''; return; }
    vp.setAttribute('transform', `translate(${E.tx} ${E.ty}) scale(${E.z})`); const u = 1 / E.z;
    let src = f.bg; if (E.dark && f.bg && f.src !== 'aerial') { src = E.night.get(f.bg) || ''; if (!E.night.has(f.bg)) { E.night.set(f.bg, ''); dcNight(f.bg).catch(() => f.bg).then((v) => { if (!live()) { if (v !== f.bg) URL.revokeObjectURL(v); return; } E.night.set(f.bg, v); paint(); }); } }
    const op = E.op || (E.dark ? 0.7 : 1);
    const k = [f.id, src, f.w, f.h, f.bg ? '' : f.ft, E.dark, op].join('|'); if (k !== bgKey) { bgKey = k; bg.innerHTML = f.bg ? `<rect width="${f.w}" height="${f.h}" fill="${E.dark ? '#101a1e' : '#fff'}"/><image opacity="${op}" href="${esc(src)}" width="${f.w}" height="${f.h}" preserveAspectRatio="none"/>` : dcGrid(f, 'dcgrid', E.dark); $('.dc-op', root).hidden = !f.bg; $('.dc-op input', root).value = op * 100; $('.dc-op b', root).textContent = `${Math.round(op * 100)}%`; }
    const pc = `${Math.round(E.z * 100)}%`; $('.dc-zp', root).textContent = pc; $('.dc-si', root).textContent = [d.name, f.name, `${dcFt(f.w * f.ft)} × ${dcFt(f.h * f.ft)}`, pc].join('  ·  '); const ft = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1].find((n) => (n / f.ft) * E.z <= 110) || 1;
    $('.dc-sc', root).innerHTML = f.scaled ? `<i style="width:${Math.min(160, (ft / f.ft) * E.z)}px"></i>${ft} ft` : 'Set the scale';
    wd.innerHTML = dcMarkup(f, u, { ...see(), dark: E.dark, lock: E.lock }, E.cache, E.sel); ov.innerHTML = overlay(f, u) + dcPins(d.comments, f.id, u, E.open);
  }
  const dot = (p, u, extra = '', r = 5) => `<circle cx="${p[0]}" cy="${p[1]}" r="${r * u}" fill="#fff" stroke="#2563eb" stroke-width="${2 * u}" ${extra}/>`;
  const tag = (x, y, t, u) => `<g transform="translate(${x} ${y}) scale(${u})" pointer-events="none"><rect x="${-t.length * 3.8 - 8}" y="-12" width="${t.length * 7.6 + 16}" height="24" rx="6" fill="#0f172a"/><text y="4.5" text-anchor="middle" font-size="13" font-weight="600" fill="#fff">${esc(t)}</text></g>`;
  const turns = (i) => { const o = dcKind(i.k).o; return !!((o.cov && (i.f ?? o.cov.f) < 360) || (o.size && !o.round)); };
  const rotAt = (i, u) => { const S = dcKind(i.k).o.size; const r = S ? Math.max(20 * u, (i.sh ?? S[1]) / F().ft / 2) + 24 * u : 44 * u; const a = ((i.a || 0) - 90) * Math.PI / 180; return [i.x + Math.cos(a) * r, i.y + Math.sin(a) * r]; };
  const MAX_CORNERS = 200; // as many points as a line is saved with (MAX_PTS in lib/design-center.js)
  function overlay(f, u) {
    const o = []; const one = E.sel.size === 1 && E.tool === 'select' ? [...E.sel][0] : ''; const s = one && shape(one); const i = one && item(one);
    if (s && s.t === 'run' && s.pts.length < MAX_CORNERS) s.pts.slice(1).forEach((b, n) => { // between two corners: drag it to add one there
      const a = s.pts[n]; if (dcLen([a, b]) * E.z < (coarse ? 70 : 44)) return; const x = (a[0] + b[0]) / 2; const y = (a[1] + b[1]) / 2; const r = (coarse ? 9 : 6) * u; const h = r * 0.5;
      o.push(`<g data-mid="${n}" class="grab"><title>Drag to add a corner point</title><circle cx="${x}" cy="${y}" r="${r + 5 * u}" fill="#000" fill-opacity="0"/><circle cx="${x}" cy="${y}" r="${r}" fill="#2563eb" stroke="#fff" stroke-width="${1.5 * u}"/><path d="M${x - h} ${y}H${x + h}M${x} ${y - h}V${y + h}" stroke="#fff" stroke-width="${1.5 * u}"/></g>`);
    });
    if (s) s.pts.forEach((p, n) => o.push(dot(p, u, `data-v="${n}" class="grab"`, coarse ? 9 : 5.5)));
    if (i && turns(i)) { const p = rotAt(i, u); o.push(`<path d="M${i.x} ${i.y}L${p[0]} ${p[1]}" stroke="#2563eb" stroke-width="${1.5 * u}" stroke-dasharray="${4 * u} ${3 * u}" pointer-events="none"/>${dot(p, u, 'data-rot="1" class="grab"', coarse ? 10 : 7)}`); }
    for (const g of E.guide || []) o.push(`<path d="${g[0] === 'x' ? `M${g[1]} 0V${f.h}` : `M0 ${g[1]}H${f.w}`}" stroke="#db2777" stroke-width="${u}" stroke-dasharray="${4 * u} ${4 * u}" pointer-events="none"/>`);
    if (E.box) { const [a, b] = E.box; o.push(`<rect x="${Math.min(a[0], b[0])}" y="${Math.min(a[1], b[1])}" width="${Math.abs(a[0] - b[0])}" height="${Math.abs(a[1] - b[1])}" fill="#2563eb" fill-opacity=".1" stroke="#2563eb" stroke-width="${u}"/>`); }
    if (E.tool === 'place' && E.cur && !coarse) o.push(`<g transform="translate(${E.cur[0]} ${E.cur[1]}) scale(${u * dcSize()})" opacity=".75" pointer-events="none"><circle r="15" fill="${dcColor(E.kind)}" stroke="#fff" stroke-width="2"/><g transform="scale(.8) translate(-12 -12)" fill="none" stroke="${dcInk(dcColor(E.kind))}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${dcKind(E.kind).ic}</g></g>`);
    if (E.pts.length) {
      const two = E.tool === 'measure' || E.tool === 'scale'; const c0 = two ? '#db2777' : dcSet({ t: E.tool, k: E.sub[E.tool] })[1]; const c = E.dark ? dcLift(c0) : c0; const pts = E.cur && !(two && E.pts.length > 1) ? [...E.pts, E.cur] : E.pts;
      o.push(`<path d="M${pts.map((p) => p.join(' ')).join('L')}${dcClosed(E.tool) && pts.length > 2 ? 'Z' : ''}" fill="${dcClosed(E.tool) ? c : 'none'}" fill-opacity=".15" stroke="${c}" stroke-width="${3 * u}" stroke-linejoin="round" pointer-events="none"/>${E.pts.map((p) => dot(p, u, 'pointer-events="none"')).join('')}`);
      if (pts.length > 1 && E.tool !== 'scale') { const [a, b] = pts.slice(-2); const l = dcLen([a, b]) * f.ft; if (l > 0) o.push(tag((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 20 * u, `${f.scaled ? '' : 'about '}${dcFt(l)}`, u)); }
    }
    return o.join('');
  }
  function fit() { const f = F(); const r = svg.getBoundingClientRect(); if (!f || !r.width) return; const p = r.width < 600 ? 14 : 44; const low = getComputedStyle($('.dc-tb', root)).position === 'absolute' ? 70 : 0; E.z = Math.min((r.width - 2 * p) / f.w, (r.height - 2 * p - low) / f.h); E.tx = (r.width - f.w * E.z) / 2; E.ty = (r.height - low / 2 - f.h * E.z) / 2; E.fitted = [E.z, E.tx, E.ty]; paint(); }
  const zoom = (k, cx, cy) => { const r = svg.getBoundingClientRect(); cx ??= r.width / 2; cy ??= r.height / 2; const z = Math.min(12, Math.max(0.03, E.z * k)); E.tx = cx - (cx - E.tx) * (z / E.z); E.ty = cy - (cy - E.ty) * (z / E.z); E.z = z; paint(); };
  const at = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - E.tx) / E.z, (e.clientY - r.top - E.ty) / E.z]; };
  const r1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];

  /* tools */
  const DRAWS = ['wall', 'run', 'area', 'room'];
  const TIPS = { place: () => `Click the plan to place: ${dcKind(E.kind).name}`, wall: () => 'Click along the wall, double-click to finish', run: () => 'Click along the route, double-click to finish', room: () => 'Drag a box around the room, or click each corner and double-click to finish', area: () => 'Click around the area, double-click to finish', measure: () => 'Click two points to measure', scale: () => 'Click both ends of something you know the length of, like a wall or a doorway' };
  function setTool(t, kind = '') {
    if (!F()) return; if (E.view !== 'plan') setView('plan'); if (E.pts.length > 1 && DRAWS.includes(E.tool)) finish();
    Object.assign(E, { tool: t, kind, pts: [], cur: null, guide: null }); if (t !== 'select' && E.sel.size) { E.sel = new Set(); panelDraw(); }
    showTip(); palDraw(); paint();
  }
  function showTip() {
    const f = F(); const t = TIPS[E.tool]; tip.hidden = !f || (!t && f.scaled); tip.classList.toggle('warn', !t); if (tip.hidden) return;
    if (!t) { tip.innerHTML = '<span><strong>Set the scale</strong> so coverage and lengths are right.</span><button type="button" class="btn sm" data-tool="scale">Set scale</button>'; return; }
    let s = t(); if (coarse) s = s.replace('double-click to finish', 'then tap Done').replace(/\bClick\b/g, 'Tap'); const T = dcTypes(E.tool);
    tip.innerHTML = `${T && E.tool !== 'room' ? `<select aria-label="Type">${dcOn(E.tool).map(([k, v]) => `<option value="${k}" ${E.sub[E.tool] === k ? 'selected' : ''}>${esc(v[0])}</option>`).join('')}</select>` : ''}<span>${esc(s)}</span><button type="button" class="btn alt sm" data-dc="done">Done</button>`;
  }
  tip.addEventListener('change', (e) => { if (e.target.matches('select')) { E.sub[E.tool] = e.target.value; paint(); } });
  function finish() {
    const t = E.tool; const pts = E.pts.map(r1); E.pts = []; if (pts.length < (dcClosed(t) ? 3 : 2)) return paint();
    mark(); const s = { id: dcId(), t, k: E.sub[t], pts }; F().shapes.push(s);
    if (t === 'run') { const end = (p) => (F().items.find((i) => Math.hypot(i.x - p[0], i.y - p[1]) < 0.5) || {}).id; const a = end(pts[0]); const b = end(pts[pts.length - 1]); if (a) s.from = a; if (b && b !== a) s.to = b; } // drawn from one piece of equipment to another: it follows them
    if (t === 'room') { let n = 1; while (F().shapes.some((x) => x.t === 'room' && x.label === `Room ${n}`)) n++; s.label = `Room ${n}`; setTool('select'); E.sel = new Set([s.id]); } // straight to its name
    changed(true); if (t === 'room') nameIt();
  }
  function nameIt() { const b = $('[data-p=label]', side); if (b) { b.focus(); b.select(); } }
  function snapPt(p, e) { // onto a nearby corner or end, or straight across, down or at 45° from the last point
    let bd = 11 / E.z; let best = null; const last = E.pts[E.pts.length - 1]; const tryPt = (q) => { const g = dcLen([p, q]); if (g < bd) { bd = g; best = q; } };
    for (const s of F().shapes) s.pts.forEach(tryPt); E.pts.slice(0, -1).forEach(tryPt); if (E.tool === 'run') for (const i of F().items) tryPt([i.x, i.y]);
    if (best) return [...best]; if (!last || (!['wall', 'area', 'room'].includes(E.tool) && !e.shiftKey)) return p;
    const dx = p[0] - last[0]; const dy = p[1] - last[1]; const a = Math.atan2(dy, dx); const sn = Math.round(a / (Math.PI / 4)) * (Math.PI / 4); const len = Math.hypot(dx, dy);
    return e.shiftKey || Math.abs(a - sn) < 0.07 ? [last[0] + Math.cos(sn) * len, last[1] + Math.sin(sn) * len] : p;
  }
  function autoLabel(k) { // AP 1, AP 2… across every plan in the design
    const K = dcKind(k); if (K.o.free) return 'Note'; if (k === 'pin') return K.name; const base = K.short || K.name.slice(0, 24); let n = 0; if (!DE.DEFAULTS.number) return base;
    for (const f of d.floors) for (const i of f.items) { const l = i.label || ''; if (l.startsWith(base + ' ') && /^\d+$/.test(l.slice(base.length + 1))) n = Math.max(n, +l.slice(base.length + 1)); }
    return `${base} ${n + 1}`;
  }
  const nextZone = () => { const used = new Set(d.floors.flatMap((f) => f.items.map((i) => i.zone))); let n = 1; while (used.has(n)) n++; return n; };
  function place(k, p, pick) {
    if (p[0] < 0 || p[1] < 0 || p[0] > F().w || p[1] > F().h) return toast('Place it on the plan itself', true);
    mark(); const [x, y] = r1(p); const i = { id: dcId(), k, x, y, a: 0, label: autoLabel(k), ...dcKind(k).d }; const o = dcKind(k).o; const free = o.free; // d: the sizes and range chosen in settings
    if (o.cov && (i.f ?? o.cov.f) < 360) i.a = (Math.round((Math.atan2(F().h / 2 - y, F().w / 2 - x) * 180 / Math.PI + 90) / 5) * 5 + 360) % 360; // cameras start out facing the middle of the plan
    if (DE.SENSORS[k] && k !== 'smoke') i.zone = nextZone(); F().items.push(i);
    if (free || pick) { if (E.tool !== 'select') setTool('select'); E.sel = new Set([i.id]); }
    changed(true); reveal(); if (free) { const t = $('textarea', side); if (t) { t.focus(); t.select(); } }
  }
  function click(p, e) {
    if (E.tool === 'place') return place(E.kind, p); const q = snapPt(p, e);
    if (E.tool === 'measure') { if (E.pts.length > 1) E.pts = []; E.pts.push(q); return paint(); }
    if (E.tool === 'scale') { if (E.pts.length > 1) return; E.pts.push(q); paint(); if (E.pts.length === 2) askScale(); return; }
    const last = E.pts[E.pts.length - 1]; if (last && dcLen([last, q]) < 4 / E.z) return finish(); // the second click of a double-click
    if (dcClosed(E.tool) && E.pts.length > 2 && dcLen([E.pts[0], q]) < 11 / E.z) return finish();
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
    if (E.tool === 'room' && !E.pts.length && !e.button && !E.space) { g = { ...base, m: 'rect', p: snapPt(p, e) }; return; }
    if (E.tool !== 'select' || e.button === 1 || E.space) { g = { ...base, m: 'pan', tap: e.button === 0 && !E.space && E.tool !== 'select' }; return; }
    const h = e.target.closest('[data-rot],[data-v],[data-mid]'); const hit = e.target.closest('[data-i],[data-s]');
    if (h) { const id = [...E.sel][0]; g = h.dataset.rot ? { ...base, m: 'rot', i: item(id) } : h.dataset.mid ? { ...base, m: 'vert', s: shape(id), n: +h.dataset.mid + 1, add: true } : { ...base, m: 'vert', s: shape(id), n: +h.dataset.v }; return; }
    if (!hit) { g = e.shiftKey ? { ...base, m: 'box' } : { ...base, m: 'pan', clear: true }; return; }
    const id = hit.dataset.i || hit.dataset.s;
    if (e.shiftKey) { if (!E.sel.delete(id)) E.sel.add(id); g = null; panelDraw(); return paint(); }
    if (!E.sel.has(id)) { E.sel = new Set([id]); panelDraw(); paint(); }
    g = { ...base, m: 'move', main: item(id), from: [...E.sel].map((x) => { const i = item(x); if (i) return { i, x: i.x, y: i.y }; const s = shape(x); return { s, pts: s.pts.map((q) => [...q]) }; }) };
  });
  // what can be picked: not hidden, not locked
  const layerOf = (s) => ({ wall: 'walls', room: 'rooms' }[s.t] || 'runs');
  const reach = () => [...F().items.filter((i) => { const k = dcKind(i.k).g; return !E.hid[k] && !E.lock[k]; }), ...F().shapes.filter((s) => E.show[layerOf(s)] && !E.lock[layerOf(s)])];
  function moveSel(dx, dy, free) { // lines up with other equipment as it goes (hold Alt to turn that off)
    let ax = dx; let ay = dy; E.guide = null;
    if (g.main && !free) {
      const m = g.from.find((o) => o.i === g.main); let bx = 6 / E.z; let by = bx; const gd = [];
      for (const o of F().items) { if (E.sel.has(o.id)) continue; const vx = o.x - (m.x + dx); const vy = o.y - (m.y + dy); if (Math.abs(vx) < bx) { bx = Math.abs(vx); ax = dx + vx; gd[0] = ['x', o.x]; } if (Math.abs(vy) < by) { by = Math.abs(vy); ay = dy + vy; gd[1] = ['y', o.y]; } }
      E.guide = gd.filter(Boolean);
    }
    for (const o of g.from) { if (o.i) [o.i.x, o.i.y] = r1([o.x + ax, o.y + ay]); else { if (o.s.auto && !E.sel.has(o.s.from) && !E.sel.has(o.s.to)) delete o.s.auto; o.s.pts = o.pts.map((q) => r1([q[0] + ax, q[1] + ay])); } }
    tie();
  }
  svg.addEventListener('pointermove', (e) => {
    if (!F()) return; if (ptr.has(e.pointerId)) ptr.set(e.pointerId, e); const p = at(e);
    if (g && g.m === 'pinch') { if (ptr.size < 2) return; const n = pair(); const r = svg.getBoundingClientRect(); E.tx += n.x - g.x; E.ty += n.y - g.y; if (g.d) zoom(n.d / g.d, n.x - r.left, n.y - r.top); Object.assign(g, n); return; }
    if (!g) { if (E.tool !== 'select') { E.cur = E.tool === 'place' ? p : snapPt(p, e); paint(); } return; }
    if (!g.moved) { if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < (e.pointerType === 'touch' ? 8 : 4)) return; g.moved = true; if (['move', 'rot', 'vert'].includes(g.m)) { mark(); g.undo = true; if (g.add) g.s.pts.splice(g.n, 0, r1(p)); } }
    if (g.m === 'pan') { E.tx = g.tx + e.clientX - g.sx; E.ty = g.ty + e.clientY - g.sy; }
    else if (g.m === 'move') moveSel(p[0] - g.p[0], p[1] - g.p[1], e.altKey);
    else if (g.m === 'rot') { const st = e.shiftKey ? 45 : 5; const a = Math.round((Math.atan2(p[1] - g.i.y, p[0] - g.i.x) * 180 / Math.PI + 90) / st) * st; g.i.a = ((a % 360) + 360) % 360; }
    else if (g.m === 'vert') { let q = p; let bd = 10 / E.z; delete g.s.auto; if (!g.n) delete g.s.from; else if (g.n === g.s.pts.length - 1) delete g.s.to; for (const s of F().shapes) if (s !== g.s) for (const v of s.pts) { const l = dcLen([v, p]); if (l < bd) { bd = l; q = v; } }
      if (q === p && g.s.t === 'run' && !e.altKey) { q = [...p]; for (const v of [g.s.pts[g.n - 1], g.s.pts[g.n + 1]]) if (v) for (const x of [0, 1]) if (Math.abs(v[x] - p[x]) < 7 / E.z) q[x] = v[x]; } // square with the corners next to it
      g.s.pts[g.n] = r1(q); }
    else if (g.m === 'box') E.box = [g.p, p]; else if (g.m === 'rect') E.box = [g.p, snapPt(p, e)];
    paint();
  });
  const up = (e) => {
    if (!ptr.delete(e.pointerId)) return; const was = g; if (was && was.m === 'pinch') { if (!ptr.size) g = null; return; }
    g = null; if (was && was.m === 'move' && !was.moved) reveal(); E.guide = null; const box = E.box; E.box = null; if (!was || !F()) return; if (was.undo) return changed(true); if (e.type === 'pointercancel') return paint();
    if (was.m === 'pan' && !was.moved) { if (was.tap) return click(was.p, e); if (was.clear && E.sel.size) { E.sel = new Set(); panelDraw(); } }
    if (was.m === 'rect') { if (!was.moved) return click(was.p, e); const [a, b] = box || []; if (a && Math.min(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) * E.z > 8) { E.pts = [a, [b[0], a[1]], b, [a[0], b[1]]]; finish(); } return paint(); }
    if (box) { const [a, b] = box; const inn = (x, y) => x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1]); for (const x of reach()) if (x.pts ? x.pts.every((q) => inn(q[0], q[1])) : inn(x.x, x.y)) E.sel.add(x.id); panelDraw(); }
    paint();
  };
  // double-click a cable to add a corner point there, or a corner point to take it out
  svg.addEventListener('dblclick', (e) => {
    if (!F() || E.tool !== 'select') return; const el = document.elementFromPoint(e.clientX, e.clientY); const h = el && el.closest('[data-v],[data-mid]'); const c = el && el.closest('[data-s]'); const s = shape(h ? [...E.sel][0] : c ? c.dataset.s : ''); if (!s || s.t !== 'run') return; const P = s.pts;
    if (h && h.dataset.v) { const n = +h.dataset.v; if (!n || n >= P.length - 1) return; mark(); delete s.auto; P.splice(n, 1); return changed(true); }
    if (P.length >= MAX_CORNERS) return; const p = at(e); let best = null;
    for (let n = 1; n < P.length; n++) { const [a, b] = [P[n - 1], P[n]]; const l = dcLen([a, b]); const k = l ? Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l))) : 0; const q = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; const far = dcLen([p, q]); if (!best || far < best.far) best = { n, q, far }; }
    if (P.some((v) => dcLen([v, best.q]) * E.z < 8)) return; mark(); delete s.auto; P.splice(best.n, 0, r1(best.q)); E.sel = new Set([s.id]); changed(true);
  });
  svg.addEventListener('dblclick', (e) => { // anywhere in a room: straight to its name. Not right after drawing one, when its name is already open
    if (!F() || E.tool !== 'select' || e.shiftKey || !E.show.rooms || E.lock.rooms || side.contains(document.activeElement)) return;
    const t = document.elementFromPoint(e.clientX, e.clientY); const hit = t && t.closest('[data-i],[data-s],[data-c],[data-rot],[data-v],[data-mid]'); const p = at(e);
    const s = hit ? shape(hit.dataset.s) : F().shapes.filter((x) => x.t === 'room' && DE.inRoom([x], p[0], p[1])).sort((a, b) => dcArea(a.pts) - dcArea(b.pts))[0]; if (s && s.t === 'room') { TOG.name(s.id); treeDraw(); paint(); }
  });
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', (e) => { if (!F()) return; e.preventDefault(); const r = svg.getBoundingClientRect(); const dy = Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode ? 16 : 1))); zoom(Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.003)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

  /* keyboard */
  function back() { // Escape: one step out at a time
    if (E.pts.length) { E.pts = []; paint(); } else if (E.tool !== 'select') setTool('select'); else if (E.sel.size) { E.sel = new Set(); panelDraw(); paint(); }
  }
  const del = () => { if (!E.sel.size) return; mark(); F().items = F().items.filter((i) => !E.sel.has(i.id)); F().shapes = F().shapes.filter((s) => !E.sel.has(s.id)); E.sel = new Set(); changed(true); };
  const dup = () => {
    if (!E.sel.size) return; mark(); const o = 26 / E.z; const ids = [];
    for (const id of E.sel) { const i = item(id); const n = { ...(i || shape(id)), id: dcId() }; if (i) { n.x += o; n.y += o; if (!dcKind(i.k).o.free) n.label = autoLabel(i.k); if (n.zone) n.zone = nextZone(); if (n.rack) n.rack = { ...n.rack, units: n.rack.units.filter((x) => !x.it).map((x) => ({ ...x, id: dcId() })) }; F().items.push(n); } else { for (const k of ['from', 'to', 'auto']) delete n[k]; n.pts = n.pts.map((q) => [q[0] + o, q[1] + o]); F().shapes.push(n); } ids.push(n.id); }
    E.sel = new Set(ids); changed(true);
  };
  function nudge(k, big) {
    mark('nudge'); const n = (big ? 10 : 1) / E.z; const dx = { arrowleft: -n, arrowright: n }[k] || 0; const dy = { arrowup: -n, arrowdown: n }[k] || 0;
    for (const id of E.sel) { const i = item(id); if (i) { i.x += dx; i.y += dy; } else for (const q of shape(id).pts) { q[0] += dx; q[1] += dy; } } changed();
  }
  const HOT = { v: 'select', w: 'wall', r: 'room', c: 'run', a: 'area', m: 'measure', s: 'scale' };
  function keys(e) {
    if (!live() || !F() || $('#overlay') || e.target.closest('input,textarea,select,[contenteditable]')) return; const k = e.key.toLowerCase(); const onBtn = !!e.target.closest('button,summary,a');
    if (E.view !== 'plan') { 
      if (e.metaKey || e.ctrlKey) { if (k === 'z' || k === 'y') { e.preventDefault(); if (k === 'y' || e.shiftKey) step(E.redo, E.undo); else step(E.undo, E.redo); } return; }
      if (E.view === 'rack' && E.ru && rackKey(k)) return e.preventDefault(); if (k === 'escape') { if (E.view === 'rack' && E.ru) { E.ru = ''; viewDraw(); } else setView('plan'); } return; }
    if (e.metaKey || e.ctrlKey) {
      const f = { z: () => (e.shiftKey ? step(E.redo, E.undo) : step(E.undo, E.redo)), y: () => step(E.redo, E.undo), d: dup, a: () => { E.sel = new Set(reach().map((x) => x.id)); panelDraw(); paint(); } }[k];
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
  const COVN = { net: 'Heat map', sec: 'Camera view', av: 'Sound', elec: 'Light', yard: 'Spray' }; // what a category's coverage is called
  const tog = (k, v, on, ic, l) => `<button type="button" class="dc-tg ${on ? '' : 'no'}" data-t="${k}" data-v="${esc(v)}" aria-pressed="${!!on}" aria-label="${esc(l)}" title="${esc(l)}">${svgIcon(ic, 15)}</button>`;
  function palDraw() {
    const q = E.q.trim().toLowerCase(); const G = { price: d.catalog.map((s) => ['svc:' + s.id, s.name]) }; for (const [k, v] of Object.entries(DE.KINDS)) if (!v[6]) (G[v[0]] = G[v[0]] || []).push([k, v[1]]);
    pal.innerHTML = Object.entries(DE.GROUPS).filter(([, g]) => !g[2]).map(([gk, [n, c, , gi]]) => {
      const hit = (G[gk] || []).filter(([, l]) => !q || `${l} ${n}`.toLowerCase().includes(q)); if (!hit.length) return ''; const open = !!q || E.open1.has(gk); const cov = COVN[gk] && hit.some(([k]) => dcKind(k).o.cov); const on = E.show.cover && !E.nocov[gk] && (gk !== 'net' || E.heat); const ic = gi || (DE.KINDS[hit[0][0]] || [])[3] || DC_IC.tag;
      return `<div class="dc-cat ${open ? 'open' : ''}"><div class="dc-ch"><button type="button" class="dc-cn" data-t="cat" data-v="${gk}" aria-expanded="${open}">${svgIcon(DC_IC.down, 14)}<i style="background:${c};color:${dcInk(c)}">${svgIcon(ic, 14)}</i><span>${esc(n)}</span></button>${cov ? `<button type="button" class="dc-pill ${on ? 'on' : ''}" data-t="cov" data-v="${gk}" aria-pressed="${on}">${COVN[gk]}</button>` : ''}${tog('hid', gk, !E.hid[gk], E.hid[gk] ? DC_IC.off : DC_IC.eye, `${E.hid[gk] ? 'Show' : 'Hide'} ${n}`)}${tog('lock', gk, !!E.lock[gk], E.lock[gk] ? DC_IC.lock : DC_IC.unlock, `${E.lock[gk] ? 'Unlock' : 'Lock'} ${n}`)}</div>
${open ? `<div class="dc-pg">${hit.slice(0, 60).map(([k, name]) => `<button type="button" data-k="${esc(k)}" class="${E.tool === 'place' && E.kind === k ? 'on' : ''}" title="${esc(name)}"><i style="background:${dcColor(k)};color:${dcInk(dcColor(k))}">${svgIcon(dcKind(k).ic, 17)}</i><span>${esc(name)}</span></button>`).join('')}</div>${hit.length > 60 ? `<p class="muted">Search to see the other ${hit.length - 60}.</p>` : ''}` : ''}</div>`;
    }).join('') || `<p class="muted">${!q ? 'No equipment is turned on.' : `Nothing matches.${DE.KINDS.pin[6] ? '' : ` Use “${esc(DE.KINDS.pin[1])}” under ${esc(DE.GROUPS.other[0])} and type its name.`}`}</p>`;
  }
  $('.dc-ph input', root).addEventListener('input', (e) => { E.q = e.target.value; palDraw(); });

  /* the project on the left: its plans, their layers, and what's in each room */
  const roomOf = (f, i) => DE.inRoom(f.shapes, i.x, i.y);
  const gear = (f) => f.items.filter((i) => i.k !== 'note');
  const jobLinks = (cls) => ((d.jobs || []).length ? `<p class="${cls}">On job${d.jobs.length > 1 ? 's' : ''} ${d.jobs.map((j) => `<a href="/jobs/edit?id=${j.id}" data-link>${esc(j.number)}</a>`).join(', ')}</p>` : '');
  function treeDraw() {
    const cl = d.clientId && byId(D.clients, d.clientId); const V = d.prices ? worth() : null; const row = (deep, cls, html) => `<div class="dc-tr ${cls}" style="--d:${deep}">${html}</div>`;
    const fold = (key, html) => `<button type="button" class="dc-tn" data-t="fold" data-v="${esc(key)}" aria-expanded="${!E.shut.has(key)}">${svgIcon(DC_IC.down, 14)}${html}</button>`;
    $('.dc-pj', root).innerHTML = `${d.free ? '' : `<button type="button" class="dc-client" data-dc="details">${esc(cl ? cl.name : 'Add client')}</button>`}${jobLinks('dc-jobs')}${V ? `<button type="button" class="dc-val" data-view="price"><span>Design value</span><strong>${money(V.total)}</strong>${V.open ? `<em>${V.open} without a price</em>` : ''}</button>` : ''}`;
    if (!d.floors.length) { tree.innerHTML = ''; legendDraw(); return; }
    tree.innerHTML = d.floors.map((f, n) => {
      const now = n === E.fi; const o = [row(0, `dc-pf ${now ? 'on' : ''}`, `<button type="button" class="dc-tn" data-f="${n}">${svgIcon(DC_IC.map, 16)}<span>${esc(f.name)}</span></button>${now ? `<button type="button" class="dc-tg" data-dc="floor" title="Rename or delete this plan" aria-label="Rename or delete this plan">${svgIcon(DC_IC.more, 16)}</button>` : `<em>${gear(f).length}</em>`}`)]; if (!now) return o[0];
      o.push(row(1, '', fold('layers', `${svgIcon(DC_IC.layers, 15)}<span>Design layers</span>`)));
      if (!E.shut.has('layers')) for (const [k, l, c, can] of [['walls', 'Walls', DE.WALLS[E.sub.wall][1], 1], ['rooms', 'Rooms', DE.ROOMS.room[1], 1], ['runs', 'Cable and areas', DE.RUNS[E.sub.run][1], 1], ['cover', 'Coverage', '#e8a33d'], ['labels', 'Labels', '#94a3b8']]) o.push(row(2, 'dc-ly', `${tog('show', k, E.show[k], E.show[k] ? DC_IC.eye : DC_IC.off, `${E.show[k] ? 'Hide' : 'Show'} ${l.toLowerCase()}`)}${can ? tog('lock', k, !!E.lock[k], E.lock[k] ? DC_IC.lock : DC_IC.unlock, `${E.lock[k] ? 'Unlock' : 'Lock'} ${l.toLowerCase()}`) : '<span class="dc-tg"></span>'}<i style="background:${E.dark ? dcLift(c) : c}"></i><span>${l}</span>`));
      const L = gear(f); o.push(row(1, '', fold('gear', `${svgIcon(DC_IC.list, 15)}<span>Equipment</span>`) + `<em>${L.length}</em>`));
      if (!E.shut.has('gear')) {
        const R = new Map(f.shapes.filter((s) => s.t === 'room').map((s) => [s.label || 'Room', []]).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))); const named = R.size > 0; for (const i of L) { const r = roomOf(f, i); if (!R.has(r)) R.set(r, []); R.get(r).push(i); }
        for (const [r, its] of R) {
          const key = 'r:' + f.id + r; const open = named ? E.open1.has(key) : true; // rooms start closed
          const rm = named && r && f.shapes.find((s) => s.t === 'room' && (s.label || 'Room') === r);
          if (named) o.push(row(2, `dc-rm ${rm && E.sel.has(rm.id) ? 'on' : ''}`, `<button type="button" class="dc-tn" data-t="room" data-v="${esc(key)}" aria-expanded="${open}">${svgIcon(DC_IC.down, 14)}<i style="background:${r ? (E.dark ? dcLift(DE.ROOMS.room[1]) : DE.ROOMS.room[1]) : 'transparent'}"></i><span>${esc(r || 'No room')}</span></button>${rm ? `<button type="button" class="dc-tg no" data-t="name" data-v="${rm.id}" title="Rename room" aria-label="Rename ${esc(r)}">${svgIcon(DC_IC.pen, 14)}</button>` : ''}<em>${its.length || ''}</em>`));
          if (open) for (const i of its.slice(0, 200)) o.push(row(named ? 3 : 2, `dc-it ${E.sel.has(i.id) ? 'on' : ''}`, `<button type="button" class="dc-tn" data-t="item" data-v="${i.id}"><i style="background:${dcColor(i.k)};color:${dcInk(dcColor(i.k))}">${svgIcon(dcKind(i.k).ic, 11)}</i><span>${esc(i.label || dcKind(i.k).name)}</span></button>`));
        }
      }
      return o.join('');
    }).join('') + `<button type="button" class="dc-new" data-dc="addfloor">${svgIcon(DC_IC.plus, 14)}Add plan</button>`; legendDraw();
  }
  function legendDraw() {
    const b = $('.dc-lgb', root); const f = F(); if (!f || !E.legend) { b.hidden = true; return; } const G = new Set(f.items.map((i) => dcKind(i.k).g).filter((k) => k !== 'other' && !E.hid[k])); const R = E.show.runs ? [...new Set(f.shapes.filter((s) => s.t === 'run').map((s) => s.k))] : []; const lift = (c) => (E.dark ? dcLift(c) : c);
    b.hidden = !G.size && !R.length; b.innerHTML = `<strong>Legend</strong>${[...G].map((k) => `<span><i style="background:${DE.GROUPS[k][1]}"></i>${esc(DE.GROUPS[k][0])}</span>`).join('')}${R.map((k) => `<span><u style="border-color:${lift(DE.RUNS[k][1])};${DE.RUNS[k][2] ? 'border-top-style:dashed' : ''}"></u>${esc(DE.RUNS[k][0])}</span>`).join('')}`;
  }
  const keepShow = () => { dcPut('dcShow', JSON.stringify({ ...E.show, base: JSON.stringify(DE.DEFAULTS.show) })); $$('[data-show]', root).forEach((x) => { x.checked = !!E.show[x.dataset.show]; }); };
  const TOG = {
    fold: (v) => { if (!E.shut.delete(v)) E.shut.add(v); }, room: (v) => { if (!E.open1.delete(v)) E.open1.add(v); }, cat: (v) => { if (E.q) return; if (!E.open1.delete(v)) E.open1.add(v); },
    show: (v) => { E.show[v] = !E.show[v]; keepShow(); }, hid: (v) => { E.hid[v] = !E.hid[v]; }, lock: (v) => { E.lock[v] = !E.lock[v]; },
    cov: (v) => { const on = E.show.cover && !E.nocov[v] && (v !== 'net' || E.heat); if (v === 'net') { E.heat = !on; if (!on) E.nocov.net = false; } else E.nocov[v] = on; if (!on && !E.show.cover) { E.show.cover = true; keepShow(); } },
    name: (v) => { TOG.item(v); nameIt(); }, // a room, straight to its name
    item: (v) => { if (E.view !== 'plan') setView('plan'); if (E.tool !== 'select') setTool('select'); E.sel = new Set([v]); root.classList.remove('pal-open'); panelDraw(); reveal(); },
  };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]'); if (!b) return; const { t, v } = b.dataset; TOG[t](v);
    if (['show', 'hid', 'lock'].includes(t) && E.sel.size) { const ok = new Set(reach().map((x) => x.id)); const left = [...E.sel].filter((x) => ok.has(x)); if (left.length < E.sel.size) { E.sel = new Set(left); panelDraw(); } } // hidden or locked: let go of it
    palDraw(); treeDraw(); paint(); const again = [...$$('[data-t]', root)].find((x) => x.dataset.t === t && x.dataset.v === v); if (again && t !== 'item' && t !== 'name') again.focus({ preventScroll: true });
  });

  /* the other two views: everything with its price, by room or by system; and every cable with both its ends */
  const unit = (key) => { const id = key.startsWith('svc:') ? key.slice(4) : d.links[key]; return d.prices && id && d.prices[id] !== undefined ? d.prices[id] : null; }; // null: no price list item yet
  function worth() { let total = 0; let open = 0; for (const x of tally()) { const p = unit(x.key); const q = x.u ? Math.max(1, Math.ceil(x.q - 0.05)) : x.q; if (p === null) open++; else total += p * q; } return { total, open }; }
  function priceView() {
    const G = new Map(); const add = (g, key, name, label, q, u, c) => { if (!G.has(g)) G.set(g, new Map()); const T = G.get(g); const x = T.get(key) || { key, name, l: [], q: 0, u, c }; x.q += q; if (label) x.l.push(label); T.set(key, x); }; const many = d.floors.length > 1; const last = 'Cable and areas';
    for (const f of d.floors) for (const i of gear(f)) { const K = dcKind(i.k); const pin = i.k === 'pin'; const g = E.by === 'sys' ? DE.GROUPS[K.g][0] : [many && f.name, roomOf(f, i) || 'No room'].filter(Boolean).join(' · '); add(g, pin ? 'pin:' + (i.label || '').toLowerCase() : i.k, pin ? i.label || 'Other equipment' : K.name, pin ? '' : i.label, 1, '', K.c); }
    for (const f of d.floors) for (const i of f.items) for (const x of rackOwn(i)) add(E.by === 'sys' ? 'Rack equipment' : [many && f.name, roomOf(f, i) || 'No room'].filter(Boolean).join(' · '), x.key, x.name, '', 1, '', x.c);
    for (const x of tally()) if (x.u) add(last, x.key, x.name, '', Math.max(1, Math.ceil(x.q - 0.05)), x.u, x.c);
    const cols = d.prices ? 5 : 3; const V = d.prices && worth(); const cl = d.clientId && byId(D.clients, d.clientId); const link = d.catalog.length > 0;
    const body = [...G].sort((a, b) => (a[0] === last) - (b[0] === last) || a[0].localeCompare(b[0], 'en', { numeric: true })).map(([g, T]) => {
      const sum = d.prices ? [...T.values()].reduce((n, x) => n + (unit(x.key) || 0) * x.q, 0) : 0;
      return `<tbody><tr class="dc-gr"><th colspan="${cols - (d.prices ? 1 : 0)}" scope="rowgroup">${esc(g)}</th>${d.prices ? `<td class="num">${money(sum)}</td>` : ''}</tr>${[...T.values()].map((x) => { const p = unit(x.key); return `<tr><td><i style="background:${x.c}"></i><div><strong>${esc(x.name)}</strong>${x.l.length ? `<small>${esc(x.l.join(', '))}</small>` : ''}</div></td><td>${link && !/^(svc|pin):/.test(x.key) ? priceSel(x.key) : x.key.startsWith('svc:') ? 'From your price list' : '–'}</td><td class="num">${x.q.toLocaleString('en-US')}${x.u ? ` ${x.u}` : ''}</td>${d.prices ? `<td class="num">${p === null ? '<span class="dc-np">No price</span>' : money(p)}</td><td class="num">${p === null ? '–' : money(p * x.q)}</td>` : ''}</tr>`; }).join('')}</tbody>`;
    }).join('');
    return `<div class="dc-vh"><div><h2>Equipment and pricing</h2><p class="muted">${esc([d.name, cl && cl.name].filter(Boolean).join(' · '))}</p></div><div class="dc-seg" role="group" aria-label="Group by">${[['room', 'By room'], ['sys', 'By system']].map(([k, l]) => `<button type="button" data-by="${k}" class="${E.by === k ? 'on' : ''}" aria-pressed="${E.by === k}">${l}</button>`).join('')}</div></div>
${body ? `<div class="dc-tw"><table><thead><tr><th>Item</th><th>Price list item</th><th class="num">Quantity</th>${d.prices ? '<th class="num">Price</th><th class="num">Total</th>' : ''}</tr></thead>${body}</table></div>${V ? `<div class="dc-tt"><p class="muted">${V.open ? `${V.open} kind${V.open === 1 ? '' : 's'} of equipment ${V.open === 1 ? 'has' : 'have'} no price yet. Choose a price list item, or set the price on the quote.` : 'Before tax and discounts.'}</p><div><span>Design value</span><strong>${money(V.total)}</strong></div></div>` : ''}${d.free || d.canQuote ? `<p class="dc-vq">${d.quote ? `Quoted: <a href="/quotes/view?id=${d.quote.id}" data-link>${esc(d.quote.number)}</a>` : ''}<button type="button" class="btn" data-dc="quote">${d.free ? 'Make it a quote' : d.quote ? 'Create another quote' : 'Create quote'}</button></p>` : ''}` : '<p class="dc-no">Nothing placed yet. Put equipment on the floor plan and it shows up here.</p>'}`;
  }
  const cables = () => { let n = 0; return d.floors.flatMap((f) => { const P = new Map(f.items.map((i) => [i.id, i.label || dcKind(i.k).name])); return f.shapes.filter((s) => s.t === 'run').map((s) => ({ n: ++n, id: s.id, name: dcSet(s)[0], c: dcSet(s)[1], label: s.label || '', from: P.get(s.from) || '', to: P.get(s.to) || '', ft: Math.ceil(dcLen(s.pts) * f.ft - 0.05), floor: f.name, ok: f.scaled })); }); };
  function cableView() {
    const L = cables(); const T = new Map(); for (const x of L) T.set(x.name, (T.get(x.name) || 0) + x.ft); const many = d.floors.length > 1;
    return `<div class="dc-vh"><div><h2>Cable schedule</h2><p class="muted">Every run on the plan, measured along its route. Add slack for drops and terminations.</p></div>${L.length ? '<button type="button" class="btn alt" data-dc="csv">Download CSV</button>' : ''}</div>
${L.some((x) => !x.ok) ? '<p class="dc-wn">Set the scale on each plan so these lengths are right.</p>' : ''}${L.length ? `<div class="dc-tot">${[...T].map(([k, v]) => `<div><span>${esc(k)}</span><strong>${v.toLocaleString('en-US')} ft</strong></div>`).join('')}</div><div class="dc-tw"><table><thead><tr><th>#</th><th>Type</th><th>From</th><th>To</th>${many ? '<th>Plan</th>' : ''}<th class="num">Length</th></tr></thead><tbody>${L.map((x) => `<tr><td>${x.n}</td><td><i style="background:${x.c}"></i><div><strong>${esc(x.name)}</strong>${x.label ? `<small>${esc(x.label)}</small>` : ''}</div></td><td>${esc(x.from || '–')}</td><td>${esc(x.to || '–')}</td>${many ? `<td>${esc(x.floor)}</td>` : ''}<td class="num">${x.ft.toLocaleString('en-US')} ft</td></tr>`).join('')}</tbody></table></div>` : '<p class="dc-no">No cable yet. Click a camera, access point or other equipment on the plan and choose what it connects to, or draw a route with the Cable tool.</p>'}`;
  }
  function saveCsv(what, rows) {
    const cell = (v) => { const t = String(v); return `"${(/^[=+\-@\t\r]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; }; // a label can't become a spreadsheet formula
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((x) => x.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    a.download = `${d.name.replace(/[^\w -]+/g, '').trim() || 'design'} ${what}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  }
  function csv() { const L = cables(); if (!L.length) return toast('There’s no cable on this design yet', true); saveCsv('cable schedule', [['Number', 'Type', 'Label', 'From', 'To', 'Plan', 'Length (ft)'], ...L.map((x) => [x.n, x.name, x.label, x.from, x.to, x.floor, x.ft])]); }

  /* rack layouts: one for each rack on the plan. r.rack: { size, units: [{ id, k, u, at, n, p, it }] }, see lib/design-center.js */
  const racks = () => d.floors.flatMap((f, n) => f.items.filter((i) => i.k === 'rack').map((r) => ({ f, n, r })));
  const rackNow = () => { const L = racks(); return L.find((x) => x.r.id === E.rk) || L.find((x) => x.n === E.fi) || L[0]; };
  const rackKind = (k) => (DE.IN_RACK[k] ? k : 'rack/' + k); // a switch in the rack and one on the plan are the same thing on the quote
  const rackOwn = (r) => (r.rack ? r.rack.units : []).filter((x) => !x.it).map((x) => { const y = unitOf({ items: [] }, x); return { key: x.k === 'other' ? 'pin:' + (x.n || 'Other equipment').toLowerCase() : x.k.startsWith('svc:') ? x.k : rackKind(x.k), name: x.k === 'other' ? y.name : DE.IN_RACK[x.k] ? DE.KINDS[x.k][1] : y.kind, c: y.c }; }); // what's only in the rack, so it's still to be counted
  const fits = (R, u, at, but) => at >= 1 && at + u - 1 <= R.size && !R.units.some((x) => x.id !== but && at < x.at + x.u && x.at < at + u);
  const here = (n) => { if (n !== E.fi) { E.fi = n; E.pts = []; E.refit = true; floors(); } }; // changes and undo belong to one plan: the one this is on
  function rackPut(r, k, o = {}, low) { // in the highest free space, or the lowest
    const K = DE.RACK[k]; const u = o.u || (K ? K[1] : 1); const R = (r.rack = r.rack || { size: 12, units: [] }); let at = 0; for (let a = low ? 1 : R.size - u + 1; low ? a <= R.size - u + 1 : a >= 1; a += low ? 1 : -1) if (fits(R, u, a)) { at = a; break; }
    if (!at) return null; const x = { id: dcId(), k, u, at, ...(K && K[3] ? { p: K[3] } : {}), ...o }; R.units.push(x); return x;
  }
  // on the plan and not in a rack yet: switches, gateways and recorders
  const outside = (f) => { const inn = new Set(f.items.flatMap((i) => (i.rack ? i.rack.units.map((x) => x.it) : []))); return f.items.filter((i) => DE.IN_RACK[i.k] && !inn.has(i.id)); };
  function rackFill() { // what the plan says this rack needs, on top of what's in it
    const { f, n, r } = rackNow(); here(n); const L = into(f, r); const room = roomOf(f, r); const linked = (i) => f.shapes.some((s) => (s.from === i.id && s.to === r.id) || (s.from === r.id && s.to === i.id));
    const has = (k) => boxOf(r).units.filter((x) => x.k === k); const sum = (k) => has(k).reduce((t, x) => t + (x.p || DE.RACK[k][3]), 0); const todo = [];
    const near = outside(f).filter((i) => linked(i) || (room ? roomOf(f, i) === room : Math.hypot(i.x - r.x, i.y - r.y) * f.ft < 10)); let sw = sum('switch') + near.filter((i) => i.k === 'switch').length * 24;
    const H = holds(f, r); const top = Math.max(H.length, ...H.map((h) => h.port || 0)); for (let p = sum('patch'); p < top; p += 24) todo.push(['patch']); for (const i of near) todo.push([DE.IN_RACK[i.k], { it: i.id }]); for (; sw < L.length; sw += 24) todo.push(['switch']);
    const cams = L.filter((s) => { const i = f.items.find((y) => y.id === (s.to === r.id ? s.from : s.to)); return i && ['dome', 'bullet', 'ptz', 'doorbell'].includes(i.k); }).length; if (cams && !has('nvr').length && !d.floors.some((x) => x.items.some((i) => i.k === 'nvr'))) todo.push(['nvr']);
    if ((todo.length || boxOf(r).units.length) && !has('ups').length) todo.push(['ups', {}, true]);
    if (!todo.length) return toast(L.length ? 'This rack already has what the plan calls for' : 'Connect equipment to this rack on the floor plan first', !L.length);
    mark(); let left = 0; for (const [k, o, low] of todo) if (!rackPut(r, k, o, low)) left++; changed(true); toast(left ? `No room for ${left} more. Choose a taller rack.` : `${todo.length} added from the plan`, !!left);
  }
  const NO_PORT = ['patch', 'blank', 'shelf', 'cable'];
  // choosing a port. One that's taken says by what, and choosing it swaps the two. With no patch panel yet, the numbers are for the first ones added
  function portSel(f, r, id, attr, none = '') { // none: what the empty choice says, if there is one. Without an id: only the free ports
    const L = holds(f, r); const me = L.find((h) => h.id === id); const real = patchPorts(f, r); const n = Math.ceil(Math.max(1, L.length, ...L.map((h) => h.port || 0)) / 24) * 24; const P = real.length ? real : Array.from({ length: n }, (_, i) => ({ panel: 'No patch panel yet', no: i + 1, port: i + 1 }));
    const on = new Map(L.map((h) => [h.port, h])); const who = (h) => { if (h.x) return unitOf(f, h.x).name; const i = f.items.find((y) => y.id === (h.s.to === r.id ? h.s.from : h.s.to)); return [i ? i.label || dcKind(i.k).name : '', h.s.label].filter(Boolean).join(', ') || 'in use'; };
    const G = new Map(); for (const p of P) { if (!me && on.has(p.port)) continue; const k = p.unit || ''; if (!G.has(k)) G.set(k, []); G.get(k).push(p); }
    return `<select ${attr} aria-label="Port">${none ? `<option value="">${none}</option>` : ''}${me && !P.some((p) => p.port === me.port) ? `<option value="${me.port || 0}" selected>No port</option>` : ''}${[...G.values()].map((g) => `<optgroup label="${esc(g[0].panel)}">${g.map((p) => { const h = on.get(p.port); return `<option value="${p.port}" ${me && p.port === me.port ? 'selected' : ''}>${p.no}${h && h !== me ? ` (${esc(who(h))})` : ''}</option>`; }).join('')}</optgroup>`).join('')}</select>`;
  }
  function setPort(f, r, id, v) { // false: nothing to change
    const L = holds(f, r); const me = L.find((h) => h.id === id); if (!me) return false; const n = Math.round(Number(v)); if (me.x && v === '') { mark(); me.x.pp = me.x.pp.filter((y) => y !== me.port); if (!me.x.pp.length) delete me.x.pp; return true; }
    if (!(n >= 1 && n <= 999) || n === me.port) return false; mark(); const h = L.find((y) => y !== me && y.port === n); if (h) { h.set(me.port); toast('Those two swapped ports'); } me.set(n); return true;
  }
  // the ports of the equipment picked in the rack
  const unitPorts = (f, r, x) => (NO_PORT.includes(x.k) ? '' : `<div class="dc-up1"><label>Patch panel port${(x.pp || []).map((v, n) => portSel(f, r, `${x.id}-${n}`, `data-pt="${x.id}-${n}" data-fk="pu${x.id}-${n}"`, 'None')).join('')}${patchPorts(f, r).length && (x.pp || []).length < 48 ? portSel(f, r, '', 'data-rf="pp" data-fk="pp"', x.pp ? 'Add another port…' : 'None') : ''}</label>${patchPorts(f, r).length ? '' : '<p class="muted">Add a patch panel to this rack and you can choose a port.</p>'}</div>`);
  function rackView() {
    const now = rackNow(); if (!now) return `<div class="dc-vh"><div><h2>Rack layout</h2></div></div><p class="dc-no">There’s no rack on this design yet. Put one on the floor plan and connect your equipment to it.<br><br><button type="button" class="btn" data-rk="new">Place a rack</button></p>`;
    const { f, r } = now; const R = boxOf(r); const all = racks(); const P = patchPorts(f, r); const free = R.size - R.units.reduce((n, x) => n + x.u, 0); const x0 = R.units.find((x) => x.id === E.ru); const x = x0 && unitOf(f, x0); const out = outside(f); const by = new Map(P.map((p) => [p.port, p])); const all1 = holds(f, r); const none = all1.filter((h) => !by.has(h.port)).length;
    const num = (k, l, v, lo, hi) => `<label>${l}<input type="number" data-rf="${k}" data-fk="${k}" min="${lo}" max="${hi}" value="${v}"></label>`;
    return `<div class="dc-vh"><div><h2>Rack layout</h2><p class="muted">${esc([r.label || 'Rack', roomOf(f, r), d.floors.length > 1 && f.name].filter(Boolean).join(' · '))} · ${free} of ${R.size} units free</p></div><div class="dc-va"><button type="button" class="btn alt" data-rk="fill">Fill from the plan</button><button type="button" class="btn alt" data-dc="print">Print</button></div></div>
${all.length > 1 ? `<div class="dc-seg dc-rs" role="group" aria-label="Rack">${all.map((y) => `<button type="button" data-rack="${y.r.id}" class="${y.r.id === r.id ? 'on' : ''}" aria-pressed="${y.r.id === r.id}">${esc(y.r.label || 'Rack')}</button>`).join('')}</div>` : ''}
<div class="dc-r2"><div class="dc-rw">${rackSvg(f, r, E.ru)}</div><div class="dc-rp">
<section class="no-print"><label>Rack height<select data-rf="size" data-fk="size">${[...new Set([4, 6, 9, 12, 15, 18, 22, 24, 27, 36, 42, 45, 48, R.size])].sort((a, b) => a - b).map((n) => `<option value="${n}" ${n === R.size ? 'selected' : ''}>${n} units</option>`).join('')}</select></label></section>
${x ? `<section class="no-print"><h4>${esc(x.kind)}</h4>${x.it ? `<p class="muted">${esc(x.name)} is on the floor plan, so it’s counted once.</p>` : `<label>Name<input data-rf="n" data-fk="n" maxlength="60" value="${esc(x.n || '')}" placeholder="${esc(x.kind)}"></label>`}<div class="row">${num('at', 'Lowest unit', x.at, 1, R.size)}${num('u', 'Height', x.u, 1, 20)}${['patch', 'switch'].includes(x.k) ? num('p', 'Ports', x.ports, 1, 96) : ''}</div>${unitPorts(f, r, x0)}${!x.it && DE.RACK[x.k] && x.k !== 'other' && d.catalog.length ? `<label>On quotes, use this price list item${priceSel(rackKind(x.k))}</label>` : ''}<div class="dc-ia"><button type="button" class="btn alt sm" data-rk="up">Move up</button><button type="button" class="btn alt sm" data-rk="down">Move down</button><button type="button" class="btn alt sm dc-del" data-rk="del">Remove</button></div></section>` : ''}
<section class="no-print"><h4>Add to this rack</h4>${out.length ? `<p class="muted">On the plan, not in a rack</p><div class="dc-rc">${out.map((i) => `<button type="button" data-rit="${i.id}"><i style="background:${dcColor(i.k)}"></i>${esc(i.label || dcKind(i.k).name)}</button>`).join('')}</div>` : ''}<div class="dc-rc">${Object.entries(DE.RACK).map(([k, v]) => `<button type="button" data-radd="${k}"><i style="background:${v[2]}"></i>${v[0]}</button>`).join('')}</div>${d.catalog.length ? `<label>From your price list<select data-rf="svc"><option value="">Choose an item</option>${d.catalog.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>` : ''}</section></div></div>
${rackList(f, R, P)}<h3 class="dc-r3">Ports</h3>${none ? `<p class="dc-wn">${none} connection${none === 1 ? ' has' : 's have'} no port. Add a patch panel, or use Fill from the plan.</p>` : ''}${all1.length ? rackPorts(f, r, (h) => portSel(f, r, h.id, `data-pt="${h.id}" data-fk="pt${h.id}"`, h.x ? 'None' : '')) : '<p class="muted">Network cables that run to this rack are listed here with their port. Connect equipment to it on the floor plan, or click equipment in the rack and choose its port.</p>'}`;
  }
  function rackMove(dir) { const { n, r } = rackNow(); const R = boxOf(r); const x = R.units.find((y) => y.id === E.ru); if (!x) return; for (let a = x.at + dir; a >= 1 && a + x.u - 1 <= R.size; a += dir) if (fits(R, x.u, a, x.id)) { here(n); mark('rk' + x.id); x.at = a; return changed(true); } toast(`There’s no free space ${dir > 0 ? 'above' : 'below'} it`, true); }
  function rackDel() { const { n, r } = rackNow(); if (!boxOf(r).units.some((x) => x.id === E.ru)) return; here(n); mark(); r.rack.units = r.rack.units.filter((x) => x.id !== E.ru); E.ru = ''; changed(true); }
  const rackKey = (k) => { if (k === 'arrowup') rackMove(1); else if (k === 'arrowdown') rackMove(-1); else if (k === 'delete' || k === 'backspace') rackDel(); else return false; return true; };
  vw.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rk],[data-rack],[data-radd],[data-rit]'); if (!b) return; const { rk, rack, radd, rit } = b.dataset;
    if (rk === 'new') { if (!F()) return setView('plan'); return setTool('place', 'rack'); } if (rack) { E.rk = rack; E.ru = ''; return viewDraw(); } if (rk === 'fill') return rackFill(); if (rk === 'del') return rackDel(); if (rk) return rackMove(rk === 'up' ? 1 : -1);
    rackAdd(radd || DE.IN_RACK[rackNow().f.items.find((i) => i.id === rit).k], rit ? { it: rit } : {});
  });
  function rackAdd(k, o) { const { n, r } = rackNow(); here(n); mark(); const x = rackPut(r, k, o, k === 'ups'); if (!x) { E.undo.pop(); return toast('There’s no room for that. Choose a taller rack or remove something.', true); } E.ru = x.id; changed(true); }
  vw.addEventListener('pointerdown', (e) => { // drag up and down; it goes wherever there's room
    const g = e.target.closest('.dc-rk [data-ru]'); if (!g) { if (e.target.closest('.dc-rk') && E.ru) { E.ru = ''; viewDraw(); } return; } if (e.button) return; const { n, r } = rackNow(); const x = r.rack.units.find((y) => y.id === g.dataset.ru); const y0 = e.clientY; const from = x.at; const px = $('.dc-rk', vw).getBoundingClientRect().height / (boxOf(r).size * RH + 28) * RH; let moved = false; if (document.activeElement) document.activeElement.blur(); E.ru = x.id; viewDraw(); if (e.pointerType === 'touch') return; // fingers scroll the page: Move up and Move down do it there
    e.preventDefault(); const mv = (m) => { const a = from + Math.round((y0 - m.clientY) / px); if (a === x.at || !fits(r.rack, x.u, a, x.id)) return; if (!moved) { here(n); mark(); moved = true; } x.at = a; viewDraw(); };
    const end = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (moved) changed(true); }; addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
  function rackSet(k, v) {
    if (k === 'svc') { if (v) rackAdd('svc:' + v, {}); return; } const { n, r } = rackNow(); const R = boxOf(r); const x = R.units.find((y) => y.id === E.ru); const num = Math.round(Number(v));
    if (k === 'size') { const need = Math.max(0, ...R.units.map((y) => y.at + y.u - 1)); if (num < need) { toast('Move or remove what’s at the top first', true); return viewDraw(); } here(n); mark(); r.rack = { ...R, size: num }; return changed(true); }
    if (!x) return; if (k === 'pp') { if (!(num >= 1)) return; here(n); mark(); x.pp = [...(x.pp || []), num]; return changed(true); }
    if (k !== 'n') { if (!(num >= 1) || (k === 'p' ? num > 96 : !fits(R, k === 'u' ? num : x.u, k === 'at' ? num : x.at, x.id))) { toast(k === 'p' ? 'Enter 1 to 96 ports' : 'Something else is there, or it’s outside the rack', true); return viewDraw(); } }
    here(n); mark(); if (k === 'n') { if (v.trim()) x.n = v.trim(); else delete x.n; } else x[k] = num; changed(true);
  }

  /* alarm zones: every sensor with its zone, partition and type */
  const sensors = () => d.floors.flatMap((f, n) => f.items.filter((i) => DE.SENSORS[i.k]).map((i) => ({ f, n, i }))).sort((a, b) => (a.i.zone || 1e4) - (b.i.zone || 1e4));
  const opts = (o, v) => Object.entries(o).map(([k, l]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${l}</option>`).join(''); const PARTS = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, `Partition ${i + 1}`])); const WL = { 0: 'Wired', 1: 'Wireless' };
  const wired = (f, i) => f.shapes.find((s) => s.t === 'run' && (s.from === i.id || s.to === i.id));
  function alarmView() {
    const L = sensors(); const many = d.floors.length > 1; const count = new Map(); for (const { i } of L) if (i.zone) count.set(i.zone, (count.get(i.zone) || 0) + 1); const todo = L.filter(({ i }) => !i.zone && i.k !== 'smoke').length; const other = d.floors.flatMap((f, n) => f.items.filter((i) => ['alarmpanel', 'keypad', 'siren'].includes(i.k)).map((i) => ({ f, n, i })));
    const sel = (i, n, k, o, v, l) => `<select data-z="${k}" data-id="${i.id}" data-n="${n}" data-fk="${k}${i.id}" aria-label="${l} of ${esc(i.label)}">${opts(o, v)}</select>`; const place = (f, i) => esc([many && f.name, roomOf(f, i)].filter(Boolean).join(' · ') || '–');
    return `<div class="dc-vh"><div><h2>Alarm zones</h2><p class="muted">Every sensor on the plan. Sensors with the same zone number share that zone.</p></div>${L.length ? `<div class="dc-va">${todo ? `<button type="button" class="btn" data-za="fill">Number ${todo} sensor${todo === 1 ? '' : 's'}</button>` : ''}<button type="button" class="btn alt" data-za="csv">Download CSV</button><button type="button" class="btn alt" data-dc="print">Print</button></div>` : ''}</div>
${L.length ? `<div class="dc-tot"><div><span>Zones</span><strong>${count.size}</strong></div><div><span>Sensors</span><strong>${L.length}</strong></div><div><span>Wireless</span><strong>${L.filter(({ i }) => i.wl).length}</strong></div></div><div class="dc-tw"><table class="dc-zt"><thead><tr><th>Zone</th><th>Sensor</th><th>Where</th><th>Zone type</th><th>Partition</th><th>Connection</th></tr></thead><tbody>${L.map(({ f, n, i }) => { const w = !i.wl && wired(f, i); return `<tr><td><input type="number" min="1" max="999" data-z="zone" data-id="${i.id}" data-n="${n}" data-fk="zone${i.id}" value="${i.zone || ''}" placeholder="–" aria-label="Zone of ${esc(i.label)}"></td><td><i style="background:${dcColor(i.k)}"></i><div><strong>${esc(i.label || dcKind(i.k).name)}</strong><small>${esc(dcKind(i.k).name)}${count.get(i.zone) > 1 ? ' · shares its zone' : ''}</small></div></td><td>${place(f, i)}</td><td>${sel(i, n, 'zt', DE.ZONES, i.zt || DE.SENSORS[i.k], 'Zone type')}</td><td>${sel(i, n, 'part', PARTS, i.part || 1, 'Partition')}</td><td>${sel(i, n, 'wl', WL, i.wl ? 1 : 0, 'Connection')}${w ? `<small>${Math.ceil(dcLen(w.pts) * f.ft - 0.05)} ft of cable</small>` : ''}</td></tr>`; }).join('')}</tbody></table></div>${L.some(({ i }) => i.k === 'smoke' && !i.zone) ? '<p class="muted">Smoke alarms aren’t numbered for you, because many work on their own. Type a zone for the ones on the alarm system.</p>' : ''}` : '<p class="dc-no">No sensors yet. Place door and window sensors, motion sensors or glass break sensors from Security, and each one gets the next zone number.</p>'}
${other.length ? `<h3 class="dc-r3">Panels, keypads and sirens</h3><div class="dc-tw"><table><thead><tr><th>Device</th><th>Where</th><th>Partition</th></tr></thead><tbody>${other.map(({ f, n, i }) => `<tr><td><i style="background:${dcColor(i.k)}"></i><div><strong>${esc(i.label || dcKind(i.k).name)}</strong><small>${esc(dcKind(i.k).name)}</small></div></td><td>${place(f, i)}</td><td>${i.k === 'keypad' ? sel(i, n, 'part', PARTS, i.part || 1, 'Partition') : 'All'}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  }
  function zoneSet(i, k, v) { // false: not a zone number
    if (k === 'zone') { const n = Math.round(Number(v)); if (v !== '' && !(n >= 1 && n <= 999)) return false; mark(); if (v === '') delete i.zone; else i.zone = n; } else { mark(); if (k === 'wl') { if (v === '1') i.wl = true; else delete i.wl; } else if (k === 'part') { if (v === '1') delete i.part; else i.part = +v; } else i.zt = v; } return true;
  }
  vw.addEventListener('change', (e) => { const t = e.target; const { z, id, n, rf, pt } = t.dataset; const v = t.value; if (pt) return setTimeout(() => { const now = rackNow(); here(now.n); if (setPort(now.f, now.r, pt, v)) changed(true); else viewDraw(); }); if (rf) return setTimeout(() => rackSet(rf, v)); if (!z) return; setTimeout(() => { here(+n); const i = item(id); if (!i) return; if (!zoneSet(i, z, v)) { toast('Zones go from 1 to 999', true); return viewDraw(); } changed(true); }); }); // a moment later, so Tab has reached the next box and keeps it
  vw.addEventListener('click', (e) => {
    const b = e.target.closest('[data-za]'); if (!b) return; const L = sensors();
    if (b.dataset.za === 'csv') return saveCsv('alarm zones', [['Zone', 'Sensor', 'Kind', 'Plan', 'Room', 'Zone type', 'Partition', 'Connection'], ...L.map(({ f, i }) => [i.zone || '', i.label, dcKind(i.k).name, f.name, roomOf(f, i), DE.ZONES[i.zt || DE.SENSORS[i.k]], i.part || 1, i.wl ? 'Wireless' : 'Wired'])]);
    d.floors.forEach((f, n) => { const T = f.items.filter((i) => DE.SENSORS[i.k] && i.k !== 'smoke' && !i.zone).sort((a, c) => roomOf(f, a).localeCompare(roomOf(f, c), 'en', { numeric: true })); if (!T.length) return; here(n); mark(); for (const i of T) i.zone = nextZone(); }); changed(true); // room by room
  });
  // the page on screen, on paper: what's in the boxes as plain text, without the buttons
  function printView() {
    if (d.free) return window.dcFree.up('print'); const w = window.open('', '_blank'); if (!w) return toast('Your browser blocked the print window. Allow pop-ups for this site and try again.', true); const c = $('.dc-vi', vw).cloneNode(true); const was = $$('select,input', vw); $$('select,input', c).forEach((x, i) => { const s = document.createElement('span'); s.textContent = was[i].tagName === 'SELECT' ? was[i].selectedOptions[0].textContent : was[i].value; x.replaceWith(s); }); $$('button,.no-print,.dc-vq', c).forEach((x) => x.remove());
    w.document.write(`<!doctype html><title>${esc(d.name)}</title><style>@page{margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:13px system-ui,sans-serif;color:#0f172a;margin:0}h1{font-size:15px;margin:0 0 14px}h2{font-size:22px;margin:0 0 4px}h3{font-size:16px;margin:22px 0 8px}p{margin:0 0 12px;color:#475569}table{width:100%;border-collapse:collapse}th,td{padding:6px 8px;border-bottom:1px solid #cbd5e1;text-align:left;vertical-align:top}tr{break-inside:avoid}.num{text-align:right}td>i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px}td>div{display:inline-block;vertical-align:top}small{display:block;color:#475569}.dc-tot{display:flex;gap:28px;margin-bottom:14px}.dc-tot span,.dc-tt span{display:block;color:#475569}.dc-tt{margin-top:14px;font-size:16px}svg{max-width:100%;max-height:235mm;height:auto}</style><h1>${esc([company.name, d.name].filter(Boolean).join(' · '))}</h1>${c.innerHTML}`); w.document.close(); w.focus(); w.print();
  }
  function viewDraw() { vw.hidden = E.view === 'plan'; if (vw.hidden) { vw.innerHTML = ''; return; } const top = vw.scrollTop; const at = vw.contains(document.activeElement) ? document.activeElement.dataset.fk : ''; vw.innerHTML = `<div class="dc-vi">${{ price: priceView, cable: cableView, rack: rackView, alarm: alarmView }[E.view]()}</div>`; vw.scrollTop = top; if (at) { const b = [...$$('[data-fk]', vw)].find((x) => x.dataset.fk === at); if (b) { b.focus({ preventScroll: true }); if (b.type === 'number') b.select(); } } }
  function setView(v) { E.view = v; if (v !== 'plan') { E.sel = new Set(); E.list = false; E.cm = false; if (E.tool !== 'select') { E.pts = []; E.tool = 'select'; showTip(); palDraw(); } panelDraw(); } else { viewDraw(); if (E.refit) { E.refit = false; fit(); } } E.ru = ''; root.classList.toggle('dc-doc', v !== 'plan'); root.classList.remove('pal-open'); paint(); }
  vw.addEventListener('click', (e) => { const b = e.target.closest('[data-by]'); if (b) { E.by = b.dataset.by; viewDraw(); } });
  function shortcuts() {
    const K = [['V', 'Select'], ['W', 'Draw a wall'], ['R', 'Draw a room'], ['C', 'Draw a cable'], ['A', 'Draw an area'], ['M', 'Measure'], ['S', 'Set the scale'], ['0', 'Fit the plan'], ['+  −', 'Zoom'], ['Space + drag', 'Move around'], ['Shift + click', 'Select several'], ['Shift + drag', 'Select with a box'], ['Arrows', 'Nudge what’s selected'], ['Ctrl or ⌘ D', 'Duplicate'], ['Ctrl or ⌘ Z', 'Undo'], ['Delete', 'Remove what’s selected'], ['Esc', 'Step back']];
    modal('Keyboard shortcuts', `<dl class="dc-ks">${K.map(([k, l]) => `<div><dt><kbd>${k}</kbd></dt><dd>${l}</dd></div>`).join('')}</dl>`);
  }
  let dragged = false;
  pal.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-k]'); if (!b || e.pointerType !== 'mouse' || e.button || !F()) return; const k = b.dataset.k; let ghost = null; dragged = false;
    const mv = (m) => { if (!ghost) { if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return; ghost = document.createElement('div'); ghost.className = 'dc-ghost'; ghost.style.background = dcColor(k); ghost.style.color = dcInk(dcColor(k)); ghost.innerHTML = svgIcon(dcKind(k).ic, 22); document.body.appendChild(ghost); } ghost.style.transform = `translate(${m.clientX - 18}px,${m.clientY - 18}px)`; };
    const end = (m) => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!ghost) return; ghost.remove(); dragged = true; setTimeout(() => { dragged = false; }); const t = document.elementFromPoint(m.clientX, m.clientY); if (m.type === 'pointerup' && live() && t && t.closest('.dc-svg')) place(k, at(m), true); };
    addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
  pal.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b || dragged) return; if (!F()) return toast('Choose what you’re drawing on first', true); root.classList.remove('pal-open'); if (E.view !== 'plan') setView('plan'); if (E.tool === 'place' && E.kind === b.dataset.k) setTool('select'); else setTool('place', b.dataset.k); });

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
    if (!K.o.free) o.push(`<dl class="dc-ft"><div><dt>System</dt><dd>${esc(DE.GROUPS[K.g][0])}</dd></div><div><dt>Room</dt><dd>${esc(roomOf(F(), i) || 'None')}</dd></div></dl>`);
    if (!K.o.free && usable('run')) { // what it's wired to
      const heads = F().items.filter((x) => x.id !== i.id && DC_HEADS.includes(x.k)); const W = wiresOf(i.id); const w = W[0]; const L = DC_HEADS.includes(i.k) ? loose(i) : []; if (w && !heads.some((x) => x.id === w.to)) heads.push(item(w.to)); const into = F().shapes.filter((s) => s.t === 'run' && s.to === i.id);
      if (heads.length || into.length || L.length) o.push(`<section><h4>Cabling</h4>${heads.length ? `<label>Connects to<select data-wire="to"><option value="">Nothing</option>${heads.filter(Boolean).map((x) => `<option value="${x.id}" ${w && w.to === x.id ? 'selected' : ''}>${esc(x.label || dcKind(x.k).name)}</option>`).join('')}</select></label>` : ''}${W.map((s, n) => { const no = W.length > 1 ? ` ${n + 1}` : ''; return `<div class="dc-wi"><label>Cable${no}<select data-wire="k" data-w="${s.id}">${dcOn('run', s.k).map(([k, v]) => `<option value="${k}" ${s.k === k ? 'selected' : ''}>${esc(v[0])}</option>`).join('')}</select></label>${no ? `${ib('unwire', DC_IC.x, `Remove cable${no}`).replace('data-dc', `data-w="${s.id}" data-dc`)}<input data-wire="label" data-w="${s.id}" maxlength="80" value="${esc(s.label || '')}" placeholder="Label (optional)" aria-label="Label of cable${no}">` : ''}${s.k === 'cat6' && (item(s.to) || {}).k === 'rack' ? `<label class="dc-wp">Port${portSel(F(), item(s.to), s.id, `data-wire="port" data-w="${s.id}"`)}</label>` : ''}</div>`; }).join('')}${w ? `<p class="muted">${W.length > 1 ? `${W.length} cables, ${dcFt(W.reduce((n, s) => n + dcLen(s.pts), 0) * F().ft)} in all` : `${dcFt(dcLen(w.pts) * F().ft)} along the plan`}</p>` : ''}${w && (item(w.to) || {}).k === 'rack' && W.length < MAX_WIRES ? '<button type="button" class="btn alt sm" data-dc="addwire">Add another cable</button>' : ''}${into.length ? `<p class="muted">${into.length} cable${into.length === 1 ? '' : 's'} run here, ${dcFt(into.reduce((n, s) => n + dcLen(s.pts), 0) * F().ft)} in all</p>` : ''}${L.length ? `<button type="button" class="btn alt sm" data-dc="wireall">Connect ${L.length} device${L.length === 1 ? '' : 's'} here</button>` : ''}</section>`);
      else if (DC_WIRE[i.k] === 'cat6') o.push('<p class="muted">Place a rack, switch or router and you can connect this to it.</p>');
    }
    if (i.k === 'rack') o.push(`<section><h4>Rack layout</h4><p class="muted">${i.rack && i.rack.units.length ? `${i.rack.units.length} in ${i.rack.size} units` : 'Nothing in it yet'}</p><button type="button" class="btn alt sm" data-dc="openrack">Open the layout</button></section>`);
    if (DE.SENSORS[i.k]) o.push(`<section><h4>Alarm</h4><div class="row"><label>Zone<input type="number" min="1" max="999" data-zi="zone" value="${i.zone || ''}" placeholder="None"></label><label>Partition<select data-zi="part">${opts(PARTS, i.part || 1)}</select></label></div><label>Zone type<select data-zi="zt">${opts(DE.ZONES, i.zt || DE.SENSORS[i.k])}</select></label><label>Connection<select data-zi="wl">${opts(WL, i.wl ? 1 : 0)}</select></label></section>`);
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
    const T = dcTypes(s.t); const f = F(); const o = [head({ wall: 'Wall', run: 'Cable or run', area: 'Area', room: 'Room' }[s.t])];
    if (s.t === 'room') { const n = gear(f).filter((i) => roomOf(f, i) === s.label).length; return o.join('') + `<label>Name<input data-p="label" maxlength="80" value="${esc(s.label || '')}"></label><dl class="dc-ft"><div><dt>Size</dt><dd>${Math.round(dcArea(s.pts) * f.ft * f.ft).toLocaleString('en-US')} sq ft</dd></div><div><dt>Equipment</dt><dd>${n}</dd></div></dl><p class="muted">Equipment inside this outline is listed under it, here and on the quote.</p>${acts}`; }
    o.push(`<p class="dc-big">${s.t === 'area' ? `${Math.ceil(dcArea(s.pts) * f.ft * f.ft - 0.05).toLocaleString('en-US')} sq ft` : dcFt(dcLen(s.pts) * f.ft)}</p><label>Type<select data-sk="1">${dcOn(s.t, s.k).map(([k, v]) => `<option value="${k}" ${k === s.k ? 'selected' : ''}>${esc(v[0])}</option>`).join('')}</select></label>`);
    if (s.t === 'run') o.push(`<section><h4>Route</h4><p class="muted">${coarse ? 'Drag a + on the cable to add a corner point.' : 'Drag a + on the cable, or double-click the cable, to add a corner point. Double-click a corner point to remove it.'}</p>${!s.auto && (s.pts.length > 2 || (s.from && s.to)) ? `<button type="button" class="btn alt sm" data-dc="reroute">${s.from && s.to ? 'Reset the route' : 'Remove corner points'}</button>` : ''}</section>`);
    if (s.t !== 'wall') { o.push(`<label>Label<input data-p="label" maxlength="80" value="${esc(s.label || '')}" placeholder="${esc(T[s.k][0])}"></label>`); if (d.catalog.length) o.push(`<label>On quotes, use this price list item (priced per ${s.t === 'run' ? 'foot' : 'square foot'})${priceSel(`${s.t}/${s.k}`)}</label>`); }
    return o.join('') + acts;
  }
  function panelDraw() {
    treeDraw(); viewDraw();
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
      for (const i of f.items) for (const x of rackOwn(i)) add(x.key, '', x.name, 1, '', x.c);
      for (const s of f.shapes) if (dcSold(s)) add(`${s.t}/${s.k}`, '', dcSet(s)[0], s.t === 'run' ? dcLen(s.pts) * f.ft : dcArea(s.pts) * f.ft * f.ft, s.t === 'run' ? 'ft' : 'sq ft', dcSet(s)[1]);
    }
    return [...T.values()];
  };
  function listPanel() {
    const T = tally(); const cl = d.clientId && byId(D.clients, d.clientId); const linkable = (x) => d.catalog.length && !/^(svc|pin):/.test(x.key);
    const list = T.map((x) => `<div><i style="background:${x.c};color:${dcInk(x.c)}">${x.k ? svgIcon(dcKind(x.k).ic, 15) : ''}</i><strong>${esc(x.name)}</strong><b>${x.u ? `${Math.ceil(x.q - 0.05).toLocaleString('en-US')} ${x.u}` : x.q}</b>${linkable(x) ? priceSel(x.key) : ''}</div>`).join('');
    const quote = d.free ? '<div class="dc-q"><button type="button" class="btn" data-dc="quote">Make it a quote</button><p class="muted">The full Design Center puts these quantities on a quote at your prices.</p></div>' : !d.canQuote ? '' : `<div class="dc-q">${d.quote ? `<p>Quoted: <a href="/quotes/view?id=${d.quote.id}" data-link>${esc(d.quote.number)}</a></p>` : ''}${cl ? '' : '<p class="muted">Choose a client to make a quote. <button type="button" class="link-btn" data-dc="details">Choose client</button></p>'}<button type="button" class="btn" data-dc="quote" ${T.length && cl ? '' : 'disabled'}>${d.quote ? 'Create another quote' : 'Create quote'}</button><p class="muted">Makes a draft with these quantities. Items linked to your price list come in with their price; you set the rest.</p></div>`;
    const jobs = jobLinks('dc-q');
    const keep = !d.free && list && cl && eqOn() && eqCan() ? '<div class="dc-q"><button type="button" class="btn alt" data-dc="equip">Add to client’s equipment</button><p class="muted">Once it’s installed: keeps a record of each piece at the property, for service and warranty.</p></div>' : '';
    return head('Equipment list') + (list ? `<div class="dc-ls">${list}</div>` : '<p class="muted">Nothing placed yet.</p>') + quote + jobs + keep + (d.free ? '' : '<button type="button" class="btn alt dc-only" data-dc="share">Share</button>') + '<button type="button" class="btn alt dc-only" data-dc="png">Download picture</button>'; // phones have no Export menu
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
    if (t.dataset.zi) { const i = item([...E.sel][0]); if (!i) return; if (!zoneSet(i, t.dataset.zi, t.value)) toast('Zones go from 1 to 999', true); return changed(true); }
    if (t.dataset.wire) { const i = item([...E.sel][0]); if (!i) return; if (t.dataset.wire !== 'port') mark(); const s = shape(t.dataset.w); if (t.dataset.wire === 'to') wire(i, t.value); else if (s && t.dataset.wire === 'k') s.k = t.value; else if (s && t.dataset.wire === 'port') setPort(F(), item(s.to), s.id, t.value); else if (s) { if (t.value.trim()) s.label = t.value.trim(); else delete s.label; } return t.dataset.wire === 'label' ? changed() : changed(true); }
  });
  root.addEventListener('change', async (e) => { // in the panel and on the pricing page
    const t = e.target; if (!t.dataset.price) return; try { d.links = await api('PUT', '/api/designs/links', { kind: t.dataset.price, serviceId: t.value }); toast(t.value ? 'Saved. New quotes will use it' : 'Unlinked'); } catch (x) { toast(x.message, true); } panelDraw();
  });

  /* plans */
  const pick3 = `<div class="dc-3">${[['upload', DC_IC.upload, 'Blueprint or floor plan', 'A PDF, a picture, or a photo of the plan'], ['map', DC_IC.map, 'Map', d.free ? 'The property from above. In the full version' : 'The property from above, or a street map'], ['blank', DC_IC.grid, 'Blank grid', 'Draw the space yourself']].map(([k, ic, t, s]) => `<button type="button" data-start="${k}">${svgIcon(ic, 28)}<strong>${t}</strong><span>${s}</span></button>`).join('')}</div>`;
  function floors() {
    const n = $('.dc-fl', root); n.hidden = !d.floors.length; n.innerHTML = d.floors.map((f, i) => `<button type="button" class="${i === E.fi ? 'on' : ''}" data-f="${i}">${esc(f.name)}</button>`).join('') + '<button type="button" data-dc="floor" aria-label="Rename or delete this plan" title="Rename or delete this plan">⋯</button><button type="button" data-dc="addfloor">+ Add plan</button>';
    const st = $('.dc-start', root); st.hidden = !!d.floors.length; if (!st.hidden && !st.innerHTML) st.innerHTML = `<h2>What are you drawing on?</h2>${pick3}${d.free ? '<button type="button" class="link-btn" data-start="example">Or look around an example</button>' : ''}`; showTip();
  }
  const goFloor = (i) => { if (E.view !== 'plan') setView('plan'); Object.assign(E, { fi: i, sel: new Set(), pts: [], tool: 'select', cur: null }); floors(); fit(); palDraw(); panelDraw(); };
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
  const clientDraw = () => { treeDraw(); };
  function details() {
    const b = modal('Design details', `<form><label>Client<select name="clientId">${clientOptions(d.clientId)}</select></label><label>Address<input name="address" maxlength="300" autocomplete="off" value="${esc(d.address)}"></label><div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`); const f = $('form', b).elements;
    f.clientId.addEventListener('change', () => { const c = byId(D.clients, f.clientId.value); if (c && c.address) f.address.value = c.address; });
    $('form', b).addEventListener('submit', (e) => { e.preventDefault(); d.clientId = f.clientId.value; d.address = f.address.value.trim(); closeModal(); clientDraw(); touch(); panelDraw(); });
  }
  const full = () => { dcPut('dcFull', document.body.classList.toggle('dc-full') ? '1' : '0'); fitBox(); setTimeout(fit, 30); };
  async function quote(btn) {
    if (d.free) return window.dcFree.up('quote'); if (!tally().length) return toast('Place some equipment first', true); if (!d.clientId || !byId(D.clients, d.clientId)) { toast('Choose the client for this design first'); return details(); } if (d.quote && !confirm(`This design already has quote ${d.quote.number}. Create another one?`)) return; btn.disabled = true;
    try {
      await flush(); if (E.dirty) throw new Error('This design hasn’t saved yet. Check your connection and try again.');
      const q = await api('POST', `/api/designs/${d.id}/quote`, {}); toast(q.unpriced ? `Quote ${q.number} created. ${q.unpriced} item${q.unpriced === 1 ? ' needs' : 's need'} a price` : `Quote ${q.number} created`); navigate('/quotes/edit?id=' + q.id);
    } catch (x) { btn.disabled = false; toast(x.message, true); }
  }
  async function equip() { try { await flush(); if (E.dirty) throw new Error('This design hasn’t saved yet. Check your connection and try again.'); } catch (x) { return toast(x.message, true); } eqFromDesign(d.id); }
  /* sharing: comments on or off first, then by email, by text, or the link itself */
  async function share() {
    try { await flush(); if (E.dirty) throw new Error('This design hasn’t saved yet. Check your connection and try again.'); if (!d.floors.length) throw new Error('Add a plan to this design before you share it'); } catch (x) { return toast(x.message, true); }
    const c = d.clientId ? byId(D.clients, d.clientId) : null; const S = () => d.share; const on = { comments: !!(S() && S().comments), save: !!(S() && S().save), rack: !!(S() && S().rack) }; const noText = phoneTexts() ? '' : !c ? 'To text it, choose the client for this design first.' : !c.phone ? `To text it, add a phone number for ${c.name} first.` : c.smsConsent ? '' : notAgreed;
    const post = async (b) => { const r = await api('POST', `/api/designs/${d.id}/share`, { show: E.show, ...b }); d.share = r.share; cmBtn(); if (E.cm) panelDraw(); return r.draft; };
    const mb = modal('Share design', ''); const sent = (o) => { if (o.share) d.share = o.share; };
    // for: without it the label belongs to the "i" button, the first control in it, and the switch opens the description
    const opt = (k, name, text) => `<label class="sw-row" for="dcOn-${k}"><span>${name} <button type="button" class="est-i" data-info aria-expanded="false" aria-label="What is ${name}?" title="What is ${name}?">i</button><small class="muted" hidden>${text}</small></span><input type="checkbox" class="sw" id="dcOn-${k}" data-on="${k}" ${on[k] ? 'checked' : ''}><i></i></label>`;
    const show = () => {
      const s = S(); const last = s && s.sent.length ? [...s.sent].reverse().filter((x, i, l) => l.findIndex((y) => y.to === x.to) === i).slice(0, 3) : [];
      mb.innerHTML = `<div class="dc-share"><p class="muted">People with the link can look at the plan and its equipment list, and see changes you make later. They can’t edit it, and they don’t see prices or notes for the crew.</p>
${opt('comments', 'Allow comments', 'They can point at a spot on the plan and write to you. You get an alert and can reply.')}${opt('rack', 'Show the rack layout', `They can also see each rack, with the equipment in it and what’s on each port. They can’t change it.${racks().length ? '' : ' There’s no rack on this design yet.'}`)}${opt('save', 'Allow saving and printing', 'They can download a picture, print the plans or save them as a PDF. The racks print too when you show the rack layout.')}
<div class="dc-sb"><button type="button" class="btn" data-sh="email">Email it</button>${planHas('sms') ? `<button type="button" class="btn" data-sh="text" ${noText ? 'disabled' : ''}>Text it</button>` : ''}<button type="button" class="btn alt" data-sh="copy">Copy link</button></div>${planHas('sms') && noText ? `<p class="muted">${esc(noText)}</p>` : ''}
${s ? `<input class="dc-url" readonly aria-label="Link" value="${esc(s.url)}"><p class="muted">${last.length ? `Sent to ${last.map((x) => esc(/@/.test(x.to) ? x.to : fmtUsPhone(x.to))).join(', ')} on ${dcWhen(last[0].at)}. ` : ''}${s.viewedAt ? `First opened ${dcWhen(s.viewedAt)}.` : 'Not opened yet.'}</p><button type="button" class="link-btn dc-stop" data-sh="stop">Stop sharing</button>` : ''}</div>`;
    };
    show();
    mb.onchange = async (e) => { const k = e.target.dataset.on; if (!k) return; on[k] = e.target.checked; if (!S()) return; try { await post({ [k]: on[k] }); toast(k === 'rack' ? `The rack layout is ${on[k] ? 'shown on' : 'hidden from'} the shared design` : `${k === 'save' ? 'Saving and printing are' : 'Comments are'} ${on[k] ? 'on' : 'off'}`); } catch (x) { on[k] = !on[k]; e.target.checked = on[k]; toast(x.message, true); } };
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
  const exp = (print) => dcExport({ d, fi: E.fi, show: see() }, print).catch((x) => toast(x.message, true));
  const DO = {
    share, comments: (b, id, stay) => { // from the button (open or close), a pin, or the comment itself: goes to its spot
      if (!id && E.cm && !side.hidden && !E.sel.size) return DO.close(); E.cm = true; E.list = false; E.sel = new Set(); E.open = id && !(stay && E.open === id) ? id : ''; const c = E.open && d.comments.find((x) => x.id === id);
      if (c && c.floor) { const i = d.floors.findIndex((f) => f.id === c.floor); if (i >= 0 && i !== E.fi) goFloor(i); }
      const all = E.fitted && E.fitted[0] === E.z && E.fitted[1] === E.tx && E.fitted[2] === E.ty; panelDraw(); if (c && c.floor && c.floor === (F() || {}).id && !(all && getComputedStyle(side).position !== 'absolute')) { const w = svg.clientWidth; const h = svg.clientHeight - (getComputedStyle(side).position === 'absolute' ? side.offsetHeight - 60 : 0); const x = c.x * E.z + E.tx; const y = c.y * E.z + E.ty; if (x < 40 || y < 60 || x > w - 40 || y > h - 100) { E.tx += w / 2 - x; E.ty += h / 2 - y; } }
      const li = E.open && $('.dcc .on', side); if (li && !stay) li.scrollIntoView({ block: 'nearest' }); paint(); if (d.comments.some((x) => !x.team)) cmPost({ read: true });
    },
    addwire: () => { // one more to the same rack, along the same route
      const W = wiresOf([...E.sel][0]); const s = W[W.length - 1]; if (!s || W.length >= MAX_WIRES) return; mark(); const n = { ...s, id: dcId(), pts: s.pts.map((q) => [...q]) }; delete n.port; delete n.label; F().shapes.splice(F().shapes.indexOf(s) + 1, 0, n); changed(true);
      const b = $('[data-dc=addwire]', side); if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); }
    },
    reroute: () => { const s = shape([...E.sel][0]); if (!s) return; mark(); if (s.from && s.to) s.auto = true; else s.pts = [s.pts[0], s.pts[s.pts.length - 1]]; changed(true); },
    unwire: (b) => { const s = shape(b.dataset.w); if (!s) return; mark(); F().shapes.splice(F().shapes.indexOf(s), 1); changed(true); },
    openrack: () => { E.rk = [...E.sel][0]; setView('rack'); }, keys: shortcuts, csv, wireall: () => { const h = item([...E.sel][0]); if (!h) return; mark(); const L = loose(h); for (const i of L) wire(i, h.id); if (!E.show.runs) { E.show.runs = true; keepShow(); } changed(true); toast(`${L.length} device${L.length === 1 ? '' : 's'} connected`); },
    undo: () => step(E.undo, E.redo), redo: () => step(E.redo, E.undo), in: () => zoom(1.3), out: () => zoom(1 / 1.3), fit, full, del, dup, details, quote, equip, floor: floorMenu, png: () => exp(false), print: () => (E.view !== 'plan' ? printView() : d.free ? window.dcFree.up('print') : exp(true)),
    done: () => { if (E.pts.length > 1 && DRAWS.includes(E.tool)) finish(); else setTool('select'); }, close: () => { E.list = false; E.cm = false; E.open = ''; E.sel = new Set(); panelDraw(); paint(); }, pal: () => root.classList.toggle('pal-open'),
    list: () => { E.list = side.hidden || E.sel.size > 0 || E.cm; E.cm = false; E.open = ''; E.sel = new Set(); panelDraw(); paint(); }, addfloor: () => { if (d.free) return window.dcFree.up('floors'); const m = modal('Add a plan', `<p class="muted" style="margin-top:0">Another floor, a different building, or the yard.</p>${pick3}`, true); m.addEventListener('click', (x) => { const y = x.target.closest('[data-start]'); if (y) start(y.dataset.start); }); },
  };
  root.addEventListener('click', (e) => {
    const s = e.target.closest('[data-start]'); if (s) return start(s.dataset.start); const v = e.target.closest('[data-view]'); if (v) return setView(v.dataset.view); const f = e.target.closest('[data-f]'); if (f) return goFloor(+f.dataset.f);
    const t = e.target.closest('[data-tool]'); if (t && t !== svg) return setTool(t.dataset.tool); const b = e.target.closest('[data-dc]'); if (!b) return;
    const mn = b.closest('details.menu'); if (mn) mn.open = false; DO[b.dataset.dc](b);
  });
  root.addEventListener('change', (e) => { if (e.target.dataset.show) { E.show[e.target.dataset.show] = e.target.checked; keepShow(); palDraw(); paint(); panelDraw(); } const pf = e.target.dataset.pref; if (pf) { E[pf] = e.target.checked; dcPut(pf === 'dark' ? 'dcDark' : 'dcLegend', E[pf] ? '1' : '0'); theme(); treeDraw(); paint(); } if (e.target.matches('.dc-name')) { d.name = e.target.value.trim() || d.name; e.target.value = d.name; touch(); } });
  $('.dc-op input', root).addEventListener('input', (e) => { E.op = e.target.value / 100; dcPut('dcOp', E.op); paint(); });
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
function dcSheetRows(f, hid = {}) {
  const T = new Map(); const row = (key, n, c, u) => { if (!T.has(key)) T.set(key, { n, c, u, q: 0 }); return T.get(key); };
  for (const i of f.items) { if (i.k === 'note' || hid[dcKind(i.k).g]) continue; const pin = i.k === 'pin'; const r = row(pin ? 'pin:' + i.label : i.k, pin ? i.label || 'Other equipment' : dcKind(i.k).name, dcColor(i.k), ''); r.q++; }
  for (const s of f.shapes) if (dcSold(s)) row(s.t + s.k, dcSet(s)[0], dcSet(s)[1], s.t === 'run' ? 'ft' : 'sq ft').q += s.t === 'run' ? dcLen(s.pts) * f.ft : dcArea(s.pts) * f.ft * f.ft;
  return [...T.values()];
}
const dcSay = (E, k) => (E.d.words && E.d.words[k]) || k; // in the client's language on a shared design
async function dcSheet(E, f) {
  const k = Math.min(2, 2400 / Math.max(f.w, f.h)); const W = Math.round(f.w * k); const H = Math.round(f.h * k); const u = Math.max(W, H) / 1300; const free = E.d.free; const rows = free ? [] : dcSheetRows(f, E.show.hid);
  let x = dcCanvas(1, 1)[1]; const font = (s, b) => { x.font = `${b ? 700 : 400} ${s * u}px ${DC_FONT}`; }; const clip = (t, w) => { if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
  // the table under the plan: how many of each kind, side by side in two halves when there's room
  const cols = W > 1000 * u && rows.length > 4 ? 2 : 1; const cw = W / cols; const tw = cw - 40 * u; const cQ = 100 * u; const RH = 26 * u; const top = 74 * u;
  const qty = (r) => (r.u ? `${Math.ceil(r.q - 0.05).toLocaleString('en-US')} ${r.u}` : String(r.q)); const half = Math.ceil(rows.length / cols); const parts = rows.length ? [rows.slice(0, half), rows.slice(half)].filter((q) => q.length) : [];
  const foot = rows.length ? half * RH + 64 * u : (free ? 40 : 20) * u; const made = dcCanvas(W, Math.ceil(top + H + foot)); const c = made[0]; x = made[1];
  const cl = E.d.clientId && byId(D.clients, E.d.clientId); x.fillStyle = '#0f172a'; font(24, 1); x.fillText(clip(E.d.name + (E.d.floors.length > 1 ? ` · ${f.name}` : ''), W * 0.62), 20 * u, 34 * u);
  font(14); x.fillStyle = '#475569'; x.fillText(clip([cl && cl.name, E.d.address].filter(Boolean).join(' · '), W * 0.62), 20 * u, 57 * u);
  x.textAlign = 'right'; x.fillText(clip(company.name || '', W * 0.32), W - 20 * u, 34 * u); x.fillText(f.scaled ? dcSay(E, 'Plan is {width} wide').replace('{width}', dcFt(f.w * f.ft)) : dcSay(E, 'Not to scale'), W - 20 * u, 57 * u); x.textAlign = 'left';
  if (f.bg) x.drawImage(await dcImg(f.bg), 0, top, W, H);
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${f.w} ${f.h}">${f.bg ? '' : dcGrid(f, 'g')}${dcMarkup(f, u / k, E.show, { m: new Map() }, null)}</svg>`; x.drawImage(await dcImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)), 0, top, W, H);
  parts.forEach((part, n) => { // the equipment table
    const x0 = n * cw + 20 * u; let y = top + H + 34 * u; font(12, 1); x.fillStyle = '#64748b'; for (const [l, at] of [['Qty', 0], ['Equipment', cQ]]) x.fillText(dcSay(E, l), x0 + at, y);
    y += 10 * u; x.strokeStyle = '#cbd5e1'; x.lineWidth = u; const rule = () => { x.beginPath(); x.moveTo(x0, y); x.lineTo(x0 + tw, y); x.stroke(); }; rule();
    for (const r of part) {
      const b = y + 18 * u; x.fillStyle = r.c; x.beginPath(); x.arc(x0 + 5 * u, b - 5 * u, 5 * u, 0, 7); x.fill(); x.fillStyle = '#0f172a'; font(14, 1); x.fillText(clip(qty(r), cQ - 26 * u), x0 + 18 * u, b);
      font(14); x.fillText(clip(r.n, tw - cQ), x0 + cQ, b); y += RH; rule();
    }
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
  w.document.write(`<!doctype html><title>${esc(E.d.name)}</title><style>@page{margin:10mm}body{margin:0}img{display:block;max-width:100%;max-height:96vh;margin:0 auto;page-break-after:always}img:last-child{page-break-after:auto}.rk{break-after:page;font:13px system-ui,sans-serif;color:#0f172a;-webkit-print-color-adjust:exact;print-color-adjust:exact}.rk:last-child{break-after:auto}.rk h2{font-size:22px;margin:0 0 4px}.rk h3{font-size:16px;margin:22px 0 8px}.rk p{font:inherit;padding:0;margin:0 0 12px;color:#475569}.rk table{width:100%;border-collapse:collapse}.rk :is(th,td){padding:6px 8px;border-bottom:1px solid #cbd5e1;text-align:left;vertical-align:top}.rk tr{break-inside:avoid}.rk .num{text-align:right}.rk small{display:block;color:#475569}.rk svg{max-width:100%;max-height:235mm;height:auto}p{font:16px system-ui;padding:20px}</style><p>${esc(dcSay(E, 'Getting your design ready…'))}</p>`);
  try {
    const imgs = []; for (const x of E.d.floors) imgs.push((await dcSheet(E, x)).toDataURL('image/jpeg', 0.92));
    w.document.body.innerHTML = imgs.map((s) => `<img src="${s}" alt="">`).join('') + (E.racks || []).map((h) => `<div class="rk">${h}</div>`).join(''); await Promise.all([...w.document.images].map((i) => i.decode().catch(() => {}))); w.focus(); w.print();
  } catch (x) { w.close(); throw x; }
}
