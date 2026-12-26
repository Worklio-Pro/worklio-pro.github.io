'use strict';
/* ===== Client equipment: what's installed at each property (make, model, serial number, warranty, photos, service history).
   A card on the property's page, the client's page and the jobs at that property; D.equipment is loaded with everything else (loadAll in app.js).
   A design's list panel, and the job made from its quote, add everything on the plan at once. Server: lib/equipment.js ===== */
const eqOn = () => planHas('equipment') && (canDo('equipment') || canDo('clients.view') || canDo('jobs.view'));
const eqCan = () => canDo('equipment');
const eqBoss = () => canDo('jobs.edit') || canDo('clients.edit');
const EQ_NAMES = ['Air conditioner', 'Furnace', 'Heat pump', 'Mini split', 'Thermostat', 'Boiler', 'Water heater', 'Tankless water heater', 'Water softener', 'Sump pump', 'Well pump', 'Garbage disposal', 'Electrical panel', 'Generator', 'EV charger', 'Solar inverter',
  'Smoke detector', 'Camera', 'Video recorder (NVR)', 'Access point', 'Router', 'Network switch', 'Alarm panel', 'Garage door opener', 'Gate operator', 'Irrigation controller', 'Pool pump', 'Pool heater', 'Refrigerator', 'Dishwasher', 'Washer', 'Dryer', 'Oven', 'TV', 'Projector'];
const eqGet = (id) => (D.equipment || []).find((x) => x.id === id);
const eqPut = (x) => { const i = D.equipment.findIndex((y) => y.id === x.id); if (i >= 0) D.equipment[i] = x; else D.equipment.push(x); return x; };
const eqModel = (x) => [x.make, x.model].filter(Boolean).join(' ');
const eqDays = (d) => Math.round((parseD(d) - parseD(ymd(new Date()))) / 864e5);
function eqWarranty(x) {
  if (x.status === 'removed') return '<span class="cstatus q-draft">Removed</span>'; if (!x.warrantyEnd) return '';
  const n = eqDays(x.warrantyEnd); return n < 0 ? '<span class="cstatus q-draft">Warranty ended</span>' : n <= 60 ? `<span class="cstatus q-sent">${n === 0 ? 'Warranty ends today' : `Warranty ends in ${n} day${n === 1 ? '' : 's'}`}</span>` : '<span class="cstatus active">Under warranty</span>';
}
function eqAge(d) { const a = parseD(d); const b = new Date(); const m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0); return m < 1 ? '' : m < 24 ? `${m} month${m === 1 ? '' : 's'} old` : `${Math.floor(m / 12)} years old`; }
// a client's equipment (at one property: p), what's in use first
const eqAt = (c, p) => (D.equipment || []).filter((x) => x.clientId === c.id && (!p || x.propertyId === p.id)).sort((a, b) => (a.status === 'removed') - (b.status === 'removed') || a.name.localeCompare(b.name) || a.location.localeCompare(b.location, undefined, { numeric: true }));
const eqRow = (x, job, where) => `<button type="button" class="co-row eq-row${x.status === 'removed' ? ' eq-off' : ''}" data-act="eqOpen" data-id="${x.id}"${job ? ` data-job="${job.id}"` : ''}><span class="co-l"><strong>${esc(x.name)}${x.location ? ` · ${esc(x.location)}` : ''}</strong><small class="muted">${esc([eqModel(x), x.serial ? `S/N ${x.serial}` : '', where || ''].filter(Boolean).join(' · ') || 'No make or model yet')}</small></span><span class="co-r">${eqWarranty(x)}</span></button>`;
const EQ_SHOW = 8; const eqAll = new Set(); // cards opened with "Show all"
// the card. p: one property; o.job: on a job's page; o.phone: the phone layout's section
function equipCard(c, p, o = {}) {
  if (!eqOn() || !c || !c.id || (o.job && !p)) return '';
  const L = eqAt(c, p); const q = o.job && o.job.quoteId && byId(D.quotes, o.job.quoteId); const plan = eqCan() && q && q.designId && !(D.equipment || []).some((x) => x.designId === q.designId) ? q.designId : '';
  if (!L.length && !eqCan()) return '';
  const key = `${c.id}|${p ? p.id : ''}`; const props = clientProps(c); const all = eqAll.has(key) || L.length <= EQ_SHOW + 1; const attrs = `data-client="${c.id}"${p ? ` data-prop="${esc(p.id)}"` : ''}${o.job ? ` data-job="${o.job.id}"` : ''}`;
  const where = (x) => { if (p || props.length < 2) return ''; const y = props.find((z) => z.id === x.propertyId); return y ? y.name || y.street1 : 'Property deleted'; };
  const offer = plan ? `<div class="eq-plan"><span>This job came from a design. Once it’s installed, add the equipment on it to this property.</span><button type="button" class="btn alt sm" data-act="eqDesign" data-id="${esc(plan)}" data-job="${o.job.id}">Add from the design</button></div>` : '';
  const body = `${offer}${(all ? L : L.slice(0, EQ_SHOW)).map((x) => eqRow(x, o.job, where(x))).join('')}${all ? '' : `<button type="button" class="link-btn eq-more" data-act="eqMore" data-k="${esc(key)}">Show all ${L.length}</button>`}${L.length ? '' : `<p class="muted co-empty">No equipment recorded ${p ? 'at this property' : 'for this client'} yet. Keep the make, model, serial number and warranty here, so the next visit starts prepared.</p>`}`;
  if (o.phone) return `<section class="${o.job ? 'md-block' : 'mcv-sec'} eq-card"><div class="${o.job ? 'md-lh' : 'mcv-sh'}"><h2${o.job ? ' class="md-sh" style="margin:0"' : ''}>Equipment</h2>${eqCan() ? `<button type="button" class="${o.job ? 'md-plus' : 'mcv-add'}" data-act="eqNew" ${attrs} aria-label="Add equipment">${CHEV('M12 5v14M5 12h14')}</button>` : ''}</div>${body}</section>`;
  if (o.job) return `<div class="qcard eq-card"><div class="qcard-h"><h2>Equipment at this property</h2>${eqCan() ? `<button type="button" class="btn alt" data-act="eqNew" ${attrs}>+ Equipment</button>` : ''}</div>${body}</div>`;
  return `<section class="cv-card eq-card cvs-equipment"><div class="cv-ch"><h2>Equipment</h2>${eqCan() ? `<button type="button" class="cv-plus" data-act="eqNew" ${attrs} aria-label="Add equipment" title="Add equipment">${cvIcons().plus}</button>` : ''}</div>${body}</section>`;
}
A.eqMore = (d) => { eqAll.add(d.k); refresh(); };

// add or edit. o: { client, prop, job, like: start with this one's name, make, model and dates }
function eqForm(x, o = {}) {
  const c = byId(D.clients, x ? x.clientId : o.client); if (!c) return; const props = clientProps(c); if (!props.length) return toast('Add a property to this client first', true);
  const v = x || { ...(o.like ? { name: o.like.name, make: o.like.make, model: o.like.model, installDate: o.like.installDate, warrantyEnd: o.like.warrantyEnd } : {}), propertyId: o.prop || (props.length === 1 ? props[0].id : '') };
  const at = props.some((p) => p.id === v.propertyId); const inp = (n, l, extra = '') => `<label>${l}<input name="${n}" value="${esc(v[n] || '')}" ${extra}></label>`;
  const mb = modal(x ? 'Edit equipment' : 'Add equipment', `<form data-sticky><div class="eq-form"><label class="eq-w">What is it<input name="name" list="eqNames" required maxlength="100" value="${esc(v.name || '')}" placeholder="e.g. Water heater" autocomplete="off"></label><datalist id="eqNames">${EQ_NAMES.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
${props.length > 1 || !at ? `<label class="eq-w">Property<select name="propertyId" required>${at ? '' : '<option value="">Choose a property</option>'}${props.map((p) => `<option value="${esc(p.id)}" ${p.id === v.propertyId ? 'selected' : ''}>${esc(p.name ? `${p.name} · ${propAddr(p)}` : propAddr(p))}</option>`).join('')}</select></label>` : ''}
${inp('location', 'Where it is', 'maxlength="100" placeholder="e.g. Garage" autocomplete="off"')}${inp('make', 'Make', 'maxlength="80" placeholder="e.g. Rheem" autocomplete="off"')}${inp('model', 'Model', 'maxlength="80" autocomplete="off"')}${inp('serial', 'Serial number', 'maxlength="80" autocomplete="off" autocapitalize="characters" spellcheck="false"')}
${inp('installDate', 'Installed', 'type="date"')}${inp('warrantyEnd', 'Warranty ends', 'type="date"')}<label class="eq-w">Notes<textarea name="notes" rows="3" maxlength="3000" placeholder="e.g. Filter size 16×25×1, shutoff behind the panel">${esc(v.notes || '')}</textarea></label></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button>${x ? '' : '<button type="button" class="btn alt" data-more>Save and add another</button>'}<button class="btn">Save</button></div></form>`);
  const f = $('form', mb); if (!phoneMq.matches) f.elements.name.focus();
  const send = async (more) => {
    const B = $$('.foot button', f); B.forEach((b) => { b.disabled = true; }); const b = { propertyId: v.propertyId, ...Object.fromEntries(new FormData(f)) };
    try {
      const s = eqPut(x ? await api('PUT', `/api/equipment/${x.id}`, b) : await api('POST', '/api/equipment', { ...b, clientId: c.id, jobId: o.job || '' })); toast(x ? 'Equipment saved' : `${s.name} added`); refresh();
      if (more) eqForm(null, { ...o, prop: s.propertyId, like: s }); else if (x) eqView(s.id, o.job); else closeModal();
    } catch (err) { toast(err.message, true); B.forEach((y) => { y.disabled = false; }); }
  };
  f.addEventListener('submit', (e) => { e.preventDefault(); send(false); });
  const m = $('[data-more]', f); if (m) m.addEventListener('click', () => { if (f.reportValidity()) send(true); });
}
A.eqNew = (d) => eqForm(null, { client: d.client, prop: d.prop, job: d.job });
A.eqEdit = (d) => eqForm(eqGet(d.id), { job: d.job });

// one piece: its details, photos and service history. job: opened from this job, so what's written is linked to it
function eqView(id, job) {
  const x = eqGet(id); if (!x) return; const c = byId(D.clients, x.clientId) || {}; const p = clientProps(c).find((y) => y.id === x.propertyId); const at = `data-id="${x.id}"${job ? ` data-job="${job}"` : ''}`;
  const dl = [['Property', p ? propAddr(p) : 'Property deleted'], ['Make', x.make], ['Model', x.model], ['Serial number', x.serial], ['Installed', x.installDate ? [fmtDate(x.installDate), eqAge(x.installDate)].filter(Boolean).join(' · ') : ''], ['Warranty ends', x.warrantyEnd ? fmtDate(x.warrantyEnd) : ''], ['Removed', x.status === 'removed' && x.removedAt ? fmtDate(x.removedAt) : '']].filter(([, val]) => val);
  const log = [...x.log].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
  const jobOf = (e) => { const j = e.jobId && byId(D.jobs, e.jobId); return j ? ` · <a href="/jobs/edit?id=${j.id}" data-link data-eq-go>Job #${esc(j.number)}</a>` : ''; };
  const mb = modal(x.name + (x.location ? ` · ${x.location}` : ''), `<div class="eq-view">${eqWarranty(x) ? `<div class="eq-badge">${eqWarranty(x)}</div>` : ''}<dl class="qmeta">${dl.map(([k, val]) => `<dt>${k}</dt><dd>${esc(val)}</dd>`).join('')}</dl>${x.notes ? `<p class="vtext">${esc(x.notes)}</p>` : ''}
<h4>Photos</h4><div class="eq-photos">${x.photos.map((f) => `<span><a href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.url)}" alt="Photo of ${esc(x.name)}" loading="lazy"></a>${eqCan() ? `<button type="button" data-act="eqPhotoDel" ${at} data-p="${f.id}" aria-label="Delete photo">×</button>` : ''}</span>`).join('')}${eqCan() && x.photos.length < 12 ? '<label class="eq-add"><span>+ Photo</span><input type="file" accept="image/*" multiple hidden></label>' : x.photos.length ? '' : '<p class="muted">No photos</p>'}</div>
<h4>Service history</h4>${eqCan() ? `<form class="eq-log"><textarea name="text" rows="2" required maxlength="2000" placeholder="What was done, e.g. Replaced the anode rod" aria-label="What was done"></textarea><div><input type="date" name="date" value="${ymd(new Date())}" required aria-label="Date"><button class="btn sm">Add</button></div></form>` : ''}
${log.map((e) => `<div class="eq-entry"><div class="muted">${fmtDate(e.date)}${e.by ? ` · ${esc(e.by)}` : ''}${jobOf(e)}${eqCan() && (eqBoss() || (me && e.byId === me.id)) ? ` · <button type="button" class="link-btn" data-act="eqLogDel" ${at} data-e="${e.id}">Delete</button>` : ''}</div><div class="vtext">${esc(e.text)}</div></div>`).join('') || '<p class="muted">Nothing yet</p>'}</div>
${eqCan() ? `<div class="foot">${eqBoss() || (me && x.createdById === me.id) ? `<button type="button" class="btn danger" style="margin-right:auto" data-act="eqDel" ${at}>Delete</button>` : ''}<button type="button" class="btn alt" data-act="eqStatus" ${at}>${x.status === 'removed' ? 'Mark in use' : 'Mark removed'}</button><button type="button" class="btn" data-act="eqEdit" ${at}>Edit</button></div>` : ''}`);
  $$('[data-eq-go]', mb).forEach((a) => a.addEventListener('click', () => closeModal()));
  const file = $('.eq-add input', mb); if (file) file.addEventListener('change', async () => {
    const files = [...file.files]; file.disabled = true; $('.eq-add span', mb).textContent = 'Adding…';
    try { for (const f of files) eqPut(await api('POST', `/api/equipment/${id}/photos`, { dataUrl: await resizeImage(f, 1600) })); toast(files.length === 1 ? 'Photo added' : 'Photos added'); } catch (e) { toast(e.message, true); }
    if (document.body.contains(mb)) eqView(id, job);
  });
  const lf = $('.eq-log', mb); if (lf) lf.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('button', lf); b.disabled = true;
    try { eqPut(await api('POST', `/api/equipment/${id}/log`, { text: lf.elements.text.value, date: lf.elements.date.value, jobId: job || '' })); toast('Added to the service history'); eqView(id, job); } catch (err) { toast(err.message, true); b.disabled = false; }
  });
}
A.eqOpen = (d) => eqView(d.id, d.job);
const eqDo = async (call, msg, then) => { try { const r = await call(); if (r && r.id) eqPut(r); toast(msg); then(); } catch (e) { toast(e.message, true); } };
A.eqPhotoDel = (d) => { if (confirm('Delete this photo?')) eqDo(() => api('DELETE', `/api/equipment/${d.id}/photos/${d.p}`), 'Photo deleted', () => eqView(d.id, d.job)); };
A.eqLogDel = (d) => { if (confirm('Delete this entry from the service history?')) eqDo(() => api('DELETE', `/api/equipment/${d.id}/log/${d.e}`), 'Entry deleted', () => eqView(d.id, d.job)); };
A.eqStatus = (d) => { const off = eqGet(d.id).status !== 'removed'; eqDo(() => api('PUT', `/api/equipment/${d.id}`, { status: off ? 'removed' : 'active' }), off ? 'Marked removed. Its history is kept' : 'Marked in use', () => { refresh(); eqView(d.id, d.job); }); };
A.eqDel = (d) => { const x = eqGet(d.id); if (confirm(`Delete “${x.name}” with its photos and service history? This can’t be undone. If it was taken out or replaced, use Mark removed instead.`)) eqDo(() => api('DELETE', `/api/equipment/${d.id}`), 'Equipment deleted', () => { closeModal(); refresh(); }); };

// everything on a design becomes equipment at the property; pieces already added from it are skipped
async function eqFromDesign(id, job) {
  let R; try { R = await api('GET', `/api/equipment/from-design/${id}`); } catch (e) { return toast(e.message, true); }
  const c = byId(D.clients, R.clientId) || {}; const props = clientProps(c); const K = R.kinds.filter((k) => k.left);
  if (!R.kinds.length) return toast('There’s no equipment on this design yet', true); if (!K.length) return toast('Everything on this design is already on the client’s equipment list'); if (!props.length) return toast('Add a property to this client first', true);
  const j = job && byId(D.jobs, job); const jp = j && docProp(c, j); const on = R.propertyId || (jp ? jp.id : '');
  const mb = modal('Add equipment from the design', `<form><p class="muted" style="margin-top:0">Each piece on “${esc(R.name)}” gets its own record for ${esc(c.name || 'this client')}. You can add makes and serial numbers after.</p>
${props.length > 1 ? `<label>Property<select name="propertyId" required>${on ? '' : '<option value="">Choose a property</option>'}${props.map((p) => `<option value="${esc(p.id)}" ${p.id === on ? 'selected' : ''}>${esc(propAddr(p))}</option>`).join('')}</select></label>` : `<input type="hidden" name="propertyId" value="${esc(props[0].id)}">`}
<div class="eq-kinds">${K.map((k) => `<label><input type="checkbox" name="kinds" value="${esc(k.key)}" checked><span>${esc(k.name)}</span><b>${k.left}${k.left < k.count ? ` <small class="muted">of ${k.count}, the rest are added</small>` : ''}</b></label>`).join('')}</div>
<div class="eq-form"><label>Installed<input type="date" name="installDate" value="${ymd(new Date())}"></label><label>Warranty ends<input type="date" name="warrantyEnd"></label></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Add equipment</button></div></form>`);
  const f = $('form', mb); f.addEventListener('submit', async (e) => {
    e.preventDefault(); const fd = new FormData(f); const b = $('.foot .btn:not(.alt)', f); b.disabled = true;
    try {
      const r = await api('POST', `/api/equipment/from-design/${id}`, { propertyId: fd.get('propertyId'), kinds: fd.getAll('kinds'), installDate: fd.get('installDate'), warrantyEnd: fd.get('warrantyEnd'), jobId: job || '' });
      closeModal(); toast(`${r.added} piece${r.added === 1 ? '' : 's'} of equipment added`); if (curPath() === '/design-center/edit') D.equipment = await api('GET', '/api/equipment'); else refresh(); // the open design isn't redrawn
    } catch (x) { toast(x.message, true); b.disabled = false; }
  });
}
A.eqDesign = (d) => eqFromDesign(d.id, d.job);
