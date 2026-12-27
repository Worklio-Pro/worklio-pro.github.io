'use strict';
/* ===== A design shared with the client (/p/design/<token>, made by lib/design-center.js): view only, drawn with the app's own code (design-center.js,
   loaded after this). They can move around, switch plans, hide the coverage and, when the business allows it, comment on a spot. What they
   see is in window.DCV. The top of this file stands in for the few helpers design-center.js uses from app.js. ===== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svgIcon = (d, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {}; const PAGES = {}; const A = {}; const D = { clients: [] }; const company = {}; const byId = (l, id) => (l || []).find((x) => x.id === id); const memberCan = () => false;
function toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; $('#toast').appendChild(t); setTimeout(() => t.remove(), err ? 6000 : 3200); }

document.addEventListener('DOMContentLoaded', () => {
  const V = window.DCV; const T = (k) => V.words[k] || k; DE = window.DesignEquipment.apply(V.settings); dcE = { d: V }; company.name = V.company;
  const main = $('#main'); const touch = matchMedia('(pointer:coarse)').matches; const show = { ...DE.DEFAULTS.show, ...(V.show || {}) }; const cache = { m: new Map() };
  const E = { fi: 0, z: 1, tx: 0, ty: 0, open: '', adding: '', spot: null, reply: '', text: {}, racks: false }; // adding: '' | 'spot' (choosing where) | 'form'
  let me = ''; try { me = localStorage.getItem('dcvName') || ''; } catch (e) { /* private window */ }
  let hc = ''; let real = ''; fetch('/api/hc').then((r) => r.json()).then((r) => { hc = r.t; }).catch(() => {}); // the spam check (lib/human-check.js): the page's stamp, and that a person is here
  for (const n of ['pointerdown', 'keydown', 'input']) addEventListener(n, (e) => { if (e.isTrusted) real = '1'; }, true);
  const zb = (k, ic, l) => `<button type="button" data-v="${k}" title="${esc(T(l))}" aria-label="${esc(T(l))}">${svgIcon(DC_IC[ic], 17)}</button>`;
  main.innerHTML = `<div class="dc-cv"><svg class="dc-svg" tabindex="0" role="img" aria-label="${esc(V.name)}"><g class="vp"><g class="bg"></g><g class="wd"></g><g class="ov"></g></g></svg><nav class="dc-fl"></nav><div class="dc-tip" role="status" hidden></div><div class="dc-vw" hidden></div>
<label class="dcv-cov"><input type="checkbox" ${show.cover ? 'checked' : ''}>${esc(T('Coverage'))}</label><div class="dc-zm">${zb('in', 'plus', 'Zoom in')}${zb('out', 'minus', 'Zoom out')}${zb('fit', 'fit', 'Fit the plan')}</div></div><aside class="dcv-side"></aside>`;
  // the racks, when the business shows them: only the ones with something in them or connected to them
  const K = dcRacks(V, T); const racks = V.rack ? V.floors.flatMap((f) => f.items.filter((i) => i.k === 'rack' && (K.boxOf(i).units.length || K.holds(f, i).length)).map((r) => ({ f, r }))) : [];
  const rackHtml = ({ f, r }) => `<h2>${esc(r.label || T('Rack layout'))}</h2><p class="muted">${esc([DE.inRoom(f.shapes, r.x, r.y), V.floors.length > 1 && f.name].filter(Boolean).join(' · '))}</p><div class="dc-r2"><div class="dc-rw">${K.rackSvg(f, r)}</div><div class="dc-rp">${K.rackList(f, K.boxOf(r), K.patchPorts(f, r))}</div></div>${K.holds(f, r).length ? `<h3 class="dc-r3">${esc(T('Ports'))}</h3>${K.rackPorts(f, r)}` : ''}`;
  const vw = $('.dc-vw', main); vw.innerHTML = racks.length ? `<div class="dc-vi">${racks.map((x) => `<section class="dcv-rk">${rackHtml(x)}</section>`).join('')}</div>` : '';
  const showRacks = (on) => { if (E.racks === on) return; E.racks = on; vw.hidden = !on; if (on) { E.adding = ''; E.spot = null; } floors(); panel(); };
  const svg = $('.dc-svg', main); const vp = $('.vp', svg); const side = $('.dcv-side', main); const tip = $('.dc-tip', main); const F = () => V.floors[E.fi];
  $('.dcv-cov', main).hidden = !V.floors.some((f) => f.items.some((i) => !i.hide && dcKind(i.k).o.cov));

  if (V.save) { // the business lets them keep a copy: this plan as a picture, or every plan printed
    const box = document.createElement('div'); box.className = 'dcv-save'; box.innerHTML = [['png', 'Download picture'], ['print', 'Print or save as PDF']].map(([k, l]) => `<button type="button" class="btn alt" data-k="${k}">${esc(T(l))}</button>`).join(''); $('.dcv-top').appendChild(box);
    box.addEventListener('click', async (e) => { const b = e.target.closest('[data-k]'); if (!b) return; b.disabled = true; try { await dcExport({ d: V, fi: E.fi, show, racks: racks.map(rackHtml) }, b.dataset.k === 'print'); } catch (x) { toast(x.message, true); } b.disabled = false; });
  }

  let raf = 0; let bgKey = -1; const paint = () => { if (!raf) raf = requestAnimationFrame(draw); };
  function draw() {
    raf = 0; const f = F(); const u = 1 / E.z; vp.setAttribute('transform', `translate(${E.tx} ${E.ty}) scale(${E.z})`); svg.dataset.tool = E.adding === 'spot' ? 'place' : 'select';
    if (bgKey !== E.fi) { bgKey = E.fi; $('.bg', svg).innerHTML = f.bg ? `<rect width="${f.w}" height="${f.h}" fill="#fff"/><image href="${esc(f.bg)}" width="${f.w}" height="${f.h}" preserveAspectRatio="none"/>` : dcGrid(f, 'dcgrid'); }
    $('.wd', svg).innerHTML = dcMarkup(f, u, show, cache, null);
    $('.ov', svg).innerHTML = (V.allow ? dcPins(V.comments, f.id, u, E.open) : '') + (E.spot ? dcPin(E.spot, u, '+', true) : '');
  }
  function fit() { const f = F(); const r = svg.getBoundingClientRect(); if (!r.width) return; const p = r.width < 600 ? 14 : 40; E.z = Math.min((r.width - 2 * p) / f.w, (r.height - 2 * p - 50) / f.h); E.tx = (r.width - f.w * E.z) / 2; E.ty = (r.height - f.h * E.z) / 2; E.fitted = [E.z, E.tx, E.ty].join(); paint(); }
  const zoom = (k, cx, cy) => { const r = svg.getBoundingClientRect(); cx ??= r.width / 2; cy ??= r.height / 2; const z = Math.min(12, Math.max(0.03, E.z * k)); E.tx = cx - (cx - E.tx) * (z / E.z); E.ty = cy - (cy - E.ty) * (z / E.z); E.z = z; paint(); };
  const floors = () => { const n = $('.dc-fl', main); n.hidden = V.floors.length + (racks.length ? 1 : 0) < 2; n.innerHTML = V.floors.map((f, i) => `<button type="button" class="${i === E.fi && !E.racks ? 'on' : ''}" data-f="${i}">${esc(f.name)}</button>`).join('') + (racks.length ? `<button type="button" class="${E.racks ? 'on' : ''}" data-f="rack">${esc(T('Rack layout'))}</button>` : ''); };
  const goFloor = (i) => { showRacks(false); if (i === E.fi || !V.floors[i]) return; E.fi = i; E.spot = null; if (E.adding === 'form') E.adding = 'spot'; floors(); fit(); panel(); };

  /* the side: comments, then what's on this plan */
  const say = (c) => `<p class="dcc-m"><strong>${esc(c.name)}</strong><time>${esc(new Date(c.at).toLocaleDateString(V.locale, { month: 'short', day: 'numeric' }))}</time></p><p class="dcc-t">${esc(c.text)}</p>`;
  const form = (re) => `<form class="dcc-f" data-re="${re}"><input name="name" maxlength="80" required autocomplete="name" placeholder="${esc(T('Your name'))}" aria-label="${esc(T('Your name'))}" value="${esc(me)}"><textarea name="text" rows="3" maxlength="1000" required placeholder="${esc(T('Your comment'))}" aria-label="${esc(T('Your comment'))}">${esc(E.text[re] || '')}</textarea><input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="dcc-w"><div><button class="btn sm">${esc(T('Send'))}</button><button type="button" class="btn alt sm" data-v="cancel">${esc(T('Cancel'))}</button></div></form>`;
  function panel() {
    const cs = V.comments.map((c, n) => `<li class="${c.done ? 'done' : ''} ${E.open === c.id ? 'on' : ''}" data-c="${c.id}"><i>${n + 1}</i><div>${say(c)}${c.floor ? '' : `<p class="muted">${esc(T('On the whole design'))}</p>`}${c.done ? `<p class="muted">✓ ${esc(T('Done'))}</p>` : ''}${(c.replies || []).map((r) => `<div class="dcc-r">${say(r)}</div>`).join('')}${E.reply === c.id ? form(c.id) : `<button type="button" class="link-btn" data-v="reply">${esc(T('Reply'))}</button>`}</div></li>`).join('');
    const rows = dcSheetRows(F()).map((r) => `<div><i style="background:${r.c}"></i><strong>${esc(r.n)}</strong><b>${r.u ? `${Math.ceil(r.q - 0.05).toLocaleString(V.locale)} ${r.u}` : r.q}</b></div>`).join('');
    side.innerHTML = `${V.allow ? `<section><h2>${esc(T('Comments'))}</h2>${E.adding === 'form' ? form('') : `<button type="button" class="btn" data-v="add">${esc(T('Add a comment'))}</button>`}${cs ? `<ol class="dcc">${cs}</ol>` : E.adding ? '' : `<p class="muted">${esc(T('No comments yet. Point out anything you’d like changed.'))}</p>`}</section>` : ''}
<section><h2>${esc(T('Equipment'))}</h2>${rows ? `<div class="dc-ls dcv-ls">${rows}</div>` : `<p class="muted">${esc(T('Nothing placed yet.'))}</p>`}${$('.dcv-cov', main).hidden ? '' : `<p class="muted">${esc(T('Coverage is an estimate.'))}</p>`}</section>`;
    tip.hidden = E.adding !== 'spot'; if (!tip.hidden) tip.innerHTML = `<span>${esc(T(touch ? 'Tap the spot on the plan' : 'Click the spot on the plan'))}</span><button type="button" class="btn alt sm" data-v="whole">${esc(T('Comment on the whole design'))}</button><button type="button" class="btn alt sm" data-v="cancel">${esc(T('Cancel'))}</button>`;
    paint();
  }
  const write = () => { const t = $('form textarea', side); if (!t) return; const n = $('form [name=name]', side); (n.value ? t : n).focus({ preventScroll: true }); t.closest('form').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  function openC(id) { // show a comment, and its spot
    E.open = E.open === id ? '' : id; const c = byId(V.comments, id); if (E.open && c) showRacks(false); if (E.open && c && c.floor) { const i = V.floors.findIndex((f) => f.id === c.floor); if (i !== E.fi) goFloor(i); if (V.floors[i]) { const r = svg.getBoundingClientRect(); const x = c.x * E.z + E.tx; const y = c.y * E.z + E.ty; if (x < 30 || y < 40 || x > r.width - 30 || y > r.height - 30) { E.tx += r.width / 2 - x; E.ty += r.height / 2 - y; } } }
    panel();
  }
  const DO = {
    in: () => zoom(1.3), out: () => zoom(1 / 1.3), fit, add() { showRacks(false); E.adding = 'spot'; E.reply = ''; E.open = ''; E.spot = null; panel(); if (innerWidth <= 900) $('.dc-cv', main).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
    whole() { E.adding = 'form'; E.spot = null; panel(); write(); }, cancel() { E.adding = ''; E.spot = null; E.reply = ''; panel(); }, reply(b) { E.reply = b.closest('[data-c]').dataset.c; E.adding = ''; E.spot = null; panel(); write(); },
  };
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (b) return DO[b.dataset.v](b); const f = e.target.closest('[data-f]'); if (f) return f.dataset.f === 'rack' ? showRacks(true) : goFloor(+f.dataset.f);
    const c = e.target.closest('.dcc [data-c]'); if (c && !e.target.closest('form')) openC(c.dataset.c);
  });
  $('.dcv-cov input', main).addEventListener('change', (e) => { show.cover = e.target.checked; paint(); });
  side.addEventListener('input', (e) => { const f = e.target.closest('form'); if (e.target.name === 'text') E.text[f.dataset.re] = e.target.value; if (e.target.name === 'name') me = e.target.value; });
  side.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target; const re = f.dataset.re; const b = $('button', f); b.disabled = true; const spot = !re && E.spot ? { floor: F().id, x: E.spot.x, y: E.spot.y } : {};
    try {
      const r = await fetch(location.pathname.replace(/\/$/, '') + '/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: me.trim(), text: f.elements.text.value, website: f.elements.website.value, re, hc, hi: real, ...spot }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error), { ours: !!j.error });
      try { localStorage.setItem('dcvName', me.trim()); } catch (x) { /* private window */ }
      V.comments = j.comments; delete E.text[re]; Object.assign(E, { adding: '', spot: null, reply: '' }); panel(); toast(T('Thank you. Your comment was sent.'));
    } catch (x) { b.disabled = false; toast(x.ours ? x.message : T('Couldn’t send. Check your connection and try again.'), true); }
  });

  /* pointer: drag to move, two fingers or the wheel to zoom, a click picks a spot or a comment */
  const ptr = new Map(); let g = null; const pair = () => { const [a, b] = [...ptr.values()]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
  svg.addEventListener('pointerdown', (e) => { if (e.button) return; svg.setPointerCapture(e.pointerId); ptr.set(e.pointerId, e); g = ptr.size === 2 ? { pinch: true, ...pair() } : ptr.size === 1 ? { sx: e.clientX, sy: e.clientY, tx: E.tx, ty: E.ty, c: e.target.closest('[data-c]') } : g; });
  svg.addEventListener('pointermove', (e) => {
    if (!g || !ptr.has(e.pointerId)) return; ptr.set(e.pointerId, e);
    if (g.pinch) { if (ptr.size < 2) return; const n = pair(); const r = svg.getBoundingClientRect(); E.tx += n.x - g.x; E.ty += n.y - g.y; if (g.d) zoom(n.d / g.d, n.x - r.left, n.y - r.top); Object.assign(g, n); return paint(); }
    if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < (e.pointerType === 'touch' ? 8 : 4)) return; g.moved = true; E.tx = g.tx + e.clientX - g.sx; E.ty = g.ty + e.clientY - g.sy; paint();
  });
  const up = (e) => {
    if (!ptr.delete(e.pointerId)) return; const was = g; if (was && was.pinch) { if (!ptr.size) g = null; return; } g = null; if (!was || was.moved || e.type !== 'pointerup') return;
    if (E.adding === 'spot') { const r = svg.getBoundingClientRect(); const x = (e.clientX - r.left - E.tx) / E.z; const y = (e.clientY - r.top - E.ty) / E.z; const f = F(); if (x < 0 || y < 0 || x > f.w || y > f.h) return; E.spot = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }; E.adding = 'form'; panel(); return write(); }
    if (was.c) { openC(was.c.dataset.c); const li = $('.dcc .on', side); if (li) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const r = svg.getBoundingClientRect(); const dy = Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode ? 16 : 1))); zoom(Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.003)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  svg.addEventListener('keydown', (e) => { const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (m) { e.preventDefault(); E.tx += m[0]; E.ty += m[1]; paint(); } else if (e.key === '+' || e.key === '=') zoom(1.3); else if (e.key === '-') zoom(1 / 1.3); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && (E.adding || E.reply)) DO.cancel(); });
  new ResizeObserver(() => { if (E.fitted === undefined || E.fitted === [E.z, E.tx, E.ty].join()) fit(); else paint(); }).observe(svg);
  floors(); panel(); fit();
});
