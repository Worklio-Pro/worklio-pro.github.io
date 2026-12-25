'use strict';
/* ===== Settings → Design Center Settings (/settings/design-center): which categories, equipment, runs, areas and walls the Design Center offers,
   their names, colors and icons, what newly placed equipment starts with, and the defaults for new designs. Every change saves right away,
   one entry at a time (PUT /api/designs/settings { part, key, value }). What the settings do: apply() in design-equipment.js ===== */
const DS_IC = { chev: '<path d="m9 6 6 6-6 6"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>' };
const DS_LINES = [['runs', 'RUNS', 'run', 'Cable and pipe runs'], ['areas', 'AREAS', 'area', 'Areas'], ['walls', 'WALLS', 'wall', 'Walls']];
const DS_SHOW = [['cover', 'Coverage and direction'], ['walls', 'Walls'], ['rooms', 'Rooms'], ['runs', 'Runs and areas'], ['labels', 'Labels']];

PAGES['/settings/design-center'] = {
  title: 'Design Center Settings',
  async render(main) {
    const B = window.DesignEquipment; const data = await api('GET', '/api/designs/settings'); const S = data.settings; let R; let q = ''; const open = new Set();
    const reread = () => { R = B.apply(S); }; reread();
    // saves go one after another, so a quick on-off-on ends the way it looks
    let line = Promise.resolve(); let said = 0; const saved = () => { if (Date.now() - said > 3000) { said = Date.now(); toast('Saved'); } }; // several quick changes: said once
    const put = (part, key, value) => { line = line.then(() => api('PUT', '/api/designs/settings', { part, key, value })).then(saved, (x) => { toast(x.message, true); if (main.isConnected && $('.ds', main)) refresh(); }); return line; };
    const set = (part, key, patch) => { S[part] = S[part] || {}; S[part][key] = { ...S[part][key], ...patch }; reread(); return put(part, key, S[part][key]); };

    const kinds = (g) => Object.entries(R.KINDS).filter(([, x]) => x[0] === g); const isOff = (part, k) => !!((S[part] || {})[k] || {}).off;
    const sw = (part, k, name) => `<label class="sw-row ds-sw"><input type="checkbox" class="sw" data-on="${part}" data-k="${k}" ${isOff(part, k) ? '' : 'checked'} aria-label="Show ${esc(name)}"><i></i></label>`;
    const paintBub = (el, c) => { el.style.background = c; el.style.color = dcInk(c); };
    const bub = (ic, c) => `<b class="ds-b" style="background:${c};color:${dcInk(c)}">${svgIcon(ic, 17)}</b>`;
    const count = (g) => { if (isOff('groups', g)) return 'Off'; if (g === 'price') return `${data.catalog.length} item${data.catalog.length === 1 ? '' : 's'}`; const L = kinds(g); return `${L.filter(([k]) => !isOff('kinds', k)).length} of ${L.length} on`; };
    const item = ([k, x]) => `<div class="ds-k${isOff('kinds', k) ? ' off' : ''}" data-kind="${k}"><button type="button" data-edit="${k}" title="Change ${esc(x[1])}">${bub(x[3], x[5])}<span>${esc(x[1])}</span>${svgIcon(DS_IC.edit, 15)}</button>${sw('kinds', k, x[1])}</div>`;
    function group([g, x]) {
      const hit = q ? kinds(g).filter(([, y]) => `${y[1]} ${x[0]}`.toLowerCase().includes(q)) : kinds(g); if (q && !hit.length) return ''; const on = q || open.has(g);
      const body = g === 'price' ? `<div class="ds-pi"><button type="button" class="btn alt sm" data-icon="price">${bub(x[3] || DC_IC.tag, x[1])}Change icon</button><p class="muted">Anything on your price list can be placed on a plan. All of it uses this icon and color.</p></div>` : `<div class="ds-ks">${hit.map(item).join('')}</div>`;
      return `<section class="ds-g${on ? ' open' : ''}${x[2] ? ' off' : ''}" data-g="${g}"><div class="ds-gh"><button type="button" class="ds-o" data-open="${g}" aria-expanded="${!!on}">${svgIcon(DS_IC.chev, 18)}<strong>${esc(x[0])}</strong><span class="muted">${count(g)}</span></button>
<input type="color" class="ds-c" value="${x[1]}" data-color="groups" data-k="${g}" title="Color" aria-label="Color for ${esc(x[0])}">${sw('groups', g, x[0])}</div>
<div class="ds-gb"><label class="ds-gn">Category name<input data-name="groups" data-k="${g}" maxlength="40" value="${esc(x[0])}"></label>${body}</div></section>`;
    }
    const groupsHtml = () => Object.entries(R.GROUPS).map(group).join('') || '<p class="muted">No equipment matches that search.</p>';
    const lineRow = (part, k, x) => `<div class="ds-l${isOff(part, k) ? ' off' : ''}"><input type="color" class="ds-c" value="${x[1]}" data-color="${part}" data-k="${k}" title="Color" aria-label="Color for ${esc(x[0])}"><input class="ds-ln" data-name="${part}" data-k="${k}" maxlength="40" value="${esc(x[0])}" aria-label="Name">${sw(part, k, x[0])}</div>`;
    const opts = (list, now) => list.map(([v, l]) => `<option value="${v}" ${v === now ? 'selected' : ''}>${esc(l)}</option>`).join('');
    const firstOf = (t) => `<select name="${t}">${opts(dsOn(R, t).map(([k, x]) => [k, x[0]]), R.DEFAULTS[t])}</select>`;
    function defaults() {
      const D = R.DEFAULTS;
      return `<div class="ds-d"><div><h3>What shows on the plan</h3>${DS_SHOW.map(([k, l]) => `<label class="sw-row"><span>${l}</span><input type="checkbox" class="sw" name="show.${k}" ${D.show[k] ? 'checked' : ''}><i></i></label>`).join('')}
<p class="muted">Anyone can still switch these with the eye button while drawing.</p></div>
<div><h3>Equipment</h3><label>Marker size<select name="size">${opts([['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], D.size)}</select></label>
<label class="sw-row"><span>Number equipment as it’s placed<small class="muted">AP 1, AP 2, AP 3. Off labels each one AP.</small></span><input type="checkbox" class="sw" name="number" ${D.number ? 'checked' : ''}><i></i></label></div>
<div><h3>Drawing</h3><label>Runs start as${firstOf('run')}</label><label>Areas start as${firstOf('area')}</label><label>Walls start as${firstOf('wall')}</label></div>
<div><h3>New plans</h3><div class="row"><label>Blank grid width (feet)<input name="gridW" type="number" min="5" max="2000" value="${D.gridW}"></label><label>Blank grid length (feet)<input name="gridH" type="number" min="5" max="2000" value="${D.gridH}"></label></div>
<label>Maps open as<select name="map">${opts([['aerial', 'Aerial photo'], ['street', 'Street map']], D.map)}</select></label></div></div>`;
    }
    function draw() {
      main.innerHTML = `<div class="ds"><a class="back" href="/design-center" data-link>← Design Center</a><div class="head"><div><h1>Design Center Settings</h1><p class="sub">Turn off what you don’t use, and set how the rest looks. Changes save as you make them.</p></div></div>
<div class="card"><h2>Equipment</h2><div class="ds-h"><p class="muted">Click a piece of equipment to change its name, icon, color or starting size. Turning something off only takes it out of the list. Designs that already use it keep it.</p><input type="search" placeholder="Search equipment" aria-label="Search equipment" value="${esc(q)}"></div><div class="ds-gs">${groupsHtml()}</div></div>
<div class="card"><h2>Runs, areas and walls</h2><div class="ds-3">${DS_LINES.map(([p, P, , l]) => `<div><h3>${l}</h3>${Object.entries(R[P]).map(([k, x]) => lineRow(p, k, x)).join('')}</div>`).join('')}</div></div>
<form class="card" id="dsD"><h2>Defaults</h2><div class="ds-df">${defaults()}</div></form>
<p><button type="button" class="link-btn" data-reset="1">Put all Design Center settings back to the originals</button></p></div>`;
    }
    const redoGroups = () => { $('.ds-gs', main).innerHTML = groupsHtml(); };

    main.oninput = (e) => { if (e.target.matches('.ds-h input')) { q = e.target.value.trim().toLowerCase(); redoGroups(); } };
    main.onchange = (e) => {
      const t = e.target; const { on, color, name, k } = t.dataset;
      if (t.form && t.form.id === 'dsD') return saveDefaults(t.form);
      // changed in place rather than drawn again, so the click that closed a color or name box still lands
      const box = t.closest('.ds-k,.ds-l,.ds-g');
      if (on) { set(on, k, { off: !t.checked }); box.classList.toggle('off', !t.checked); const g = t.closest('.ds-g'); if (g) $('.ds-o .muted', g).textContent = count(g.dataset.g); if (DS_LINES.some(([p]) => p === on)) $('.ds-df', main).innerHTML = defaults(); }
      else if (color) { set(color, k, { color: t.value }); if (color === 'groups') { $$('[data-kind]', box).forEach((el) => paintBub($('.ds-b', el), R.KINDS[el.dataset.kind][5])); if (k === 'price') $$('.ds-b', box).forEach((el) => paintBub(el, t.value)); } }
      else if (name) { set(name, k, { name: t.value.trim() }); const x = R[name === 'groups' ? 'GROUPS' : name.toUpperCase()][k]; t.value = x[0]; if (name === 'groups') $('.ds-o strong', box).textContent = x[0]; else $('.ds-df', main).innerHTML = defaults(); }
    };
    function saveDefaults(f) {
      const E = f.elements; const w = Number(E.gridW.value); const h = Number(E.gridH.value);
      if (!(w >= 5 && w <= 2000 && h >= 5 && h <= 2000)) return toast('The blank grid can be 5 to 2,000 feet on each side', true); if (Math.max(w, h) / Math.min(w, h) > 14) return toast('That blank grid is too long and thin. Make the short side bigger.', true);
      S.defaults = { show: Object.fromEntries(DS_SHOW.map(([k]) => [k, E['show.' + k].checked])), size: E.size.value, number: E.number.checked, gridW: w, gridH: h, map: E.map.value, ...Object.fromEntries(['run', 'area', 'wall'].map((t) => [t, E[t].value || R.DEFAULTS[t]])) };
      reread(); put('defaults', '', S.defaults);
    }
    main.onclick = (e) => {
      const o = e.target.closest('[data-open]'); if (o && !q) { const g = o.dataset.open; const on = !open.has(g); if (on) open.add(g); else open.delete(g); o.setAttribute('aria-expanded', on); return void o.closest('.ds-g').classList.toggle('open', on); }
      const ed = e.target.closest('[data-edit]'); if (ed) return dsKind(ed.dataset.edit); if (e.target.closest('[data-icon]')) return dsPrice();
      if (e.target.closest('[data-reset]') && confirm('Put every category, piece of equipment, color, icon and default back to the original? Your designs and price list links stay as they are.')) { put('all', '', {}).then(refresh); }
    };
    const submitKind = (k, v) => { S.kinds = S.kinds || {}; S.kinds[k] = v; reread(); redoGroups(); return put('kinds', k, v); };

    /* one piece of equipment */
    function dsKind(k) {
      const x = R.KINDS[k]; const own = B.KINDS[k]; const v = (S.kinds || {})[k] || {}; const { cov, size, free } = own[4] || {}; const gc = R.GROUPS[x[0]][1]; const linkable = k !== 'pin' && !free && canDo('designs') && data.catalog.length;
      const num = (n, l, now, lo, hi) => `<label>${l}<input name="${n}" type="number" min="${lo}" max="${hi}" step="any" required value="${now}"></label>`;
      const mb = modal(x[1], `<form><div class="ds-top">${bub(x[3], x[5])}<label>Name<input name="name" maxlength="40" required value="${esc(x[1])}"></label>${free || k === 'pin' ? '' : `<label class="ds-sh">Label on the plan<input name="short" maxlength="12" required value="${esc(x[2])}"></label>`}</div>
${free ? '' : `<div class="ds-col"><input type="color" class="ds-c" name="color" value="${x[5]}" aria-label="Color" ${v.color ? '' : 'disabled'}><label class="ds-ck"><input type="checkbox" name="same" ${v.color ? '' : 'checked'}>Same color as ${esc(R.GROUPS[x[0]][0])}</label></div>`}
${dsIcons(v.icon || k)}
${cov || size ? `<h4>When it’s placed</h4><div class="row">${cov ? num('r', { wifi: 'Range with no walls (ft)', view: 'Sees up to (ft)', arc: 'Reach (ft)' }[cov.t], v.r ?? cov.r, 1, 2000) + (cov.t === 'wifi' ? '' : num('f', cov.t === 'view' ? 'Field of view (degrees)' : 'Spread (degrees)', v.f ?? cov.f, 5, 360)) : ''}${size ? num('sw', 'Width (ft)', v.sw ?? size[0], 0.1, 500) + num('sh', 'Depth (ft)', v.sh ?? size[1], 0.1, 500) : ''}</div>
${cov ? `<label class="ds-ck"><input type="checkbox" name="cover" ${v.hide ? '' : 'checked'}>Show its coverage and direction</label>` : ''}<p class="muted">Equipment already on a plan keeps its own numbers.</p>` : ''}
${linkable ? `<label>On quotes, use this price list item<select name="svc"><option value="">Not linked to your price list</option>${opts(data.catalog.map((s) => [s.id, s.name]), data.links[k])}</select></label>` : ''}
<div class="foot"><button type="button" class="btn alt" id="dsBack" style="margin-right:auto">Use the original</button><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
      const f = $('form', mb); const E = f.elements; const b = $('.ds-top .ds-b', f); let ic = v.icon || k; dsPick(f, (id, svg) => { ic = id; b.innerHTML = svgIcon(svg, 17); });
      f.addEventListener('input', () => { if (free) return; E.color.disabled = E.same.checked; if (E.same.checked) E.color.value = gc; paintBub(b, E.color.value); });
      $('#dsBack', f).onclick = () => { closeModal(); submitKind(k, isOff('kinds', k) ? { off: true } : {}); };
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); const n = {}; for (const p of ['r', 'f', 'sw', 'sh']) if (E[p]) { const w = Number(E[p].value); const was = { r: cov && cov.r, f: cov && cov.f, sw: size && size[0], sh: size && size[1] }[p]; if (w !== was) n[p] = w; }
        const svc = E.svc ? E.svc.value : null; const o = { ...n, off: isOff('kinds', k), name: E.name.value.trim(), icon: ic === k ? '' : ic, ...(E.short ? { short: E.short.value.trim() } : {}), ...(!free && !E.same.checked ? { color: E.color.value } : {}), ...(E.cover && !E.cover.checked ? { hide: true } : {}) };
        closeModal(); submitKind(k, o);
        if (svc !== null && svc !== (data.links[k] || '')) { try { data.links = await api('PUT', '/api/designs/links', { kind: k, serviceId: svc }); } catch (y) { toast(y.message, true); } }
      });
    }
    /* the one icon for everything from the price list */
    function dsPrice() {
      const now = ((S.groups || {}).price || {}).icon || ''; const mb = modal('Icon for your price list', `<form>${dsIcons(now)}<div class="foot"><button type="button" class="btn alt" id="dsBack" style="margin-right:auto">Use the original</button><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
      let ic = now; const done = () => { closeModal(); set('groups', 'price', { icon: ic }); redoGroups(); }; dsPick(mb, (id) => { ic = id; }); $('#dsBack', mb).onclick = () => { ic = ''; done(); }; $('form', mb).addEventListener('submit', (e) => { e.preventDefault(); done(); });
    }
    draw();
  },
};
// the runs, areas or walls that are on (all of them when none are)
const dsOn = (R, t) => { const all = Object.entries({ run: R.RUNS, area: R.AREAS, wall: R.WALLS }[t]); const on = all.filter(([k]) => !R.OFF[t][k]); return on.length ? on : all; };
/* choosing an icon: every icon the Design Center has, with a search */
const dsIconList = () => { const B = window.DesignEquipment; return [...Object.entries(B.KINDS).map(([k, x]) => [k, x[1], x[3]]), ...Object.entries(B.ICONS).map(([k, x]) => [k, x[0], x[1]])]; };
const dsIcons = (now) => `<div class="ds-ih"><h4>Icon</h4><input type="search" placeholder="Search icons" aria-label="Search icons"></div><div class="ds-is" role="group" aria-label="Icon">${dsIconList().map(([k, n, ic]) => `<button type="button" data-ic="${k}" class="${k === now ? 'on' : ''}" aria-pressed="${k === now}" title="${esc(n)}" aria-label="${esc(n)}">${svgIcon(ic, 21)}</button>`).join('')}</div>`;
function dsPick(root, done) {
  const box = $('.ds-is', root); const s = $('.ds-ih input', root); const now = $('.on', box); if (now) box.scrollTop = now.offsetTop - box.offsetTop - 50;
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-ic]'); if (!b) return; $$('[data-ic]', box).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); done(b.dataset.ic, dsIconList().find(([k]) => k === b.dataset.ic)[2]); });
  s.addEventListener('input', () => { const q = s.value.trim().toLowerCase(); $$('[data-ic]', box).forEach((x) => { x.hidden = !!q && !x.title.toLowerCase().includes(q); }); }); s.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
}
