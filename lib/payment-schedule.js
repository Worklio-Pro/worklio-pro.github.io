// Payment schedules: a big job billed in stages (e.g. 30% to start, 40% at rough-in, the rest at the end).
// quote.stages / job.stages: [{ id, name, type: percent (of the total) | flat | rest, value }]. The last one is always 'rest', whatever is
// left, so a schedule always adds up; approved change orders are billed with it too. A job takes its quote's stages when it's made and keeps
// its own from then on. Which stages are invoiced is never stored on the job: each invoice says which ones it bills (invoice.stageIds), so
// deleting an invoice opens its stage again.
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const MAX = 12;

module.exports = ({ uid }) => {
  // what's saved: 2 to 12 named stages, or none at all
  function clean(list) {
    const rows = (Array.isArray(list) ? list : []).filter((s) => s && typeof s === 'object').slice(0, MAX); if (rows.length < 2) return [];
    const seen = new Set();
    return rows.map((s, i) => {
      let id = typeof s.id === 'string' && /^[a-z0-9-]{4,40}$/i.test(s.id) ? s.id : uid(); if (seen.has(id)) id = uid(); seen.add(id);
      const name = String(s.name || '').trim().slice(0, 60) || (i === rows.length - 1 ? 'Final payment' : `Stage ${i + 1}`);
      return i === rows.length - 1 ? { id, name, type: 'rest', value: 0 } : { id, name, type: s.type === 'flat' ? 'flat' : 'percent', value: Math.max(0, round2(s.value)) || 0 };
    });
  }
  // each stage's amount of a total; the last takes what the others leave
  function amounts(stages, total) {
    let left = round2(total || 0);
    return (stages || []).map((s) => { const a = s.type === 'rest' ? left : Math.min(left, round2(s.type === 'percent' ? (total || 0) * s.value / 100 : s.value)); left = round2(left - a); return a; });
  }
  // why a schedule can't be saved, or ''. totals: the quote's or job's total (every option's, while the client is still choosing)
  function problem(stages, totals) {
    if (!stages || !stages.length) return '';
    const parts = stages.slice(0, -1); const zero = parts.find((s) => !(s.value > 0)); if (zero) return `Enter how much “${zero.name}” is`;
    if (parts.reduce((t, s) => t + (s.type === 'percent' ? s.value : 0), 0) >= 100) return `The payment schedule’s first ${parts.length === 1 ? 'stage takes' : 'stages take'} the whole total. Leave something for “${stages[stages.length - 1].name}”.`;
    for (const t of totals) if (t > 0 && round2(parts.reduce((x, s) => x + (s.type === 'percent' ? t * s.value / 100 : s.value), 0)) >= t) return `The payment schedule’s stages add up to the whole total or more. Leave something for “${stages[stages.length - 1].name}”.`;
    return '';
  }
  // the job's stages were edited: one that's already invoiced stays, at the amount it was billed for (removing the whole schedule is fine)
  function keepInvoiced(next, was, invoiceOf) {
    if (!next.length) return '';
    for (const o of was || []) {
      const b = invoiceOf(o); if (!b) continue; const i = next.findIndex((s) => s.id === o.id);
      if (i < 0) return `“${o.name}” is already on invoice ${b.number}, so it stays in the schedule`;
      if (i < next.length - 1) Object.assign(next[i], o.type === 'rest' ? { type: 'flat', value: round2(b.amount) } : { type: o.type, value: o.value });
    }
    return '';
  }
  // a job's stages as they stand. base: the job's value without change orders; left: what's not invoiced yet; bills: Map(stage id → { id, number, status, amount, many })
  function plan(stages, { base, left, bills }) {
    const amt = amounts(stages, base); const open = stages.filter((s) => !bills.has(s.id)); let run = left;
    return stages.map((s, i) => {
      const b = bills.get(s.id); if (b) return { ...s, amount: b.many ? amt[i] : round2(b.amount), invoiceId: b.id, invoice: b.number, status: b.status };
      const a = s === open[open.length - 1] ? run : Math.min(amt[i], run); run = round2(run - a); return { ...s, amount: round2(a) };
    });
  }
  // ----- an invoice paid in stages (invoice.payPlan: the same stages, each with a dueDate). One invoice, no second bill: what the client has
  // paid fills the stages in order, so which ones are paid is worked out, never stored.
  const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d)) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
  const cleanPay = (list) => { const rows = (Array.isArray(list) ? list : []).filter((s) => s && typeof s === 'object').slice(0, MAX); return clean(rows).map((s, i) => ({ ...s, dueDate: isDay(rows[i].dueDate) ? rows[i].dueDate : '' })); };
  function payProblem(stages, total) {
    const bad = problem(stages, [total]); if (bad) return bad;
    const none = stages.find((s) => !s.dueDate); if (none) return `Choose when “${none.name}” is due`;
    const i = stages.findIndex((s, k) => k && s.dueDate < stages[k - 1].dueDate); return i > 0 ? `“${stages[i].name}” is due before “${stages[i - 1].name}”. Put the stages in date order.` : '';
  }
  // the stages as they stand. fees: late fees on the invoice, which go on the last stage; paid: everything that came in for it
  // dueNow: what the client should pay next, i.e. every stage that's due by today, else the next one
  function payState(stages, { total, fees = 0, paid = 0, today }) {
    const amt = amounts(stages, round2(total - fees)); amt[amt.length - 1] = round2(amt[amt.length - 1] + fees); let run = paid;
    const rows = stages.map((s, i) => { const p = Math.max(0, Math.min(amt[i], round2(run))); run = round2(run - p); const left = round2(amt[i] - p);
      return { ...s, amount: amt[i], paid: p, left, state: left <= 0.004 ? 'paid' : s.dueDate < today ? 'late' : 'due' }; });
    const open = rows.filter((s) => s.state !== 'paid'); const now = open.filter((s) => s.dueDate <= today);
    return { rows, next: open[0] || null, dueNow: round2((now.length ? now : open.slice(0, 1)).reduce((t, s) => t + s.left, 0)) };
  }
  return { clean, amounts, problem, keepInvoiced, plan, cleanPay, payProblem, payState };
};
