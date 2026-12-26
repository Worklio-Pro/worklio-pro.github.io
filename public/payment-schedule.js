/* ===== Payment schedules: a big quote or job billed in stages (lib/payment-schedule.js). The card on quotes and jobs, the box that
   edits the stages, and Create invoice for the stage that's done. The last stage is always whatever is left, so it can't fail to add up. ===== */
const psOn = () => planHas('paymentSchedule');
// the same sums as the server: each stage's amount of a total
const psAmounts = (stages, total) => { let left = round2(total || 0); return stages.map((s, i) => { const a = i === stages.length - 1 ? left : Math.min(left, round2(s.type === 'percent' ? (total || 0) * (Number(s.value) || 0) / 100 : Number(s.value) || 0)); left = round2(left - a); return a; }); };
const psOpen = (j) => (j.stagePlan || []).filter((s) => !s.invoiceId && s.amount > 0);
const psRow = (n, name, sub, amount, right = '', cls = '') => `<div class="ps-row ${cls}"><span class="ps-n">${n}</span><span class="ps-t"><strong>${esc(name)}</strong>${sub ? `<small class="muted">${sub}</small>` : ''}</span><span class="ps-a">${money(amount)}</span>${right ? `<span class="ps-r">${right}</span>` : ''}</div>`;
const psShare = (s) => (s.type === 'percent' ? `${s.value}% of the total` : s.type === 'rest' ? 'Whatever is left' : '');
const psShell = (phone, btn, body) => (phone ? `<section class="md-block ps-card"><div class="md-lh"><h2 class="md-sh" style="margin:0">Payment schedule</h2>${btn}</div>${body}</section>` : `<div class="qcard ps-card"><div class="qcard-h"><h2>Payment schedule</h2>${btn}</div>${body}</div>`);
const psBtn = (kind, d, label) => `<button type="button" class="link-btn" data-act="psEdit" data-kind="${kind}" data-id="${d.id}">${label}</button>`;
const psFees = (d) => round2((d.items || []).filter((x) => x.lateFee).reduce((t, x) => t + x.qty * x.price, 0)); // an invoice's late fees go on its last stage
const psTotal = (kind, d) => (kind === 'job' ? jobDoc(d).total : d.total) || 0;
const PS_WHY = '<p class="muted ps-p">For a big job: bill part at the start, part along the way and the rest at the end.</p>';

function psQuoteCard(d, phone) {
  const L = d.stages || []; const total = d.total || 0;
  if (!L.length) return psOn() && total > 0 && d.status !== 'declined' && !quoteJob(d) ? psShell(phone, psBtn('quote', d, 'Split into stages'), PS_WHY) : '';
  const a = psAmounts(L, total); const pick = qHasOpts(d) && !d.chosenOption; const job = quoteJob(d);
  return psShell(phone, psOn() && !job ? psBtn('quote', d, 'Edit') : '', L.map((s, i) => psRow(i + 1, s.name, psShare(s), a[i])).join('')
    + `<p class="muted ps-p">${job ? `This is what the client saw on the quote. Invoice the stages from <a href="/jobs/edit?id=${job.id}" data-link>job ${esc(job.number)}</a>.` : pick ? `Amounts are for “${esc(qShown(d).name)}”. They follow the option the client picks.` : `The client sees this on the quote.${d.depositFee > 0 ? ' The deposit comes off the first stage.' : ''}`}</p>`);
}

// an invoice paid in stages (invoice.payPlan): what the client has paid fills them in order
const psCan = (i) => psOn() && canDo('invoices') && i.status !== 'paid' && (i.total || 0) > 0 && !(i.stageIds || []).length; // an invoice that is itself a stage of its job isn't split again
const psWhen = (s) => (s.state === 'paid' ? 'Paid' : `<span class="${s.state === 'late' ? 'ps-late' : ''}">${s.state === 'late' ? 'Past due' : 'Due'} ${fmtDate(s.dueDate)}</span>${s.paid > 0 ? ` · ${money(s.paid)} of it paid` : ''}`);
function psInvBody(i) {
  const L = i.payStages || []; const next = L.find((s) => s.state !== 'paid');
  return L.map((s, k) => psRow(s.state === 'paid' ? '✓' : k + 1, s.name, psWhen(s), s.amount, s === next && canDo('invoices') ? `<button type="button" class="btn sm" data-act="collectPayment" data-id="${i.id}">Record payment</button>` : '', s.state === 'paid' ? 'done' : '')).join('');
}
const PS_SPLIT = '<p class="muted ps-p">Let the client pay this invoice in parts, each with its own due date. It stays one invoice, and payments already recorded count.</p>';
function psInvoiceCard(d, phone) {
  if ((d.payStages || []).length) return psShell(phone, psCan(d) ? psBtn('invoice', d, 'Edit') : '', psInvBody(d) + (d.status === 'paid' ? '' : '<p class="muted ps-p">The client sees this on the invoice and is asked for the stage that’s due.</p>'));
  return psCan(d) ? psShell(phone, psBtn('invoice', d, 'Split into stages'), PS_SPLIT) : '';
}
// on a job that's already invoiced: the stages of its invoice
function psBilledCard(invs, phone) {
  const link = (i) => `<a href="/invoices/view?id=${i.id}" data-link>${esc(i.number)}</a>`; const plan = invs.filter((i) => (i.payStages || []).length); const open = invs.filter(psCan);
  if (plan.length) return psShell(phone, plan.length === 1 && psCan(plan[0]) ? psBtn('invoice', plan[0], 'Edit') : '', plan.map((i) => `<p class="muted ps-p">Invoice ${link(i)}, paid in stages</p>${psInvBody(i)}`).join(''));
  if (open.length === 1) return psShell(phone, psBtn('invoice', open[0], 'Split into stages'), `<p class="muted ps-p">This job is on invoice ${link(open[0])}, with ${money(invBalance(open[0]))} still to pay. Split it into parts with their own due dates. It stays one invoice, and payments already recorded count.</p>`);
  return open.length ? psShell(phone, '', `<p class="muted ps-p">This job has ${open.length} unpaid invoices. Open the one to split into stages: ${open.map(link).join(', ')}.</p>`) : ''; // all paid: nothing to split
}

function psJobCard(j, phone) {
  if (!canDo('jobs.prices') || !planHas('invoices')) return ''; const L = j.stagePlan || []; const edit = psOn() && canDo('jobs.edit') && !jobLocked(j);
  if (!L.length) {
    const invs = jobInvoices(j); if (invs.length) return psBilledCard(invs, phone);
    if (!psOn() || !canDo('jobs.edit') || j.seriesId || j.membershipId || j.status === 'cancelled') return ''; // a repeating job's visits and a service plan's are billed on their own
    const why = jobLocked(j) ? 'This job is completed. Create its invoice, then split that into stages with a due date for each.' : !(psTotal('job', j) > 0) ? 'Add line items with prices first. Then you can split the total into stages.' : '';
    return psShell(phone, why ? '' : psBtn('job', j, 'Split into stages'), why ? `<p class="muted ps-p">${why}</p>` : PS_WHY);
  }
  const open = L.filter((s) => !s.invoiceId); const next = psOpen(j)[0]; const extra = coAdded(j) || 0;
  return psShell(phone, edit ? psBtn('job', j, 'Edit') : '', L.map((s, i) => {
    if (s.invoiceId) return psRow('✓', s.name, `<a href="/invoices/view?id=${s.invoiceId}" data-link>Invoice ${esc(s.invoice)}</a> · ${esc(I_STATUS[s.status] || s.status)}`, s.amount, '', 'done');
    return psRow(i + 1, s.name, s.amount > 0 ? psShare(s) + (s === open[open.length - 1] && extra ? ` · with ${money(extra)} of change orders` : '') : 'Nothing left to invoice', s.amount,
      canDo('jobs.edit') && s.amount > 0 ? `<button type="button" class="btn sm need-invoices${s === next ? '' : ' alt'}" data-act="psInvoice" data-id="${j.id}" data-stage="${esc(s.id)}">Create invoice</button>` : '');
  }).join('') + `<p class="muted ps-p">${open.length ? 'When a stage is finished, create its invoice. It opens as a draft to check and send.' : 'Every stage is invoiced.'}</p>`);
}

const PS_PRESETS = [['30 / 40 / 30', [['To start', 30], ['Halfway', 40], ['When it’s finished']]], ['50 / 50', [['To start', 50], ['When it’s finished']]], ['Thirds', [['To start', 33.33], ['Halfway', 33.33], ['When it’s finished']]]];
A.psEdit = (x) => {
  const d = byId(D[x.kind + 's'], x.id); if (!d) return;
  if (x.kind === 'quote' && d.signedAt && d.depositPaidAt) return signatureDialog(() => psEditor(x.kind, d, true)); // as with any other change to a signed quote
  return psEditor(x.kind, d);
};
// stages for an invoice: due dates a month apart, starting with what's already been paid
function psPayPreset(d, parts) {
  const paid = round2((d.total || 0) - invBalance(d)); const left = invBalance(d); const last = (d.payments || []).map((p) => p.date).sort().pop() || (d.depositAppliedAt || '').slice(0, 10) || ymd(new Date());
  const first = d.dueDate && d.dueDate > ymd(new Date()) ? d.dueDate : ymd(new Date()); const on = (k) => { const x = parseD(first); const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + k); x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return ymd(x); };
  const rows = paid > 0 ? [{ name: 'Already paid', type: 'flat', value: paid, dueDate: last }] : [];
  for (let k = 0; k < parts; k++) rows.push({ name: k === parts - 1 ? 'Final payment' : `Payment ${rows.length + 1}`, type: k === parts - 1 ? 'rest' : 'flat', value: k === parts - 1 ? 0 : round2(left / parts), dueDate: on(k) });
  return rows;
}
function psEditor(kind, d, unsign) {
  const pay = kind === 'invoice'; const saved = pay ? d.payPlan : d.stages; const total0 = psTotal(kind, d); const fees = pay ? psFees(d) : 0;
  const total = round2(total0 - fees); const had = (saved || []).length > 0; const paidIn = pay ? round2(total0 - invBalance(d)) : 0; const billed = new Map((d.stagePlan || []).filter((s) => s.invoiceId).map((s) => [s.id, s]));
  const preset = (p) => p[1].map(([name, value]) => ({ name, type: value ? 'percent' : 'rest', value: value || 0 }));
  const presets = pay ? [2, 3, 4].map((n) => [`${n} payments`, () => psPayPreset(d, n)]) : PS_PRESETS.map((p) => [p[0], () => preset(p)]);
  let rows = had ? saved.map((s) => ({ ...s })) : presets[0][1]();
  const mb = modal('Payment schedule', `<form class="ps-form"><p class="muted" style="margin-top:0">${pay ? `Invoice ${esc(d.number)} stays one invoice, paid in parts.` : kind === 'quote' ? 'The client sees these stages on the quote.' : 'Each stage gets its own invoice when it’s finished.'} The total is ${money(total0)}${paidIn > 0 ? `, with ${money(paidIn)} already paid` : ''}.${kind === 'job' && coAdded(d) ? ` Approved change orders (${money(coAdded(d))}) go on the last invoice.` : ''}</p>
${billed.size ? '' : `<div class="ps-pre">${presets.map((p, i) => `<button type="button" class="btn alt sm" data-p="${i}">${p[0]}</button>`).join('')}</div>`}<div class="ps-list"></div>
<button type="button" class="link-btn ps-new">+ Add a stage</button><p class="ps-bad" role="alert" hidden></p>
<div class="foot">${had ? '<button type="button" class="btn alt ps-off" style="margin-right:auto">Remove schedule</button>' : ''}<button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`, true);
  const list = $('.ps-list', mb); const bad = $('.ps-bad', mb);
  const sums = () => {
    const a = psAmounts(rows, total); $$('.ps-ed', list).forEach((el, i) => { const b = billed.get(rows[i].id); $('.ps-ea', el).textContent = money(b ? b.amount : a[i] + (i === rows.length - 1 ? fees : 0)); });
    const over = rows.slice(0, -1).reduce((t, s) => t + (s.type === 'percent' ? total * (Number(s.value) || 0) / 100 : Number(s.value) || 0), 0) >= total;
    bad.hidden = !over; bad.textContent = over ? 'The stages add up to the whole total or more, so nothing is left for the last one.' : '';
  };
  const draw = () => {
    list.innerHTML = rows.map((s, i) => { const last = i === rows.length - 1; const b = billed.get(s.id); const n = i + 1;
      return `<div class="ps-ed${pay ? ' ps-pay' : ''}" data-i="${i}"><input class="ps-name" maxlength="60" value="${esc(s.name || '')}" placeholder="${last ? 'Final payment' : 'e.g. Rough-in done'}" aria-label="Stage ${n} name">
${last ? '<span class="ps-rest muted">The rest</span>' : `<span class="ps-val"><input class="ps-v" type="number" step="any" min="0" inputmode="decimal" value="${s.value || ''}" aria-label="Stage ${n} amount" ${b ? 'disabled' : ''}><select class="ps-ty" aria-label="Stage ${n}: percent or dollars" ${b ? 'disabled' : ''}><option value="percent">%</option><option value="flat" ${s.type === 'flat' ? 'selected' : ''}>$</option></select></span>`}
${pay ? `<input class="ps-d" type="date" value="${esc(s.dueDate || '')}" required aria-label="Stage ${n} due date">` : ''}<span class="ps-ea"></span>${b ? '<span class="ps-x" title="Already invoiced">✓</span>' : rows.length > 2 ? `<button type="button" class="ps-x" aria-label="Remove stage ${n}">×</button>` : '<span class="ps-x"></span>'}</div>`; }).join('');
    $('.ps-new', mb).hidden = rows.length >= 12; sums();
  };
  list.addEventListener('input', (e) => { const r = rows[e.target.closest('.ps-ed').dataset.i]; if (e.target.matches('.ps-name')) r.name = e.target.value; if (e.target.matches('.ps-v')) r.value = Number(e.target.value) || 0; if (e.target.matches('.ps-ty')) r.type = e.target.value; if (e.target.matches('.ps-d')) r.dueDate = e.target.value; sums(); });
  list.addEventListener('click', (e) => { if (!e.target.matches('button.ps-x')) return; rows.splice(Number(e.target.closest('.ps-ed').dataset.i), 1); Object.assign(rows[rows.length - 1], { type: 'rest', value: 0 }); draw(); });
  $('.ps-new', mb).addEventListener('click', () => { rows.splice(rows.length - 1, 0, { name: '', type: pay ? 'flat' : 'percent', value: 0, ...(pay ? { dueDate: (rows[rows.length - 2] || {}).dueDate || '' } : {}) }); draw(); $$('.ps-name', list)[rows.length - 2].focus(); });
  $$('.ps-pre button', mb).forEach((b) => b.addEventListener('click', () => { rows = presets[b.dataset.p][1](); draw(); }));
  const put = async (stages, msg) => { const btns = $$('.foot button', mb); btns.forEach((b) => { b.disabled = true; });
    try { await api('PUT', `/api/${kind}s/${d.id}`, { [pay ? 'payPlan' : 'stages']: stages, ...(unsign ? { removeSignature: true } : {}) }); closeModal(); toast(msg); await refresh(); } catch (e) { btns.forEach((b) => { b.disabled = false; }); toast(e.message, true); } };
  $('form', mb).addEventListener('submit', (e) => { e.preventDefault(); put(rows.map(({ id, name, type, value, dueDate }) => ({ id, name, type, value, ...(pay ? { dueDate } : {}) })), 'Payment schedule saved'); });
  if (had) $('.ps-off', mb).addEventListener('click', () => { if (confirm(pay ? 'Remove the payment schedule? The invoice and its payments stay, and the whole balance is due on the date of the next stage.' : billed.size ? 'Remove the payment schedule? The invoices already made stay, and the rest of the job can be invoiced in one go.' : 'Remove the payment schedule?')) put([], 'Payment schedule removed'); });
  draw();
}

let psBusy = false; // a double tap doesn't bill two stages
A.psInvoice = async (d) => {
  if (psBusy) return; psBusy = true;
  try { const inv = await api('POST', `/api/jobs/${d.id}/create-invoice`, { stage: d.stage }); closeModal(); toast(inv.status === 'paid' ? 'Invoice created, paid in full by the deposit' : 'Draft invoice created'); await navigate('/invoices/view?id=' + inv.id); }
  catch (e) { toast(e.message, true); } finally { psBusy = false; }
};
// Create invoice anywhere else on a job with a schedule: which stage is it for?
function psPick(j) {
  const L = psOpen(j); if (!L.length) return false; const sum = round2(L.reduce((t, s) => t + s.amount, 0));
  const row = (stage, name, amount) => `<button type="button" class="ps-pick" data-act="psInvoice" data-id="${j.id}" data-stage="${esc(stage)}"><span>${esc(name)}</span><strong>${money(amount)}</strong></button>`;
  modal('Which stage is done?', `<p class="muted" style="margin-top:0">The invoice opens as a draft to check and send.</p>${L.map((s) => row(s.id, s.name, s.amount)).join('')}${L.length > 1 ? row('rest', jobInvoices(j).length ? 'Everything left' : 'The whole job at once', sum) : ''}`);
  return true;
}
