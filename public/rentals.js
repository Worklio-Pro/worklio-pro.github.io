'use strict';
/* ===== Equipment rentals (/rentals): rental quotes, the agreement clients sign, the equipment and its rates. Only for accounts Alpha turned them on for
   (navOk and render() in app.js hide the pages from the rest; the server refuses them). Server: lib/rentals.js. Rates and dates: rental-rates.js ===== */
let RN = { rentals: [], equipment: [], settings: {}, methods: {} }; let rnView = { tab: 'rentals', status: 'all', q: '' };
const RR = window.RentalRates;
const rnLoad = async () => { RN = await api('GET', '/api/rentals'); return RN; };
const rnGet = (id) => RN.rentals.find((r) => r.id === id);
const RN_ST = { draft: ['Draft', 'q-draft'], sent: ['Awaiting signature', 'q-sent'], approved: ['Reserved', 'q-approved'], out: ['Out', 'q-survey'], returned: ['Returned', 'q-draft'], declined: ['Declined', 'q-declined'], cancelled: ['Cancelled', 'q-declined'] };
const rnBadge = (r) => (r.late ? `<span class="cstatus rn-late">${r.late} day${r.late === 1 ? '' : 's'} late</span>` : `<span class="cstatus ${RN_ST[r.status][1]}">${RN_ST[r.status][0]}</span>`);
const rnHeld = (r) => !!(r.depositPaid && !r.depositDone);
const rnOwed = (r) => (r.pay && r.status === 'approved' ? r.pay.due : 0); // full payment first: what's left to pay before it goes out
// why a rental needs someone, most urgent first ('' when it doesn't)
const rnWhy = (r) => (r.late ? 'Late back' : r.status === 'out' && r.dueDate === RN.today ? 'Due back today' : rnOwed(r) > 0 ? 'Waiting for full payment' : r.status === 'approved' && ((r.dropoff && r.dropoff.date) || r.startDate) <= RN.today ? 'Ready to go out'
  : r.short && ['draft', 'sent', 'approved'].includes(r.status) ? 'Not enough equipment' : r.status === 'returned' && rnHeld(r) ? 'Return the deposit' : r.status === 'returned' && r.canInvoice ? 'Charges to invoice'
    : r.status === 'approved' && r.deposit > 0 && !r.depositPaid ? 'Collect the deposit' : '');
const rnLeg = (leg, none) => (leg ? `${fmtDate(leg.date)}${leg.time ? ` at ${fmtTime(leg.time)}` : ''}` : `<span class="muted">${none}</span>`);
const rnBtn = (act, id, label, cls = 'alt') => `<button type="button" class="btn ${cls}" data-act="${act}" data-id="${id}">${label}</button>`;
const rnGo = async (msg, call) => { try { await call(); closeModal(); toast(msg); refresh(); } catch (e) { toast(e.message, true); } };
const rnSaved = (msg) => { closeModal(); toast(msg); refresh(); };
const rnMove = (id, what, b) => api('POST', `/api/rentals/${id}/move/${what}`, b || {});
// a pop-up form: the save button is off while it saves
function rnForm(title, html, button, save, wide) {
  const mb = modal(title, `<form>${html}<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">${button}</button></div></form>`, wide); const form = $('form', mb);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('.foot .btn:not(.alt)', form); b.disabled = true;
    try { await save(Object.fromEntries(new FormData(form)), form); } catch (x) { toast(x.message, true); b.disabled = false; }
  });
  return form;
}

const RN_FILTERS = [['all', 'All', () => true], ['action', 'Needs action', (r) => !!rnWhy(r)], ['draft', 'Draft', (r) => r.status === 'draft'], ['sent', 'Awaiting signature', (r) => r.status === 'sent'], ['approved', 'Reserved', (r) => r.status === 'approved'],
  ['out', 'Out', (r) => r.status === 'out'], ['returned', 'Returned', (r) => r.status === 'returned'], ['closed', 'Declined or cancelled', (r) => ['declined', 'cancelled'].includes(r.status)]];
PAGES['/rentals'] = {
  title: 'Rentals',
  async render(main) {
    await rnLoad(); const v = rnView; if (['rentals', 'equipment', 'settings'].includes(qp('tab'))) v.tab = qp('tab');
    const tab = ([k, l]) => `<button type="button" role="tab" aria-selected="${v.tab === k}" class="ltab${v.tab === k ? ' on' : ''}" data-act="rnTab" data-k="${k}"><span class="lt-t">${l}</span></button>`;
    const top = v.tab === 'equipment' ? '<button class="btn" data-act="rnGear">Add equipment</button>' : v.tab === 'rentals' ? '<button class="btn" data-act="rnNew">New rental</button>' : '';
    const head = `<div class="head"><h1>Rentals</h1><div class="actions">${top}</div></div><div class="ltabs" role="tablist" aria-label="Rentals">${[['rentals', 'Rentals'], ['equipment', 'Equipment'], ['settings', 'Agreement & defaults']].map(tab).join('')}</div>`;
    if (v.tab === 'equipment') return rnGearList(main, head);
    if (v.tab === 'settings') return rnSettings(main, head);
    const L = RN.rentals; const test = RN_FILTERS.find((f) => f[0] === v.status)[2]; const words = (r) => [r.number, r.title, clientName(r.clientId), r.address, ...r.lines.map((l) => `${l.name} ${l.unitNo}`)].join(' ').toLowerCase();
    const list = L.filter((r) => test(r) && (!v.q || words(r).includes(v.q.toLowerCase()))).sort((a, b) => !!rnWhy(b) - !!rnWhy(a) || String(b.startDate).localeCompare(a.startDate));
    const out = L.filter((r) => r.status === 'out'); const held = L.filter(rnHeld).reduce((t, r) => t + r.depositPaid.amount, 0);
    const next = (r) => ({ draft: rnBtn('rnSend', r.id, 'Send'), sent: rnBtn('rnSend', r.id, 'Send again'), approved: rnBtn('rnOut', r.id, 'Mark out'), out: rnBtn('rnReturn', r.id, 'Check in'), returned: r.canInvoice ? rnBtn('rnInvoice', r.id, 'Create invoice') : '' }[r.status] || '');
    const row = (r) => `<tr class="crow" data-id="${r.id}"><td><strong>${esc(clientName(r.clientId))}</strong><div class="muted">${esc(r.number)}${r.title ? ` · ${esc(r.title)}` : ''}</div></td>
<td>${r.lines.map((l) => `${l.qty > 1 ? `${l.qty} × ` : ''}${esc(l.name)}`).join('<br>') || '<span class="muted">None yet</span>'}</td><td style="white-space:nowrap">${fmtDate(r.startDate)}<div class="muted">Due ${fmtDate(r.dueDate)}</div></td>
<td>${rnBadge(r)}${rnWhy(r) && !r.late ? `<div class="muted">${rnWhy(r)}</div>` : ''}</td><td class="r"><strong>${money(r.total)}</strong></td><td class="racts"><div>${next(r)}</div></td></tr>`;
    const none = L.length ? 'No rentals match' : RN.equipment.length ? 'No rentals yet. Choose New rental to quote one.' : 'Start by adding your equipment and its rates in the Equipment tab.';
    main.innerHTML = `${head}<div class="lstrip"><span>Out now <strong>${out.length}</strong></span><span>Late <strong>${out.filter((r) => r.late).length}</strong></span><span>Reserved <strong>${L.filter((r) => r.status === 'approved').length}</strong></span><span>Deposits held <strong>${money(held)}</strong></span></div>
<div class="cfilters"><label class="pill">Status<select id="rnSt">${RN_FILTERS.map(([k, l, f]) => `<option value="${k}" ${v.status === k ? 'selected' : ''}>${l} (${L.filter(f).length})</option>`).join('')}</select></label>
<input id="rnQ" class="csearch" type="search" placeholder="Search rentals…" aria-label="Search rentals" value="${esc(v.q)}"></div>
<div class="card ctable"><div class="tablewrap"><table class="rn-list"><tr><th>Client</th><th>Equipment</th><th>Dates</th><th>Status</th><th class="r">Total</th><th aria-label="Actions"></th></tr>${list.map(row).join('') || `<tr><td colspan="6" class="empty">${none}</td></tr>`}</table></div></div>`;
    $('#rnSt').addEventListener('change', (e) => { v.status = e.target.value; refresh(); });
    let t; $('#rnQ').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(async () => { v.q = e.target.value; await refresh(); const q = $('#rnQ'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250); });
    $$('.crow', main).forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('button, a')) navigate('/rentals/view?id=' + r.dataset.id); }));
  },
};
A.rnTab = (d) => { rnView.tab = d.k; navigate('/rentals?tab=' + d.k); };
A.rnNew = () => navigate('/rentals/edit');

/* ----- equipment ----- */
function rnGearList(main, head) {
  const out = (g) => RN.rentals.filter((r) => r.status === 'out').reduce((t, r) => t + r.lines.filter((l) => l.equipmentId === g.id).reduce((n, l) => n + l.qty, 0), 0); const rate = (n) => (n > 0 ? money(n) : '<span class="muted">—</span>');
  const row = (g) => `<tr class="crow" data-id="${g.id}"><td><button type="button" class="link-btn rn-name" data-act="rnGear" data-id="${g.id}">${esc(g.name)}</button>${g.archived ? ' <span class="badge">Not for rent</span>' : ''}${g.details ? `<div class="muted">${esc(g.details)}</div>` : ''}</td>
<td class="r">${rate(g.day)}</td><td class="r">${rate(g.week)}</td><td class="r">${rate(g.month)}</td><td class="r">${rate(g.deposit)}</td><td class="r">${Math.max(0, g.qty - out(g))} of ${g.qty}</td></tr>`;
  const list = [...RN.equipment].sort((a, b) => !!a.archived - !!b.archived || a.name.localeCompare(b.name));
  main.innerHTML = `${head}<div class="card ctable"><div class="tablewrap"><table><tr><th>Equipment</th><th class="r">Day</th><th class="r">Week</th><th class="r">Month (28 days)</th><th class="r">Deposit</th><th class="r">Here now</th></tr>
${list.map(row).join('') || '<tr><td colspan="6" class="empty">No equipment yet. Add what you rent out, with its rates.</td></tr>'}</table></div></div>`;
  $$('.crow', main).forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('button')) A.rnGear({ id: r.dataset.id }); }));
}
A.rnGear = (d) => {
  const g = RN.equipment.find((x) => x.id === d.id) || { qty: 1 }; const n = (k, l) => `<label>${l}<input name="${k}" type="number" min="0" step="0.01" inputmode="decimal" value="${g[k] || ''}"></label>`;
  rnForm(g.id ? 'Edit equipment' : 'Add equipment', `<label>Name<input name="name" required maxlength="120" value="${esc(g.name || '')}" placeholder="e.g. Mini excavator, 3.5 ton"></label>
<label>Details<textarea name="details" rows="2" maxlength="1000" placeholder="Model, attachments, what’s included">${esc(g.details || '')}</textarea></label>
<div class="grid g3 rn-g">${n('day', 'Day rate')}${n('week', 'Week rate')}${n('month', 'Month rate (28 days)')}</div><p class="muted">Quotes use whichever mix of rates costs the client least. Leave a rate empty if you don’t offer it.</p>
<div class="grid g3 rn-g"><label>How many you have<input name="qty" type="number" min="1" step="1" required value="${g.qty}"></label>${n('deposit', 'Security deposit, each')}${n('value', 'Replacement value, each')}</div>
${g.id ? `<label class="rn-chk"><input type="checkbox" name="archived" ${g.archived ? 'checked' : ''}> Not for rent right now</label><button type="button" class="link-btn danger" data-act="rnGearDel" data-id="${g.id}">Delete this equipment</button>` : ''}`, 'Save', async (b) => {
    const body = { ...b, archived: b.archived === 'on' };
    await (g.id ? api('PUT', '/api/rentals/equipment/' + g.id, body) : api('POST', '/api/rentals/equipment', body)); rnSaved('Equipment saved');
  }, true);
};
A.rnGearDel = (d) => { if (confirm('Delete this equipment? Past rentals keep its name and price.')) rnGo('Equipment deleted', () => api('DELETE', '/api/rentals/equipment/' + d.id)); };

/* ----- the types of payment a rental takes: the online ones the business has set up, and cash and check ----- */
function rnTypes(chosen) {
  const on = (t) => (t.online ? (chosen || {})[t.key] !== false : (chosen || {})[t.key] === true); const off = RN.payTypes.filter((t) => !t.ready);
  return `<fieldset class="rn-types"><legend>Payment types accepted</legend>${RN.payTypes.filter((t) => t.ready).map((t) => `<label class="rn-chk"><input type="checkbox" data-pt="${t.key}" ${on(t) ? 'checked' : ''}> ${t.label}</label>`).join('')}${off.length ? `<p class="muted">Not set up yet: ${off.map((t) => t.label).join(', ')}.${['owner', 'admin'].includes(role()) ? ' Set them up in <a href="/settings#payments" data-link>App Settings → Payments</a>.' : ''}</p>` : ''}</fieldset>`;
}
const rnTypesOf = (f) => Object.fromEntries($$('[data-pt]', f).map((x) => [x.dataset.pt, x.checked]));

/* ----- agreement and defaults ----- */
function rnSettings(main, head) {
  const s = RN.settings; const n = (k, l) => `<label>${l}<input name="${k}" type="number" min="0" step="0.01" value="${s[k] || ''}"></label>`;
  main.innerHTML = `${head}<form id="rnSet"><div class="card"><h2>Defaults for new rentals</h2><div class="grid g3 rn-g">${n('dropoffFee', 'Delivery fee')}${n('pickupFee', 'Pickup fee')}${n('waiverPct', 'Damage waiver, % of the rental')}</div>
<p class="muted">The fees are added when you set a drop-off or pickup date. You can change everything on each rental.</p>
<label class="rn-chk"><input type="checkbox" name="payFirst" ${s.payFirst ? 'checked' : ''}><span>Ask for full payment before the rental<br><small class="muted">The invoice is made when the client signs, and the equipment waits until it’s paid. This is for new rentals, and you can change it on each one.</small></span></label>${rnTypes(s.payTypes)}</div>
<div class="card"><h2>Rental agreement</h2><p class="muted">Every new rental starts with this. {company} and {client} fill themselves in. Rentals you’ve already made keep their own copy.</p>
<div class="notice">This is a general starting point, not legal advice. Have a lawyer in your state check it before you rely on it, especially default, repossession, the damage waiver and liability.</div>
<label>Agreement<textarea name="agreement" rows="26" maxlength="40000" required>${esc(s.agreement)}</textarea></label>${s.agreement !== s.defaultAgreement ? '<button type="button" class="link-btn" id="rnReset">Put the original wording back</button>' : ''}<div class="foot"><button class="btn">Save</button></div></div></form>`;
  const f = $('#rnSet'); const reset = $('#rnReset'); if (reset) reset.addEventListener('click', () => { f.agreement.value = s.defaultAgreement; toast('Original wording is back. Save to keep it.'); });
  f.addEventListener('submit', async (e) => { e.preventDefault(); try { await api('PUT', '/api/rentals/settings', { ...Object.fromEntries(new FormData(f)), payFirst: f.payFirst.checked, payTypes: rnTypesOf(f) }); toast('Saved'); refresh(); } catch (x) { toast(x.message, true); } });
}

/* ----- new / edit ----- */
PAGES['/rentals/edit'] = {
  title: 'Rental quote',
  async render(main) {
    await rnLoad(); const r = qp('id') ? rnGet(qp('id')) : null; if (qp('id') && !r) { main.innerHTML = '<div class="card"><h1>Rental not found</h1></div>'; return; }
    if (r && ['out', 'returned'].includes(r.status)) return navigate('/rentals/view?id=' + r.id); // it has gone out: only its details can be edited
    const again = !!r && ['approved', 'cancelled'].includes(r.status);
    const S = RN.settings; const gear = RN.equipment; const num = (v) => Number(v) || 0;
    const d = r || { startDate: RN.today, length: 1, unit: 'day', lines: [], waiverPct: S.waiverPct, payFirst: S.payFirst, payTypes: S.payTypes, taxRate: RN.taxRate, agreement: S.agreement, clientId: qp('client') || '' };
    let depTyped = !!r; // the deposit follows the equipment until it's typed in
    const opts = (sel) => `<option value="">Something else…</option>${gear.filter((g) => !g.archived || g.id === sel).map((g) => `<option value="${g.id}" ${g.id === sel ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}`;
    const line = (l) => `<div class="rn-line" data-custom="${l.equipmentId && l.custom ? 1 : ''}" data-details="${esc(l.details || '')}"><label>Equipment<select data-l="equipmentId">${opts(l.equipmentId)}</select></label><label>Unit or serial no.<input data-l="unitNo" maxlength="80" value="${esc(l.unitNo || '')}"></label>
<label>Qty<input data-l="qty" type="number" min="1" step="1" value="${l.qty || 1}"></label><label>Price each<input data-l="price" type="number" min="0" step="0.01" value="${l.price || ''}"></label><button type="button" class="icon-btn rn-x" aria-label="Remove this equipment">×</button>
<label class="rn-other">What it is<input data-l="name" maxlength="200" value="${esc(l.name || '')}"></label><div class="rn-how muted"></div></div>`;
    const leg = (k, l, none) => `<div><label>${l} date (optional)<input type="date" name="${k}Date" value="${d[k] ? d[k].date : ''}"></label><label>${l} time (optional)<input type="time" name="${k}Time" value="${d[k] ? d[k].time : ''}"></label><small class="muted">${none}</small></div>`;
    const N = (k, l) => `<label>${l}<input name="${k}" type="number" min="0" step="0.01" value="${d[k] || ''}"></label>`;
    main.innerHTML = `<div class="head"><h1>${r ? `Rental ${esc(r.number)}` : 'New rental'}</h1></div>${again ? `<div class="notice">${r.status === 'approved' ? 'This rental is signed. If you save changes, the signature is removed and the client signs again. The equipment isn’t held for them until they do.' : 'This rental was cancelled. Saving opens it again as a draft for the client to sign.'}${r.invoices.length ? ' Its invoice follows the new terms once they sign, and anything already paid stays on it.' : ''}</div>` : ''}<form id="rnF" class="rn-form"><div>
<div class="card"><h2>Client</h2><label>Client<select name="clientId" required>${clientOptions(d.clientId)}</select></label><div class="grid g2 rn-g"><label>Title (optional)<input name="title" maxlength="120" value="${esc(d.title || '')}" placeholder="e.g. Backyard dig"></label><label>Where it will be used<input name="address" maxlength="300" value="${esc(d.address || '')}" placeholder="Job site address"></label></div></div>
<div class="card"><h2>Dates</h2><div class="grid g3 rn-g"><label>Rental starts<input type="date" name="startDate" required value="${d.startDate}"></label><label>For how long<input type="number" name="length" min="1" step="1" required value="${d.length}"></label>
<label>Charged by<select name="unit">${[['day', 'Days'], ['week', 'Weeks'], ['month', 'Months (28 days)']].map(([k, l]) => `<option value="${k}" ${d.unit === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div><p id="rnDue" class="rn-due" aria-live="polite"></p>
<div class="grid g2">${leg('dropoff', 'Drop-off', 'Leave empty if the client collects it.')}${leg('pickup', 'Pickup', 'Leave empty if the client brings it back.')}</div></div>
<div class="card"><h2>Equipment</h2><div id="rnLines">${(d.lines.length ? d.lines : [{}]).map(line).join('')}</div><button type="button" class="btn alt" id="rnAdd">Add equipment</button><div id="rnShort" class="notice" role="status" hidden></div></div>
<div class="card"><h2>Notes and agreement</h2><label>Notes for the client<textarea name="notes" rows="3" maxlength="3000">${esc(d.notes || '')}</textarea></label><details><summary>Rental agreement for this rental</summary><label>Agreement<textarea name="agreement" rows="16" maxlength="40000">${esc(d.agreement)}</textarea></label></details></div></div>
<div class="card rn-side"><h2>Charges</h2>${N('dropoffFee', 'Delivery fee')}${N('pickupFee', 'Pickup fee')}${N('waiverPct', 'Damage waiver, %')}<div class="grid g2 rn-g">${N('discountValue', 'Discount')}<label>Discount in<select name="discountType"><option value="flat">$</option><option value="percent" ${d.discountType === 'percent' ? 'selected' : ''}>%</option></select></label></div>
${N('taxRate', 'Tax rate, %')}${N('deposit', 'Security deposit (refundable)')}<label class="rn-chk"><input type="checkbox" name="payFirst" ${d.payFirst ? 'checked' : ''}><span>Full payment before the rental<br><small class="muted">The client gets the invoice when they sign, and the equipment waits until it’s paid.</small></span></label>${rnTypes(d.payTypes)}<div id="rnTot"></div><div class="foot"><a class="btn alt" href="${r ? '/rentals/view?id=' + r.id : '/rentals'}" data-link>Cancel</a><button class="btn">Save rental</button></div></div></form>`;
    const f = $('#rnF'); const box = $('#rnLines'); const el = (row, k) => $(`[data-l=${k}]`, row); const gearOf = (row) => gear.find((g) => g.id === el(row, 'equipmentId').value);
    const len = () => $('[name=length]', f).value; // f.length is the form's own count of fields
    const nd = () => RR.daysOf(len(), f.unit.value); const legOf = (k) => { const date = f[k + 'Date'].value; return date ? { date, time: f[k + 'Time'].value } : null; };
    const read = () => $$('.rn-line', box).map((row) => ({ equipmentId: el(row, 'equipmentId').value, name: el(row, 'name').value.trim(), unitNo: el(row, 'unitNo').value.trim(), qty: num(el(row, 'qty').value) || 1, price: num(el(row, 'price').value), custom: row.dataset.custom === '1', details: row.dataset.details || '' })).filter((l) => l.equipmentId || l.name);
    let checkT;
    const draw = () => {
      const n = nd(); const ok = !!f.startDate.value && n <= RR.MAX_DAYS;
      $('#rnDue').innerHTML = ok ? `Due back <strong>${fmtDate(RR.addDays(f.startDate.value, n))}</strong>. One day means back by the same time the next day.` : n > RR.MAX_DAYS ? 'A rental can be up to 2 years.' : '';
      for (const row of $$('.rn-line', box)) {
        const g = gearOf(row); $('.rn-other', row).hidden = !!g; const best = g && RR.bestRate(n, g); const p = el(row, 'price'); const own = row.dataset.custom === '1';
        if (best && !own) p.value = best.price;
        $('.rn-how', row).innerHTML = !best ? '' : own ? `Your own price. The rates come to ${money(best.price)} (${best.how}). <button type="button" class="link-btn rn-rate">Use the rates</button>` : `From the rates: ${best.how}`;
      }
      const L = read(); if (!depTyped) f.deposit.value = L.reduce((t, l) => t + num((gear.find((g) => g.id === l.equipmentId) || {}).deposit) * l.qty, 0) || '';
      const rent = RR.round2(L.reduce((t, l) => t + l.qty * l.price, 0)); const waiver = RR.round2(rent * num(f.waiverPct.value) / 100); const sub = RR.round2(rent + waiver + num(f.dropoffFee.value) + num(f.pickupFee.value));
      const disc = Math.min(sub, RR.round2(f.discountType.value === 'percent' ? sub * num(f.discountValue.value) / 100 : num(f.discountValue.value))); const tax = RR.round2((sub - disc) * num(f.taxRate.value) / 100);
      $('#rnTot').innerHTML = `${vt('Rental', money(rent))}${waiver ? vt('Damage waiver', money(waiver)) : ''}${vt('Subtotal', money(sub))}${disc ? vt('Discount', '-' + money(disc)) : ''}${vt('Tax', money(tax))}${vt('<strong>Total</strong>', `<strong>${money(sub - disc + tax)}</strong>`)}`;
      clearTimeout(checkT); checkT = setTimeout(async () => { // is it free on those days?
        const x = ok && L.some((l) => l.equipmentId) ? await api('POST', '/api/rentals/check', { id: r ? r.id : '', startDate: f.startDate.value, length: len(), unit: f.unit.value, lines: L, dropoff: legOf('dropoff'), pickup: legOf('pickup') }).catch(() => null) : null;
        const s = $('#rnShort'); if (s) { s.hidden = !(x && x.short); s.textContent = x && x.short ? `Not available for these dates. ${x.short}` : ''; }
      }, 350);
    };
    // a date set for the first time brings its usual fee with it
    for (const [k, word] of [['dropoff', 'delivery'], ['pickup', 'pickup']]) f[k + 'Date'].addEventListener('change', (e) => { const fee = f[k + 'Fee'];
      if (e.target.value && !fee.value && S[k + 'Fee'] > 0) { fee.value = S[k + 'Fee']; draw(); } else if (!e.target.value && num(fee.value)) toast(`The ${word} fee is still ${money(fee.value)}. Clear it if it no longer applies.`); });
    f.addEventListener('input', (e) => {
      const row = e.target.closest('.rn-line'); const k = e.target.dataset.l; if (e.target.name === 'deposit') depTyped = true;
      if (row && k === 'price') row.dataset.custom = gearOf(row) ? '1' : '';
      if (row && k === 'equipmentId') { row.dataset.custom = ''; row.dataset.details = ''; el(row, 'name').value = (gearOf(row) || {}).name || ''; el(row, 'price').value = ''; }
      draw();
    });
    f.addEventListener('click', (e) => {
      const row = e.target.closest('.rn-line'); if (e.target.closest('.rn-rate')) { row.dataset.custom = ''; draw(); }
      if (e.target.closest('.rn-x')) { row.remove(); if (!$('.rn-line', box)) box.insertAdjacentHTML('beforeend', line({})); draw(); }
      if (e.target.id === 'rnAdd') { box.insertAdjacentHTML('beforeend', line({})); $('.rn-line:last-child select', box).focus(); draw(); }
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const body = { ...Object.fromEntries(new FormData(f)), lines: read(), payFirst: f.payFirst.checked, payTypes: rnTypesOf(f), dropoff: legOf('dropoff'), pickup: legOf('pickup'), ...(r ? { rev: r.rev } : {}), ...(again ? { resign: true } : {}) };
      if (!body.clientId) return toast('Choose a client', true); if (!body.lines.length) return toast('Add at least one piece of equipment', true);
      const btn = $('.foot button', f); btn.disabled = true;
      try { const s = r ? await api('PUT', '/api/rentals/' + r.id, body) : await api('POST', '/api/rentals', body); toast(`Rental ${s.number} saved`); navigate('/rentals/view?id=' + s.id); } catch (x) { toast(x.message, true); btn.disabled = false; }
    });
    draw();
  },
};

/* ----- one rental ----- */
function rnDepositCard(r, b) {
  const p = r.depositPaid; const back = r.depositDone; if (!r.deposit && !p) return '<p class="muted">No deposit on this rental.</p>';
  if (!p) return `<p>${money(r.deposit)} to collect</p>${['approved', 'out'].includes(r.status) ? b('rnDep', 'Record deposit') : '<p class="muted">You can record it once the rental is signed.</p>'}`;
  return `<p><strong>${money(p.amount)}</strong> received ${fmtDate(p.date)}, ${esc(RN.methods[p.method] || p.method)}</p>${back ? `<p>${money(back.returned)} returned ${fmtDate(back.date)}${back.kept ? `. ${money(back.kept)} kept: ${esc(back.reason)}` : ''}</p>` : b('rnDepBack', 'Return deposit')}`;
}
function rnPayNote(r) {
  if (!r.pay) return ''; const signed = ['approved', 'out', 'returned'].includes(r.status); if (r.status === 'cancelled') return '';
  return !signed ? '<p>Full payment before the rental. The invoice is made when the client signs.</p>' : r.pay.due > 0 ? `<p><strong>${money(r.pay.due)}</strong> still owed${r.status === 'approved' ? ' before the equipment goes out' : ''}.${r.pay.invoiceId ? ' Open the invoice to record a payment.' : ''}</p>` : '<p>Paid in full.</p>';
}
// the ... menu: everything besides the next step and Edit, laid out like the quote's
function rnMenu(r, { open, live }) {
  const b = (act, icon, label) => `<button type="button" class="mi" data-act="${act}" data-id="${r.id}">${icon}${label}</button>`;
  const groups = [
    [r.status === 'sent' ? b('rnSend', QM.email, 'Send again') : '', open ? b('rnSign', QM.sign, 'Sign here') : '', planHas('sms') ? b('rnText', QM.text, 'Text client') : ''],
    [`<a class="mi" href="${esc(r.signedCopy || `/api/rentals/${r.id}/pdf`)}" target="_blank" rel="noopener">${QM.pdf}${r.signedCopy ? 'Signed copy (PDF)' : 'PDF'}</a>`, live ? b('rnLink', RN_LINK, 'Copy client link') : '', b('rnCopy', QM.copy, 'Make a copy')],
    [open || r.status === 'approved' ? b('rnCancel', QM.declined, 'Cancel rental') : '', b('rnDel', QM.trash, 'Delete')],
  ];
  return `<details class="menu more-menu">${MORE_SUM}<div class="menu-list">${groups.map((g) => g.join('')).filter(Boolean).join('<hr class="mi-sep">')}</div></details>`;
}
const RN_LINK = QI('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>');
PAGES['/rentals/view'] = {
  title: 'Rental',
  async render(main) {
    await rnLoad(); const r = rnGet(qp('id')); if (!r) { main.innerHTML = '<div class="card"><h1>Rental not found</h1><p><a href="/rentals" data-link>All rentals</a></p></div>'; return; }
    const c = byId(D.clients, r.clientId) || {}; const open = ['draft', 'sent', 'declined'].includes(r.status); const live = !['returned', 'cancelled'].includes(r.status); const s = r.signature; const b = (act, l, cls) => rnBtn(act, r.id, l, cls);
    const acts = open ? (r.status === 'sent' ? '' : b('rnSend', 'Send to client', '')) + b('rnEdit', 'Edit') : (r.status === 'approved' ? b('rnOut', 'Mark out', '') : r.status === 'out' ? b('rnReturn', 'Check in', '') + b('rnExtend', 'Extend') : '') + b('rnEdit', 'Edit');
    const fact = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`; const notes = [['For the client', r.notes], ['Condition going out', r.outNotes], ['Condition coming back', r.returnNotes]].filter((x) => x[1]);
    const items = r.items.map((i) => `<tr><td><strong>${esc(i.desc)}</strong>${i.details ? `<div class="muted" style="white-space:pre-line">${esc(i.details)}</div>` : ''}</td><td class="r">${i.qty}</td><td class="r">${money(i.price)}</td><td class="r">${money(i.qty * i.price)}</td></tr>`).join('');
    const extra = (x) => vt(esc(x.desc) + (r.invoices.some((i) => i.id === x.invoiceId) ? '' : ' <span class="badge">Not invoiced</span>'), money(x.amount));
    main.innerHTML = `<div class="head"><div><h1>Rental ${esc(r.number)}${r.title ? ` · ${esc(r.title)}` : ''}</h1><p style="margin:6px 0 0">${rnBadge(r)} <a href="/clients/view?id=${esc(r.clientId)}" data-link>${esc(c.name || 'Client')}</a></p></div>
<div class="actions rn-acts">${acts}${r.canInvoice && canDo('invoices') && planHas('invoices') ? b('rnInvoice', 'Create invoice') : ''}${rnMenu(r, { open, live })}</div></div>${r.short && live ? `<div class="notice" role="status">Not enough equipment for these dates. ${esc(r.short)}</div>` : ''}
<div class="rn-form"><div><div class="card"><h2>Dates</h2><dl class="rn-dl">${fact('Starts', fmtDate(r.startDate))}${fact('Due back', fmtDate(r.dueDate))}${fact('Drop-off', rnLeg(r.dropoff, 'Client collects'))}${fact('Pickup', rnLeg(r.pickup, 'Client returns'))}${r.address ? fact('Used at', esc(r.address)) : ''}${r.outAt ? fact('Went out', fmtDate(r.outAt)) : ''}${r.returnedAt ? fact('Came back', fmtDate(r.returnedAt)) : ''}</dl>${live ? b('rnSched', 'Set drop-off and pickup') : ''}</div>
<div class="card"><h2>Equipment and charges</h2><table class="vitems"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead><tbody>${items}</tbody></table>
<div class="vtotals">${vt('Subtotal', money(r.subtotal))}${r.discount ? vt('Discount', '-' + money(r.discount)) : ''}${vt(`Tax (${r.taxRate}%)`, money(r.tax))}${vt('<strong>Total</strong>', `<strong>${money(r.total)}</strong>`)}</div>
${r.extras.length ? `<h3>Charges added later</h3>${r.extras.map(extra).join('')}<p class="muted">Before tax. They go on the next invoice.</p>` : ''}</div>
${notes.length ? `<div class="card"><h2>Notes</h2>${notes.map(([h, t]) => `<h3>${h}</h3><p class="vtext">${esc(t)}</p>`).join('')}</div>` : ''}
<div class="card"><h2>Rental agreement</h2>${s ? `<p>Signed by ${esc(s.name)} on ${fmtDate(s.signedAt.slice(0, 10))}${s.via === 'online' ? ', online' : s.collectedBy ? `, with ${esc(s.collectedBy)}` : ''}</p><img class="sig-img" src="${esc(s.file)}" alt="Signature of ${esc(s.name)}">` : '<p class="muted">Not signed yet.</p>'}<details><summary>Read the agreement</summary><p class="vtext">${esc((s && s.agreement) || rnAgreement(r))}</p></details></div></div>
<div><div class="card"><h2>Security deposit</h2>${rnDepositCard(r, b)}</div>
<div class="card"><h2>Invoices</h2>${rnPayNote(r)}${r.takes ? `<p>Accepts ${esc(r.takes)}</p>` : ''}${r.invoices.map((i) => `<p><a href="/invoices/view?id=${i.id}" data-link>${esc(i.number)}</a> · ${money(i.total)} · ${esc(i.status)}</p>`).join('') || (r.pay && open ? '' : '<p class="muted">None yet. Create one once the rental is signed; the client can pay it online.</p>')}</div>
<div class="card"><h2>History</h2><ul class="rn-log">${r.log.map((x) => `<li>${esc(x.text)}<div class="muted">${fmtDate(ymd(new Date(x.at)))}${x.by ? ` · ${esc(x.by)}` : ''}</div></li>`).join('')}</ul></div></div></div>`;
  },
};
const rnAgreement = (r) => { const c = byId(D.clients, r.clientId) || {}; const who = { company: company.name || 'the company', client: c.company ? `${c.name} (${c.company})` : c.name || 'the client' }; return r.agreement.replace(/\{(company|client)\}/g, (_, k) => who[k]); };
A.rnEdit = (d) => {
  const r = rnGet(d.id); if (!['out', 'returned'].includes(r.status)) return navigate('/rentals/edit?id=' + r.id);
  const area = (k, l) => `<label>${l}<textarea name="${k}" rows="3" maxlength="3000">${esc(r[k] || '')}</textarea></label>`;
  rnForm(`Edit rental ${esc(r.number)}`, `<label>Title (optional)<input name="title" maxlength="120" value="${esc(r.title || '')}"></label>${r.lines.map((l) => `<label>Unit or serial no. for ${esc(l.name)}<input name="u-${l.id}" maxlength="80" value="${esc(l.unitNo || '')}"></label>`).join('')}${area('outNotes', 'Condition going out')}${r.status === 'returned' ? area('returnNotes', 'Condition coming back') : ''}<p class="muted">The equipment has gone out on a signed agreement, so the dates and prices can’t change here.${r.status === 'out' ? ' Use Extend to keep it longer, or add charges when you check it in.' : ''}</p>`, 'Save',
    async (b) => { await rnMove(r.id, 'details', { ...b, units: Object.fromEntries(r.lines.map((l) => [l.id, b['u-' + l.id]])) }); rnSaved('Rental saved'); });
};
A.rnSend = (d) => {
  const r = rnGet(d.id); const c = byId(D.clients, r.clientId) || {};
  rnForm(`Send rental ${esc(r.number)}`, `<p>${esc(c.name || 'The client')} gets a link to see the dates and charges, read the agreement and sign it. Signing reserves the equipment.</p><label>Email<input type="email" name="to" required value="${esc(c.email || '')}"></label>`, 'Send',
    async (b) => { await api('POST', `/api/rentals/${r.id}/send`, b); rnSaved(`Sent to ${b.to}`); });
};
A.rnText = async (d) => {
  const r = rnGet(d.id); const c = byId(D.clients, r.clientId) || {}; if (!phoneTexts() && !c.smsConsent) return toast(notAgreed, true);
  let p; try { p = await api('GET', `/api/rentals/${r.id}/text`); } catch (e) { return toast(e.message, true); }
  textPage({ title: `Text rental ${r.number}`, c, start: p.text, send: async (text, phones) => (await api('POST', `/api/rentals/${r.id}/text`, { text, phones })).results });
};
A.rnLink = async (d) => { const url = rnGet(d.id).link; try { await navigator.clipboard.writeText(url); toast('Link copied. The client can open it to review and sign.'); } catch (e) { prompt('Copy this link for the client:', url); } };
A.rnSign = (d) => {
  const r = rnGet(d.id); const c = byId(D.clients, r.clientId) || {}; const what = r.lines.map((l) => `${l.qty} × ${l.name}`).join(', ');
  sigModal({ title: 'Sign the rental agreement', name: c.name || '',
    head: `<strong>Rental ${esc(r.number)} · ${money(r.total)}</strong><div class="muted">${fmtDate(r.startDate)} to ${fmtDate(r.dueDate)}. ${esc(what)}${r.deposit ? `. Security deposit ${money(r.deposit)}` : ''}</div><div class="rn-agree" tabindex="0" role="region" aria-label="Rental agreement">${esc(rnAgreement(r))}</div><label class="rn-chk"><input type="checkbox" name="agree" required> I have read and agree to the rental agreement, and I agree to sign electronically.</label>`,
    save: (b) => api('POST', `/api/rentals/${r.id}/signature`, { name: b.name, dataUrl: b.dataUrl, agree: b.agree === 'on' }) });
};
A.rnSched = (d) => {
  const r = rnGet(d.id); const x = (k, l) => `<div class="grid g2 rn-g"><label>${l} date<input type="date" name="${k}Date" value="${r[k] ? r[k].date : ''}"></label><label>${l} time<input type="time" name="${k}Time" value="${r[k] ? r[k].time : ''}"></label></div>`;
  rnForm('Drop-off and pickup', `${x('dropoff', 'Drop-off')}${x('pickup', 'Pickup')}<p class="muted">Both are optional. Once the rental is signed they show on the calendar, where you can move them and choose who goes. Fees don’t change here.</p>`, 'Save', async (b) => {
    const leg = (k) => (b[k + 'Date'] ? { date: b[k + 'Date'], time: b[k + 'Time'] } : null); await api('PUT', `/api/rentals/${r.id}/schedule`, { dropoff: leg('dropoff'), pickup: leg('pickup') }); rnSaved('Dates saved'); });
};
A.rnOut = (d) => {
  const r = rnGet(d.id);
  rnForm(`Rental ${esc(r.number)} is going out`, `${r.deposit > 0 && !r.depositPaid ? `<div class="notice">The ${money(r.deposit)} security deposit isn’t recorded yet.</div>` : ''}${rnOwed(r) > 0 ? `<div class="notice">${money(rnOwed(r))} is still owed. This rental is paid in full before the equipment goes out.</div><label class="rn-chk"><input type="checkbox" name="unpaid" required> Let it go out before it’s paid</label>` : ''}<label>Date<input type="date" name="date" required max="${RN.today}" value="${RN.today}"></label><label>Condition<textarea name="notes" rows="4" maxlength="3000" placeholder="Existing scratches, fuel level, hour meter, attachments included"></textarea></label>`, 'Mark out',
    async (b) => { await rnMove(r.id, 'out', { ...b, unpaid: b.unpaid === 'on' }); rnSaved('Equipment is out'); });
};
// what keeping it longer costs: the rates for the whole time, less the rates for the time already agreed; a price of your own goes by the day
A.rnExtend = (d) => {
  const r = rnGet(d.id); const n0 = RR.daysBetween(r.startDate, r.dueDate); const first = RR.addDays(r.dueDate, 1);
  const cost = (due) => { const n1 = RR.daysBetween(r.startDate, due); return RR.round2(r.lines.reduce((t, l) => { const g = !l.custom && RN.equipment.find((x) => x.id === l.equipmentId); const was = g && RR.bestRate(n0, g); return t + l.qty * (was ? Math.max(0, RR.bestRate(n1, g).price - was.price) : (l.daily || 0) * (n1 - n0)); }, 0)); };
  const f = rnForm('Extend this rental', `<label>New return date<input type="date" name="dueDate" required min="${first}" value="${first}"></label><label>Extra charge, before tax<input type="number" name="amount" min="0" step="0.01" value="${cost(first)}"></label><p class="muted">The charge comes from your rates, and you can change it. It’s added to the next invoice. Keep the client’s message agreeing to it.</p>`, 'Extend',
    async (b) => { await rnMove(r.id, 'extend', b); rnSaved('Rental extended'); });
  f.dueDate.addEventListener('change', () => { if (f.dueDate.value > r.dueDate) f.amount.value = cost(f.dueDate.value); });
};
A.rnReturn = (d) => {
  const r = rnGet(d.id); const daily = r.lines.reduce((t, l) => t + l.qty * (l.daily || 0), 0);
  const row = (k, l) => `<div class="grid g2 rn-g"><label>Charge for<input name="d${k}" maxlength="200" value="${esc(l)}"></label><label>Amount<input name="a${k}" type="number" min="0" step="0.01"></label></div>`;
  const f = rnForm(`Rental ${esc(r.number)} is back`, `<label>Date it came back<input type="date" name="date" required max="${RN.today}" value="${RN.today}"></label><label>Condition<textarea name="notes" rows="3" maxlength="3000" placeholder="Damage, cleaning, fuel level, hour meter"></textarea></label><h3>Extra charges</h3>${row(0, 'Late return')}${row(1, 'Cleaning or fuel')}${row(2, 'Damage')}<p class="muted">Before tax. Leave an amount empty if there’s nothing to charge. They go on the next invoice.</p>`, 'Check in',
    async (b) => { await rnMove(r.id, 'returned', { date: b.date, notes: b.notes, extras: [0, 1, 2].map((k) => ({ desc: b['d' + k], amount: b['a' + k] })) }); rnSaved('Equipment is back'); }, true);
  const calc = () => { const n = f.date.value ? Math.max(0, RR.daysBetween(r.dueDate, f.date.value)) : 0; f.d0.value = n ? `Late return, ${n} day${n === 1 ? '' : 's'}` : 'Late return'; f.a0.value = n ? RR.round2(n * daily) : ''; };
  f.date.addEventListener('change', calc); calc();
};
A.rnDep = (d) => {
  const r = rnGet(d.id);
  rnForm('Record the security deposit', `<div class="grid g3 rn-g"><label>Amount<input type="number" name="amount" min="0.01" step="0.01" required value="${r.deposit || ''}"></label><label>How it was paid<select name="method">${Object.entries(RN.methods).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label><label>Date<input type="date" name="date" max="${RN.today}" value="${RN.today}"></label></div><p class="muted">This only keeps a record. It isn’t counted as income.</p>`, 'Save',
    async (b) => { await rnMove(r.id, 'depositPaid', b); rnSaved('Deposit recorded'); });
};
A.rnDepBack = (d) => {
  const r = rnGet(d.id);
  rnForm('Return the security deposit', `<p>${money(r.depositPaid.amount)} was received. Send the money back yourself, then record it here.</p><label>Amount you’re keeping<input type="number" name="kept" min="0" max="${r.depositPaid.amount}" step="0.01" placeholder="0.00"></label><label>Why (if you’re keeping any)<input name="reason" maxlength="500"></label><p class="muted">If you keep some for damage or late days, put that charge on an invoice too and record the kept amount as its payment, so it shows in your income.</p>`, 'Save',
    async (b) => { await rnMove(r.id, 'depositBack', b); rnSaved('Deposit recorded as returned'); });
};
A.rnInvoice = async (d) => { try { const x = await api('POST', `/api/rentals/${d.id}/invoice`, {}); toast(`Invoice ${x.number} created${x.draft ? ' as a draft' : ''}`); navigate('/invoices/view?id=' + x.invoiceId); } catch (e) { toast(e.message, true); } };
A.rnCopy = async (d) => { try { const x = await api('POST', `/api/rentals/${d.id}/copy`, {}); toast(`Copied to ${x.number}`); navigate('/rentals/edit?id=' + x.id); } catch (e) { toast(e.message, true); } };
A.rnCancel = (d) => { const paid = rnGet(d.id).invoices.some((i) => i.paid > 0); if (confirm(`Cancel this rental? The equipment becomes free for these dates.${paid ? ' The client has already paid something. Cancelling doesn’t refund it; you can do that on the Payments page.' : ''}`)) rnGo('Rental cancelled', () => rnMove(d.id, 'cancel')); };
A.rnDel = (d) => {
  const r = rnGet(d.id); if (rnHeld(r)) return toast(`You’re still holding a ${money(r.depositPaid.amount)} security deposit. Record it as returned first.`, true);
  const paid = r.invoices.filter((i) => i.hasPay); const open = r.invoices.filter((i) => !i.hasPay); const nos = (l) => l.map((i) => esc(i.number)).join(', ');
  rnForm(`Delete rental ${esc(r.number)}?`, `<p>This can’t be undone.${r.signature ? ' The signed agreement and its PDF are deleted too, so download the signed copy first if you may need it.' : ''}</p>${r.status === 'out' ? '<div class="notice">This equipment is marked as out. Deleting the rental makes it show as available.</div>' : r.status === 'approved' ? '<p>The equipment becomes free for these dates.</p>' : ''}
${paid.length ? `<p>Invoice ${nos(paid)} has payments on it, so it stays in Invoices. Deleting the rental doesn’t refund anything.</p>` : ''}${open.length ? (canDo('invoices') ? `<label class="rn-chk"><input type="checkbox" name="invoices"> Also delete unpaid invoice ${nos(open)}</label><p class="muted">If you leave it, it stays in Invoices as a draft.</p>` : `<p>Unpaid invoice ${nos(open)} stays in Invoices as a draft.</p>`) : ''}`, 'Delete rental',
    async (b) => { await api('DELETE', `/api/rentals/${r.id}${b.invoices ? '?invoices=1' : ''}`); closeModal(); toast('Rental deleted'); navigate('/rentals'); });
};
