'use strict';
/* ===== Design Center plans on jobs and invoices: a Designs card on the job, and on the invoice a button that lets the client see the plan.
   D.docDesigns is loaded with the page (loadAll in app.js) for the job or invoice being opened. A job made from a design's quote has it already.
   Server: lib/design-center.js (forDoc, linkJob, onInvoice) ===== */
const dlOn = () => planHas('designCenter') && canDo('designs');
// what loadAll asks for on this page, or '' when it isn't a job or invoice
const dlPath = () => { const k = { '/jobs/edit': 'job', '/invoices/view': 'invoice' }[curPath()]; return k && dlOn() && qp('id') ? `/api/designs/for?${k}=${encodeURIComponent(qp('id'))}` : ''; };
const dlRow = (d, right) => `<div class="dl-row"><a href="/design-center/edit?id=${d.id}" data-link class="dl-a"><span class="dl-pic">${d.thumb ? `<img src="${esc(d.thumb)}" alt="" loading="lazy">` : svgIcon(DC_IC.grid, 22)}</span><span class="co-l"><strong>${esc(d.name)}</strong><small class="muted">${d.items} item${d.items === 1 ? '' : 's'}${d.floors > 1 ? ` on ${d.floors} plans` : ''} · Edited ${dcWhen(d.updatedAt)}</small></span></a>${right}</div>`;
const dlShell = (phone, btn, body) => (phone ? `<section class="md-block dl-card"><div class="md-lh"><h2 class="md-sh" style="margin:0">Designs</h2>${btn}</div>${body}</section>` : `<div class="qcard dl-card"><div class="qcard-h"><h2>Designs</h2>${btn}</div>${body}</div>`);

function designJobCard(j, phone) {
  if (!dlOn()) return ''; const L = ((D.docDesigns || {}).designs) || [];
  const btn = phone ? `<button type="button" class="md-plus" data-act="dlAdd" data-job="${j.id}" aria-label="Add a design">${CHEV('M12 5v14M5 12h14')}</button>` : `<button type="button" class="btn alt" data-act="dlAdd" data-job="${j.id}">+ Design</button>`;
  return dlShell(phone, btn, L.map((d) => dlRow(d, `<button type="button" class="icon-btn" data-act="dlOff" data-id="${d.id}" data-job="${j.id}" data-name="${esc(d.name)}" title="Take off this job" aria-label="Take ${esc(d.name)} off this job">${svgIcon(DC_IC.x, 17)}</button>`)).join('')
    || '<p class="muted co-empty">No design on this job yet. Add the plan here so the crew can open it on site.</p>');
}
// the invoice shows the designs on its jobs; the client sees one only once it's switched on here
function designInvoiceCard(d, phone) {
  const L = ((D.docDesigns || {}).designs) || []; if (!dlOn() || !L.length) return '';
  return dlShell(phone, '', L.map((x) => dlRow(x, canDo('invoices') ? `<button type="button" class="btn alt sm" data-act="dlShow" data-id="${x.id}" data-inv="${d.id}" data-on="${x.onInvoice ? '' : '1'}">${x.onInvoice ? 'Hide from client' : 'Show to client'}</button>` : '')).join('')
    + `<p class="muted dl-p">${L.some((x) => x.onInvoice) ? 'The client’s invoice page has a link to the plan. They can look at it, without prices or crew notes.' : 'The client doesn’t see the plan on this invoice.'}</p>`);
}
A.dlShow = async (d, el) => { el.disabled = true; try { await api('POST', `/api/designs/${d.id}/invoice`, { invoiceId: d.inv, on: d.on === '1' }); toast(d.on === '1' ? 'The client can see the plan on this invoice' : 'Hidden from the client'); refresh(); } catch (e) { el.disabled = false; toast(e.message, true); } };
A.dlOff = async (d) => { if (!confirm(`Take “${d.name}” off this job? The design stays in the Design Center.`)) return; await api('POST', `/api/designs/${d.id}/job`, { jobId: d.job, on: false }); toast('Taken off this job'); refresh(); };
A.dlAdd = async (o) => {
  const j = byId(D.jobs, o.job); if (!j) return; const have = new Set((((D.docDesigns || {}).designs) || []).map((x) => x.id));
  const { designs } = await api('GET', '/api/designs'); const L = designs.filter((x) => !have.has(x.id) && (!x.clientId || x.clientId === j.clientId)).sort((a, b) => !a.clientId - !b.clientId); // this client's first, then ones without a client
  if (!L.length) return A.dcNew({ job: j.id });
  const mb = modal('Add a design to this job', `<div class="dl-pick">${L.map((x) => `<button type="button" class="dl-row" data-pick="${x.id}"><span class="dl-pic">${x.thumb ? `<img src="${esc(x.thumb)}" alt="" loading="lazy">` : svgIcon(DC_IC.grid, 22)}</span><span class="co-l"><strong>${esc(x.name)}</strong><small class="muted">${esc([x.clientId ? '' : 'No client yet', x.address].filter(Boolean).join(' · ') || `Edited ${dcWhen(x.updatedAt)}`)}</small></span></button>`).join('')}</div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button type="button" class="btn" data-act="dcNew" data-job="${j.id}">Start a new design</button></div>`);
  $('.dl-pick', mb).addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pick]'); if (!b) return; $$('[data-pick]', mb).forEach((x) => { x.disabled = true; });
    try { await api('POST', `/api/designs/${b.dataset.pick}/job`, { jobId: j.id, on: true }); closeModal(); toast('Design added to this job'); refresh(); }
    catch (x) { toast(x.message, true); $$('[data-pick]', mb).forEach((y) => { y.disabled = false; }); }
  });
};
