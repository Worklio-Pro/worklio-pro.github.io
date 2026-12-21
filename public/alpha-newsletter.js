// Alpha → Messages → Newsletter (lib/newsletter.js): the website's email list. The pop-up's words and when it opens, the people who
// signed up, and updates sent to them. Loaded after platform.js and uses its helpers (A, api, modal, closeModal, toast, esc, $, fmtDate).
let NL = null;
const NL_ST = { confirmed: ['Subscribed', 'ok'], pending: ['Waiting to confirm', 'wait'], unsubscribed: ['Unsubscribed', ''], bounced: ['Bounced', ''] };
const nlBox = () => $('#newsletter');
const nlSet = (r) => { NL = r; if (nlBox()) newsletterCard(nlBox()); return r; };
let nlFilter = 'confirmed';
const nlWhen = (s) => (s ? new Date(s).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');

function newsletterCard(box) {
  if (!NL) { box.innerHTML = '<h2>Newsletter</h2><p class="muted">Loading…</p>'; api('GET', '/api/platform/newsletter').then(nlSet).catch((x) => toast(x.message, true)); return; }
  const s = NL.settings; const c = NL.counts; const subs = NL.subs.filter((x) => nlFilter === 'all' || x.status === nlFilter);
  box.innerHTML = `<div class="lc-head"><h2>Newsletter</h2><div class="acts"><a class="btn alt sm" href="${nlPrevUrl('general')}" target="_blank" rel="noopener">Preview pop-up ↗</a><button type="button" class="btn alt sm" data-act="nlSettings">Pop-up and email settings</button><button type="button" class="btn sm" data-act="nlWrite">Write an update</button></div></div>
<p class="muted" style="margin-top:0">Visitors to your website sign up in a pop-up, confirm by email, then get the updates you send from here.</p>
${s.on ? '' : '<div class="note">The pop-up is off, so no one can sign up yet. Turn it on in <strong>Pop-up and email settings</strong>.</div>'}
${s.address ? '' : '<div class="note">Add your mailing address in <strong>Pop-up and email settings</strong> before you send an update. The law (CAN-SPAM) asks for one in every marketing email.</div>'}
<p class="muted" style="font-size:13px">${NL.ses ? 'Updates go out through Amazon SES, apart from the mail server that sends sign-up and password emails.' : 'Amazon SES isn’t set up (Settings → Integrations → Email campaigns), so updates go out through your regular mail server, about 40 a minute. Fine for a small list.'}</p>
<div class="stats"><div class="card"><div class="l">Subscribed</div><div class="v">${c.confirmed}</div></div><div class="card"><div class="l">Waiting to confirm</div><div class="v">${c.pending}</div></div><div class="card"><div class="l">Unsubscribed</div><div class="v">${c.unsubscribed}</div></div><div class="card"><div class="l">Bounced</div><div class="v">${c.bounced}</div></div></div>
<h3 class="hc-h3" style="margin-top:18px">Updates sent</h3>
${NL.issues.length ? `<div class="tablewrap"><table class="acc"><thead><tr><th>Subject</th><th>Sent</th><th>Went to</th><th></th></tr></thead><tbody>${NL.issues.map((i) => `<tr><td class="nm">${esc(i.subject)}${i.lastError ? `<div class="sm">Last error: ${esc(i.lastError)}</div>` : ''}</td><td class="sm">${nlWhen(i.at)}</td>
<td>${i.status === 'sending' ? `<span class="pf-chip wait">Sending ${i.sent + i.failed} of ${i.total}</span>` : `${i.sent} of ${i.total}`}<div class="sm">${[i.failed ? `${i.failed} didn’t send` : '', i.bounced ? `${i.bounced} bounced` : '', i.complained ? `${i.complained} marked as spam` : ''].filter(Boolean).join(' · ')}</div></td>
<td><button type="button" class="btn alt sm" data-act="nlCopy" data-id="${i.id}" title="Start a new update from this one">Copy</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nothing sent yet.</p>'}
<div class="lc-head" style="margin-top:18px"><h3 class="hc-h3" style="margin:0">People</h3><div class="acts"><select data-nl-filter aria-label="Show">${[['confirmed', 'Subscribed'], ['pending', 'Waiting to confirm'], ['unsubscribed', 'Unsubscribed'], ['bounced', 'Bounced'], ['all', 'Everyone']].map(([k, l]) => `<option value="${k}" ${nlFilter === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${NL.total ? '<a class="btn alt sm" href="/api/platform/newsletter/export" download>Download CSV</a>' : ''}</div></div>
${subs.length ? `<div class="tablewrap"><table class="acc"><thead><tr><th>Email</th><th>Status</th><th>Signed up</th><th>On page</th><th></th></tr></thead><tbody>${subs.map((x) => `<tr><td class="nm">${esc(x.email)}</td><td><span class="pf-chip ${NL_ST[x.status][1]}">${NL_ST[x.status][0]}</span>${x.confirmedAt && x.status === 'confirmed' ? `<div class="sm">Confirmed ${fmtDate(x.confirmedAt)}</div>` : ''}</td><td class="sm">${fmtDate(x.at)}</td><td class="sm">${esc(x.page || '—')}${x.gift ? `<div>Gift: ${esc(x.gift)}</div>` : ''}</td>
<td><button type="button" class="btn alt sm" data-act="nlRemove" data-id="${x.id}" aria-label="Remove ${esc(x.email)}">Remove</button></td></tr>`).join('')}</tbody></table></div>${NL.total > NL.subs.length ? `<p class="muted">Showing the latest ${NL.subs.length} of ${NL.total}. Download the CSV for everyone.</p>` : ''}` : '<p class="muted">No one here yet.</p>'}`;
  $('[data-nl-filter]', box).addEventListener('change', (e) => { nlFilter = e.target.value; newsletterCard(box); });
  if (NL.sending) setTimeout(() => { if (nlBox() && NL.sending) api('GET', '/api/platform/newsletter').then(nlSet).catch(() => {}); }, 5000); // the count goes up while it sends
}

// where Alpha's preview of each kind of page opens (an example industry for the industry wording)
const NL_PREVIEW = { general: '/home', industry: '/industries/hvac', pricing: '/pricing', guides: '/guides' };
const nlPrevUrl = (k) => (k === 'general' && !/^(localhost|127\.)/.test(location.hostname) ? '/' : NL_PREVIEW[k]) + '?news=preview';
let nlKind = 'general';
A.nlSettings = () => {
  const s = NL.settings; const K = NL.kinds; const pages = structuredClone(s.pages);
  const m = modal('Pop-up and email settings', `<form id="nls">
<label class="switchline"><input type="checkbox" name="on" ${s.on ? 'checked' : ''}> Show the sign-up pop-up on the website</label>
<p class="muted" style="font-size:13px;margin:-4px 0 12px">It opens once per visitor. If they close it, it stays away for 30 days; once they sign up, it doesn’t come back. On phones it’s a card at the bottom of the screen.</p>
<h3 class="hc-h3">When it opens</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Whichever comes first.</p>
<label class="switchline"><input type="checkbox" name="scroll" ${s.scroll ? 'checked' : ''}> When they’ve scrolled halfway down the page</label>
<label class="switchline"><input type="checkbox" name="exit" ${s.exit ? 'checked' : ''}> When they’re about to leave (the mouse heads for the browser’s tabs; computers only)</label>
<label>After this many seconds on a page (0 for never)<input name="delay" type="number" min="0" max="600" value="${s.delay}"></label>
<h3 class="hc-h3" style="margin-top:16px">What it says</h3>
<div class="hc-seg" role="tablist" id="nlKinds">${Object.entries(K).map(([k, d]) => `<button type="button" role="tab" data-k="${k}" class="${k === nlKind ? 'on' : ''}" aria-selected="${k === nlKind}">${esc(d.label)}</button>`).join('')}</div>
<div id="nlKind" style="margin-top:10px"></div>
<h3 class="hc-h3" style="margin-top:16px">Emails</h3>
<label>From name on updates<input name="fromName" maxlength="80" value="${esc(s.fromName)}" placeholder="${esc(D.settings.productName)}"></label>
<label>Mailing address (at the bottom of every update)<input name="address" maxlength="300" value="${esc(s.address)}" placeholder="Street, city, state, ZIP, or a PO box"></label>
<p class="muted" style="font-size:13px;margin:-4px 0 12px">The confirm email and the gift email are in Messages → Email templates, under Emails to website visitors.</p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`, { wide: true });
  const f = $('#nls', m); const box = $('#nlKind', m);
  const keep = () => { const o = pages[nlKind]; box.querySelectorAll('[data-pf]').forEach((i) => { o[i.dataset.pf] = i.value; }); };
  const draw = () => {
    const d = K[nlKind]; const o = pages[nlKind];
    const saleNote = nlKind === 'pricing' ? (NL.sale ? `<div class="note">A sale is on now: <strong>${esc(NL.sale.name)}</strong>${NL.sale.spots == null ? '' : `, ${NL.sale.spots} spot${NL.sale.spots === 1 ? '' : 's'} left`}. The pricing page uses this wording.</div>` : '<div class="note">No plan has a sale on right now, so the pricing page uses the Most pages wording.</div>') : '';
    box.innerHTML = `<p class="muted" style="font-size:13px;margin:0 0 10px">${esc(d.note)}</p>${saleNote}
<label>Heading<input data-pf="title" maxlength="90" value="${esc(o.title)}"></label>
<label>Text<textarea data-pf="text" maxlength="320" rows="3">${esc(o.text)}</textarea></label>
<div class="row"><label>Button<input data-pf="button" maxlength="30" value="${esc(o.button)}"></label>
<label>Free gift (optional)<input data-pf="gift" maxlength="80" value="${esc(o.gift)}" placeholder="e.g. free estimate template"></label></div>
<label>Link to the gift<input data-pf="giftUrl" maxlength="300" value="${esc(o.giftUrl)}" placeholder="/tools/estimate-template or https://…"></label>
<p class="muted" style="font-size:13px;margin:-4px 0 10px">The gift is emailed to them as soon as they confirm, and shown in the pop-up as “Free: …”. Leave it empty for no gift.</p>
<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn alt sm" href="${nlPrevUrl(nlKind)}" target="_blank" rel="noopener">Preview on ${esc(NL_PREVIEW[nlKind])} ↗</a><button type="button" class="btn alt sm" data-nl-reset>Use the suggested wording</button></div>
<p class="muted" style="font-size:12px;margin:6px 0 0">Preview shows what’s saved, so save first to see changes.</p>`;
    $('[data-nl-reset]', box).addEventListener('click', () => { pages[nlKind] = { ...d.defaults }; draw(); });
  };
  $('#nlKinds', m).addEventListener('click', (e) => {
    const t = e.target.closest('[data-k]'); if (!t) return; keep(); nlKind = t.dataset.k;
    m.querySelectorAll('#nlKinds button').forEach((x) => { x.classList.toggle('on', x === t); x.setAttribute('aria-selected', String(x === t)); }); draw();
  });
  draw();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); keep(); const b = { on: f.on.checked, scroll: f.scroll.checked, exit: f.exit.checked, delay: f.delay.value, fromName: f.fromName.value, address: f.address.value, pages };
    try { nlSet(await api('PUT', '/api/platform/newsletter/settings', b)); closeModal(); toast('Saved'); } catch (x) { toast(x.message, true); }
  });
};

A.nlWrite = (d = {}, from) => {
  const src = from || { subject: '', body: '' };
  const m = modal('Write an update', `<div class="em-grid"><div><label>Subject<input name="subject" maxlength="200" value="${esc(src.subject)}" placeholder="e.g. New: send quotes from your phone"></label>
<label>Message<textarea name="body" class="hc-body em-body" rows="16" spellcheck="true" placeholder="# A short heading&#10;&#10;Hi there,&#10;&#10;What’s new…">${esc(src.body)}</textarea></label>
<details class="hc-cheat"><summary>Formatting</summary><ul><li><code># Heading</code> on the first line is the big title</li><li>Leave a blank line between paragraphs</li><li><code>**bold**</code> for bold</li><li><code>[Button text](https://…)</code> on its own line is a button; inside a sentence it’s a link</li><li><code>&gt; text</code> puts it in a shaded box</li></ul></details>
<p class="muted" style="font-size:13px">The unsubscribe link and your mailing address are added at the bottom.</p></div>
<div><div class="hc-bodyhead"><span>Preview</span></div><div class="em-psubj" id="nlSubj"></div><iframe id="nlFrame" class="em-frame" title="Email preview" sandbox=""></iframe></div></div>
<div class="foot"><span style="margin-right:auto"><button type="button" class="btn alt" data-act="nlTest">Send test to me</button></span><button type="button" class="btn alt" data-act="nlCancel">Cancel</button><button type="button" class="btn" data-act="nlSend">Send to ${NL.counts.confirmed} subscriber${NL.counts.confirmed === 1 ? '' : 's'}</button></div>`, { wide: true, sticky: true });
  m.classList.add('em'); m.id = 'nlEd';
  let seq = 0; let t = 0;
  const preview = async () => { const n = ++seq; try { const r = await api('POST', '/api/platform/newsletter/preview', nlVals()); if (n !== seq || !document.body.contains(m)) return; $('#nlSubj', m).textContent = r.subject || '(no subject)'; $('#nlFrame', m).srcdoc = r.html; } catch (x) { /* shown on send */ } };
  m.addEventListener('input', () => { clearTimeout(t); t = setTimeout(preview, 350); }); preview();
  m.nlDirty = () => { const v = nlVals(); return v.subject !== src.subject || v.body !== src.body; };
};
const nlVals = () => { const m = $('#nlEd'); return { subject: $('[name=subject]', m).value, body: $('[name=body]', m).value }; };
A.nlCancel = () => { const m = $('#nlEd'); if (m && m.nlDirty() && !confirm('Throw away this update?')) return; closeModal(); };
A.nlTest = async () => { try { const r = await api('POST', '/api/platform/newsletter/test', nlVals()); NL = r; toast(`Test sent to ${r.test.to}`); } catch (x) { toast(x.message, true); } };
A.nlSend = async () => {
  const v = nlVals(); const n = NL.counts.confirmed;
  if (!v.subject.trim() || !v.body.trim()) return toast('Write a subject and a message', true);
  if (!confirm(`Send “${v.subject.trim()}” to ${n} subscriber${n === 1 ? '' : 's'} now?\n\nThis can’t be undone.`)) return;
  try { nlSet(await api('POST', '/api/platform/newsletter/send', v)); closeModal(); toast('Sending your update'); } catch (x) { toast(x.message, true); }
};
A.nlCopy = async (d) => { try { const i = await api('GET', `/api/platform/newsletter/issues/${encodeURIComponent(d.id)}`); A.nlWrite({}, { subject: i.subject, body: i.body }); } catch (x) { toast(x.message, true); } };
A.nlRemove = async (d) => {
  const x = NL.subs.find((s) => s.id === d.id); if (!x || !confirm(`Remove ${x.email} from the list?\n\nThey won’t get updates. To keep a record that they unsubscribed, leave them on the list instead.`)) return;
  try { nlSet(await api('DELETE', `/api/platform/newsletter/subs/${encodeURIComponent(d.id)}`)); toast('Removed'); } catch (e) { toast(e.message, true); }
};
