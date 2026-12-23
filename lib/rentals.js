// Equipment rentals (/rentals): a quote for renting equipment out, with its dates and a rental agreement the client signs online or on this device.
// Private for now: the "rentals" feature is in no plan. Alpha switches it on per account (t.rentals, lib/tenancy.js), and other accounts never see it.
// Stored per account: db.rentalEquipment [{ id, name, details, day, week, month, deposit, value, qty, archived }]; db.rentalSettings; db.rentals:
//   { id, number, token, rev, status, clientId, title, address, startDate, length, unit, dueDate, dropoff, pickup: { date, time, taskId } or null,
//     lines: [{ id, equipmentId, name, details, unitNo, qty, price, custom }], fees, deposit, agreement, signature, extras, invoiceId, log }
// draft → sent → approved (signed: the equipment is held for them) → out → returned. Also declined and cancelled.
// The money is collected on normal invoices (Create invoice). payFirst: the whole rental is paid before the equipment goes out, so signing makes the invoice and Mark out waits for it. The security deposit isn't income, so it's only recorded here, never on an invoice.
const fs = require('fs');
const path = require('path');
const { createPdf } = require('./pdf');
const RATES = require('../public/rental-rates');

const { round2, isDate, addDays, daysBetween, daysOf, bestRate } = RATES;
const HOLDS = ['approved', 'out']; const EDITABLE = ['draft', 'sent', 'declined'];
const METHODS = { cash: 'Cash', check: 'Check', card: 'Credit/debit card', bank: 'Bank payment', zelle: 'Zelle', cashapp: 'Cash App', paypal: 'PayPal', venmo: 'Venmo', other: 'Other' };

const AGREEMENT = `This rental agreement is between {company} ("Owner") and {client} ("Renter") for the equipment, dates and charges listed on this rental.

1. RENTAL PERIOD. The rental begins on the start date and ends on the return date shown. The equipment must be back with Owner, or ready for pickup if Owner is collecting it, by the end of the return date. Renter must ask before keeping it longer. An extension needs Owner's written approval (an email or text counts), and this agreement continues to apply.

2. LATE RETURN. If the equipment is not returned on time and no extension was approved, Renter owes the daily rental rate for each extra day or part of a day until it is returned.

3. PAYMENT. Renter agrees to pay the rental charges, delivery and pickup fees, taxes and any other charges under this agreement when due. If this rental says full payment is due first, Owner may hold the equipment until the rental is paid in full.

4. SECURITY DEPOSIT. Any security deposit shown is refundable. Owner may take unpaid charges, late charges, cleaning, refueling, and loss or damage out of it. Renter owes any amount beyond the deposit. Owner will return what is left after the equipment is returned and inspected.

5. DELIVERY AND PICKUP. If a drop-off or pickup is scheduled, Renter will provide safe, clear access and have the equipment ready on time. If none is scheduled, Renter will collect and return the equipment at Owner's location. Renter is responsible for the equipment from the time it is delivered or collected until Owner has it back.

6. CONDITION. Renter will inspect the equipment on receipt and tell Owner about any problem before using it. Otherwise Renter accepts it as being in good working order.

7. USE. Renter will use the equipment only for its intended purpose, at the location given, following the manufacturer's instructions, safety rules and the law. Only trained, competent adults may operate it. Renter may not alter it, lend or sublease it, or move it to another location without Owner's approval. Before digging, Renter is responsible for having underground utilities located.

8. CARE. Renter will keep the equipment secure, clean and properly fueled and lubricated, and will return it in the same condition, apart from normal wear. Cleaning and refueling may be charged.

9. BREAKDOWN. If the equipment stops working properly, Renter will stop using it and tell Owner right away. Renter may not make repairs without approval. If the problem was not caused by Renter, Owner will repair or replace the equipment, or stop charging rent from the time it was reported.

10. LOSS AND DAMAGE. Renter is responsible for loss, theft and damage during the rental, apart from normal wear, up to the cost of repair or the replacement value. Renter will report any theft or accident to Owner right away and provide a police report for a theft.

11. DAMAGE WAIVER. If this rental includes a damage waiver charge, Owner will not charge Renter for accidental damage during normal use. The waiver is not insurance. It does not cover theft, loss, misuse, overloading, neglect, tires, glass, or a breach of this agreement.

12. INSURANCE AND RESPONSIBILITY. Renter is responsible for having insurance suited to this use. To the extent the law allows, Renter accepts the risks of using the equipment and will cover claims against Owner arising from Renter's possession or use of it, except those caused by Owner's negligence.

13. DEFAULT. Renter is in default if Renter does not pay on time, does not return the equipment, gives false information, or breaks any other term. On default Owner may end the rental, require immediate return of the equipment, recover it by lawful means, and collect the amounts owed together with reasonable costs of collection and recovery as the law allows.

14. CANCELLATION. Renter may cancel before the start date by telling Owner. Delivery costs already incurred may be charged.

15. OWNERSHIP. The equipment always belongs to Owner. This is a rental, not a sale, and gives Renter no right to buy or pledge the equipment.

16. GENERAL. The laws of the state where Owner does business apply. If part of this agreement cannot be enforced, the rest still applies. This is the whole agreement, and changes must be in writing. Electronic signatures are as valid as handwritten ones.`;

module.exports = ({ db, save, uid, token, tenancy, uploadDir, findClient, computeTotals, nextNumber, money, niceDate, fmtUsPhone, today, currentUser, can, renderEmail, notify, sendEmail, pushTo, usersWhoCan, baseUrl, removeSignatureFile, esc, shell, itemsTable, quoteSignBox, invoiceCredits, askForReview, onlineMethods, offlineMethods, settleInvoice, shortLink }) => {
  const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });
  const all = () => (db.rentals = db.rentals || []);
  const gear = () => (db.rentalEquipment = db.rentalEquipment || []);
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  const amt = (v, max = 1e7) => { const n = Number(String(v ?? '').replace(/[$,\s]/g, '')); return Number.isFinite(n) ? round2(Math.min(max, Math.max(0, n))) : 0; };
  const has = (b, k) => Object.prototype.hasOwnProperty.call(b, k);
  const time = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : '');
  const find = (id) => { const r = all().find((x) => x.id === id); if (!r) throw fail('Rental not found', 404); pull(r); return r; };
  const settings = () => ({ agreement: AGREEMENT, waiverPct: 0, dropoffFee: 0, pickupFee: 0, payFirst: false, ...(db.rentalSettings || {}) });
  const log = (r, text, u) => { r.log = [{ at: new Date().toISOString(), text, by: (u && u.name) || '' }, ...(r.log || [])].slice(0, 200); };
  const by = (u) => (u ? u.name : '');

  // ---------- the types of payment a rental takes ----------
  // r.payTypes { allowCard: true, … }: the online ones are the invoice's own switches (allowCard 'off'), passed on when the invoice is made.
  // One that isn't there keeps its default: on once the business has set it up, and off for cash and check. null: never chosen (older rentals)
  const PAY_TYPES = [['allowCard', 'Credit/debit card', 'card'], ['allowAch', 'Bank payment (ACH)', 'us_bank_account'], ['allowZelle', 'Zelle', 'zelle'], ['allowVenmo', 'Venmo', 'venmo'], ['allowCashapp', 'Cash App', 'cashapp'], ['allowPaypal', 'PayPal', 'paypal'], ['allowCash', 'Cash'], ['allowCheck', 'Check']];
  const payTypes = () => { const up = [...onlineMethods('invoice', {}), ...offlineMethods({}).map((m) => m.key)]; return PAY_TYPES.map(([key, label, m]) => ({ key, label, online: !!m, ready: !m || up.includes(m) })); };
  const takes = (chosen) => payTypes().filter((t) => t.ready && (t.online ? (chosen || {})[t.key] !== false : (chosen || {})[t.key] === true));
  function cleanTypes(v, was) {
    const out = { ...(was || {}) }; for (const [k] of PAY_TYPES) if (v && typeof v[k] === 'boolean') out[k] = v[k];
    if (!takes(out).length && payTypes().some((t) => t.online && t.ready)) throw fail('Choose at least one payment type'); return out;
  }
  const taken = (r) => (r.payTypes ? takes(r.payTypes).map((t) => t.label).join(', ') : '');
  const invoiceWords = (r) => (r.payTypes && !takes(r.payTypes).some((t) => t.online) ? 'View invoice' : 'View and pay invoice'); // cash or check only: nothing to pay with on that page

  // ---------- equipment ----------
  function cleanGear(b, was = {}) {
    const g = { ...was }; if (has(b, 'name') || !was.id) g.name = str(b.name, 120); if (!g.name) throw fail('Give the equipment a name');
    if (has(b, 'details') || !was.id) g.details = str(b.details, 1000);
    for (const k of ['day', 'week', 'month', 'deposit', 'value']) if (has(b, k) || !was.id) g[k] = amt(b[k]);
    if (has(b, 'qty') || !was.id) g.qty = Math.min(9999, Math.max(1, Math.round(Number(b.qty) || 1)));
    if (has(b, 'archived')) g.archived = b.archived === true;
    if (!(g.day > 0 || g.week > 0 || g.month > 0)) throw fail('Enter at least one rate: day, week or 4 weeks'); return g;
  }
  function addGear(b) { if (gear().length >= 1000) throw fail('Up to 1,000 pieces of equipment'); const g = { ...cleanGear(b), id: uid(), createdAt: new Date().toISOString() }; gear().push(g); save(); return g; }
  function editGear(id, b) { const i = gear().findIndex((g) => g.id === id); if (i < 0) throw fail('Equipment not found', 404); gear()[i] = cleanGear(b, gear()[i]); save(); return gear()[i]; }
  function removeGear(id) {
    if (all().some((r) => HOLDS.includes(r.status) && r.lines.some((l) => l.equipmentId === id))) throw fail('This equipment is on a rental that’s reserved or out. Finish that rental first.');
    db.rentalEquipment = gear().filter((g) => g.id !== id); save(); return { ok: true };
  }

  // ---------- availability ----------
  // the days a rental keeps its equipment: from the earlier of its start and drop-off to the later of its return date and pickup.
  // One that's late is still out, so it holds through today. The last day is free for the next client.
  function span(r) {
    const from = r.dropoff && r.dropoff.date < r.startDate ? r.dropoff.date : r.startDate; let to = r.pickup && r.pickup.date > r.dueDate ? r.pickup.date : r.dueDate;
    if (r.status === 'out' && to <= today()) to = addDays(today(), 1); return [from, to];
  }
  // what's short for this rental's dates, in words ('' when everything is free)
  function short(r) {
    const [from, to] = span(r); const need = {}; for (const l of r.lines) if (l.equipmentId) need[l.equipmentId] = (need[l.equipmentId] || 0) + l.qty;
    const out = [];
    for (const [id, n] of Object.entries(need)) {
      const g = gear().find((x) => x.id === id); if (!g) continue;
      const others = all().filter((x) => x.id !== r.id && HOLDS.includes(x.status)).map((x) => ({ x, s: span(x), n: x.lines.filter((l) => l.equipmentId === id).reduce((t, l) => t + l.qty, 0) })).filter((o) => o.n && o.s[0] < to && o.s[1] > from);
      // the busiest day in between: two rentals one after the other only need one unit
      let used = 0; for (const d of [from, ...others.map((o) => o.s[0]).filter((d) => d > from)]) used = Math.max(used, others.filter((o) => o.s[0] <= d && o.s[1] > d).reduce((t, o) => t + o.n, 0));
      const free = Math.max(0, g.qty - used);
      if (n > free) out.push(`${g.name}: ${n} needed, ${free} of ${g.qty} free${others.length ? ` (${others.map((o) => o.x.number).join(', ')})` : ''}`);
    }
    return out.join('; ');
  }
  const needFree = (r) => { const s = short(r); if (s) throw fail(`Not available for these dates. ${s}`, 409); };

  // ---------- a rental ----------
  function cleanLeg(v, was) { // drop-off or pickup: optional, and its time is optional too
    if (!v || !v.date) return null; if (!isDate(v.date)) throw fail('Check the drop-off and pickup dates');
    return { date: v.date, time: time(v.time), taskId: (was && was.taskId) || '' };
  }
  function checkLegs(r) {
    if (r.dropoff && r.pickup && r.pickup.date < r.dropoff.date) throw fail('The pickup can’t be before the drop-off');
    if (r.dropoff && r.dropoff.date > r.dueDate) throw fail('The drop-off is after the return date');
    if (r.pickup && r.pickup.date < r.startDate) throw fail('The pickup is before the rental starts');
  }
  function apply(r, b) {
    if (has(b, 'clientId')) { if (b.clientId && !findClient(b.clientId)) throw fail('Client not found', 404); r.clientId = b.clientId || ''; }
    if (!r.clientId) throw fail('Choose a client');
    for (const [k, n] of [['title', 120], ['address', 300], ['notes', 3000], ['agreement', 40000]]) if (has(b, k)) r[k] = str(b[k], n);
    if (has(b, 'startDate')) r.startDate = b.startDate; if (!isDate(r.startDate)) throw fail('Choose the date the rental starts');
    if (has(b, 'unit')) r.unit = RATES.UNITS[b.unit] ? b.unit : 'day'; if (has(b, 'length')) r.length = Math.round(Number(b.length) || 0);
    if (!(r.length >= 1)) throw fail('Enter how long the rental is'); const days = daysOf(r.length, r.unit); if (days > RATES.MAX_DAYS) throw fail('A rental can be up to 2 years');
    r.dueDate = addDays(r.startDate, days);
    if (has(b, 'dropoff')) r.dropoff = cleanLeg(b.dropoff, r.dropoff); if (has(b, 'pickup')) r.pickup = cleanLeg(b.pickup, r.pickup); checkLegs(r);
    if (has(b, 'lines')) r.lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 100).map((l) => {
      l = l || {}; const g = l.equipmentId && gear().find((x) => x.id === l.equipmentId);
      return { id: uid(), equipmentId: g ? g.id : '', name: str(l.name, 200) || (g ? g.name : ''), details: str(l.details, 1000), unitNo: str(l.unitNo, 80), qty: Math.min(9999, Math.max(1, Math.round(Number(l.qty) || 1))), custom: !g || l.custom === true, price: amt(l.price) };
    }).filter((l) => l.name);
    // the price for the whole period from the equipment's rates, unless it was typed in
    for (const l of r.lines) { const g = l.equipmentId && gear().find((x) => x.id === l.equipmentId); const best = g && bestRate(days, g); l.how = ''; if (best && !l.custom) { l.price = best.price; l.how = best.how; } l.daily = g ? round2(g.day || (bestRate(1, g) || {}).price || 0) : round2(l.price / days); if (g) l.value = g.value || 0; }
    for (const k of ['dropoffFee', 'pickupFee', 'deposit']) if (has(b, k)) r[k] = amt(b[k]);
    if (has(b, 'waiverPct')) r.waiverPct = Math.min(100, amt(b.waiverPct)); if (has(b, 'taxRate')) r.taxRate = Math.min(100, Math.max(0, Number(b.taxRate) || 0));
    if (has(b, 'discountType')) r.discountType = b.discountType === 'percent' ? 'percent' : 'flat'; if (has(b, 'discountValue')) r.discountValue = amt(b.discountValue);
    if (has(b, 'payFirst')) r.payFirst = b.payFirst === true; if (b.payTypes) r.payTypes = cleanTypes(b.payTypes, r.payTypes);
    Object.assign(r, total(r)); return r;
  }
  const lengthText = (r) => `${r.length} ${r.unit === 'month' ? `rental month${r.length === 1 ? '' : 's'}` : r.unit + (r.length === 1 ? '' : 's')}`;
  // the rental as line items, for its totals, the client's page, the PDF and the invoice
  function items(r) {
    const L = r.lines.map((l) => ({ desc: l.name, details: [`${niceDate(r.startDate)} to ${niceDate(r.agreedDue || r.dueDate)}${l.how ? ` (${l.how})` : ''}`, l.unitNo ? `Unit / serial: ${l.unitNo}` : '', l.details].filter(Boolean).join('\n'), qty: l.qty, price: l.price }));
    const rent = round2(r.lines.reduce((t, l) => t + l.qty * l.price, 0)); const waiver = round2(rent * (r.waiverPct || 0) / 100);
    if (waiver > 0) L.push({ desc: 'Damage waiver', details: `${r.waiverPct}% of the rental`, qty: 1, price: waiver });
    if (r.dropoffFee > 0) L.push({ desc: 'Delivery', qty: 1, price: r.dropoffFee }); if (r.pickupFee > 0) L.push({ desc: 'Pickup', qty: 1, price: r.pickupFee });
    return L;
  }
  const priced = (r) => computeTotals({ items: items(r), taxRate: r.taxRate, discountType: r.discountType, discountValue: r.discountValue });
  const total = (r) => { const t = priced(r); return { subtotal: t.subtotal, discount: t.discount, tax: t.tax, total: t.total }; };
  const ready = (r) => { if (!r.lines.length) throw fail('Add at least one piece of equipment'); const z = r.lines.find((l) => !(l.price > 0)); if (z) throw fail(`Enter a price for ${z.name}`); if (!r.agreement) throw fail('The rental agreement is empty'); };
  const filled = (r) => { const c = findClient(r.clientId) || {}; const map = { company: db.company.name || 'the company', client: c.company ? `${c.name} (${c.company})` : c.name || 'the client' }; return String((r.signature && r.signature.agreement) || r.agreement || '').replace(/\{(company|client)\}/g, (_, k) => map[k]); };
  const link = (r) => `${baseUrl()}/p/rental/${r.token}`;
  const invoicesOf = (r) => (db.invoices || []).filter((i) => i.rentalId === r.id);
  const liveInv = (id) => id && (db.invoices || []).some((i) => i.id === id);
  const toBill = (r) => ({ main: !liveInv(r.invoiceId), extras: (r.extras || []).filter((x) => !liveInv(x.invoiceId)) });
  // full payment first: what's still owed on the rental's own invoice (later charges, like an extension, don't count). null when it isn't asked for
  function payState(r) {
    if (!r.payFirst) return null; const i = (db.invoices || []).find((x) => x.id === r.invoiceId);
    return { due: !(r.total > 0) || (i && i.status === 'paid') ? 0 : i ? invoiceCredits(i).balanceDue : r.total, invoiceId: i ? i.id : '' };
  }
  const view = (r) => { const t = toBill(r); return { ...r, link: link(r), pay: payState(r), takes: taken(r), lengthText: lengthText(r), short: ['returned', 'cancelled'].includes(r.status) ? '' : short(r), late: r.status === 'out' ? Math.max(0, daysBetween(r.dueDate, today())) : 0,
    items: priced(r).items, invoices: invoicesOf(r).map((i) => ({ id: i.id, number: i.number, total: i.total, status: i.status, paid: invoiceCredits(i, true).amountPaid, hasPay: paidOn(i) })), canInvoice: ['approved', 'out', 'returned'].includes(r.status) && (t.main || t.extras.length > 0) }; };

  function create(b, u) {
    if (all().length >= 20000) throw fail('Too many rentals'); const s = settings();
    const r = { id: uid(), token: token(), rev: 1, status: 'draft', createdAt: new Date().toISOString(), createdBy: by(u), clientId: '', title: '', address: '', notes: '', startDate: '', length: 1, unit: 'day', dropoff: null, pickup: null, lines: [], dropoffFee: 0, pickupFee: 0,
      waiverPct: 0, deposit: 0, taxRate: Number(db.company.taxRate) || 0, discountType: 'flat', discountValue: 0, payFirst: s.payFirst === true, payTypes: s.payTypes ? { ...s.payTypes } : null, agreement: s.agreement, extras: [], log: [] };
    apply(r, b); db.rentalCounter = (db.rentalCounter || 1000) + 1; r.number = `R-${db.rentalCounter}`; log(r, 'Created', u); all().push(r); save(); return view(r);
  }
  function update(id, b, u) {
    const r = find(id); const again = ['approved', 'cancelled'].includes(r.status);
    if (!EDITABLE.includes(r.status) && !again) throw fail('The equipment has gone out, so what was agreed can’t change. Use Extend, or add charges when you check it in.');
    if (again && b.resign !== true) throw fail('Saving changes means the client signs again. Reload this rental, then edit it.', 409);
    if (has(b, 'rev') && Number(b.rev) !== r.rev) throw fail('Someone changed this rental somewhere else. Reload it first.', 409);
    const next = apply(structuredClone(r), b);
    if (next.clientId !== r.clientId && invoicesOf(r).some(paidOn)) throw fail('This client has already paid something on this rental, so it stays with them. Make a copy for another client.');
    if (again) { reopen(r, u); for (const k of ['signature', 'signedCopy', 'approvedAt', 'status', 'rev', 'log', 'dropoff', 'pickup']) delete next[k]; for (const [k] of LEGS) next[k] = has(b, k) ? cleanLeg(b[k]) : r[k]; }
    Object.assign(r, next, { rev: r.rev + 1 }); if (r.status === 'declined') r.status = 'draft'; log(r, 'Edited', u); save(); return view(r);
  }
  function copy(id, u) { const r = find(id); const keep = ['clientId', 'title', 'address', 'notes', 'length', 'unit', 'lines', 'dropoffFee', 'pickupFee', 'waiverPct', 'deposit', 'taxRate', 'discountType', 'discountValue', 'payFirst', 'payTypes', 'agreement']; return create({ ...Object.fromEntries(keep.map((k) => [k, structuredClone(r[k])])), startDate: today() }, u); }
  // unpaid invoices go back to drafts, so nobody is reminded or charged late fees (kept, in case an online payment is still on its way)
  const paidOn = (i) => (i.payments || []).length > 0 || i.status === 'paid';
  const shelve = (r, u) => invoicesOf(r).filter((i) => i.status === 'sent' && !paidOn(i)).forEach((i) => { i.status = 'draft'; log(r, `Invoice ${i.number} is a draft again`, u); });
  const dropCopy = (r) => { if (r.signedCopy) fs.rmSync(path.join(uploadDir(), path.basename(r.signedCopy)), { force: true }); delete r.signedCopy; };
  function reopen(r, u) { dropTasks(r); shelve(r, u); removeSignatureFile(r); dropCopy(r); delete r.signature; delete r.approvedAt; r.status = 'draft'; r.rev += 1; log(r, 'Reopened to edit. The client signs again', u); }
  // invoices with money on them always stay; unpaid ones are deleted only when asked (b.invoices), or else become drafts
  function remove(id, b, u) {
    const r = find(id); if (held(r)) throw fail(`You’re still holding a ${money(r.depositPaid.amount)} security deposit. Record it as returned first, then delete the rental.`);
    if (b && b.invoices === true) { if (!can(u, 'invoices')) throw fail('You need access to Invoices for this', 403); db.invoices = (db.invoices || []).filter((i) => i.rentalId !== r.id || paidOn(i)); } else shelve(r, u);
    dropTasks(r); removeSignatureFile(r); dropCopy(r); db.rentals = all().filter((x) => x.id !== r.id); save(); return { ok: true };
  }

  // ---------- drop-off and pickup on the calendar ----------
  // once it's signed, each is a task on the calendar. Moving the task there moves the date here (pull), and changing it here moves the task (push)
  const LEGS = [['dropoff', 'Drop off'], ['pickup', 'Pick up']];
  const plusHour = (t) => { const [h, m] = t.split(':').map(Number); return h >= 23 ? '23:59' : `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  function pull(r) {
    if (!HOLDS.includes(r.status)) return;
    for (const [k] of LEGS) { const leg = r[k]; if (!leg || !leg.taskId) continue; const t = (db.tasks || []).find((x) => x.id === leg.taskId); if (!t) r[k] = null; else if (isDate(t.date)) { leg.date = t.date; leg.time = t.anytime ? '' : time(t.startTime); } }
  }
  function push(r) {
    db.tasks = db.tasks || []; const c = findClient(r.clientId) || {};
    for (const [k, word] of LEGS) {
      const leg = r[k]; const mine = db.tasks.find((x) => x.rentalId === r.id && x.rentalLeg === k);
      if (!leg) { if (mine) db.tasks = db.tasks.filter((x) => x !== mine); continue; }
      const f = { title: `${word} rental ${r.number}: ${c.name || ''}`.trim(), description: r.lines.map((l) => `${l.qty} x ${l.name}${l.unitNo ? ` (${l.unitNo})` : ''}`).join('\n'), clientId: r.clientId, address: r.address || c.address || '', date: leg.date };
      const t = mine || { id: uid(), createdAt: today(), done: false, staffIds: [], rentalId: r.id, rentalLeg: k };
      const same = mine && time(mine.startTime) === leg.time && !mine.anytime === !!leg.time; // the time wasn't changed: keep how long it takes
      Object.assign(t, f, same ? {} : leg.time ? { startTime: leg.time, endTime: plusHour(leg.time), anytime: false } : { startTime: '', endTime: '', anytime: true });
      if (!mine) db.tasks.push(t); leg.taskId = t.id;
    }
  }
  function dropTasks(r) { db.tasks = (db.tasks || []).filter((t) => t.rentalId !== r.id); for (const [k] of LEGS) if (r[k]) r[k].taskId = ''; }
  function schedule(id, b, u) { // drop-off and pickup can be set or moved any time, signed or not
    const r = find(id); if (['returned', 'cancelled'].includes(r.status)) throw fail('This rental is finished');
    const next = { ...r, dropoff: has(b, 'dropoff') ? cleanLeg(b.dropoff, r.dropoff) : r.dropoff, pickup: has(b, 'pickup') ? cleanLeg(b.pickup, r.pickup) : r.pickup }; checkLegs(next); if (HOLDS.includes(r.status)) needFree(next);
    r.dropoff = next.dropoff; r.pickup = next.pickup; if (HOLDS.includes(r.status)) push(r); else r.rev += 1;
    const said = (leg) => (leg ? niceDate(leg.date) + (leg.time ? ` ${leg.time}` : '') : 'none'); log(r, `Drop-off: ${said(r.dropoff)}. Pickup: ${said(r.pickup)}`, u); save(); return view(r);
  }

  // ---------- sending and signing ----------
  const emailVars = (r) => { const c = findClient(r.clientId) || {}; return { client_name: c.name || '', company_name: db.company.name || '', number: r.number, start: niceDate(r.startDate), due: niceDate(r.dueDate), total: money(r.total), link: link(r) }; };
  async function send(id, b, u) {
    const r = find(id); if (!EDITABLE.includes(r.status)) throw fail('This rental is already signed'); ready(r); needFree(r);
    const c = findClient(r.clientId); const to = str(b.to, 200) || (c && c.email) || ''; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw fail('Add the client’s email address first');
    const m = renderEmail('', emailVars(r), { subject: 'Rental quote {{number}} from {{company_name}}', body: '# Your equipment rental quote\n\nHello {{client_name}},\n\nHere is your rental quote **{{number}}** for {{total}}. The rental starts {{start}} and is due back {{due}}.\n\nPlease review the equipment, dates and rental agreement, then sign to reserve it.\n\n[Review and sign]({{link}})\n\nIf you have any questions, please get in touch with us at {{company_email}}.\n\n{{company_name}}' });
    const res = await notify({ clientId: r.clientId, channel: 'email', kind: 'rental', refId: r.id, refNumber: r.number, subject: m.subject, body: m.body, html: m.html, to });
    if (res && res.status === 'failed') { save(); throw fail(res.detail || 'The email didn’t go out. Try again.', 502); }
    if (EDITABLE.includes(r.status)) r.status = 'sent'; r.sentAt = new Date().toISOString(); log(r, `Emailed to ${to}`, u); save(); return view(r);
  }
  // a text to the client, sent by hand from the text page: this wording to start with, by where the rental is
  const canSign = (r) => { ready(r); needFree(r); };
  function textDraft(id) {
    const r = find(id); let can = EDITABLE.includes(r.status); if (can) try { canSign(r); } catch (e) { can = false; } // not ready to sign (no price, not free): no link, just a message
    const hi = `Hi ${(findClient(r.clientId) || {}).name || 'there'},`; const co = db.company.name || 'us'; const url = shortLink(link(r)); const at = (leg) => `${niceDate(leg.date)}${leg.time ? ` at ${clock(leg.time)}` : ''}`;
    if (can) return `${hi} here's your rental quote ${r.number} from ${co} for ${money(r.total)}, ${niceDate(r.startDate)} to ${niceDate(r.dueDate)}. Review and sign to reserve it: ${url}`;
    if (r.status === 'approved') {
      const pay = payState(r); const inv = pay && pay.due > 0 && (db.invoices || []).find((i) => i.id === pay.invoiceId && i.status !== 'draft');
      if (inv) return `${hi} ${money(pay.due)} is due on your rental ${r.number} from ${co} before the equipment goes out. ${invoiceWords(r)}: ${shortLink(`${baseUrl()}/pay/${inv.token}`)}`;
      return `${hi} your rental ${r.number} from ${co} is reserved. ${r.dropoff ? `Drop-off is ${at(r.dropoff)}` : `It starts ${niceDate(r.startDate)}`}. Details: ${url}`;
    }
    if (r.status === 'out') return `${hi} your rental ${r.number} from ${co} ${r.dueDate < today() ? 'was' : 'is'} due back ${niceDate(r.dueDate)}. ${r.pickup && r.pickup.date >= today() ? `We'll pick it up ${at(r.pickup)}. ` : ''}Details: ${url}`;
    if (r.status === 'returned') return `${hi} thank you for renting from ${co}. Your rental ${r.number} is checked in. Details: ${url}`;
    return `${hi} about your rental ${r.number} from ${co}: `;
  }
  async function text(id, body, phones, u) {
    const r = find(id); if (!body) throw fail('Write a message first'); const quote = EDITABLE.includes(r.status) && (body.includes(shortLink(link(r))) || body.includes(link(r))); if (quote) canSign(r); // with the link in it, this sends the quote
    const results = []; for (const phone of phones) results.push(await notify({ clientId: r.clientId, channel: 'sms', kind: 'rental', device: true, refId: r.id, refNumber: r.number, body, phone }));
    const went = results.filter((x) => x.status !== 'failed');
    if (went.length) { if (quote && EDITABLE.includes(r.status)) { r.status = 'sent'; r.sentAt = new Date().toISOString(); } log(r, `Texted to ${went.map((x) => fmtUsPhone(x.to)).join(', ')}`, u); }
    save(); return { results };
  }
  function sign(r, { name, dataUrl, mode, via, collectedBy }) {
    if (!EDITABLE.includes(r.status)) throw fail('This rental can’t be signed'); ready(r); needFree(r);
    name = str(name, 100); if (!name) throw fail('Enter the name of the person signing');
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || ''); if (!m || m[1].length < 200) throw fail('Please sign in the box first'); if (m[1].length > 2e6) throw fail('That signature image is too large');
    const file = `sig-${token()}.png`; fs.writeFileSync(path.join(uploadDir(), file), Buffer.from(m[1], 'base64')); // unguessable name: uploads are served without login
    const agreement = filled(r); removeSignatureFile(r);
    r.signature = { file: `/uploads/${file}`, name, method: mode === 'typed' ? 'typed' : 'drawn', via, collectedBy: collectedBy || '', signedAt: new Date().toISOString(), agreement };
    r.status = 'approved'; r.approvedAt = r.signature.signedAt; r.rev += 1; push(r); log(r, `Signed by ${name}${via === 'online' ? ' online' : ''}`, collectedBy ? { name: collectedBy } : null); save();
    let inv = null; try { const had = (db.invoices || []).find((x) => x.id === r.invoiceId); if (had) inv = rebill(r, had); else if (r.payFirst && r.total > 0 && tenancy.has('invoices')) inv = bill(r, null); } catch (e) { console.error('Rental invoice failed:', e.message); } // the signature stands; Create invoice still works
    try { // a problem with the copy never undoes the signature
      const buf = pdf(r); const f = `signed-${token()}.pdf`; fs.writeFileSync(path.join(uploadDir(), f), buf); r.signedCopy = `/uploads/${f}`; save();
      const c = findClient(r.clientId); if (c && c.email) {
        const e = renderEmail('', emailVars(r), { subject: 'Your signed rental agreement {{number}}', body: '# Your rental is reserved\n\nHello {{client_name}},\n\nThank you. Rental **{{number}}** is reserved from {{start}} to {{due}}. Your signed rental agreement is attached.\n\n' + (inv && r.payFirst && invoiceCredits(inv).balanceDue > 0 ? `Full payment of **${money(invoiceCredits(inv).balanceDue)}** is due before the equipment is delivered or collected.${taken(r) ? ` We accept: ${taken(r)}.` : ''}\n\n[${invoiceWords(r)}](${baseUrl()}/pay/${inv.token})\n\n` : '') + '[View your rental]({{link}})\n\nIf you have any questions, please get in touch with us at {{company_email}}.\n\n{{company_name}}' });
        notify({ clientId: c.id, channel: 'email', kind: 'rental', refId: r.id, refNumber: r.number, subject: e.subject, body: e.body, html: e.html, attachments: [{ name: `rental-agreement-${r.number}.pdf`, type: 'application/pdf', content: buf }] }).then((n) => { if (inv && n && n.status !== 'failed') inv.sentAt = today(); save(); }).catch((x) => console.error('rental copy email:', x.message));
      }
    } catch (e) { console.error('Signed rental copy failed:', e.message); }
  }
  const signHere = (id, b, u) => { const r = find(id); if (b.agree !== true) throw fail('The client needs to agree to the rental agreement'); sign(r, { name: b.name, dataUrl: b.dataUrl, mode: 'drawn', via: 'device', collectedBy: by(u) }); return view(r); };
  function tell(r, what) { // the business hears when the client answers online
    const c = findClient(r.clientId); const url = `/rentals/view?id=${r.id}`; const body = `${c ? c.name : 'A client'} ${what} rental ${r.number} · ${money(r.total)}`;
    pushTo(usersWhoCan('rentals'), 'quoteApproved', { title: `Rental ${what}`, body, url }); if (db.company.email) sendEmail(db.company.email, `Rental ${r.number} ${what} by ${c ? c.name : 'a client'}`, `${body}\n\n${baseUrl()}${url}`).catch(() => {});
  }

  // ---------- what happens to it ----------
  const held = (r) => !!(r.depositPaid && !r.depositDone);
  const moves = {
    // back to a draft to change what was agreed: the client signs the new terms
    revise(r, b, u) { if (!['approved', 'cancelled'].includes(r.status)) throw fail('Only a reserved or cancelled rental can be reopened'); reopen(r, u); },
    // once the equipment has gone out: only our own details, not what was agreed
    details(r, b, u) {
      if (!['out', 'returned'].includes(r.status)) throw fail('Edit the rental itself instead'); if (has(b, 'title')) r.title = str(b.title, 120); if (has(b, 'outNotes')) r.outNotes = str(b.outNotes, 3000); if (has(b, 'returnNotes') && r.status === 'returned') r.returnNotes = str(b.returnNotes, 3000);
      for (const l of r.lines) if (b.units && has(b.units, l.id)) l.unitNo = str(b.units[l.id], 80); log(r, 'Details edited', u);
    },
    cancel(r, b, u) { if (![...EDITABLE, 'approved'].includes(r.status)) throw fail('This rental can’t be cancelled'); dropTasks(r); r.status = 'cancelled'; r.rev += 1; log(r, `Cancelled${b.note ? `: ${str(b.note, 300)}` : ''}`, u);
      // the invoice made for paying first: back to a draft, so nobody is reminded or charged late fees for it (kept, in case an online payment is still on its way)
      const i = r.payFirst && (db.invoices || []).find((x) => x.id === r.invoiceId); if (i && i.status === 'sent' && !(i.payments || []).length) { i.status = 'draft'; log(r, `Invoice ${i.number} is a draft again`, u); } },
    out(r, b, u) { if (r.status !== 'approved') throw fail('The client signs the agreement before the equipment goes out'); const owed = (payState(r) || { due: 0 }).due; if (owed > 0 && b.unpaid !== true) throw fail(`This rental is paid in full before the equipment goes out. ${money(owed)} is still owed.`); needFree(r); r.status = 'out'; r.outAt = isDate(b.date) ? b.date : today(); r.outNotes = str(b.notes, 3000); done(r, 'dropoff'); log(r, `Equipment out${owed > 0 ? ` with ${money(owed)} still owed` : ''}${r.outNotes ? `: ${r.outNotes}` : ''}`, u); },
    // agreed to keep it longer: the return date moves, and what it costs is added to what's still to be invoiced
    extend(r, b, u) {
      if (r.status !== 'out') throw fail('Only equipment that’s out can be extended'); if (!isDate(b.dueDate) || b.dueDate <= r.dueDate) throw fail('Choose a return date after the current one');
      if (daysBetween(r.startDate, b.dueDate) > RATES.MAX_DAYS) throw fail('A rental can be up to 2 years'); const pickup = r.pickup && r.pickup.date < b.dueDate ? { ...r.pickup, date: b.dueDate } : r.pickup; needFree({ ...r, dueDate: b.dueDate, pickup });
      const was = r.dueDate; if (!r.agreedDue) r.agreedDue = was; r.dueDate = b.dueDate; r.pickup = pickup; const charge = amt(b.amount); if (charge > 0) r.extras.push({ id: uid(), desc: `Rental extended from ${niceDate(was)} to ${niceDate(b.dueDate)}`, amount: charge }); push(r); log(r, `Extended to ${niceDate(b.dueDate)}${charge ? ` for ${money(charge)}` : ''}`, u);
    },
    returned(r, b, u) {
      if (r.status !== 'out') throw fail('This rental isn’t out'); const d = isDate(b.date) ? b.date : today(); if (d < r.outAt) throw fail('The return can’t be before it went out'); if (d > today()) throw fail('The return date can’t be in the future');
      for (const x of (Array.isArray(b.extras) ? b.extras : []).slice(0, 20)) { const e = { id: uid(), desc: str(x && x.desc, 200), amount: amt(x && x.amount) }; if (e.amount > 0) { if (!e.desc) throw fail('Say what each extra charge is for'); r.extras.push(e); } }
      done(r, 'pickup'); r.status = 'returned'; r.returnedAt = d; r.returnNotes = str(b.notes, 3000); log(r, `Equipment returned${r.returnNotes ? `: ${r.returnNotes}` : ''}`, u);
      const i = r.payFirst && (db.invoices || []).find((x) => x.id === r.invoiceId); if (i && i.status === 'paid') askForReview('invoice', i); // it waited until they'd used the equipment (reviewLater)
    },
    depositPaid(r, b, u) { if (r.depositPaid) throw fail('The deposit is already recorded'); if (!['approved', 'out'].includes(r.status)) throw fail('Record the deposit once the rental is signed'); const a = amt(b.amount); if (!(a > 0)) throw fail('Enter the amount received'); if (!METHODS[b.method]) throw fail('Choose how it was paid'); r.depositPaid = { amount: a, method: b.method, date: isDate(b.date) ? b.date : today(), by: by(u) }; log(r, `Security deposit received: ${money(a)}, ${METHODS[b.method]}`, u); },
    depositBack(r, b, u) { if (!held(r)) throw fail('There’s no deposit to return'); const kept = amt(b.kept); if (kept > r.depositPaid.amount) throw fail(`Only ${money(r.depositPaid.amount)} was received`); const why = str(b.reason, 500); if (kept > 0 && !why) throw fail('Say why part of the deposit is kept'); const back = round2(r.depositPaid.amount - kept); r.depositDone = { returned: back, kept, reason: why, date: today(), by: by(u) }; log(r, `Security deposit: ${money(back)} returned${kept ? `, ${money(kept)} kept (${why})` : ''}`, u); },
  };
  const done = (r, k) => { const t = (db.tasks || []).find((x) => x.rentalId === r.id && x.rentalLeg === k); if (t) t.done = true; };
  function move(id, what, b, u) { if (!has(moves, what)) throw fail('Not found', 404); const r = find(id); moves[what](r, b || {}, u); save(); return view(r); }

  function invoice(id, u) { // the rental, then later charges (an extension, late days, cleaning), each billed once
    if (!tenancy.has('invoices') || !can(u, 'invoices')) throw fail('You need access to Invoices for this', 403);
    const r = find(id); if (!['approved', 'out', 'returned'].includes(r.status)) throw fail('The client signs the rental first'); const inv = bill(r, u); return { invoiceId: inv.id, number: inv.number, draft: inv.status === 'draft', rental: view(r) };
  }
  function bill(r, u) {
    const { main, extras } = toBill(r); if (!main && !extras.length) throw fail('Everything on this rental is already invoiced');
    // paid before the rental: the client can pay it right away from their rental page, and it's due the day the equipment goes out
    const first = main && r.payFirst && r.status === 'approved'; const day = span(r)[0]; const due = first && day > today() ? day : today();
    const inv = { id: uid(), number: nextNumber('invoices'), clientId: r.clientId, jobId: null, rentalId: r.id, subject: `Equipment rental ${r.number}${r.title ? `: ${r.title}` : ''}`, address: r.address, status: first ? 'sent' : 'draft', issueDate: today(), dueDate: due, paymentTerms: String(daysBetween(today(), due)), paidAt: null, token: token(), createdAt: new Date().toISOString().slice(0, 10), notes: '', disclaimer: db.company.invoiceDisclaimer ?? '',
      items: [...(main ? items(r) : []), ...extras.map((x) => ({ desc: x.desc, details: `Rental ${r.number}`, qty: 1, price: x.amount }))], taxRate: r.taxRate, discountType: 'flat', discountValue: main ? r.discount || 0 : 0 }; // the discount agreed, in dollars: it never grows with later charges
    payWays(inv, r);
    computeTotals(inv); db.invoices.push(inv); if (main) r.invoiceId = inv.id; for (const x of extras) x.invoiceId = inv.id; log(r, `Invoice ${inv.number} created${first ? ' for full payment before the rental' : ''}`, u); save(); return inv;
  }
  // the same invoice (and what's been paid on it) with the terms just signed
  function rebill(r, inv) {
    const day = span(r)[0]; const due = r.payFirst && day > today() ? day : today();
    Object.assign(inv, { clientId: r.clientId, subject: `Equipment rental ${r.number}${r.title ? `: ${r.title}` : ''}`, address: r.address, items: items(r), taxRate: r.taxRate, discountType: 'flat', discountValue: r.discount || 0, issueDate: today(), dueDate: due, paymentTerms: String(daysBetween(today(), due)) });
    if (r.payFirst && inv.status === 'draft') inv.status = 'sent'; payWays(inv, r); computeTotals(inv); settleInvoice(inv); log(r, `Invoice ${inv.number} updated to the new terms`); save(); return inv;
  }
  function payWays(inv, r) {
    if (r.payTypes) { // the rental's payment types become the invoice's switches; cash and check have none, so they go in its notes
      for (const [k, , m] of PAY_TYPES) if (m && typeof r.payTypes[k] === 'boolean') inv[k] = r.payTypes[k] ? 'on' : 'off';
      const on = takes(r.payTypes); const hand = on.filter((t) => !t.online).map((t) => t.label.toLowerCase()); inv.notes = !hand.length ? '' : `${on.some((t) => t.online) ? 'You can also pay' : 'Please pay'} by ${hand.join(' or ')}.`;
    }
  }

  // ---------- PDF: the rental, the agreement and the signature ----------
  const legText = (leg, none) => (leg ? `${niceDate(leg.date)}${leg.time ? ` at ${clock(leg.time)}` : ''}` : none);
  const clock = (t) => { if (db.company.timeFormat === '24') return t; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const payText = (r) => (r.payFirst && r.total > 0 ? [['Payment', `Full payment of ${money(r.total)} is due before the equipment is delivered or collected`]] : []).concat(taken(r) ? [['We accept', taken(r)]] : []);
  const facts = (r) => [['Rental starts', niceDate(r.startDate)], ['Due back', niceDate(r.dueDate)], ['Drop-off', legText(r.dropoff, 'Client collects')], ['Pickup', legText(r.pickup, 'Client returns')], ...(r.address ? [['Used at', r.address]] : []), ...(r.deposit > 0 ? [['Security deposit', `${money(r.deposit)} (refundable)`]] : []), ...payText(r)];
  function pdf(r) {
    const p = createPdf(); const L = 54; const R = 558; const gray = '#475569'; const co = db.company; const c = findClient(r.clientId) || {}; const t = priced(r); let y = 64; const room = (n) => { if (y + n > 740) { p.addPage(); y = 64; } };
    p.text(L, y, co.name || '', { size: 18, bold: true }); p.text(R, y, r.signature ? 'RENTAL AGREEMENT' : 'RENTAL QUOTE', { size: 14, bold: true, align: 'right' }); p.text(R, y + 18, r.number, { size: 11, color: gray, align: 'right' }); y += 18;
    for (const s of [co.address, co.phone && fmtUsPhone(co.phone), co.email].filter(Boolean)) y = p.para(L, y, s, 300, { size: 10, color: gray, lineHeight: 14 });
    y += 12; p.line(L, y, R, y); y += 22; p.text(L, y, 'RENTER', { size: 9, bold: true, color: gray }); y += 15; p.text(L, y, c.company ? `${c.name} (${c.company})` : c.name || '', { size: 11, bold: true }); y += 15;
    for (const s of [c.address, c.phone && fmtUsPhone(c.phone), c.email].filter(Boolean)) y = p.para(L, y, s, 400, { size: 10, color: gray, lineHeight: 14 });
    y += 8; for (const [k, v] of facts(r)) { p.text(L, y, k, { size: 10, bold: true }); y = p.para(L + 110, y, v, R - L - 110, { size: 10, lineHeight: 15 }); }
    y += 6; p.rect(L, y, R - L, 22); for (const [x, s, align] of [[L + 8, 'Equipment and charges'], [400, 'Qty', 'right'], [474, 'Price', 'right'], [R - 8, 'Total', 'right']]) p.text(x, y + 15, s, { size: 9, bold: true, color: gray, align }); y += 22;
    for (const i of t.items) { room(60); const top = y + 16; let yy = p.para(L + 8, top, i.desc, 300, { size: 10.5, bold: true, lineHeight: 14 }); for (const d of String(i.details || '').split('\n').filter((s) => s.trim())) yy = p.para(L + 8, yy, d, 300, { size: 9.5, color: gray, lineHeight: 13 }); p.text(400, top, String(i.qty), { size: 10.5, align: 'right' }); p.text(474, top, money(i.price), { size: 10.5, align: 'right' }); p.text(R - 8, top, money(round2(i.qty * i.price)), { size: 10.5, align: 'right' }); y = yy; p.line(L, y, R, y); }
    for (const [k, v, bold] of [['Subtotal', money(t.subtotal)], ...(t.discount > 0 ? [['Discount', `-${money(t.discount)}`]] : []), ...(t.taxRate ? [[`Tax (${t.taxRate}%)`, money(t.tax)]] : []), ['Total', money(t.total), true], ...(r.deposit > 0 ? [['Security deposit (refundable, separate)', money(r.deposit)]] : [])]) { room(20); y += 18; p.text(320, y, k, { size: 10.5, bold }); p.text(R - 8, y, v, { size: 10.5, bold, align: 'right' }); }
    const block = (h, s) => { y += 28; room(40); p.text(L, y, h, { size: 11, bold: true }); y += 16; for (const para of String(s).split('\n')) { if (!para.trim()) { y += 6; continue; } let line = ''; const put = () => { room(13); p.text(L, y, line, { size: 9.5, color: '#334155' }); y += 13; }; for (const w of para.split(/\s+/)) { const n = line ? `${line} ${w}` : w; if (line && p.width(n, 9.5) > R - L) { put(); line = w; } else line = n; } if (line) put(); } };
    const values = r.lines.filter((l) => l.value > 0).map((l) => `${l.name}: ${money(l.value)} each`); if (values.length) block('Replacement value', values.join('\n')); if (r.notes) block('Notes', r.notes); block('Rental agreement', filled(r));
    y += 24; room(110); const s = r.signature; if (s) { try { p.image(fs.readFileSync(path.join(uploadDir(), path.basename(s.file))), L, y, 220, 60, { alignBottom: true }); } catch (e) { /* the name and date still show */ } }
    y += 64; p.line(L, y, L + 260, y, { color: '#6b7280', w: 0.75 }); p.line(R - 160, y, R, y, { color: '#6b7280', w: 0.75 }); if (s) p.text(R - 160, y - 5, niceDate(s.signedAt.slice(0, 10)), { size: 10 }); y += 13; p.text(L, y, s ? `Renter: ${s.name}${s.via === 'online' ? ' (signed online)' : ''}` : 'Renter signature', { size: 9, color: gray }); p.text(R - 160, y, 'Date', { size: 9, color: gray });
    return p.toBuffer(`Rental ${r.number}`);
  }

  // ---------- the client's page ----------
  const byToken = (t) => { if (!tenancy.has('rentals')) return null; const r = all().find((x) => x.token === t); if (r) pull(r); return r; };
  function page(r, msg = '', bad = '') {
    const s = r.signature; const pay = s && r.status === 'approved' ? payState(r) : null; const payInv = pay && pay.due > 0 && (db.invoices || []).find((i) => i.id === pay.invoiceId && i.status !== 'draft'); const inv = invoicesOf(r).filter((i) => i.status !== 'draft' && i !== payInv); const open = r.status === 'sent' || r.status === 'draft'; const taken = open && short(r); const p = `/p/rental/${esc(r.token)}`;
    const values = r.lines.filter((l) => l.value > 0).map((l) => `${esc(l.name)}: ${money(l.value)} each`);
    const state = r.status === 'declined' ? '<p><span class="badge">Declined</span> You declined this rental. Get in touch with us if you change your mind.</p>' : r.status === 'cancelled' ? '<p><span class="badge">Cancelled</span> This rental was cancelled.</p>'
      : s ? `<p><span class="badge paid">${{ approved: 'Reserved', out: 'On rent', returned: 'Returned' }[r.status] || 'Signed'}</span> Signed by ${esc(s.name)} on ${esc(niceDate(s.signedAt.slice(0, 10)))}</p><img src="${esc(s.file)}" alt="Signature" style="max-height:80px">${r.signedCopy ? `<p><a href="${esc(r.signedCopy)}" target="_blank" rel="noopener">Download the signed agreement (PDF)</a></p>` : ''}`
        : taken ? `<p class="badge">Not available</p><p>This equipment has been reserved for some of these dates. Please contact us at ${esc(db.company.phone ? fmtUsPhone(db.company.phone) : db.company.email)} for other dates.</p>`
          : quoteSignBox(r, { action: `${p}/sign`, title: 'Sign the rental agreement', intro: 'Signing reserves the equipment for you on these dates.', button: 'Sign and reserve', extra: `<input type="hidden" name="rev" value="${r.rev}"><label style="display:flex;gap:10px;align-items:flex-start;margin:4px 0 14px;font-size:14px"><input type="checkbox" name="agree" value="yes" required style="width:20px;height:20px;margin:0;flex:none"><span>I have read and agree to the rental agreement above, and I agree to sign electronically.</span></label>` })
            + `<form method="post" action="${p}/decline" onsubmit="return confirm('Decline this rental?')" style="text-align:center;margin-top:12px"><button class="btn alt">Decline</button></form>`;
    return shell(`Rental ${r.number}`, `${msg ? `<p class="badge paid" role="status">${esc(msg)}</p>` : ''}${bad ? `<p role="alert" style="color:#b91c1c">${esc(bad)}</p>` : ''}<h1>Equipment rental ${esc(r.number)}${r.title ? ` · ${esc(r.title)}` : ''}</h1>
${payInv ? `<div style="margin:14px 0;padding:14px 16px;border:1px solid #d1d5db;border-radius:8px"><p style="margin:0 0 12px"><strong>${money(pay.due)} to pay.</strong> Full payment is due before the equipment is delivered or collected.</p><a class="btn" style="display:inline-block;text-decoration:none" href="/pay/${esc(payInv.token)}">${invoiceWords(r)} ${esc(payInv.number)}</a></div>` : ''}<table>${facts(r).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>${itemsTable(priced(r))}${r.deposit > 0 ? `<p class="muted">The ${money(r.deposit)} security deposit is separate from the total. It’s returned after the equipment comes back and is checked.</p>` : ''}
${r.notes ? `<p style="white-space:pre-line">${esc(r.notes)}</p>` : ''}${inv.map((i) => `<p><a class="btn" style="display:inline-block;text-decoration:none" href="/pay/${esc(i.token)}">${i.status === 'paid' ? 'View paid invoice' : invoiceWords(r)} ${esc(i.number)}</a></p>`).join('')}
${values.length ? `<p class="muted">Replacement value: ${values.join('; ')}</p>` : ''}<h2 style="font-size:17px;margin:24px 0 8px">Rental agreement</h2><div tabindex="0" role="region" aria-label="Rental agreement" style="white-space:pre-line;font-size:14px;line-height:1.55;max-height:420px;overflow:auto;border:1px solid #d1d5db;border-radius:8px;padding:14px">${esc(filled(r))}</div><p><a href="${p}/pdf">Download as PDF</a></p>${state}`);
  }

  // paid before the rental: a review is asked for once the equipment is back, not when they pay
  const reviewLater = (inv) => !!inv.rentalId && all().some((r) => r.id === inv.rentalId && r.payFirst && r.invoiceId === inv.id && r.status !== 'returned');

  return { AGREEMENT, reviewLater, page, pdf, byToken, tell, sign, create, update, copy, remove, schedule, send, textDraft, text, signHere, move, invoice, addGear, editGear, removeGear, merge(ids, keep) { all().forEach((r) => { if (ids.has(r.clientId)) r.clientId = keep; }); },
    one: (id) => view(find(id)), list: () => ({ rentals: all().map((r) => { pull(r); return view(r); }), equipment: gear(), settings: { ...settings(), defaultAgreement: AGREEMENT }, payTypes: payTypes(), taxRate: Number(db.company.taxRate) || 0, today: today(), methods: METHODS }),
    decline(r) { if (['sent', 'draft'].includes(r.status)) { r.status = 'declined'; r.rev += 1; log(r, 'Declined by the client'); save(); tell(r, 'declined'); } },
    check: (b, id) => { const r = apply({ id: id || '', status: 'draft', lines: [], length: 1, unit: 'day', dropoff: null, pickup: null, clientId: b.clientId || '-', taxRate: 0 }, Object.fromEntries(Object.entries(b).filter(([k]) => k !== 'clientId'))); return { short: short(r) }; },
    saveSettings(b) { const s = { ...(db.rentalSettings || {}) }; if (has(b, 'agreement')) { const a = str(b.agreement, 40000); if (!a) throw fail('The agreement can’t be empty'); if (a === AGREEMENT) delete s.agreement; else s.agreement = a; } if (has(b, 'waiverPct')) s.waiverPct = Math.min(100, amt(b.waiverPct)); for (const k of ['dropoffFee', 'pickupFee']) if (has(b, k)) s[k] = amt(b[k]); if (has(b, 'payFirst')) s.payFirst = b.payFirst === true; if (b.payTypes) s.payTypes = cleanTypes(b.payTypes, s.payTypes); db.rentalSettings = s; save(); return settings(); } };
};
