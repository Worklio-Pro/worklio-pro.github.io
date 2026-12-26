'use strict';
/* ===== helpers ===== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// the More actions menu button on desktop pages: just the three dots, named for screen readers and on hover
const MORE_SUM = `<summary class="btn alt icon-more" aria-label="More actions" title="More actions"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></summary>`;
const parseD = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
// multi-day jobs: date is the first day, endDate the last; skipWeekends leaves out Saturdays and Sundays in between (same rules as the server)
const jobEndDay = (j) => (j && j.date && j.endDate && j.endDate > j.date ? j.endDate : (j && j.date) || '');
// separate visits: days [{ date, startTime, endTime, anytime }] (2+, by date), each visit at its own time; the job's date and times are the first visit's
const hasVisits = (j) => !!(j && Array.isArray(j.days) && j.days.length > 1);
const jobOn = (j, day) => (hasVisits(j) ? j.days.some((v) => v.date === day) : !!(j && j.date) && day >= j.date && day <= jobEndDay(j) && (day === j.date || !j.skipWeekends || ![0, 6].includes(parseD(day).getDay())));
// the job as it runs on one day: that visit's times, otherwise the job's own
const jobAt = (j, day) => { const v = hasVisits(j) && j.days.find((x) => x.date === day); return v ? { ...j, startTime: v.startTime, endTime: v.endTime, anytime: !!(v.anytime || j.allDay), ...(v.staffIds && v.staffIds.length ? { staffIds: v.staffIds } : {}) } : j; }; // a visit with its own team
const jobDayList = (j) => { if (hasVisits(j)) return j.days.map((v) => v.date); const out = []; if (!j || !j.date) return out; for (let d = parseD(j.date); out.length < 62; d = addDays(d, 1)) { const k = ymd(d); if (k > jobEndDay(j)) break; if (jobOn(j, k)) out.push(k); } return out; };
const jobDayOf = (j, day) => { const L = jobDayList(j); return L.length > 1 && L.includes(day) ? `${hasVisits(j) ? 'Visit' : 'Day'} ${L.indexOf(day) + 1} of ${L.length}` : ''; };
const jobDates = (j) => (!j.date ? 'No date' : hasVisits(j) ? `${j.days.length} visits · ${fmtDate(j.date)} – ${fmtDate(jobEndDay(j))}` : jobEndDay(j) > j.date ? `${fmtDate(j.date)} – ${fmtDate(jobEndDay(j))}` : fmtDate(j.date));
// regional settings (App Settings): first day of the week, date format, 12/24-hour time
const weekStartDay = () => (company.weekStart === 'sun' ? 0 : 1);
const dayInWeek = (d) => (d.getDay() - weekStartDay() + 7) % 7; // 0 = first column of the calendar
const startOfWeek = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -dayInWeek(x)); };
const fmtDate = (s) => {
  if (!s) return '';
  const [y, m, d] = s.slice(0, 10).split('-'); const f = company.dateFormat;
  return f === 'MM/DD/YYYY' ? `${m}/${d}/${y}` : f === 'DD/MM/YYYY' ? `${d}/${m}/${y}` : f === 'YYYY-MM-DD' ? `${y}-${m}-${d}` : parseD(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
const fmtTime = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return company.timeFormat === '24' ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const monthLabel = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }); };
const byId = (arr, id) => (arr || []).find((x) => x.id === id);
// overnight: a timed job or visit whose end time is earlier than its start time ends the next morning (e.g. 10 PM – 6 AM)
const overnight = (j) => !!(j && !j.anytime && !j.allDay && j.startTime && j.endTime && j.endTime < j.startTime);
const nextDay = (j) => (overnight(j) ? ' (next day)' : '');
// a job's End field: says "Ends the next day" while it's earlier than the Start field next to it
const overnightHint = (end) => { const box = end.closest('.jv-row, .row3, .m-two, form'); const st = box && box.querySelector('[name=startTime], [data-v=startTime]'); if (!st) return;
  let tip = end.parentElement.querySelector('.ovn-tip'); const f = end.closest('form'); const row = end.closest('.jv-row'); const ticked = (sel, el) => !!(el && el.querySelector(sel + ':checked'));
  const noTime = ticked('[name=allDay]', f) || (row ? ticked('[data-v=anytime]', row) : ticked('[name=anytime]', f)); // Anytime / All day: its times don't count
  const on = !noTime && !end.disabled && !st.disabled && !!end.value && !!st.value && end.value < st.value;
  if (on && !tip) { tip = document.createElement('small'); tip.className = 'ovn-tip muted'; tip.textContent = 'Ends the next day'; end.insertAdjacentElement('afterend', tip); } if (tip) tip.hidden = !on; };
const overnightNear = (t) => { const box = t.closest('.jv-row, .row3, .m-two, form'); if (box) box.querySelectorAll('[data-overnight]').forEach(overnightHint); };
['input', 'change'].forEach((ev) => document.addEventListener(ev, (e) => { const t = e.target; if (t.matches && t.matches('input[type=time], input[type=checkbox]')) { const f = t.closest('form'); if (f) setTimeout(() => f.querySelectorAll('[data-overnight]').forEach(overnightHint)); else overnightNear(t); } })); // Anytime / All day turn the times off
// an existing overnight job's form shows the note as soon as it opens
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) (n.matches('[data-overnight]') ? [n] : n.querySelectorAll('[data-overnight]')).forEach(overnightHint); }).observe(document.documentElement, { childList: true, subtree: true });
const endOfDay = (j) => (overnight(j) ? '24:00' : j.endTime); // how far it runs on the day it starts, for overlap checks
const hoursOf = (j) => { const [a, b] = [j.startTime, j.endTime].map((t) => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; }); return Math.max(0, (b - a + (overnight(j) ? 1440 : 0)) / 60); };
const badge = (s) => `<span class="badge ${esc(s)}">${esc(s === 'device' ? 'from phone' : s)}</span>`; // device: a text sent from the sender's own messaging app
// US phone numbers as (123) 456-7890 while typing; numbers starting with + (international) are left alone
const fmtUsPhone = (s) => {
  if (/^\s*\+/.test(s)) return s;
  let d = String(s || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); d = d.slice(0, 10);
  return d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d.length ? `(${d}` : '';
};

async function api(method, url, body) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && !url.startsWith('/api/auth/')) { location.href = '/login?next=' + encodeURIComponent(location.pathname + location.search); throw new Error('Please log in'); } // session ended
  if (!r.ok) { let m = 'Request failed'; let j = {}; try { j = await r.json(); m = j.error || m; } catch (e) { /* ignore */ } if (j.paused) toPlans(); throw Object.assign(new Error(m), { data: j }); }
  return r.json();
}
// a paused account (company.account.paused) is read-only: owners and admins who try to create, change or delete something
// go to Account and billing to choose a plan; everyone else sees a note to contact their owner or admin instead of the page
const pausedNow = () => !!(company.account && company.account.paused);
const PAUSED_FREE = ['/settings/billing', '/profile', '/settings/preferences', '/settings/support-access']; // pages that still work as normal
const PAUSED_ACTS = /^(batchInvoice|new|edit|add|del|delete|rm|remove|save|create|mark|approve|collect|complete|reopen|merge|import|runImport|upload|send|setDeposit|undoDeposit|quoteToJob|jobInvoice|jobRemind|jobRequestOff|requestOff|manageStaff|tm(Invite|Revoke|HoursEdit)|role(Add|Rm|Save|Tick)|disc(Save|Delete)|rev(Edit|Delete)|sp(Drop|Move|Remove)|social(Connect|Disconnect|Choose)|connectStripe|pay(Bank|Disable|StripeRetry)|pdRefund|toDecide|toCancel|bookingSave|primaryDomain|checkDomain|resetTpl|importTemplate|clientDupes)/;
// what a paused account is told, by why it's paused: most reasons the business fixes itself (choose a plan, or update the card);
// only an account paused by the platform is told to get in touch. btn: the button's label (Explore plans / Update billing), or '' for none
function pausedMsg(pz) {
  const product = esc((company.account && company.account.productName) || 'Worklio Pro'); const ce = company.account && company.account.contactEmail; const on = pz.on ? esc(fmtDate(pz.on)) : '';
  const contact = ce ? `<a href="mailto:${esc(ce)}">${esc(ce)}</a>` : 'us';
  return {
    trial: { title: pz.prepaid ? `Your prepaid months ended${on ? ` on ${on}` : ''}` : `Your free trial ended${on ? ` on ${on}` : ''}`, text: `Choose a plan and pay to keep using ${product}. Your data is right where you left it.`, btn: 'Explore plans' },
    ended: { title: `Your access ended${on ? ` on ${on}` : ''}`, text: `Choose a plan and pay to keep using ${product}. Your data is right where you left it.`, btn: 'Explore plans' },
    cancelled: { title: `Your subscription ended${on ? ` on ${on}` : ''}`, text: `Choose a plan to start again. Your data is right where you left it.`, btn: 'Explore plans' },
    billing: pz.fixCard ? { title: 'We couldn’t collect your last payment', text: `Update your billing information to continue with ${product}. We’ll retry the payment right away, and your account opens again as soon as it goes through.`, btn: 'Update billing' }
      : { title: 'Your subscription ended because a payment didn’t go through', text: 'Choose a plan and add a card that works to continue. Your data is right where you left it.', btn: 'Explore plans' },
    platform: { title: 'Your account is paused', text: `${product} paused this account. Contact ${contact} to reopen it.`, btn: '' },
  }[pz.reason] || { title: 'Your account is paused', text: `Contact ${contact} to reopen it.`, btn: '' };
}
// a paused account: every page is blurred behind a box saying why, except the pages that still work (PAUSED_FREE), so an owner
// or admin can still choose a plan in Account and billing. Everyone else is told to ask their owner or admin.
function pausedOverlay(path, portal) {
  let ov = $('#pausedOv'); const show = !portal && pausedNow() && !(isAdminMe() && PAUSED_FREE.includes(path));
  document.body.classList.toggle('is-paused', show);
  [...document.body.children].forEach((el) => { if (el.id !== 'pausedOv' && el.id !== 'toast' && el.tagName !== 'SCRIPT') el.inert = show; }); // nothing behind the box can be clicked or tabbed to
  if (!show) { if (ov) ov.remove(); return; }
  if (!ov) { ov = document.createElement('div'); ov.id = 'pausedOv'; ov.className = 'paused-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'pausedT'); document.body.appendChild(ov); }
  const admin = isAdminMe(); const m = admin ? pausedMsg(company.account.paused) : { title: 'Your company’s account is paused', text: `You can’t use ${esc(company.name || 'your company')}’s account right now. Contact your company owner or admin to get it running again.`, btn: '' };
  ov.innerHTML = `<div class="paused-box"><span class="paused-ic">${svgIcon(ICONS.shield, 26)}</span><h2 id="pausedT">${m.title}</h2><p>${m.text}</p>
<div class="paused-acts">${m.btn ? `<a class="btn" href="/settings/billing" data-link>${m.btn}</a>` : ''}<button type="button" class="btn alt" data-act="logout">Log out</button></div></div>`;
  const b = $('.btn', ov); if (b) b.focus();
}
function toPlans() {
  if (!isAdminMe()) return;
  closeModal(); if (curPath() !== '/settings/billing') navigate('/settings/billing');
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !pausedNow() || !isAdminMe() || PAUSED_FREE.includes(curPath()) || el.closest('#topbar, #side, #bnav, #helpPanel') || !PAUSED_ACTS.test(el.dataset.act)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  toast('Your account is paused. Choose a plan to make changes again.', true); toPlans();
}, true);
// Add to Home Screen: shown once per phone, after logging in, until it's installed or dismissed. Android's browser can install from the page (beforeinstallprompt);
// on an iPhone only Safari's Share menu can, so it shows the steps. Never inside the installed app, and never on a client's portal.
let installEvt = null;
const INSTALL_KEY = 'installPrompt'; let installDone = false;
const installSeen = () => { if (installDone) return true; try { return !!localStorage.getItem(INSTALL_KEY); } catch (e) { return false; } };
const installHide = () => { installDone = true; try { localStorage.setItem(INSTALL_KEY, new Date().toISOString()); } catch (e) { /* remembered for this visit only */ } $('#installBar').hidden = true; };
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// pull to refresh in the app installed on the Home Screen (a phone's browser has its own): at the top of a page, pull down and let go to reload it
(function pullToRefresh() {
  const GO = 70; const MAX = 110; let y0 = null; let d = 0; let el = null;
  const scrolledInside = (t) => { for (let n = t; n && n !== document.body; n = n.parentElement) if (n.scrollTop > 0) return true; return false; };
  const blocked = (t) => !phoneMq.matches || !isStandalone() || window.scrollY > 0 || scrolledInside(t) || !!document.querySelector('.mpage, #msheet, #overlay, #side.open, #helpPanel.open, .mprev');
  const show = (px) => {
    if (!el) { el = document.createElement('div'); el.id = 'ptr'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>'; document.body.append(el); }
    el.classList.toggle('go', px >= GO); el.style.opacity = Math.min(1, px / GO);
    el.style.transform = `translate(-50%, ${px - 44}px) rotate(${px * 4}deg)`;
  };
  const hide = () => { if (el) { el.remove(); el = null; } };
  document.addEventListener('touchstart', (e) => { y0 = e.touches.length === 1 && !blocked(e.target) ? e.touches[0].clientY : null; d = 0; }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    if (window.scrollY > 0) { y0 = null; hide(); return; }
    d = Math.min(MAX, Math.max(0, (e.touches[0].clientY - y0) * 0.5));
    if (d > 4) show(d); else hide();
  }, { passive: true });
  const end = () => {
    if (y0 === null) return; y0 = null;
    if (d >= GO && el) { el.classList.add('spin'); el.style.transform = 'translate(-50%, 30px)'; el.style.opacity = 1; location.reload(); } else hide();
  };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', () => { y0 = null; hide(); });
})();
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isPhone = () => matchMedia('(max-width:900px) and (pointer:coarse)').matches;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (me && !$('#installBar').hidden) showInstallBar(false); const c = document.getElementById('installCard'); if (c) c.innerHTML = installCard(false); });
window.addEventListener('appinstalled', installHide);
const IOS_SHARE = '<svg class="ib-share" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Share"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
const IOS_ADD = '<svg class="ib-share" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
const IB_BADGE = '<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-.9 2.9.9 2.9-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9-2.5-1.7.9-2.9-.9-2.9 2.5-1.7.9-2.9 3 .2z"/><path d="m8.5 12.2 2.3 2.3 4.7-4.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// every iPhone browser adds to the Home Screen from its Share menu, which each one keeps in a different place; apps' built-in browsers can't, so they're sent to Safari.
// Returns the two steps, or one sentence when there's nothing to tap in this browser.
function iosSteps() {
  const ua = navigator.userAgent; const add = `Tap ${IOS_ADD} <strong>Add to Home Screen</strong>`;
  if (/FBAN|FBAV|Instagram|LinkedInApp|GSA\//.test(ua)) return 'Open this page in Safari, then tap <strong>Share</strong> and <strong>Add to Home Screen</strong>.';
  if (/CriOS/.test(ua)) return [`Tap ${IOS_SHARE} <strong>Share</strong> in the address bar (or the ⋯ menu)`, add];
  if (/EdgiOS/.test(ua)) return [`Tap ⋯, then ${IOS_SHARE} <strong>Share</strong>`, add];
  if (/FxiOS/.test(ua)) return [`Tap ☰, then ${IOS_SHARE} <strong>Share</strong>`, add];
  return [`Tap ${IOS_SHARE} <strong>Share</strong> (in the ⋯ menu if you don’t see it)`, add];
}
// the "official app" card: the Home Screen banner, and Settings → Preferences (closable only as the banner)
function installCard(closable) {
  const name = esc((company.account && company.account.productName) || 'Worklio Pro');
  const how = installEvt ? null
    : isIos() ? iosSteps()
    : isPhone() ? ['Tap <strong>⋮</strong> in your browser', 'Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>']
    : `On your phone, sign in at <strong>${esc(location.host)}</strong>, then open <strong>Settings → Preferences</strong> and follow the steps there.`;
  const steps = !how ? '' : Array.isArray(how) ? `<ol class="ib-steps">${how.map((h) => `<li>${h}</li>`).join('')}</ol>` : `<p class="ib-note">${how}</p>`;
  return `<div class="ib-head"><img class="ib-icon" src="/apple-touch-icon.png" alt="" width="52" height="52">
<div class="ib-meta"><strong class="ib-name">${name}</strong><span class="ib-badge">${IB_BADGE}Official app</span><span class="ib-sub">Free · Opens full screen from your Home Screen</span></div>
${installEvt ? '<button type="button" class="ib-get" data-act="installApp">Install</button>' : ''}${closable ? '<button type="button" class="ib-x" data-act="installLater" aria-label="Not now">×</button>' : ''}</div>${steps}`;
}
function showInstallBar(portal) {
  const bar = $('#installBar');
  bar.hidden = portal || !me || isStandalone() || !isPhone() || installSeen();
  if (!bar.hidden) bar.innerHTML = installCard(true);
}
function toast(msg, err) {
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  $('#toast').appendChild(t); setTimeout(() => t.remove(), err ? 6000 : 3200);
}
function modal(title, html, wide) {
  closeModal();
  const o = document.createElement('div'); o.className = 'overlay'; o.id = 'overlay';
  o.innerHTML = `<div class="modal ${wide ? 'wide' : ''}"><div class="mh"><h3>${esc(title)}</h3><button class="x" data-act="closeModal" aria-label="Close">×</button></div><div class="mb">${html}</div></div>`;
  o.addEventListener('mousedown', (e) => { if (e.target === o && !o.querySelector('[data-sticky]')) closeModal(); }); // [data-sticky]: don't lose work (e.g. a signature) to a stray click
  document.body.appendChild(o); return $('.mb', o);
}
function closeModal() { const o = $('#overlay'); if (o) o.remove(); }
// the thank-you popup after a Founding Supporter code is claimed (me.supporterThanks, from /api/auth/me): shown once, then the app tour if it's due
function supporterThanks() {
  const i = me.supporterThanks; me.supporterThanks = null; api('POST', '/api/account/supporter-thanks', {}).catch(() => {});
  const product = (company.account && company.account.productName) || 'Worklio Pro';
  const b = modal(`Thank you for backing ${product}!`, `<p>Your supporter code is in: <strong>${esc(i.months)} months of ${esc(i.plan)}</strong>, prepaid until <strong>${esc(i.until)}</strong>. No card needed until then.</p>
<div class="sup-good"><strong>Good news: your price is locked in.</strong>
<p>When your prepaid months end, you keep the Founding Supporter price of <strong>${esc(i.after || 'the price you have today')}</strong>${i.regular ? ` instead of the regular ${esc(i.regular)}` : ''}, for as long as you stay on ${esc(i.plan)}.</p>
${i.logins ? `<p>Your plan also keeps <strong>${esc(i.logins.yours)} team logins</strong> for good (${esc(i.plan)} normally includes ${esc(i.logins.usual)}).</p>` : ''}
${i.crew ? '<p>As a Founding Crew backer, we’ll be in touch to set up your account for you and book your team’s 1-hour training call.</p>' : ''}</div>
<p class="muted">We’ve emailed you a copy. Thank you for believing in us early.</p>
<div class="actions"><button type="button" class="btn" id="supThanksGo">Let’s go</button></div>`);
  $('#supThanksGo', b).addEventListener('click', () => { closeModal(); if (me && me.tourNew && typeof startTour === 'function') startTour(); });
}

/* ===== state + data ===== */
let D = {}; let company = {};
// lists this login's role can't read (the server would refuse) load as empty
async function loadAll() {
  const names = ['clients', 'services', 'staff', 'quotes', 'jobs', 'invoices', 'expenses', 'tasks', 'events'];
  const res = await Promise.all(names.map((n) => (me && me.collections && !me.collections.includes(n) ? [] : api('GET', '/api/' + n))));
  const out = {}; names.forEach((n, i) => { out[n] = res[i]; });
  // time off (a plan feature): approved time off for the schedule and job warnings; requests waiting for whoever approves
  // each its own list, all asked for at once so a slow connection waits once, not six times
  const get = (on, path, none) => (on ? api('GET', path).catch(() => none) : none);
  const [docDesigns, subs, changeOrders, equipment, unread, clock, T] = await Promise.all([
    get(dlPath(), dlPath(), {}), // the designs on the job or invoice being opened (design-links.js)
    get(planHas('expenses') && !(me && me.collections && !me.collections.includes('expenses')), '/api/expenses/subcontractors', []), // subcontractors' emails and 1099 requests
    get(canDo('changeOrders'), '/api/change-orders', []), // change orders on jobs
    get(eqOn(), '/api/equipment', []), // what's installed at clients' properties (equipment.js)
    get(planHas('sms') && canDo('messages') && msgsOn(), '/api/messages/unread', null), // client texts nobody has opened yet (Messages)
    get(planHas('timesheets'), '/api/time/status', null), // time tracking (a plan feature): whether this login is on the clock, for the job page's Clock in / Clock out
    get(planHas('timeOff'), '/api/time-off', null),
  ]);
  Object.assign(out, { docDesigns, subs, changeOrders, equipment, clock, msgUnread: (unread || {}).n || 0, timeOff: [], timeOffWaiting: 0 });
  if (T) { out.timeOff = T.requests.filter((r) => r.status === 'approved'); out.timeOffWaiting = T.approver ? T.requests.filter((r) => r.status === 'pending' && !r.mine).length : 0; }
  return out;
}
// approved time off for this team member covering a date (and the hours, if it's part of a day)
// Holiday hours (Company Profile): the business's holiday on that day, and its hours in words
// jobs for a picker (an invoice's "Invoice for"): visits that have happened, most recent first, then upcoming ones, soonest first
const jobsRecentFirst = () => { const today = ymd(new Date()); const past = (j) => (j.date || '') <= today;
  return [...D.jobs].sort((a, b) => past(b) - past(a) || (past(a) ? String(b.date || '').localeCompare(String(a.date || '')) : String(a.date || '').localeCompare(String(b.date || ''))) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))); };
// an invoice's "Invoice for": No job, the jobs (as above), then the site visits, most recent first. A site visit's value is "v:<visit id>"
// and saves as the invoice's visitId (jobId empty); picking a job clears visitId
const invForOpts = (sel) => { const today = ymd(new Date()); const past = (t) => (t.date || '') <= today;
  const visits = (D.tasks || []).filter((t) => t.survey).sort((a, b) => past(b) - past(a) || (past(a) ? String(b.date || '').localeCompare(String(a.date || '')) : String(a.date || '').localeCompare(String(b.date || ''))));
  const jobs = jobsRecentFirst().map((j) => `<option value="${j.id}" ${sel === j.id ? 'selected' : ''}>${esc(j.number + ' · ' + j.title)}</option>`).join('');
  const svs = visits.map((t) => `<option value="v:${t.id}" ${sel === 'v:' + t.id ? 'selected' : ''}>${esc('Site visit · ' + ((byId(D.clients, t.clientId) || {}).name || t.address || '—') + (t.date ? ' · ' + fmtDate(t.date) : ''))}</option>`).join('');
  return `<option value="">No job</option>${svs ? `<optgroup label="Jobs">${jobs}</optgroup><optgroup label="Site visits">${svs}</optgroup>` : jobs}`; };
const invForSel = (d) => (d.visitId ? 'v:' + d.visitId : d.jobId || '');
const invForBody = (b) => { const v = String(b.jobId || ''); if (v.startsWith('v:')) { b.visitId = v.slice(2); b.jobId = ''; } else if ('jobId' in b) b.visitId = ''; return b; };
// a new invoice's Client message starts with the Notes of the job or site visit it's for (sel as invForSel: a job id or "v:<visit id>")
const invForNotes = (sel) => { const v = String(sel || ''); if (!v) return '';
  if (v.startsWith('v:')) { const t = byId(D.tasks || [], v.slice(2)); return t ? (t.visitNotes || []).map((n) => String(n.text || '').trim()).filter(Boolean).join('\n\n') : ''; }
  const j = byId(D.jobs, v); return j ? String(j.internalNotes || '').trim() : ''; };
const invVisit = (d) => (d && d.visitId && (D.tasks || []).find((t) => t.id === d.visitId && t.survey)) || null;
const holidayOn = (date) => ((company && company.holidays) || []).find((h) => h.from <= date && h.to >= date);
const holHours = (h) => (h.closed ? 'Closed' : `${fmtTime(h.start)} – ${fmtTime(h.end)}`);
const offOn = (staffId, date, start, end) => (D.timeOff || []).find((r) => r.staffId === staffId && r.from <= date && r.to >= date && (!r.start || !start || (r.start < (end || start) && r.end > start)));
const clientName = (id) => (byId(D.clients, id) || {}).name || '—';
const staffDots = (ids) => (ids || []).map((id) => { const s = byId(D.staff, id); return s ? `<span title="${esc(s.name)}"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${esc(s.color)};margin-right:4px"></span>${esc(s.name)}</span>` : ''; }).join('<br>') || '<span class="muted">Unassigned</span>';
const clientOptions = (sel) => `<option value="">Select client…</option>` + D.clients.map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

/* ===== router ===== */
const PAGES = {};
const NAV = [
  ['Operations', [['/business-overview', 'Home'], ['/calendar', 'Calendar'], ['/clients', 'Clients'], ['/messages', 'Messages'], ['/quotes', 'Quotes'], ['/rentals', 'Rentals'], ['/jobs', 'Jobs'], ['/design-center', 'Design Center'], ['/timesheets', 'Timesheets'], ['/service-plans', 'Service Plans'], ['/invoices', 'Invoices']]],
  ['Money', [['/payments', 'Payments'], ['/services', 'Products & Services'], ['/expenses', 'Expenses'], ['/reports', 'Reports']]],
  ['Marketing', [['/marketing/dashboard', 'Marketing'], ['/reviews', 'Reviews'], ['/social-posts', 'Marketing'], ['/automations', 'Automations']]], // the Marketing hub, or (with it off) its pages on their own
  ['Records', [['/project-gallery', 'Project Gallery'], ['/notifications', 'Notifications Log']]],
];
// the Settings pages open in their own sidebar column (Settings at the bottom of the sidebar), in these groups
const SETTINGS_NAV = [['/settings/company', 'Company Profile'], ['/settings/business-page', 'Business Page'], ['/team', 'Manage Team'], ['/requests', 'Team Requests'], ['/settings/roles', 'Roles & Permissions'], ['/settings/workflow', 'How You Work'], ['/settings/emails', 'Message Templates'], ['/settings/job-forms', 'Checklists & Forms'], ['/settings/design-center', 'Design Center Settings'], ['/settings', 'App Settings'], ['/settings/preferences', 'Preferences'], ['/settings/import-export', 'Import & Export'], ['/settings/connections', 'Account Connections'], ['/settings/booking', 'Online Booking'], ['/settings/accounting', 'QuickBooks & Xero'], ['/marketplace', 'App Marketplace'], ['/settings/billing', 'Account and Billing'], ['/rewards', 'Refer & Earn'], ['/settings/support-access', 'Support']];
const SETTINGS_GROUPS = [['My Business', ['/settings/company', '/settings/business-page', '/profile', '/team', '/requests', '/settings/roles', '/settings/billing']], ['Business Services', ['/settings/workflow', '/settings/emails', '/settings/job-forms', '/settings/design-center', '/settings/connections', '/settings/booking', '/settings/accounting', '/marketplace']], ['Other Settings', ['/settings', '/settings/preferences', '/settings/import-export', '/rewards', '/settings/support-access']]];
const navPaths = [...NAV.flatMap(([, items]) => items.map(([p]) => p)), ...SETTINGS_NAV.map(([p]) => p)];
const curPath = () => location.pathname.replace(/\/+$/, '') || '/';
function navigate(url) { history.pushState({}, '', url); window.scrollTo(0, 0); return render(); }
function refresh() { return render(true); }
// theme: 'light' | 'dark' | 'system' (follows the OS); saved per browser, applied early by a script in index.html
const getTheme = () => { try { return localStorage.getItem('theme') || 'system'; } catch (e) { return 'system'; } };
// set the page theme without saving it (the client portal forces light this way)
function showTheme(t) {
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  const meta = document.querySelector('meta[name="color-scheme"]'); if (meta) meta.content = t === 'light' || t === 'dark' ? t : 'light dark';
}
function applyTheme(t) {
  showTheme(t);
  try { localStorage.setItem('theme', t); } catch (e) { /* private mode: still applies for this visit */ }
}
let me = null; // the logged-in staff account
// access levels (the server enforces the same rules): owner/admin see everything;
// a manager runs jobs, quotes, invoices and the Money section; a technician only views jobs (no prices), clients and the schedule
const role = () => (me && me.role) || 'owner';
// the owner and admins can do everything; anyone else has their role's permissions (Settings → Roles & Permissions), sent with /api/auth/me
const isAdminMe = () => ['owner', 'admin'].includes(role());
const canDo = (k) => isAdminMe() || !!(me && (me.perms || []).includes(k));
const OWNER_PAGES = ['/settings/billing']; // the business's subscription: the owner only
const memberCan = (path) => path === '/search' || (OWNER_PAGES.includes(path) ? role() === 'owner' || (role() === 'admin' && pausedNow()) : isAdminMe() || !!(me && me.pages && me.pages.includes(path)));
// body classes that hide what a role can't do (styles.css): .limit for anyone but owner/admin, p-<permission> for each permission
function permClasses() { const b = document.body; const lim = !isAdminMe(); b.classList.toggle('limit', lim); [...b.classList].filter((c) => c.startsWith('p-')).forEach((c) => b.classList.remove(c)); if (lim) (me && me.perms || []).forEach((k) => b.classList.add('p-' + k.replace('.', '-'))); }
// the account's plan (from /api/company): features it includes and pages it doesn't. The server enforces the same.
// Settings → How You Work: is this step part of how the business works? Nothing saved yet (older accounts) means every step shows
const flow = (k) => { const w = company && company.workflow; return !w || !w.steps || w.steps[k] !== false; };
const planHas = (f) => !(company.account && company.account.features) || company.account.features.includes(f);
// texts: until the platform can send them (Twilio), a text sent by hand opens the sender's own messaging app with the number and message
// filled in (the server answers with status 'device'). From their own phone, the client doesn't need to have agreed to texts
const phoneTexts = () => !!(company.account && company.account.phoneTexts);
// how the client agreed to texts, or that they texted STOP (server.js smsInbound): only their START turns texts back on
const smsAgreed = (c) => esc(c.smsStoppedAt ? `Texted STOP on ${fmtDate(c.smsStoppedAt.slice(0, 10))}, so no texts go to them. Only the client can turn texts back on, by texting START to the number your texts come from. ` : c.smsConsent ? `Agreed ${fmtDate(c.smsConsent.at.slice(0, 10))}${c.smsConsent.source === 'business' ? '' : c.smsConsent.source === 'text START' ? ' by texting START' : ' on the ' + c.smsConsent.source}. ` : '');
const canText = (c) => planHas('sms') && !!(c && c.phone) && (phoneTexts() || !!c.smsConsent);
const smsHref = (to, body) => `sms:${String(to || '').replace(/[^\d+]/g, '')}${body ? `?&body=${encodeURIComponent(body)}` : ''}`; // ?&body= works on iPhones, Android and Macs
// phones only open another app from a tap, and the send has waited for the server by now: so a box with the text and an Open in Messages button to tap
const openText = (x) => { const l = [].concat(x || []).filter((y) => y && y.status === 'device'); if (!l.length) return false; textReady(l); return true; };
const SMS_IC = '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>';
function textReady(l) {
  l = [].concat(l); const x = l[0]; const many = l.length > 1;
  modal('Your text is ready', `<p style="margin-top:0">Tap <strong>Open in Messages</strong>${many ? ' for each number' : ''}, then send it from there. It goes from your own phone to ${l.map((y) => esc(fmtUsPhone(y.to))).join(', ')}.</p>
<div class="tx-bubble" style="white-space:pre-wrap">${esc(x.body)}</div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Close</button>${l.map((y) => `<a class="btn" href="${esc(smsHref(y.to, y.body))}">${QI(SMS_IC)}${many ? esc(fmtUsPhone(y.to)) : 'Open in Messages'}</a>`).join('')}</div>`);
}

const planLocked = (path) => !!(company.account && (company.account.lockedPages || []).includes(path));
// owners and admins see the pages their plan leaves out in the menus, with a lock; opening one shows what it does and how to get it
const showLocked = () => isAdminMe();
const msgsOn = () => !(company.account && company.account.messagesOn === false); // Alpha can turn the Messages inbox off for everyone
// App Settings → General → Service plans (company.servicePlans, on unless turned off): off hides the page, its menu item, the client page card and the report
const spOn = () => company.servicePlans !== false;
// Equipment rentals (public/rentals.js): only accounts Alpha turned them on for. For everyone else the pages don't exist (no lock, no upgrade card)
const rentalsOn = () => !!(company.account && (company.account.features || []).includes('rentals'));
const navOk = (p) => (!p.startsWith('/rentals') || rentalsOn()) && (p !== '/messages' || msgsOn()) && (p !== '/service-plans' || spOn()) && (!planLocked(p) || showLocked());
const LOCK_IC = '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="10" rx="2"/>';
const lockTag = (p) => (planLocked(p) ? `<span class="nav-lock" title="Not in your plan" aria-label="Not in your plan">${svgIcon(LOCK_IC, 14)}</span>` : '');
// a feature marked Beta in Alpha (for a tag on a feature that has no page of its own, e.g. the Calendar's Map view)
const featBeta = (k) => !!(company.account && (company.account.featureList || []).some((f) => f.key === k && f.beta));
const betaTagHtml = (k) => (featBeta(k) ? '<span class="beta-tag" title="This feature is in beta testing">Beta</span>' : '');
const betaPage = (path) => !!(company.account && (company.account.betaPages || []).includes(path));
// the menu in the order and sections set in Alpha → Settings → Menu (sent with the account info); NAV is the default
function navList() {
  const ord = company.account && company.account.navOrder; if (!ord) return NAV;
  const label = Object.fromEntries(NAV.flatMap(([, items]) => items)); const home = Object.fromEntries(NAV.flatMap(([g, items]) => items.map(([p]) => [p, g])));
  const list = ord.filter((o) => label[o.path]); for (const p of Object.keys(label)) if (!list.some((o) => o.path === p)) { const at = p === '/rentals' ? list.findIndex((o) => o.path === '/quotes') + 1 : 0; list.splice(at || list.length, 0, { path: p, group: at ? list[at - 1].group : home[p] }); } // pages Alpha doesn't know about yet (Rentals isn't in its list, being private: it sits under Quotes)
  return NAV.map(([g]) => [g, list.filter((o) => o.group === g).map((o) => [o.path, label[o.path]])]);
}
// Marketing's tabs (pages.js draws them). Owners and admins open the hub; a team member with only Reviews, Social posts or
// Automations gets the menu item pointed at the first of those they can open
const MK_PAGES = ['/marketing/dashboard', '/reviews', '/social-posts', '/automations'];
// the hub is on while a plan on the pricing page includes the Marketing suite, or this account has it (Alpha → Plans & features)
const mkHub = () => !(company.account && company.account.marketingHub === false);
const mkPage = (path) => mkHub() && (path.startsWith('/marketing/') || ['/reviews', '/social-posts', '/automations', '/automations/edit'].includes(path));
const mkEntry = () => MK_PAGES.find((p) => memberCan(p) && (p === '/marketing/dashboard' || !planLocked(p)));
const navFor = () => navList().map(([g, items]) => [g, items.filter(([p]) => (p === '/marketing/dashboard') === mkHub() || !MK_PAGES.includes(p)).map(([p, l]) => (p === '/marketing/dashboard' ? (mkEntry() ? [mkEntry(), l] : null) : [p, l])).filter((x) => x && memberCan(x[0]) && navOk(x[0]) && !deskOnly(x[0]))]).filter(([, items]) => items.length);
// Team Requests (in Settings) shows how many time-off requests are waiting for this approver, and so does the Settings button
// a page in beta testing (Alpha → Pricing → Plans & features) says so in a banner at the top, instead of a tag in the menu
// pages that are desk work (set up once, wide tables, files, builders): phones leave them out of the menu and the search (all of Marketing too).
// A link or bookmark still opens them, with a note that they work best on a computer
const DESK_PAGES = ['/service-plans', '/marketing/dashboard', '/reviews', '/social-posts', '/automations', '/automations/edit', '/notifications', '/settings/company', '/settings/business-page', '/settings/roles', '/settings/emails', '/settings/job-forms', '/settings/import-export', '/settings/booking', '/settings/connections', '/settings/accounting', '/marketplace', '/clients/import', '/services/import'];
const deskMq = matchMedia('(max-width:760px)');
const deskOnly = (p) => deskMq.matches && (DESK_PAGES.includes(p) || p.startsWith('/marketing/')); // all of Marketing
deskMq.addEventListener('change', () => { if (me && !$('#main.portal')) renderSide(curPath()); });
// links into those pages, anywhere (pages, popups, the help panel): marked once as they appear, and styles.css acts on phones only.
// A button or a link on its own line goes (.desk-ln); a link inside a sentence stays as plain text (.desk-lt). On a desk page itself
// (body.on-desk) its links stay, so the Marketing tabs and the links between desk pages keep working there
const isDeskHref = (h) => { if (!h || h[0] !== '/' || h[1] === '/') return false; const p = h.split(/[?#]/)[0].replace(/\/+$/, ''); return DESK_PAGES.includes(p) || p.startsWith('/marketing/'); };
function markDeskLinks(root) {
  if (!root.querySelectorAll) return;
  for (const a of [...(root.matches && root.matches('a[href]') ? [root] : []), ...root.querySelectorAll('a[href]')]) {
    if (a.closest('#side, #bnav') || !isDeskHref(a.getAttribute('href'))) continue;
    const alone = a.matches('.btn, .link-btn, .mi') || (a.parentElement && a.parentElement.textContent.trim() === a.textContent.trim());
    a.classList.add(alone ? 'desk-ln' : 'desk-lt');
  }
}
new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && markDeskLinks(n)))).observe(document.body, { childList: true, subtree: true });
const DESK_BAR = '<div class="desk-bar" role="status"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg><span>This page works best on a computer.</span></div>';
const BETA_BAR = '<div class="beta-bar" role="status"><span class="beta-pill">Beta</span><span>This page is in beta testing. It works, but it may change and you might run into rough edges. <button type="button" class="link-btn" data-act="feedbackForm">Tell us</button> if something doesn’t look right.</span></div>';
// Messages in the menu, and More on the phone tab bar: how many client texts nobody has opened yet. Checked again every minute
function msgBadge() {
  $$('.msg-un').forEach((n) => n.remove()); const n = D && D.msgUnread;
  appBadge(n);
  if (!n) return;
  const a = $('#side a[href="/messages"]'); if (a) a.insertAdjacentHTML('beforeend', ` <span class="nav-n msg-un" title="Unread texts">${n}</span>`);
  const more = $('#bnav [data-act="toggleSide"]'); if (more) more.insertAdjacentHTML('beforeend', `<span class="msg-un bnav-dot" aria-label="${n} unread texts"></span>`);
}
// the count on the app's icon (Home Screen on iPhone 16.4+, installed app on Android and computers): unread texts. A push sets it too (sw.js)
function appBadge(n) {
  try { if (n && navigator.setAppBadge) navigator.setAppBadge(n).catch(() => {}); else if (!n && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); } catch (e) { /* not supported */ }
}
async function msgUnreadCheck() {
  if (document.hidden || !me || !D || !planHas('sms') || !canDo('messages') || !msgsOn()) return;
  const r = await api('GET', '/api/messages/unread').catch(() => null); if (!r) return;
  if (r.n === D.msgUnread) return appBadge(r.n);
  D.msgUnread = r.n; msgBadge(); if (curPath() === '/messages' && typeof msgPoll === 'function') msgPoll();
}
setInterval(msgUnreadCheck, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) msgUnreadCheck(); }); // back in the app: the count right away
function timeOffBadge() {
  $$('#side .nav-n.to-n').forEach((n) => n.remove()); const n = D && D.timeOffWaiting; if (!n) return;
  const badge = ` <span class="nav-n to-n" title="Requests waiting for you">${n}</span>`;
  const a = $('#side a[href="/requests"]'); if (a) a.insertAdjacentHTML('beforeend', badge);
  const set = $('#side .side-set-btn .nav-l'); if (set) set.insertAdjacentHTML('beforeend', badge); // Team Requests is in Settings
}
// the sidebar shows the Settings column on a Settings page, or after Settings is clicked; Go Back returns to the main menu until the page changes
let sideMode = null; let sidePath = null; // sideMode: 'settings' | 'main' chosen on this page, null: follow the page
function renderSide(path) {
  if (path !== sidePath) { sidePath = path; sideMode = null; }
  fillSide(path);
  $('#side').classList.remove('open');
  renderBottomNav(path);
}
// the business logo and the search box top both columns; the search box is one element moved between them, so it keeps its handlers
// the main menu can shrink to just its icons (desktop only; remembered in this browser); the Settings column always shows in full
let sideMini = (() => { try { return localStorage.getItem('sideMini') === '1'; } catch (e) { return false; } })();
const applyMini = () => { const side = $('#side'); side.classList.toggle('mini', sideMini && !$('.side-settings', side)); };
function fillSide(path) {
  const side = $('#side'); side.innerHTML = sideHtml(path); placeSearch(); applyMini();
  // the round button on the menu's edge, by Settings; not on the Settings column, which always shows in full
  const btn = $('#sideMiniBtn'); btn.hidden = !!$('.side-settings', side); const mini = side.classList.contains('mini');
  const l = mini ? 'Expand menu' : 'Collapse menu'; btn.setAttribute('aria-label', l); btn.title = l;
  if (mini) {
    if (sideMini) $$('a.nav-link, .side-set-btn', side).forEach((a) => { a.dataset.tip = $('.nav-l', a).textContent; }); // names on hover (sideTip); before the badges are added
  }
  timeOffBadge(); msgBadge();
}
// this window was opened from Desktop View (index.html keeps the flag for the window): no Desktop View link in it
const inDeskView = () => { try { return sessionStorage.getItem('desktopView') === '1'; } catch (e) { return false; } };
const isOnPage = (p, path) => p === path || (!navPaths.includes(path) && path.startsWith(p + '/'));
const SIDE_BREAKS = ['Money', 'Marketing', 'Records']; // a line above these sections; the main menu shows no section names
function sideHtml(path) {
  const items = me ? [['/profile', 'My Profile'], ...settingsFor()] : settingsFor(); // everyone can edit their own profile
  const brand = `<div class="brand">${company.logoDark || company.logo ? `<a href="/" data-link class="brand-logo" title="Home"><img src="${esc(company.logoDark || company.logo)}" alt="Home"></a>` : brandImg(company.account && company.account.product, 'dark')}${(company.logoDark || company.logo) && company.logoHasName ? '' : `<span>${esc(company.name || (company.account && company.account.productName) || 'Worklio Pro')}</span>`}</div>`;
  if (items.length && (sideMode || (items.some(([p]) => isOnPage(p, path)) ? 'settings' : 'main')) === 'settings') {
    const label = Object.fromEntries(items);
    return `<div class="side-nav side-settings">${brand}<button type="button" class="side-back" data-act="sideBack">${svgIcon(ICONS.back, 18)}<span>Go Back</span></button><h2 class="side-title">Settings</h2>` +
      SETTINGS_GROUPS.map(([g, paths]) => [g, paths.filter((p) => label[p])]).filter(([, ps]) => ps.length)
        .map(([g, ps]) => `<div class="grp">${g}</div>` + ps.map((p) => `<a href="${p}" data-link class="${isOnPage(p, path) ? 'on' : ''}">${label[p]}${lockTag(p)}</a>`).join('')).join('') +
      (inDeskView() ? '</div>' : `<a href="${esc(path)}?desktop=1" class="side-desk" data-act="desktopView">Desktop View${svgIcon('<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', 16)}</a></div>`); // phones only (CSS): the app in its computer layout, in a new window
  }
  return `<div class="side-nav">${brand}` +
    navFor().map(([g, items]) => (SIDE_BREAKS.includes(g) ? '<hr class="side-div">' : '') + items.map(([p, l]) => `<a href="${p}" data-link class="nav-link ${p === path || (!navPaths.includes(path) && path.startsWith(p + '/')) || (MK_PAGES.includes(p) && mkHub() && mkPage(path)) ? 'on' : ''}">${navIcon(p)}<span class="nav-l">${l}</span>${lockTag(p)}</a>`).join('')).join('') + `</div>${items.length ? `<div class="side-set"><button type="button" class="side-set-btn" data-act="openSettings"><span class="nav-ic">${svgIcon(ICONS.gear, 19)}</span><span class="nav-l">Settings</span></button></div>` : ''}`;
}
// bottom tab bar (phones): the first four main pages this member can open, then More for the full menu
// its real height (it grows with the iPhone's home bar) as --bnav-h, so save bars sit right on top of it, with no gap
// phones, while the keyboard is up: the tab bar hides (body.kb-open; only while the keyboard really shows, so a page or pop-up that
// puts the cursor in its first box keeps the tab bar), the box being typed in is kept in view above the keyboard (iPhones sometimes scroll
// right past it), and once the keyboard closes the page gets a tiny scroll nudge so Safari puts bars stuck to the bottom back where they belong
// (it can leave them halfway up the screen)
(() => {
  const vv = window.visualViewport; const phone = () => matchMedia('(max-width: 760px)').matches;
  const typing = (el) => el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|file|range|color|hidden|image)$/.test(el.type)));
  const keepInView = () => {
    const el = document.activeElement; if (!vv || !phone() || !typing(el)) return;
    const r = el.getBoundingClientRect(); const top = vv.offsetTop + 70; const bottom = vv.offsetTop + vv.height - 12; // 70: clear of the top bar
    const room = bottom - top; const want = Math.min(r.height, Math.max(room - 40, 60)); // a tall box: its top part, where the cursor usually is
    if (r.top < top) window.scrollBy(0, r.top - top); else if (r.top + want > bottom) window.scrollBy(0, r.top + want - bottom);
  };
  // the keyboard is up when the visible part of the screen is well short of the screen's full height (tallest seen, per orientation).
  // Without visualViewport (old browsers), typing in a box counts as the keyboard being up, as before
  let full = { w: 0, h: 0 };
  const kbUp = () => { if (!vv) return true; const w = window.innerWidth; if (w !== full.w) full = { w, h: 0 }; full.h = Math.max(full.h, window.innerHeight, vv.height); return full.h - vv.height > 150; };
  const kbSync = () => { const on = phone() && typing(document.activeElement) && kbUp(); document.body.classList.toggle('kb-open', on); return on; };
  let t = 0;
  document.addEventListener('focusin', (e) => { if (!phone() || !typing(e.target)) return; clearTimeout(t); kbSync(); setTimeout(() => { kbSync(); keepInView(); }, 350); });
  document.addEventListener('focusout', () => {
    clearTimeout(t); t = setTimeout(() => {
      if (typing(document.activeElement)) return; document.body.classList.remove('kb-open');
      const y = window.scrollY; window.scrollTo(0, y + 1); window.scrollTo(0, y); // Safari re-places fixed bars on a scroll
    }, 120);
  });
  // iPhones don't report the cursor leaving a box that's taken off the page (closing a pop-up, e.g. Task or Site visit, while typing in it),
  // which left the tab bar hidden until a reload: check again whenever the page changes, and after each tap
  new MutationObserver(() => { if (document.body.classList.contains('kb-open') && !typing(document.activeElement)) kbSync(); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', () => setTimeout(() => { if (document.body.classList.contains('kb-open')) kbSync(); }, 400), true);
  if (vv) { let r = 0; vv.addEventListener('resize', () => { cancelAnimationFrame(r); r = requestAnimationFrame(() => { const was = document.body.classList.contains('kb-open'); if (kbSync()) keepInView(); else if (was || !typing(document.activeElement)) { const y = window.scrollY; window.scrollTo(0, y + 1); window.scrollTo(0, y); } }); }); }
  // the scroll nudge doesn't always work: Safari can still leave bars stuck to the bottom higher up the screen than its real bottom
  // (after the keyboard closes, or while its address bar shrinks and grows on a scroll). Whenever the visible part of the screen ends
  // below where Safari thinks the bottom is, move those bars down by the difference (--vv-fix), so they always sit on the real bottom
  if (vv) {
    let f = 0, cur = 0;
    const fix = () => { f = 0; const gap = vv.scale > 1.01 || !phone() || document.body.classList.contains('kb-open') ? 0 : Math.round(vv.offsetTop + vv.height - window.innerHeight);
      const v = gap > 1 ? gap : 0; if (v !== cur) { cur = v; document.documentElement.style.setProperty('--vv-fix', v + 'px'); } };
    const queue = () => { if (!f) f = requestAnimationFrame(fix); };
    vv.addEventListener('resize', queue); vv.addEventListener('scroll', queue); window.addEventListener('scroll', queue, { passive: true }); window.addEventListener('resize', queue);
    document.addEventListener('focusout', () => setTimeout(queue, 300)); document.addEventListener('touchend', () => setTimeout(queue, 350), { passive: true });
  }
})();
// and --bnav-space: how much of the bottom of the screen it takes while it shows (0 when hidden), so pop-ups leave room for it
if (window.ResizeObserver && document.getElementById('bnav')) new ResizeObserver(() => { const b = document.getElementById('bnav'); const r = b.getBoundingClientRect();
  document.documentElement.style.setProperty('--bnav-h', b.offsetHeight + 'px'); document.documentElement.style.setProperty('--bnav-space', (r.height ? Math.max(0, Math.round(window.innerHeight - r.top)) : 0) + 'px'); }).observe(document.getElementById('bnav'));
// a tap on the tab bar while a pop-up is open closes the pop-up (it would stay over the next page)
if (document.getElementById('bnav')) document.getElementById('bnav').addEventListener('click', () => closeModal(), true);
const bico = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const BNAV = [
  ['/business-overview', 'Home', '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>'],
  ['/calendar', 'Calendar', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'],
  ['/quotes', 'Quotes', '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'],
  ['/jobs', 'Jobs', '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'],
  ['/invoices', 'Invoices', '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>'],
  ['/clients', 'Clients', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>'],
];
// sidebar icons: the phone tab bar's where it has one, so both match; the rest drawn in the same style
const NAV_ICONS = {
  ...Object.fromEntries(BNAV.map(([p, , d]) => [p, d])),
  '/timesheets': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  '/service-plans': '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  '/requests': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="M10 14l4 4M14 14l-4 4"/>',
  '/payments': '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  '/services': '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="8" cy="8" r="1.5"/>',
  '/expenses': '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/><path d="M21 12h-6a2 2 0 0 0 0 4h6v-4z"/><path d="M3 7h16"/>',
  '/reports': '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-9"/>',
  '/tax-summary': '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  '/reviews': '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  '/automations': '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M10 8.5v7l5.5-3.5z"/>',
  '/social-posts': '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  '/marketing/dashboard': '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  '/project-gallery': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  '/rentals': '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M17 6l3 3M15 8l2 2"/>',
  '/design-center': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 10h7V3M14 21v-7h7M10 10v3"/><circle cx="16.5" cy="7.5" r="1.5"/>',
  '/notifications': '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  '/messages': '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/>',
};
// Alpha → Settings → Menu icons can change them (sent with the account info)
const iconOf = (p) => { const ni = company.account && company.account.navIcons; const hub = MK_PAGES.includes(p) && mkHub(); return (ni && (ni[p] || (hub && ni['/marketing/dashboard']))) || NAV_ICONS[hub ? '/marketing/dashboard' : p]; };
const navIcon = (p) => (iconOf(p) ? `<span class="nav-ic">${bico(iconOf(p))}</span>` : '<span class="nav-ic"></span>');
// Quotes and Jobs are under More; Search (recent activity, and a search across clients, quotes, jobs and invoices) takes their place.
// Anyone can open Search: it only lists what their other pages let them see
const BNAV_SEARCH = ['/search', 'Search', '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'];
// the tab bar's New button (before Search): a menu over the page to start a task, site visit, invoice, quote, job, client or expense.
// Each shows only when this person may make one. Styled like the More menu (plain grey icons), stacked in the bottom right corner over the dimmed page
const NEW_PLUS = '<path d="M12 5v14M5 12h14"/>'; const NEW_X = '<path d="M6 6l12 12M18 6 6 18"/>';
const NEW_BTN = (open) => `<button type="button" class="bn-new" data-act="newSheet" aria-label="${open ? 'Close' : 'Create new'}" aria-expanded="${open}" aria-haspopup="dialog">${bico(open ? NEW_X : NEW_PLUS)}<span>${open ? 'Close' : 'New'}</span></button>`;
const NEW_ICONS = {
  task: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="m9 13 2 2 4-4"/>',
  survey: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  job: '<path d="M9.5 3.5h5l4.5 4.5-3 3-3.5-3.5H9.5z"/><path d="m11.5 8.5-8 8a1.6 1.6 0 0 0 2.3 2.3l8-8"/>',
};
// [key, label, allowed?] top to bottom; Client sits lowest, nearest the thumb
const newItems = () => (typeof D === 'undefined' || !me ? [] : [
  ['expense', 'Expense', memberCan('/expenses') && !planLocked('/expenses') && typeof expenseForm === 'function'],
  ['task', 'Task', typeof canCal === 'function' && canCal()],
  ['quote', 'Quote', canDo('quotes') && !planLocked('/quotes')],
  ['survey', 'Site visit', typeof canSurvey === 'function' && canSurvey() && !planLocked('/jobs')],
  ['job', 'Job', canDo('jobs.edit') && !planLocked('/jobs')],
  ['invoice', 'Invoice', canDo('invoices') && !planLocked('/invoices')],
  ['client', 'Client', canDo('clients.edit')],
].filter((x) => x[2]));
// each row's icon: the More menu's own for that page (so both match), drawn here for Site visit and Task
const newIcon = (k) => ({ client: iconOf('/clients'), quote: iconOf('/quotes'), job: iconOf('/jobs'), invoice: iconOf('/invoices'), expense: iconOf('/expenses') }[k] || NEW_ICONS[k]);
function closeNewSheet() { const el = $('#newSheet'); if (el) el.remove(); const b = $('#bnav .bn-new'); if (b) b.outerHTML = NEW_BTN(false); }
function renderBottomNav(path) {
  const items = [...BNAV.filter(([p]) => !['/quotes', '/jobs'].includes(p) && memberCan(p) && !planLocked(p)).slice(0, 2), BNAV_SEARCH];
  closeNewSheet();
  $('#bnav').innerHTML = items.map(([p, l, d]) => { const on = p === path || (!navPaths.includes(path) && path.startsWith(p + '/')); return `${p === '/search' && newItems().length ? NEW_BTN(false) : ''}<a href="${p}" data-link class="${on ? 'on' : ''}" aria-label="${l}"${on ? ' aria-current="page"' : ''}>${bico(iconOf(p) || d)}<span>${l}</span></a>`; }).join('')
    + `<button type="button" data-act="toggleSide" aria-label="More menu" aria-expanded="false">${bico('<path d="M4 6h16M4 12h16M4 18h16"/>')}<span>More</span></button>`;
}
/* ===== a page the plan leaves out: what the feature does for the business, a sample of the page, and the plan that has it.
   The menus show these pages with a lock (owners and admins). Each feature: h (headline), story, worth (what it can be worth,
   as plain math), pts (3 benefits) and mock (a small drawn sample of the page, in the app's own colors) ===== */
const lkChip = (t, k = '') => `<span class="lk-chip ${k}">${t}</span>`;
const lkRows = (rows, cols) => `<div class="lk-rows" style="--cols:${cols}">${rows.map((r) => r.map((c, i) => `<span class="${i ? '' : 'lk-strong'}">${c}</span>`).join('')).join('')}</div>`;
const lkWin = (title, body, foot = '') => `<div class="lk-win"><div class="lk-win-h"><i></i><i></i><i></i><b>${title}</b><span class="lk-sample">Sample</span></div><div class="lk-win-b">${body}</div>${foot ? `<div class="lk-win-f">${foot}</div>` : ''}</div>`;
const lkCheck = (t, on = true) => `<div class="lk-check${on ? ' on' : ''}"><span>${on ? svgIcon('<path d="m5 12 5 5L20 7"/>', 13) : ''}</span>${t}</div>`;
const lkSwitch = (t, on) => `<div class="lk-sw"><span>${t}</span><i class="${on ? 'on' : ''}"></i></div>`;
const LOCKED_FEATURES = {
  timesheets: { h: 'Know where every hour goes', story: 'Your crew clocks in and out on the job from their phone. You see who’s working right now, fix a missed punch in seconds and send clean hours to payroll. No more chasing paper time cards on Friday.', worth: 'If each person’s hours get rounded up just 15 minutes a day, that’s about 60 paid hours a year, per person.', pts: [['Clock in on the job', 'One tap from their phone, on the job they’re at'], ['Approve in minutes', 'Fix, approve and export hours for payroll'], ['Real job profit', 'Hours count as labor cost on every job']],
    mock: () => lkWin('Timesheets · This week', lkRows([['Sam R.', 'Gutter cleaning', '7:58 AM – 3:42 PM', lkChip('Approved', 'ok')], ['Maria L.', 'Spring cleanup', '8:05 AM – now', lkChip('<i class="lk-live"></i>Clocked in', 'info')], ['Dev P.', 'Sprinkler repair', '9:30 AM – 2:15 PM', lkChip('Needs review', 'warn')]], 4), '<span>Total this week <b>112h 30m</b></span><span class="lk-link">Export for payroll</span>') },
  timeOff: { h: 'No more “I told you last week”', story: 'Your team asks for time off in the app. You approve it in one place, the calendar shows who’s off, and you’re warned about the jobs they’d miss before the day comes, not the morning of.', worth: 'One missed job because nobody knew someone was off can cost you a client. This puts every request in writing, in one place.', pts: [['Requests in writing', 'Dates and reasons, all in one list'], ['Approve with a tap', 'They get your answer right away'], ['No surprise gaps', 'See and reassign the jobs they’d miss']],
    mock: () => lkWin('Team requests', lkRows([['Maria L.', 'Fri, Dec 5', 'Family trip', '<span class="lk-btns"><span class="lk-btn">Approve</span><span class="lk-btn alt">Decline</span></span>'], ['Sam R.', 'Dec 22 – 26', 'Holidays', lkChip('Approved', 'ok')], ['Dev P.', 'Mon, Dec 8 (AM)', 'Appointment', lkChip('Approved', 'ok')]], 4), '<span>Maria is on <b>2 jobs</b> on Dec 5</span><span class="lk-link">Reassign</span>') },
  expenses: { h: 'See what each job really made', story: 'Log fuel, materials and subcontractors as you go and attach them to the job. Every job then shows its real profit, so you know which work pays and which only keeps you busy.', worth: 'A $40 run to the hardware store on a $300 job is 13% of the price. Expenses show you which jobs quietly eat your margin.', pts: [['Log it in seconds', 'Date, vendor, category and amount'], ['Tied to the job', 'Costs show up in that job’s profit'], ['Ready for your accountant', 'Export everything at tax time']],
    mock: () => lkWin('Expenses', lkRows([['Nov 18', 'Hardware store', 'Deck repair · J-1042', '$86.40'], ['Nov 17', 'Gas station', 'General', '$64.15'], ['Nov 15', 'Lumber yard', 'Fence install · J-1038', '$412.00']], 4), '<span>Fence install: $2,400 − $412 materials − $560 labor</span><b class="lk-good">$1,428 profit (60%)</b>') },
  reports: { h: 'Know your numbers without a spreadsheet', story: 'Over 20 reports built from the work you already do in the app: profit & loss, unpaid invoices, your best services, where new clients come from and how busy each person is. Open one, and the answer’s there.', worth: 'Find the service that makes you the most per hour, and the clients who always pay late. Both are worth knowing before you set next year’s prices.', pts: [['Profit & loss', 'Money in, money out, by month'], ['Who owes you', 'Aged receivables at a glance'], ['What sells', 'Your top services and lead sources']],
    mock: () => lkWin('Reports · Profit & loss', `<div class="lk-kpis"><div><small>Revenue this month</small><b>$18,240</b></div><div><small>Average job</small><b>$412</b></div><div><small>Unpaid</small><b class="lk-warn">$2,130</b></div></div><div class="lk-bars">${[42, 55, 48, 70, 64, 88].map((h, i) => `<span style="height:${h}%"><em>${['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'][i]}</em></span>`).join('')}</div>`, '<span>Top service: <b>Spring cleanup · $4,860</b></span>') },
  taxSummary: { h: 'Tax time, already added up', story: 'Sales tax collected on every paid invoice, added up by month. When it’s time to file, the number is waiting for you instead of a weekend with a calculator.', worth: 'Filing late or wrong costs penalties. This gives you the exact amount you collected, month by month.', pts: [['By month', 'Taxable sales and tax collected'], ['From paid invoices', 'Nothing to type in'], ['Ready to file', 'The total for any stretch of months']],
    mock: () => lkWin('Tax summary · 8.25%', lkRows([['September', 'Taxable sales $14,200', '$1,171.50'], ['October', 'Taxable sales $16,850', '$1,390.13'], ['November', 'Taxable sales $12,400', '$1,023.00']], 3), '<span>Collected this quarter</span><b>$3,584.63</b>') },
  servicePlans: { h: 'Turn one-time jobs into money every month', story: 'Sell maintenance plans billed monthly, quarterly or yearly, with visits included and a member discount. The visits get scheduled and the invoices go out on their own. Members come back to you, not the next ad they see.', worth: '20 members at $30 a month is $7,200 a year you can count on before the phone rings.', pts: [['Steady income', 'Billed monthly, quarterly or yearly'], ['Visits included', 'Scheduled for you, every time'], ['Loyal clients', 'A member discount keeps them with you']],
    mock: () => lkWin('Service plans', `<div class="lk-plans"><div><b>Lawn Care Plus</b><small>$49 / month · 2 visits</small>${lkChip('24 members', 'ok')}</div><div><b>AC Tune-up Club</b><small>$15 / month · 2 visits a year</small>${lkChip('41 members', 'ok')}</div></div>`, '<span>Plan income every month</span><b class="lk-good">$1,791</b>') },
  gallery: { h: 'Your best work, ready to show', story: 'Before, progress and after photos saved on every job and gathered in one gallery. Show a new client what you did down the street, settle a “that was already there” question, and always have something to post.', worth: 'A before-and-after from a job like theirs is often what wins the quote.', pts: [['On every job', 'Before, progress and after'], ['All in one place', 'Find any job’s photos fast'], ['Proof when it counts', 'Dated photos of the work you did']],
    mock: () => lkWin('Project gallery · Deck rebuild', `<div class="lk-gal">${['Before', 'Progress', 'After', 'After'].map((t, i) => `<span class="g${i}"><em>${t}</em></span>`).join('')}</div>`) },
  jobForms: { h: 'Every job done the same, the right way', story: 'Checklists and forms for inspections, safety checks and required photos, filled in on site from a phone. Make one required before a job can be marked complete, and share it with the client in their portal.', worth: 'One callback for a step someone forgot costs more than this does in a month.', pts: [['Your steps, every time', 'Inspections, safety checks, photos'], ['Can’t skip it', 'Required before the job is complete'], ['Shows clients you care', 'Share it in their portal']],
    mock: () => lkWin('Pre-job safety check', lkCheck('Walked the site with the client') + lkCheck('Water shut-off located') + lkCheck('Photo of the work area') + lkCheck('Client signature', false), '<span>3 of 4 done</span><span class="lk-chip warn">Required before Complete</span>') },
  onlineBooking: { h: 'Get booked while you’re on a ladder', story: 'Clients pick a service and a time from your Google listing or your website, any hour of the day. The request lands in the app ready to schedule, while you’re still finishing the last job.', worth: 'Plenty of people book in the evening, after you’ve stopped answering the phone. A booking page answers for you.', pts: [['Open 24/7', 'Clients book when it suits them'], ['On Google and your site', 'A link and a widget for your website'], ['Straight into the app', 'No messages to copy over']],
    mock: () => lkWin('Book gutter cleaning', `<div class="lk-days">${['Tue 9', 'Wed 10', 'Thu 11'].map((d, i) => `<span class="${i === 1 ? 'on' : ''}">${d}</span>`).join('')}</div><div class="lk-times">${['8:00 AM', '10:30 AM', '1:00 PM', '3:30 PM'].map((t, i) => `<span class="${i === 1 ? 'on' : ''}">${t}</span>`).join('')}</div><div class="lk-btn wide">Request this time</div>`) },
  accounting: { h: 'Stop typing everything in twice', story: 'Clients, invoices, payments and expenses go to QuickBooks Online or Xero on their own. Your books stay current, and your accountant stops asking for the receipts.', worth: 'If entering each invoice takes 3 minutes, 100 invoices a month is 5 hours back every month.', pts: [['Automatic', 'Sent as you work, no exporting'], ['QuickBooks or Xero', 'Whichever your accountant uses'], ['Books that match', 'No missed or double entries']],
    mock: () => lkWin('QuickBooks Online · synced 2 min ago', lkRows([['Invoice INV-1042', '$640.00', lkChip('Synced', 'ok')], ['Payment, INV-1042', '$640.00', lkChip('Synced', 'ok')], ['Expense, Lumber yard', '$412.00', lkChip('Synced', 'ok')], ['New client: Rivera Home', '', lkChip('Synced', 'ok')]], 3)) },
  emailTemplates: { h: 'Sound like you in every email', story: 'Change the wording of your quote, invoice and reminder emails so they sound like your business, not a template. A friendly note gets quotes approved and invoices paid sooner.', worth: 'Your emails go out with every quote and invoice. A few words that sound like you are seen by every client.', pts: [['Your words', 'Quotes, invoices and reminders'], ['Fill-in fields', 'Client name, total, due date'], ['Set once', 'Used on every email after']],
    mock: () => lkWin('Quote email', `<div class="lk-mail"><small>Subject</small><b>Your quote from ${lkChip('Business name')} is ready</b><p>Hi ${lkChip('Client first name')}, thanks for having us out today! Here’s the quote we talked about. Tap below to look it over and approve it, and we’ll get you on the schedule.</p><div class="lk-btn">View quote</div></div>`) },
  customRoles: { h: 'Give each person just what they need', story: 'Create your own roles, plus Admin, and choose what each can see and do. Your crew sees their jobs and schedule; your office manager handles invoices; your prices and reports stay with you.', worth: 'Fewer people who can change prices or delete invoices means fewer “who did this?” mornings.', pts: [['Your roles', 'Crew lead, office, sales, anything'], ['Fine control', 'See, edit, send: per area'], ['Private numbers', 'Keep prices and reports to yourself']],
    mock: () => lkWin('Role: Crew lead', lkSwitch('See their jobs and schedule', true) + lkSwitch('Edit jobs and add photos', true) + lkSwitch('See prices', false) + lkSwitch('Send invoices', false) + lkSwitch('Reports', false)) },
  clientImport: { h: 'Bring your clients over in minutes', story: 'Upload a spreadsheet from your old software or your phone contacts, match the columns, and your whole client list is here. Duplicates can be merged into one.', worth: 'Typing in 250 clients by hand is a lost weekend. This takes a few minutes.', pts: [['From a CSV file', 'Any program that exports a spreadsheet'], ['Match the columns', 'Name, phone, email, address'], ['Merge duplicates', 'One client, one history']],
    mock: () => lkWin('Import clients · clients.csv', lkRows([['Name', '→', 'Client name'], ['Mobile', '→', 'Phone'], ['E-mail', '→', 'Email'], ['Street', '→', 'Address']], 3), '<span><b>248 clients</b> imported</span><span class="lk-chip ok">6 duplicates merged</span>') },
  connections: { h: 'Put your business where clients look', story: 'Connect your Google Business Profile, Facebook Page and Instagram. That’s what Google reviews, booking from Google and posting your work need.', worth: 'Most people look a business up on Google before they call. This puts your reviews and a booking button right there.', pts: [['Google Business Profile', 'Reviews and booking from Google'], ['Facebook and Instagram', 'Post your work in one step'], ['Connect once', 'Every feature that needs it just works']],
    mock: () => lkWin('Account connections', lkRows([['Google Business Profile', lkChip('Connected', 'ok')], ['Facebook Page', lkChip('Connected', 'ok')], ['Instagram', '<span class="lk-btn">Connect</span>']], 2)) },
};
// layouts, so the locked pages don't all look alike: split (words left, sample right), photo (a photo of someone at work with the
// sample over its corner), banner (the photo across the top with the headline on it), center (headline centered, the sample wide below).
// photo and banner need LOCKED_PHOTOS[key]; without one they fall back to split
const LOCKED_LAYOUT = { timesheets: 'banner', timeOff: 'banner', expenses: 'photo', reports: 'photo', taxSummary: 'center', servicePlans: 'photo', gallery: 'photoR', jobForms: 'banner', onlineBooking: 'photoR', accounting: 'photoR', emailTemplates: 'center', customRoles: 'banner', clientImport: 'split', connections: 'center' };
const LOCKED_PHOTOS = { // key: [file in /img/upgrade, alt text, photographer] (Unsplash License)
  reports: ['reports.jpg', 'Hands on a laptop on a workbench, with tools hanging on the wall behind it', 'Anton Savinov'],
  customRoles: ['roles.jpg', 'A crew of seven in hard hats and safety vests talking on a job site', 'Scott Blake'],
  timesheets: ['timesheets.jpg', 'A landscaper in a wide-brimmed hat trimming the grass along a sidewalk', 'Kenny Perez'],
  timeOff: ['time-off.jpg', 'A roofer pulling old shingles off a house roof', 'Zohair Mirza'],
  jobForms: ['job-forms.jpg', 'A man holding a tablet in front of a house', 'Will Haddock'],
  expenses: ['expenses.jpg', 'An electrician working on a home’s electric meter', 'Raze Solar'],
  onlineBooking: ['online-booking.jpg', 'A plumber with a toolbox working on the pipes in a bathroom', 'bhagya laxmi'],
  servicePlans: ['service-plans.jpg', 'Gloved hands trimming a juniper bush with pruning shears', 'Crystal Jo'],
  accounting: ['accounting.jpg', 'A woman working on a laptop at her desk', 'Daniel Thomas'],
  gallery: ['gallery.jpg', 'A painter rolling paint onto a wall', 'Callum Hill'],
};
function lockedPageHtml(path, title) {
  const info = ((company.account && company.account.lockedInfo) || {})[path] || {}; const cur = (company.account && company.account.plan && company.account.plan.name) || '';
  const F = LOCKED_FEATURES[info.key]; const name = info.label || title; const plan = info.plan || ''; const owner = memberCan('/settings/billing');
  const ck = svgIcon('<path d="m5 12 5 5L20 7"/>', 12); const also = info.also || []; const shown = also.slice(0, 6);
  const alsoHtml = also.length ? `<div class="lk-also"><small>Also in ${esc(plan)}</small><div>${shown.map((l) => `<span>${ck}${esc(l)}</span>`).join('')}${also.length > shown.length ? `<details><summary>and ${also.length - shown.length} more</summary><div>${also.slice(shown.length).map((l) => `<span>${ck}${esc(l)}</span>`).join('')}</div></details>` : ''}</div></div>` : '';
  const cta = owner ? `<a class="btn lk-go" href="/settings/billing" data-link>${plan ? 'Upgrade to ' + esc(plan) : 'See plans'}</a>` : '<p class="muted" style="margin:0">Ask your account owner about upgrading.</p>';
  const badge = `<span class="lk-badge">${svgIcon(LOCK_IC, 13)}${plan ? `${esc(plan)} feature` : 'Not in your plan'}</span>`;
  if (!F) return `<section class="card mk-pitch locked-pitch">${badge}<h1>${esc(name)}</h1><p class="mk-lead">${esc(info.desc || `${title} isn’t part of your plan.`)}</p><p class="mk-note">You’re on the ${esc(cur)} plan.</p>${cta}</section>`;
  const ph = LOCKED_PHOTOS[info.key]; let L = LOCKED_LAYOUT[info.key] || 'split'; if (!ph && L !== 'center') L = 'split';
  const img = ph ? `<img src="/img/upgrade/${ph[0]}" alt="${esc(ph[1])}" loading="lazy">` : '';
  const credit = ph ? `<span class="lk-credit">Photo: ${esc(ph[2])} / Unsplash</span>` : '';
  const copy = `${badge}<p class="lk-kicker">${esc(name)}</p><h1>${esc(F.h)}</h1><p class="lk-story">${esc(F.story)}</p>${owner ? `<div class="lk-hero-cta">${cta}</div>` : ''}`;
  const pts = (cls = '') => `<div class="lk-pts ${cls}">${F.pts.map(([t, s]) => `<div class="card"><span class="lk-ic">${svgIcon('<path d="m5 12 5 5L20 7"/>', 16)}</span><b>${esc(t)}</b><span>${esc(s)}</span></div>`).join('')}</div>`;
  const worth = `<div class="lk-worth"><span class="lk-ic">${svgIcon('<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z"/>', 18)}</span><p><b>What it can be worth.</b> ${esc(F.worth)}</p></div>`;
  const planBox = `<section class="card lk-plan"><div><h2>${plan ? `Get ${esc(name)} with ${esc(plan)}` : `Get ${esc(name)}`}</h2><p class="muted">You’re on the ${esc(cur)} plan. Upgrading keeps all your clients, jobs and settings just as they are.</p>${alsoHtml}</div><div class="lk-plan-cta">${cta}</div></section>`;
  if (L === 'banner') return `<div class="lk lk-l-banner">
<section class="card lk-banner">${img}<div class="lk-banner-in">${copy}</div>${credit}</section>
<div class="lk-duo"><div class="lk-art">${F.mock()}</div>${pts('lk-stack')}</div>${worth}${planBox}</div>`;
  if (L === 'photo' || L === 'photoR') return `<div class="lk lk-l-photo${L === 'photoR' ? ' lk-flip' : ''}">
<section class="card lk-hero lk-photo-hero"><div class="lk-pic">${img}${credit}<div class="lk-art">${F.mock()}</div></div><div class="lk-copy">${copy}</div></section>
${pts()}${worth}${planBox}</div>`;
  if (L === 'center') return `<div class="lk lk-l-center">
<section class="card lk-center"><div class="lk-copy">${copy}</div><div class="lk-art">${F.mock()}</div>${pts('lk-inline')}</section>
${worth}${planBox}</div>`;
  return `<div class="lk lk-l-split">
<section class="card lk-hero"><div class="lk-copy">${copy}</div><div class="lk-art">${F.mock()}</div></section>
${pts()}${worth}${planBox}</div>`;
}
/* ===== top bar: feature search, help panel, your account (initials) menu ===== */
const svgIcon = (d, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.3-2.4 3.9"/><path d="M12 17.2h.01"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  feedback: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4M12 14h.01"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
};
// Refer & Earn shows while the platform's referral program is on
const referralsOn = () => !!(company.account && company.account.referrals);
// App Marketplace shows unless Alpha turned it off
const marketplaceOn = () => !(company.account && company.account.marketplace === false);
const settingsFor = () => SETTINGS_NAV.filter(([p]) => memberCan(p) && navOk(p) && !deskOnly(p) && (p !== '/rewards' || referralsOn()) && (p !== '/marketplace' || marketplaceOn()));
// pages the search finds besides the menu items, and extra words each page answers to
const FEATURE_EXTRAS = [['/quotes/new', 'New quote', 'Quotes', 'create estimate'], ['/jobs/new', 'New job', 'Jobs', 'create schedule visit'], ['/invoices/new', 'New invoice', 'Invoices', 'create bill'],
  ['/clients/import', 'Import clients', 'Settings', 'csv upload spreadsheet'], ['/services/import', 'Import products & services', 'Settings', 'csv upload spreadsheet price list catalog'],['/team/new', 'Add team member', 'Settings', 'invite staff employee user'],
  ['/payments/settings', 'Payment settings', 'Money', 'card online payouts processing rates disputes'], ['/profile', 'My profile', 'Account', 'password photo name email login']];
const FEATURE_WORDS = {
  '/business-overview': 'dashboard overview', '/calendar': 'schedule schedules appointments visits tasks events job calendar map dispatch route routes directions', '/clients': 'customers contacts',
  '/quotes': 'estimates proposals', '/jobs': 'work orders visits', '/rentals': 'rental equipment rent hire agreement deposit drop off pickup', '/design-center': 'blueprint floor plan map layout drawing equipment wifi access point camera sprinkler cable wiring takeoff measure site plan', '/timesheets': 'time tracking clock in out hours payroll timecard labor', '/service-plans': 'memberships maintenance agreements contracts recurring billing subscriptions club', '/invoices': 'billing', '/payments': 'card online stripe', '/services': 'catalog products price list items',
  '/expenses': 'costs receipts spending', '/reports': 'financial revenue profit charts export csv invoices quotes visits clients lead source transactions timesheets expenses', '/tax-summary': 'sales tax', '/project-gallery': 'photos pictures', '/reviews': 'client google reviews ratings stars reply feedback', '/automations': 'automatic follow up reminder rules workflow messages overdue', '/social-posts': 'facebook instagram social media post marketing', '/marketing/dashboard': 'marketing dashboard performance leads referrals email campaigns website plan', '/notifications': 'emails texts sms sent messages log',
  '/requests': 'time off day off vacation sick leave request approve', '/settings/roles': 'roles permissions access manager technician what team can see do', '/settings/company': 'business details address phone social media facebook instagram tiktok', '/team': 'staff employees users access roles technicians', '/settings/emails': 'templates text messages sms reminders',
  '/settings/booking': 'online booking book now button widget website embed form wix wordpress squarespace schedule appointment request leads', '/settings/design-center': 'equipment categories icons colors blueprint coverage range defaults cameras access points hide turn off', '/settings/job-forms': 'checklists checklist forms form inspection safety check templates job photos required', '/settings/import-export': 'import export csv download upload spreadsheet excel backup clients quotes jobs invoices products services expenses timesheets payroll', '/settings/preferences': 'appearance theme dark mode light system push notifications alerts phone calendar link google calendar outlook apple ical ics feed sync subscribe', '/settings': 'tax settings tax rate tax id sales tax saved discounts number prefixes branding logo dark logo brand color accent color web address domain zelle venmo cash app cashapp cashtag paypal defaults stripe card payments online payments regional time zone date format time format week', '/settings/connections': 'integrations google facebook instagram ai', '/settings/accounting': 'quickbooks xero accounting bookkeeping books sync accountant', '/settings/business-page': 'qr code business card digital card link in bio links save contact vcard scan limit expiry', '/marketplace': 'apps integrations connect quickbooks xero accounting home depot lowes supplies materials zapier chatgpt claude ai automation calendar slack gusto payroll', '/settings/billing': 'subscription plan upgrade payment method features included add-ons', '/settings/support-access': 'grant revoke help troubleshoot permission',
};
const featureList = () => {
  const open = (p) => PAGES[p] && !deskOnly(p) && memberCan(p) && navOk(p) && navOk(p.split('/').slice(0, 2).join('/'));
  return [...navFor().flatMap(([g, items]) => items.map(([p, l]) => [p, l, g])), ...settingsFor().map(([p, l]) => [p, l, 'Settings']), ...FEATURE_EXTRAS.filter(([p]) => open(p))]
    .map(([p, l, g, k]) => ({ p, l, g, words: `${l} ${g} ${k || ''} ${FEATURE_WORDS[p] || ''}`.toLowerCase() }));
};
function searchFeatures(q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean); if (!terms.length) return [];
  const rank = (f) => (f.l.toLowerCase().startsWith(terms[0]) ? 0 : f.l.toLowerCase().includes(terms[0]) ? 1 : 2);
  return featureList().filter((f) => terms.every((t) => f.words.includes(t))).sort((a, b) => rank(a) - rank(b)).slice(0, 8);
}
function buildTopbar() {
  // phones: the company logo (or name) on the left
  $('#topbar').innerHTML = `<a href="/" data-link class="tb-logo" title="Home">${company.logo ? `<img src="${esc(company.logo)}" alt="${esc(company.name || 'Home')}"${company.logoDark ? ' class="lg-light"' : ''}>${company.logoDark ? `<img src="${esc(company.logoDark)}" alt="${esc(company.name || 'Home')}" class="lg-dark">` : ''}` : `<span>${esc(company.name || 'Home')}</span>`}</a>
<a class="tb-fb tb-ref" href="/rewards" data-link title="Refer other businesses and earn free months" hidden>${svgIcon(ICONS.gift, 18)}<span>Refer &amp; earn</span></a><button type="button" class="tb-fb" data-act="feedbackForm" title="Send feedback about the app">${svgIcon(ICONS.feedback, 18)}<span>Feedback</span></button>
<details class="menu tb-news"><summary class="tb-icon" title="What’s new" aria-label="What’s new"><span class="tb-circle">${svgIcon(ICONS.megaphone, 18)}</span><span class="tb-dot" hidden></span></summary><div class="menu-list" id="newsMenu"></div></details>
<button type="button" class="tb-icon" data-act="openHelp" title="Help and support" aria-label="Help and support"><span class="tb-circle tb-q" aria-hidden="true">?</span></button>
<details class="menu tb-me" hidden><summary class="tb-avatar" title="Your account" aria-label="Your account"></summary><div class="menu-list" id="meMenu"></div></details>`;
}
// the feature search, under the business logo in the sidebar
let searchEl = null;
function searchBox() {
  if (searchEl) return searchEl;
  searchEl = document.createElement('div'); searchEl.className = 'tb-search side-search'; searchEl.setAttribute('role', 'search');
  searchEl.innerHTML = `${svgIcon(ICONS.search, 18)}<input id="featSearch" type="search" placeholder="Search" autocomplete="off" spellcheck="false" aria-label="Search features" role="combobox" aria-autocomplete="list" aria-controls="featResults" aria-expanded="false"><div id="featResults" class="tb-results" role="listbox" hidden></div>`;
  const input = $('input', searchEl); const box = $('.tb-results', searchEl); let hits = []; let sel = 0;
  const show = () => {
    hits = searchFeatures(input.value); sel = 0;
    box.hidden = !input.value.trim(); input.setAttribute('aria-expanded', !box.hidden);
    box.innerHTML = hits.length ? hits.map((f, i) => `<a href="${f.p}" data-link role="option" id="fr${i}" class="${i === sel ? 'act' : ''}"><span>${esc(f.l)}</span><span class="muted">${esc(f.g)}</span></a>`).join('')
      : `<div class="tb-none muted">No features match “${esc(input.value.trim())}”</div>`;
  };
  const mark = () => { $$('a', box).forEach((a, i) => a.classList.toggle('act', i === sel)); input.setAttribute('aria-activedescendant', hits.length ? 'fr' + sel : ''); };
  // in the icons-only menu the search box is an icon: using it opens the menu out until it's done with
  input.addEventListener('focus', () => $('#side').classList.remove('mini'));
  input.addEventListener('blur', () => setTimeout(() => { if (!input.value.trim() && document.activeElement !== input) applyMini(); }, 150));
  input.addEventListener('input', show);
  input.addEventListener('focus', () => { if (input.value.trim()) show(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; mark(); } }
    else if (e.key === 'Enter' && hits[sel]) { e.preventDefault(); navigate(hits[sel].p); }
    else if (e.key === 'Escape') { e.stopPropagation(); if (input.value) { input.value = ''; show(); } else input.blur(); }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.tb-search')) { box.hidden = true; input.setAttribute('aria-expanded', 'false'); if (document.activeElement !== input) applyMini(); } });
  return searchEl;
}
// "/" and the help panel's Search features: on a phone or narrow window the sidebar is a drawer, so open it first
function focusSearch() {
  closeHelp(); const side = $('#side');
  if (getComputedStyle(side).position === 'fixed' && side.contains($('#featSearch'))) setTimeout(() => side.classList.add('open')); // after the click that would close the drawer
  $('#featSearch').focus();
}
// What's new: the bell lists the latest three updates; a dot shows until the newest one has been seen
let news = null;
const seenNews = () => { try { return localStorage.getItem('seenUpdate') || ''; } catch { return ''; } };
async function loadNews() {
  if (!news) { try { news = await api('GET', '/api/changelog?limit=3'); } catch { news = []; } }
  const dot = $('.tb-news .tb-dot'); if (dot) dot.hidden = !news.length || news[0].id === seenNews();
  return news;
}
function showNews() {
  const box = $('#newsMenu'); if (!box) return;
  const log = ((company.account && company.account.ideasUrl) || '') + '/changelog'; // ideas.<domain>/changelog
  box.innerHTML = `<div class="news-h">Latest updates</div>${(news || []).map((u) => `<a class="news-item" href="${esc(log)}#${encodeURIComponent(u.id)}" target="_blank" rel="noopener"><strong><span class="news-tag news-${esc(u.tag)}">${esc(u.label)}</span>${esc(u.title)}</strong><span class="news-sum">${esc(u.summary)}</span></a>`).join('') || '<div class="news-none muted">No updates yet</div>'}
<div class="news-foot"><a href="${esc(log)}" target="_blank" rel="noopener">See all changes</a></div>`;
  if (news && news.length) { try { localStorage.setItem('seenUpdate', news[0].id); } catch {} $('.tb-news .tb-dot').hidden = true; }
}
function renderTopbar(path) {
  if (!$('.tb-me')) buildTopbar();
  const input = $('input', searchBox()); input.value = ''; input.blur(); $('#featResults').hidden = true; input.setAttribute('aria-expanded', 'false');
  const mine = $('.tb-me'); mine.open = false; mine.hidden = !me;
  const bell = $('.tb-news'); bell.open = false; bell.hidden = !me; if (me && !bell.dataset.on) { bell.dataset.on = '1'; bell.addEventListener('toggle', () => { if (bell.open) loadNews().then(showNews); }); loadNews(); }
  $('.tb-ref').hidden = !(referralsOn() && memberCan('/rewards'));
  if (!me) return;
  $('summary', mine).innerHTML = avatarHtml(me, 34);
  $('#meMenu').innerHTML = `<div class="me-head"><a href="/profile" data-link class="me-who${path === '/profile' ? ' on' : ''}" title="My profile">${avatarHtml(me, 40)}<span><strong>${esc(me.name)}</strong><small>${esc(me.email)}</small></span></a>
<button type="button" class="tb-icon me-qr" data-act="businessQr" title="QR code" aria-label="Show QR code">${svgIcon(ICONS.qr)}</button></div><hr class="mi-sep">
<div class="me-m">${referralsOn() && memberCan('/rewards') ? `<a class="mi" href="/rewards" data-link>${svgIcon(ICONS.gift, 18)}Refer &amp; earn</a>` : ''}<button type="button" class="mi" data-act="feedbackForm">${svgIcon(ICONS.feedback, 18)}Feedback</button><a class="mi" href="${esc(((company.account && company.account.ideasUrl) || '') + '/changelog')}" target="_blank" rel="noopener">${svgIcon(ICONS.megaphone, 18)}What’s new</a><button type="button" class="mi" data-act="openHelp">${svgIcon(ICONS.help, 18)}Help and support</button><hr class="mi-sep"></div><button type="button" class="me-out" data-act="logout">Log out</button>`;
  placeSearch();
}
// phones: the search sits in the top bar (help, feedback, what's new and rewards move into the name menu); wider screens: in the sidebar under the logo
function placeSearch() {
  const el = searchBox(); const mine = $('.tb-me'); const brand = $('#side .brand');
  if (matchMedia('(max-width:760px)').matches && mine) { if (el.nextElementSibling !== mine) mine.before(el); }
  else if (brand && brand.nextElementSibling !== el) brand.after(el);
}
matchMedia('(max-width:760px)').addEventListener('change', () => placeSearch());
// the business's QR code: its online booking page (or its web address when the plan has no booking), to print or share
// the business page (Settings → Business Page) that the QR code opens; ?qr=1 counts the scan
const pageLink = () => ((company.account && company.account.url) || location.origin) + '/card';
const qrLink = () => pageLink() + '?qr=1';
// short how-to guides shown in the help panel; each step can link to the page it mentions
const HELP_TOPICS = [
  { id: 'start', hc: 'get-started', title: 'Get Started', blurb: 'Set up your business details, branding and team so you’re ready to send your first quote.', steps: [
    ['Add your business name, address and social media.', '/settings/company', 'Company Profile'],
    ['Set your time zone, number prefixes, logo and colors.', '/settings', 'App Settings'],
    ['Add your products and services so quotes and invoices fill in prices for you.', '/services', 'Products & Services'],
    ['Invite your team and choose what each person can access.', '/team', 'Manage Team']] },
  { id: 'schedule', hc: 'schedule', title: 'Schedule', blurb: 'Plan jobs on the calendar, assign team members and keep track of who’s working when.', steps: [
    ['Open the calendar and click a time to schedule a job, task or event.', '/calendar', 'Calendar'],
    ['Assign team members to a job from the job page.', '/jobs', 'Jobs'],
    ['Set each team member’s working hours.', '/team', 'Manage Team']] },
  { id: 'work', hc: 'work', title: 'Work', blurb: 'Every step of your workflow: quotes, jobs, invoices, payments and expenses.', steps: [
    ['Create a quote and send it to your client to approve.', '/quotes/new', 'New quote'],
    ['Turn approved work into a scheduled job.', '/jobs', 'Jobs'],
    ['Create an invoice from a finished job, or start one from scratch.', '/invoices/new', 'New invoice'],
    ['See the payments your clients have made.', '/payments', 'Payments'],
    ['Log what you spend on materials and running the business.', '/expenses', 'Expenses']] },
  { id: 'clients', hc: 'clients', title: 'Clients', blurb: 'Manage your clients and the messages you send them, including email templates and text messages.', steps: [
    ['Add clients one at a time or see everyone in one list.', '/clients', 'Clients'],
    ['Bring in an existing client list from a CSV file.', '/settings/import-export', 'Import & Export'],
    ['Edit the emails and texts clients receive.', '/settings/emails', 'Message Templates'],
    ['See every email and text that was sent.', '/notifications', 'Notifications Log']] },
];
const helpOpen = () => $('#helpPanel').classList.contains('open');
function helpView(topicId) {
  const a = company.account || {}; const product = a.productName || 'Worklio Pro';
  const topic = HELP_TOPICS.find((t) => t.id === topicId);
  const head = `<div class="hp-head">${topic ? `<button type="button" class="tb-icon" data-act="helpTopic" data-id="" aria-label="Back">${svgIcon(ICONS.back)}</button>` : ''}<h2 id="helpTitle">${topic ? esc(topic.title) : 'Need a hand?'}</h2><button type="button" class="tb-icon" data-act="closeHelp" aria-label="Close help">${svgIcon(ICONS.close)}</button></div>`;
  let body;
  if (topic) {
    const steps = topic.steps.filter(([, p]) => !p || (memberCan(p) && !planLocked(p)));
    body = `<p class="hp-lead">${esc(topic.blurb)}</p><ol class="hp-steps">${steps.map(([t, p, l]) => `<li>${esc(t)}${p ? ` <a href="${p}" data-link>${esc(l)} →</a>` : ''}</li>`).join('')}</ol>${a.helpUrl ? `<a class="btn alt hp-wide" href="${esc(a.helpUrl)}/topics/${topic.hc}" target="_blank" rel="noopener">${svgIcon(ICONS.book, 18)} More in the Help Center</a>` : ''}`;
  } else {
    const topics = HELP_TOPICS.filter((t) => t.steps.some(([, p]) => memberCan(p) && !planLocked(p)));
    body = `${a.helpUrl ? `<a class="btn alt hp-wide" href="${esc(a.helpUrl)}" target="_blank" rel="noopener">${svgIcon(ICONS.help, 18)} Visit Help Center</a>` : `<button type="button" class="btn alt hp-wide" data-act="focusSearch">${svgIcon(ICONS.search, 18)} Search features</button>`}
<button type="button" class="btn alt hp-wide hp-tour" data-act="startTour">${svgIcon(ICONS.compass, 18)} Take a tour of the app</button>
<div class="hp-grp">Recommendations</div>
${topics.map((t) => `<button type="button" class="hp-topic" data-act="helpTopic" data-id="${t.id}"><strong>${esc(t.title)}</strong><span>${esc(t.blurb)}</span></button>`).join('')}`;
  }
  const foot = `<div class="hp-foot">
<div class="hp-link">${svgIcon(ICONS.user, 18)}<span>${esc(company.name || product)}${a.plan ? ` · ${esc(a.plan.name)} plan` : ''}</span></div>
${memberCan('/settings/support-access') ? `<a class="hp-link hp-nav" href="/settings/support-access" data-link>${svgIcon(ICONS.shield, 18)}<span>Support</span></a>` : ''}
<button type="button" class="btn hp-wide" data-act="supportForm">${svgIcon(ICONS.chat, 18)} Get Support</button><p class="muted hp-note">Send us a message and we’ll reply by email.</p><p class="hp-legal"><a href="/terms" target="_blank" rel="noopener">Terms of Service</a> · <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a></p>
</div>`;
  return head + `<div class="hp-body">${body}</div>` + foot;
}
function openHelp(topicId) {
  const p = $('#helpPanel'); p.innerHTML = helpView(topicId);
  p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); $('#helpShade').hidden = false;
  const g = $('.tb-me'); if (g) g.open = false;
  const f = $('.hp-head .tb-icon', p); if (f) f.focus();
}
function closeHelp() {
  if (!helpOpen()) return;
  const p = $('#helpPanel'); p.classList.remove('open'); p.setAttribute('aria-hidden', 'true'); $('#helpShade').hidden = true;
  const b = $('[data-act=openHelp]'); if (b) b.focus();
}
$('#helpShade').addEventListener('click', closeHelp);
const SUPPORT_TOPICS = ['Something isn’t working', 'How do I…?', 'Account and billing', 'Feature request', 'Other'];
// "Get Support": a contact form in a popup; the message goes to the platform's support inbox with the account details attached
// opts: title for the popup, and a topic to start with (e.g. "Account and billing" from the billing page)
function supportForm(opts = {}) {
  const page = location.href; closeHelp();
  const body = modal(opts.title || 'Contact support', `<form class="support-form" data-sticky>
<p class="muted" style="margin:0 0 14px">Tell us what you need help with and we’ll reply by email. Your business name, plan and the page you’re on are included for you.</p>
<div class="row"><label>Your name<input name="name" value="${esc(me ? me.name : '')}" readonly></label><label>Email for our reply<input name="email" type="email" required maxlength="200" value="${esc(me ? me.email : '')}"></label></div>
<div class="row"><label>Phone (optional)<input name="phone" type="tel" maxlength="40" value=""></label><label>Topic<select name="topic">${SUPPORT_TOPICS.map((t) => `<option ${t === opts.topic ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
<label>Subject<input name="subject" maxlength="150" placeholder="A few words about the problem or question"></label>
<label>Message<textarea name="message" rows="6" maxlength="4000" required placeholder="What happened, what you expected, and the steps to see it"></textarea></label>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn" type="submit">Send message</button></div></form>`);
  const form = $('form', body); $('[name=message]', form).focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = $('[type=submit]', form); btn.disabled = true; btn.textContent = 'Sending…';
    const f = Object.fromEntries(new FormData(form));
    try { await api('POST', '/api/support', { ...f, page }); }
    catch (err) { btn.disabled = false; btn.textContent = 'Send message'; throw err; }
    body.innerHTML = `<div class="support-sent"><h2>Message sent</h2><p class="muted">Thanks, ${esc((f.name || '').split(' ')[0] || 'we got it')}. We’ll reply to ${esc(f.email)} as soon as we can.</p><div class="foot"><button type="button" class="btn" data-act="closeModal">Done</button></div></div>`;
  });
}
// "Feedback" in the top bar: a 1–5 rating, what kind of feedback, and a message; goes to the platform console (User feedback) with the account and page attached
const FEEDBACK_KINDS = ['Idea or suggestion', 'Something isn’t working', 'Something I like', 'Other'];
const FEEDBACK_FACES = [['1', '😞', 'Very unhappy'], ['2', '🙁', 'Unhappy'], ['3', '😐', 'Okay'], ['4', '🙂', 'Happy'], ['5', '😍', 'Love it']];
function feedbackForm() {
  const page = location.href; closeHelp();
  const product = (company.account && company.account.productName) || 'the app';
  const body = modal('Send feedback', `<form class="fb-form" data-sticky>
<p class="muted" style="margin:0 0 14px">Tell us what’s working and what isn’t. Every message is read by the people who build ${esc(product)}.</p>
<fieldset class="fb-rate"><legend>How do you feel about ${esc(product)}?</legend><div>${FEEDBACK_FACES.map(([v, f, l]) => `<label title="${l}"><input type="radio" name="rating" value="${v}"><span aria-hidden="true">${f}</span><small>${l}</small></label>`).join('')}</div></fieldset>
<label>What’s it about?<select name="kind">${FEEDBACK_KINDS.map((k) => `<option>${esc(k)}</option>`).join('')}</select></label>
<label>Your feedback<textarea name="message" rows="5" maxlength="4000" placeholder="What would make your day easier? What got in your way?"></textarea></label>
<label class="fb-check"><input type="checkbox" name="contactOk" checked> You can email me at ${esc(me ? me.email : 'my login email')} about this</label>
<div class="fb-err" role="alert" hidden></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn" type="submit">Send feedback</button></div></form>`);
  const form = $('form', body);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(form)); const err = $('.fb-err', form);
    if (!f.rating && !String(f.message || '').trim()) { err.hidden = false; err.textContent = 'Pick a face or write a few words first.'; return; }
    const btn = $('[type=submit]', form); btn.disabled = true; btn.textContent = 'Sending…';
    try { await api('POST', '/api/feedback', { ...f, contactOk: !!f.contactOk, page }); }
    catch (x) { btn.disabled = false; btn.textContent = 'Send feedback'; throw x; }
    body.innerHTML = `<div class="support-sent"><div style="font-size:40px" aria-hidden="true">🙏</div><h2>Thanks for the feedback!</h2><p class="muted">It helps us decide what to improve next.</p><div class="foot"><button type="button" class="btn" data-act="closeModal">Done</button></div></div>`;
  });
}
// "/" (or Ctrl/⌘ K) jumps to the search box from anywhere except while typing
document.addEventListener('keydown', (e) => {
  const typing = e.target.closest('input, textarea, select, [contenteditable]');
  if (((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) && $('#featSearch') && $('#topbar').style.display !== 'none' && !$('#overlay')) { e.preventDefault(); focusSearch(); }
  if (e.key === 'Escape') closeHelp();
});
let renderedPath = '';
/* ===== Page not found: Yoya, the Worklio Pro Yorkie (public/img/yoya-404.webp, background cut out), who sniffed everywhere and came up empty. Styles: .p404-* ===== */
const P404_YORKIE = `<img class="p404-dog" src="/img/yoya-404.webp" width="800" height="800" alt="Yoya, the Worklio Pro Yorkie, in a Worklio Pro polo shirt with a laptop">`;
// only the Worklio Pro logo above Yoya (the product's logo, not the business's), linking home
const page404Logo = () => { const p = (company.account && company.account.product) || {}; const img = window.brandImg ? brandImg(p) : '';
  return `<a href="/" data-link class="p404-logo" aria-label="${esc(p.name || 'Worklio Pro')} home">${img}${img && p.logoHasName ? '' : `<span>${esc(p.name || 'Worklio Pro')}</span>`}</a>`; };
const page404Html = () => `<div class="p404">${page404Logo()}${P404_YORKIE}<div class="p404-code">Error 404</div><h1>Ruh-roh! This page ran off.</h1>
<p class="muted">Yoya sniffed under every couch cushion, but couldn’t find the page you’re looking for. It may have moved, or the link might be a little off.</p>
<div class="p404-acts"><a class="btn" href="/business-overview" data-link>Take me home</a><button type="button" class="btn alt" data-act="p404Back">Go back</button></div></div>`;
// usage statistics (lib/usage.js): tells the server which page was opened (its address only, nothing in it). A refresh of the same page isn't counted again
let usagePage = '';
function tellUsage(page, did) {
  if (!did) { if (page === usagePage) return; usagePage = page; }
  fetch('/api/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page, did }), keepalive: true }).catch(() => {});
}
async function render() {
  const path = curPath(); document.body.classList.remove('p404-only'); if (path !== '/messages') document.body.classList.remove('msg-open'); document.body.classList.toggle('on-desk', isDeskHref(path)); // the 404 page hides the menus; every other page shows them
  if (path !== renderedPath) { $$('.qc').forEach((el) => el.remove()); renderedPath = path; } // the calendar's add/edit box floats on the page: it goes when the page changes (a refresh keeps it)
  const mpT = document.getElementById('mpTheme'); if (mpT) mpT.remove();
  mPagesClose();
  const isPortal = path === '/client-portal' && new URLSearchParams(location.search).get('c');
  if (!isPortal && !me) { try { me = await api('GET', '/api/auth/me'); } catch (e) { /* api() sends you to the login page */ } } // needed before picking the start page
  if (path === '/time-off') { history.replaceState({}, '', '/requests'); return render(); } // the page's old address (links in earlier emails)
  if (path === '/staff-schedules') { history.replaceState({}, '', '/calendar'); return render(); } // Schedules became Calendar
  if (path === '/') { const start = memberCan('/business-overview') ? '/business-overview' : (navPaths.find((p) => memberCan(p) && !planLocked(p)) || '/profile'); history.replaceState({}, '', start); return render(); }
  const main = $('#main');
  const portal = path === '/client-portal' && new URLSearchParams(location.search).get('c');
  try { company = await api('GET', '/api/company'); } catch (e) { /* ignore */ }
  $('#side').style.display = portal ? 'none' : ''; $('#sideMiniBtn').style.display = portal ? 'none' : ''; $('#menuBtn').style.display = portal ? 'none' : ''; $('#bnav').style.display = portal ? 'none' : ''; $('#topbar').style.display = portal ? 'none' : '';
  closeHelp();
  main.className = portal ? 'portal' : '';
  showTheme(portal ? 'light' : getTheme()); // clients always see their portal in light mode
  const page = PAGES[path];
  permClasses();
  if (!portal) { renderSide(path); renderTopbar(path); }
  const sb = $('#supportBar'); sb.hidden = portal || !(me && me.support);
  if (!sb.hidden) sb.innerHTML = `${svgIcon(ICONS.shield, 18)}<span><strong>Support session.</strong> ${esc(me.support.adminName)} from ${esc((company.account && company.account.productName) || 'support')} is signed in as ${esc(me.name)} with the owner’s Support Access. It ends ${new Date(me.support.expires).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.</span><button type="button" class="btn alt sm" data-act="logout">End session</button>`;
  // the account's last day of access is near (set by the platform): owners and admins see it, owners can choose a plan
  const xb = $('#expiryBar'); const xp = !portal && company.account && company.account.expiry; const pz = !portal && pausedNow() && company.account.paused;
  xb.hidden = !((pz || (xp && xp.banner)) && isAdminMe());
  if (!xb.hidden && pz) { const m = pausedMsg(pz);
    xb.innerHTML = `<span><strong>${m.title}.</strong> ${m.text} Until then you can look around, but you can’t create, change or delete anything.</span>${m.btn && path !== '/settings/billing' ? `<a class="btn sm" href="/settings/billing" data-link>${m.btn}</a>` : ''}`; }
  else if (!xb.hidden) { const owner = role() === 'owner'; const ce = company.account.contactEmail;
    xb.innerHTML = `<span><strong>${xp.daysLeft < 0 ? 'Your access has ended.' : xp.prepaid ? `Your prepaid months end ${esc(xp.when)}${xp.daysLeft > 1 ? ` (${xp.daysLeft} days left)` : ''}.` : xp.trial ? `Your free trial ends ${esc(xp.when)}${xp.daysLeft > 1 ? ` (${xp.daysLeft} days left)` : ''}.` : `Your access to ${esc(company.account.productName)} ends ${esc(xp.when)}${xp.daysLeft > 1 ? ` (${xp.daysLeft} days left)` : ''}.`}</strong> ${owner ? (xp.trial ? 'Add a card to keep your account.' : 'Choose a plan to keep your account.') : 'Ask your account owner to choose a plan.'}${ce ? ` Questions? <a href="mailto:${esc(ce)}">${esc(ce)}</a>` : ''}</span>${owner && path !== '/settings/billing' ? `<a class="btn sm" href="/settings/billing" data-link>${xp.trial ? 'Add a card' : 'Choose a plan'}</a>` : ''}`; }
  textsBar(path, portal); billingBar(path, portal); confirmBar(portal);
  showInstallBar(portal);
  pausedOverlay(path, portal);
  if (pausedNow() && !portal && !isAdminMe()) { document.title = 'Account paused'; main.innerHTML = `<div class="card paused-card">${svgIcon(ICONS.shield, 28)}<h1>Your company’s account is paused</h1><p class="muted">You can’t use ${esc(company.name || 'your company')}’s account right now. Contact your company owner or admin to get it running again.</p></div>`; return; }
  if (pausedNow() && !portal && isAdminMe() && /\/(new|edit|import)$/.test(path)) { toast('Your account is paused. Choose a plan to make changes again.', true); history.replaceState({}, '', '/settings/billing'); return render(); }
  if (!portal && path === '/service-plans' && !spOn()) { history.replaceState({}, '', isAdminMe() ? '/settings#service-plans' : '/business-overview'); return render(); } // turned off in App Settings
  if (!portal && path.startsWith('/marketing/') && !mkHub()) { history.replaceState({}, '', '/social-posts'); return render(); } // the hub is off: its own pages go to Marketing (social posts) as before
  const hidden = !portal && path.startsWith('/rentals') && !rentalsOn();
  if (page && !hidden && !memberCan(path)) { document.title = 'No access'; main.innerHTML = `<div class="card"><h1>You don't have access to this page</h1><p class="muted">Your access level doesn't include this page. Ask the account owner if you need more access.</p><p><a href="/calendar" data-link>Go to the job calendar</a></p></div>`; return; }
  if (page && planLocked(path) && mkPage(path) && typeof mkLockedPage === 'function') { document.title = page.title; await mkLockedPage(main, path); if (betaPage(path)) main.insertAdjacentHTML('afterbegin', BETA_BAR); return; } // a feature in Beta says so on its upgrade page too
  if (page && !hidden && planLocked(path)) { document.title = page.title; main.innerHTML = (betaPage(path) ? BETA_BAR : '') + lockedPageHtml(path, page.title); return; }
  if (!page || hidden) { document.title = 'Page not found'; document.body.classList.add('p404-only'); showTheme('light'); main.innerHTML = page404Html(); return; } // p404-only: no menus, bars or chat; always light (the next page puts the person's theme back)
  if (!portal && me) tellUsage(path);
  document.title = `${page.title} · ${company.name || (company.account && company.account.productName) || 'Worklio Pro'}`;
  try { D = portal ? {} : await loadAll(); timeOffBadge(); msgBadge(); await page.render(main); if (!portal) howTo(path, main); if (mkPage(path) && typeof mkTabs === 'function' && !$('.mk-tabs', main)) main.insertAdjacentHTML('afterbegin', mkTabs(path)); if (betaPage(path)) main.insertAdjacentHTML('afterbegin', BETA_BAR); if (deskOnly(path)) main.insertAdjacentHTML('afterbegin', DESK_BAR); }
  catch (e) { main.innerHTML = `<div class="card"><h2>Something went wrong</h2><p>${esc(e.message)}</p></div>`; }
  if (!portal && me && me.supporterThanks && !pausedNow()) supporterThanks(); // just claimed a Founding Supporter code: the good news first, the tour after
  else if (!portal && me && me.tourNew && !pausedNow() && typeof startTour === 'function') startTour(); // a new login's first visit (public/tour.js)
  else if (!portal && me && me.role === 'owner' && company && !company.workflow && !pausedNow() && !$('#overlay')) askWorkflow(); // Settings → How You Work, asked once until they choose
}
window.addEventListener('popstate', render);
// texts this month: owners and admins see a banner at 80% of the plan's texts and when they're used up. Closing it hides it
// for the rest of the month, until the next step (80% → used up)
// a plan payment that didn't go through: a red bar for owners and admins on every page until it's paid (not closable).
// The owner gets a button to Account and Billing; admins are told the owner can fix it
function billingBar(path, portal) {
  const b = $('#billingBar'); const x = !portal && company.account && company.account.billingIssue;
  b.hidden = !x || !isAdminMe() || pausedNow(); if (b.hidden) return;
  const owner = role() === 'owner'; const amt = x.amount ? ` of ${money(x.amount)}` : '';
  const next = x.nextTry ? ` We’ll try again on ${fmtDate(x.nextTry.slice(0, 10))}.` : '';
  b.innerHTML = `${svgIcon('<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>', 20)}<span><strong>There was a problem with your ${esc(company.account.productName || 'subscription')} payment${amt}.</strong> ${owner ? `Please retry or update your payment method so you don’t lose access.${next}` : `The account owner needs to update the payment method so you don’t lose access.${next}`}</span>${owner && path !== '/settings/billing' ? '<a class="btn sm" href="/settings/billing" data-link>View billing →</a>' : ''}`;
}
// the owner hasn't confirmed their email yet: a bar with "Resend the email". Closing it hides it until the next visit (this tab)
function confirmBar(portal) {
  const b = $('#confirmBar'); let shut = false; try { shut = sessionStorage.getItem('confirmBar') === '1'; } catch (e) { /* storage blocked */ }
  b.hidden = portal || !me || !me.emailUnconfirmed || !!me.support || shut || pausedNow(); if (b.hidden) return;
  b.innerHTML = `<span><strong>Please confirm your email.</strong> We sent a link to ${esc(me.email)}. Can’t find it? Check your spam folder.</span><button type="button" class="btn sm alt" data-cb-send>Resend the email</button><button type="button" class="tb-x" aria-label="Close">×</button>`;
  b.querySelector('.tb-x').onclick = () => { try { sessionStorage.setItem('confirmBar', '1'); } catch (e) { /* storage blocked */ } b.hidden = true; };
  const btn = b.querySelector('[data-cb-send]');
  btn.onclick = async () => { btn.disabled = true;
    try { const r = await api('POST', '/api/auth/resend-verify'); if (r.confirmed) { me.emailUnconfirmed = false; b.hidden = true; toast('Your email is already confirmed'); return; } btn.textContent = 'Sent'; toast(`Sent a new link to ${r.email}`); }
    catch (e) { btn.disabled = false; toast(e.message, true); } };
}
function textsBar(path, portal) {
  const b = $('#textsBar'); const t = !portal && company.account && company.account.texts;
  const full = t && t.sent >= t.limit; const level = !t ? '' : full ? 'full' : t.sent >= Math.ceil(t.limit * t.warnAt) ? 'warn' : '';
  const key = `textsBar:${new Date().toISOString().slice(0, 7)}`; let shut = ''; try { shut = localStorage.getItem(key) || ''; } catch (e) { /* storage blocked */ }
  b.hidden = !level || !isAdminMe() || shut === level || pausedNow();
  if (b.hidden) return;
  const n = (x) => x.toLocaleString('en-US'); const owner = role() === 'owner';
  const more = owner ? (path !== '/settings/billing' ? '<a class="btn sm" href="/settings/billing" data-link>Get more texts</a>' : '') : '';
  b.classList.toggle('full', full);
  b.innerHTML = `<span><strong>${full ? 'This month’s texts are used up.' : `You’ve used ${n(t.sent)} of ${n(t.limit)} texts this month.`}</strong> ${full ? `Your ${esc(t.plan)} plan includes ${n(t.limit)} a month. Texts to clients won’t go out until the 1st; emails still do.` : `Your ${esc(t.plan)} plan includes ${n(t.limit)} a month. Once they’re used, texts won’t go out until the 1st.`}${owner ? '' : ' The account owner can move up a plan for more.'}</span>${more}<button type="button" class="tb-x" aria-label="Close" title="Close">×</button>`;
  b.querySelector('.tb-x').onclick = () => { try { localStorage.setItem(key, level); } catch (e) { /* storage blocked */ } b.hidden = true; };
}

const A = {}; // click actions
// the tab bar's New menu (see NEW_BTN)
A.newSheet = () => {
  if ($('#newSheet')) return closeNewSheet();
  const list = newItems(); if (!list.length) return;
  // starting something new: an open pop-up (Log expense, the Task / Site visit quick pop-up) closes so it isn't left over the menu
  closeModal(); $$('.qc:not(.qc-page) .qc-x').forEach((x) => x.click());
  const side = $('#side'); if (side.classList.contains('open')) { side.classList.remove('open'); const m = $('#bnav [data-act="toggleSide"]'); if (m) m.setAttribute('aria-expanded', 'false'); }
  document.body.insertAdjacentHTML('beforeend', `<div id="newSheet" class="ns" role="dialog" aria-label="Create new"><div class="ns-list">${list.map(([k, l]) => `<button type="button" class="ns-i" data-act="newGo" data-k="${k}"><span>${l}</span><span class="nav-ic">${bico(newIcon(k))}</span></button>`).join('')}</div></div>`);
  const sh = $('#newSheet'); sh.addEventListener('click', (e) => { if (e.target === sh || e.target.classList.contains('ns-list')) closeNewSheet(); });
  const b = $('#bnav .bn-new'); if (b) b.outerHTML = NEW_BTN(true);
  const first = $('.ns-i', sh); if (first) first.focus({ preventScroll: true });
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#newSheet')) closeNewSheet(); });
A.newGo = (d) => {
  closeNewSheet();
  const to = { invoice: '/invoices/new', quote: '/quotes/new', job: '/jobs/new', client: '/clients/new', task: '/tasks/new', survey: '/jobs/site-visits/new' }[d.k];
  if (to) return navigate(to);
  if (d.k === 'expense') return expenseForm();
  // Task and Site visit: the calendar's quick form (date, time, client, team) as its own page
};
A.p404Back = () => (history.length > 1 ? history.back() : navigate('/business-overview'));
document.addEventListener('click', (e) => {
  // phones: a table row with an Edit or View button (.row-edit, hidden there) opens it when tapped anywhere
  if (phoneMq.matches && !e.target.closest('a, button, input, select, textarea, label, summary, details')) { const b = e.target.closest('tr')?.querySelector('.row-edit'); if (b) { e.preventDefault(); b.click(); return; } }
  const link = e.target.closest('a[data-link]');
  if (link) { e.preventDefault(); if (link.closest('#overlay')) closeModal(); navigate(link.getAttribute('href')); return; } // a link in a popup closes it
  const el = e.target.closest('[data-act]');
  if (!el) return;
  e.preventDefault();
  if (el.closest('details.menu .menu-list')) el.closest('details.menu').open = false; // a menu item closes its menu
  const fn = A[el.dataset.act];
  if (fn) Promise.resolve(fn(el.dataset, el)).catch((err) => toast(err.message, true));
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#overlay [data-ok-only]')) closeModal(); }); // [data-ok-only]: a message that stays until OK is clicked
/* ===== Big calendar for every date field (add data-nativecal to keep the browser's own): on computers, clicking the field opens a larger month calendar than the
   browser's own (whose size can't be changed). Typing in the field still works. Phones and tablets keep their full-screen picker. The week
   starts on the business's first day (App Settings → Regional settings). Arrow keys move, Enter picks, Escape closes. ===== */
const bcFine = () => matchMedia('(pointer: fine)').matches;
let bcState = null; // { input, pop, month (Date, 1st of the shown month), focus (ymd) }
function bcClose(refocus) { if (!bcState) return; const { input, pop } = bcState; pop.remove(); bcState = null; if (refocus) input.focus(); }
function bcPick(v) { const { input } = bcState; input.value = v; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); bcClose(true); }
function bcDraw() {
  const { input, pop, month } = bcState; const today = ymd(new Date()); const val = input.value;
  const first = new Date(month.getFullYear(), month.getMonth(), 1); const start = new Date(first); start.setDate(1 - dayInWeek(first));
  const min = input.min || ''; const max = input.max || '';
  const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + weekStartDay() + i).toLocaleDateString('en-US', { weekday: 'short' }));
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const v = ymd(d); const off = (min && v < min) || (max && v > max);
    cells += `<button type="button" class="bc-d${d.getMonth() !== month.getMonth() ? ' out' : ''}${v === today ? ' today' : ''}${v === val ? ' sel' : ''}${v === bcState.focus ? ' focus' : ''}" data-v="${v}" tabindex="-1"${off ? ' disabled' : ''}${v === val ? ' aria-selected="true"' : ''} aria-label="${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}">${d.getDate()}</button>`;
  }
  pop.innerHTML = `<div class="bc-h"><button type="button" class="bc-nav arw" data-n="-1" aria-label="Previous month">‹</button><strong>${month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong><button type="button" class="bc-nav arw" data-n="1" aria-label="Next month">›</button></div>
<div class="bc-w">${names.map((n) => `<span>${n}</span>`).join('')}</div><div class="bc-g" role="grid">${cells}</div>
<div class="bc-f"><button type="button" class="link-btn" data-today${(min && today < min) || (max && today > max) ? ' disabled' : ''}>Today</button></div>`;
}
function bcPlace() {
  const { input, pop } = bcState; const r = input.getBoundingClientRect(); const w = pop.offsetWidth; const h = pop.offsetHeight;
  const below = r.bottom + 6 + h <= innerHeight || r.top - 6 - h < 0;
  pop.style.top = `${Math.round(below ? r.bottom + 6 : r.top - 6 - h)}px`; pop.style.left = `${Math.round(Math.max(8, Math.min(r.left, innerWidth - w - 8)))}px`;
}
function bcOpen(input) {
  if (bcState && bcState.input === input) return bcClose();
  bcClose();
  const v = /^\d{4}-\d{2}-\d{2}$/.test(input.value) ? input.value : ymd(new Date()); const d = parseD(v);
  const pop = document.createElement('div'); pop.className = 'bc-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Choose a date');
  document.body.appendChild(pop); bcState = { input, pop, month: new Date(d.getFullYear(), d.getMonth(), 1), focus: v };
  bcDraw(); bcPlace();
  pop.addEventListener('mousedown', (e) => e.preventDefault()); // keep the field focused
  pop.addEventListener('click', (e) => {
    const n = e.target.closest('.bc-nav'); const day = e.target.closest('.bc-d'); const t = e.target.closest('[data-today]');
    if (n) { bcState.month.setMonth(bcState.month.getMonth() + Number(n.dataset.n)); bcDraw(); bcPlace(); }
    else if (day && !day.disabled) bcPick(day.dataset.v);
    else if (t && !t.disabled) bcPick(ymd(new Date()));
  });
}
// open on a click in the field (instead of the browser's picker); keyboard: Alt+↓ or the arrows once it's open
document.addEventListener('click', (e) => {
  const i = e.target.closest && e.target.closest('input[type=date]:not([data-nativecal])');
  if (i && bcFine() && !i.disabled && !i.readOnly) { e.preventDefault(); bcOpen(i); return; }
  if (bcState && !bcState.pop.contains(e.target)) bcClose();
}, true);
document.addEventListener('keydown', (e) => {
  const i = e.target.closest && e.target.closest('input[type=date]:not([data-nativecal])');
  if (!bcState) { if (i && bcFine() && e.altKey && e.key === 'ArrowDown') { e.preventDefault(); bcOpen(i); } return; }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return bcClose(true); } // not the popup behind it
  if (e.key === 'Tab') return bcClose();
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (step) { e.preventDefault(); const d = parseD(bcState.focus); d.setDate(d.getDate() + step); bcState.focus = ymd(d); bcState.month = new Date(d.getFullYear(), d.getMonth(), 1); bcDraw(); bcPlace(); }
  else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const b = bcState.pop.querySelector(`.bc-d[data-v="${bcState.focus}"]`); if (b && !b.disabled) bcPick(bcState.focus); }
}, true);
// typing a date while it's open shows that month
document.addEventListener('input', (e) => { if (bcState && e.target === bcState.input && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { const d = parseD(e.target.value); bcState.focus = e.target.value; bcState.month = new Date(d.getFullYear(), d.getMonth(), 1); bcDraw(); } });
addEventListener('resize', () => bcClose()); document.addEventListener('scroll', (e) => { if (bcState && !bcState.pop.contains(e.target)) bcPlace(); }, true);

$('#menuBtn').addEventListener('click', () => $('#side').classList.toggle('open'));
A.installLater = installHide;
A.installApp = async () => { const e = installEvt; installEvt = null; if (!e) return; e.prompt(); const r = await e.userChoice.catch(() => null); installHide(); const c = document.getElementById('installCard'); if (c) c.innerHTML = installCard(false); if (r && r.outcome === 'accepted') toast('Installed. Open it from your Home Screen.'); };
A.toggleSide = (d, el) => { closeNewSheet(); const open = $('#side').classList.toggle('open'); el.setAttribute('aria-expanded', open); };
// tapping outside the open menu drawer closes it (not a tap on Settings or Go Back, whose button the redrawn menu has already replaced)
document.addEventListener('click', (e) => { const side = $('#side'); if (side.classList.contains('open') && e.target.isConnected && !e.target.closest('#side, #menuBtn, [data-act="toggleSide"]')) { side.classList.remove('open'); const b = $('#bnav [data-act="toggleSide"]'); if (b) b.setAttribute('aria-expanded', 'false'); } });
// form submit handlers are async: show any save error (e.g. "Another invoice already uses number …") instead of failing silently
// an error whose stack never touches this site's code came from something else on the page (a browser extension, say): not the client's or team's to see
const foreignError = (err) => { const st = String(err.stack || ''); return /:\d+:\d+/.test(st) && !st.includes(location.origin); };
window.addEventListener('unhandledrejection', (e) => { if (e.reason && e.reason.message && !foreignError(e.reason)) { toast(e.reason.message, true); e.preventDefault(); } });
A.closeModal = closeModal;
// ⋯ menus close when you click anywhere else
document.addEventListener('click', (e) => $$('details.menu[open]').forEach((m) => { if (!m.contains(e.target)) m.open = false; }));
A.logout = async () => { await pushOffHere().catch(() => {}); await api('POST', '/api/auth/logout', {}); location.href = '/login'; };
A.openHelp = () => openHelp();
/* ===== How To videos: pages with a help video show a "How To" tile under the title until it's watched or hidden, then a small
   "How to" button beside the page's main button (so the videos are always one click away). Watched/hidden is remembered per login on
   this device. The videos are the Help Center's own (public/video/help); each opens in a popup with captions and a link to the article. */
const HOWTO_VIDS = {
  'first-steps': ['First steps: basic account setup', 'first-steps', 88],
  calendar: ['Using the calendar', 'job-calendar', 61],
  reminders: ['Send appointment reminders', 'appointment-reminders', 51],
  'repeat-job': ['Set up a repeating job', 'recurring-jobs', 60],
  'create-quote': ['Create and send a quote', 'create-send-quote', 85],
  'quote-options': ['Good / Better / Best options', 'quote-options', 99],
  'quote-to-job': ['Turn an approved quote into a job', 'quote-to-job', 54],
  'create-job': ['Create and schedule a job', 'create-job', 61],
  'create-invoice': ['Create and send an invoice', 'create-send-invoice', 69],
  'batch-invoicing': ['Invoice all your completed jobs at once', 'batch-invoicing', 59],
  'record-payment': ['Record a payment', 'record-payment', 55],
  'late-fees': ['Charge late fees', 'late-fees', 66],
  'client-reviews': ['Get reviews from your clients', 'client-reviews', 72],
  'online-booking': ['Take bookings online', 'online-booking', 60],
  'business-page': ['Share your Business Page and QR code', 'business-page', 54],
  'job-posts': ['Turn finished jobs into social posts', 'job-posts', 66],
  'stripe-card-payments': ['Accept card payments with Stripe', 'stripe-card-payments', 57],
  'zelle-apps': ['Accept Zelle, Venmo, Cash App and PayPal', 'zelle', 73],
  'snap-to-quote': ['Draft a quote from photos with Snap to quote', 'snap-to-quote', 77],
  'add-clients': ['Add and import your clients', 'add-clients', 95],
  'finding-your-way': ['Finding your way around', 'finding-your-way', 103],
  'using-on-phone': ['Using the app on your phone', 'using-on-phone', 95],
  'client-portal': ['What clients see in their portal', 'client-portal', 71],
  'send-email-text': ['Email or text a quote or invoice', 'send-email-text', 79],
};
// page → its videos, the first is the one the tile shows
const HOWTO_PAGES = {
  '/business-overview': ['first-steps', 'finding-your-way', 'using-on-phone'],
  '/clients': ['add-clients', 'client-portal'],
  '/clients/import': ['add-clients'],
  '/settings/import-export': ['add-clients'],
  '/notifications': ['send-email-text'],
  '/calendar': ['calendar', 'reminders'],
  '/quotes': ['create-quote', 'snap-to-quote', 'quote-options', 'quote-to-job', 'send-email-text'],
  '/jobs': ['create-job', 'repeat-job', 'quote-to-job', 'reminders'],
  '/invoices': ['create-invoice', 'batch-invoicing', 'record-payment', 'late-fees', 'send-email-text'],
  '/payments': ['record-payment', 'stripe-card-payments', 'zelle-apps'],
  '/payments/settings': ['stripe-card-payments', 'zelle-apps'],
  '/settings/card-payments': ['stripe-card-payments'],
  '/settings': ['zelle-apps', 'late-fees', 'stripe-card-payments'],
  '/reviews': ['client-reviews'],
  '/settings/booking': ['online-booking'],
  '/settings/business-page': ['business-page'],
  '/social-posts': ['job-posts'],
};
const howtoKey = () => `howto:${(me && (me.id || me.email)) || ''}`;
const howtoState = () => { try { return JSON.parse(localStorage.getItem(howtoKey())) || {}; } catch (e) { return {}; } };
const howtoSave = (f) => { const s = howtoState(); f(s); try { localStorage.setItem(howtoKey(), JSON.stringify(s)); } catch (e) { /* storage blocked */ } };
const howtoLen = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const HOWTO_PLAY = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
function howTo(path, main) {
  $$('.howto-tile, .howto-btn', main).forEach((el) => el.remove());
  const list = (HOWTO_PAGES[path] || []).filter((k) => HOWTO_VIDS[k]); if (!list.length) return;
  const s = howtoState(); const first = list[0]; const [title, , sec] = HOWTO_VIDS[first];
  let head = $('.head', main) || $('.ml-top', main) || ($('h1', main) || {}).parentElement; if (head === main) head = null; // computers: .head; phone list pages: .ml-top
  if (!(s.seen || {})[first] && !(s.hid || {})[path]) { // first visits: the tile
    const more = list.slice(1);
    const tile = `<div class="howto-tile" role="region" aria-label="How to video">
<button type="button" class="howto-thumb" data-act="howtoPlay" data-v="${first}" aria-label="Play the video: ${esc(title)}"><img src="/video/help/${first}.jpg" alt="" loading="lazy"><span class="howto-pl">${HOWTO_PLAY}</span><span class="howto-len">${howtoLen(sec)}</span></button>
<div class="howto-txt"><span class="howto-k">How To</span><strong>${esc(title)}</strong><span class="muted">New here? Watch this short video before you start. It shows each step on this page.</span>
<div class="howto-acts"><button type="button" class="btn sm" data-act="howtoPlay" data-v="${first}">${HOWTO_PLAY} Watch the video</button>${more.length ? `<span class="howto-more">Also: ${more.map((k) => `<button type="button" class="link-btn" data-act="howtoPlay" data-v="${k}">${esc(HOWTO_VIDS[k][0])}</button>`).join(' · ')}</span>` : ''}</div></div>
<button type="button" class="howto-x" data-act="howtoHide" data-p="${esc(path)}" aria-label="Hide this tip" title="Hide (it stays under the How to button)">×</button></div>`;
    if (head) head.insertAdjacentHTML('afterend', tile); else main.insertAdjacentHTML('afterbegin', tile);
    return;
  }
  if (!head) return; // after that: a small button by the page's main button
  const btn = `<button type="button" class="btn alt howto-btn" data-act="howtoPlay" data-v="${first}" title="How-to video${list.length > 1 ? 's' : ''} for this page">${HOWTO_PLAY} How to</button>`;
  const acts = $('.actions', head); const nw = $(':scope > .ml-new', head);
  if (acts) acts.insertAdjacentHTML('afterbegin', btn); else if (nw) nw.insertAdjacentHTML('beforebegin', btn); else head.insertAdjacentHTML('beforeend', btn);
}
A.howtoHide = (d) => { howtoSave((s) => { (s.hid = s.hid || {})[d.p] = 1; }); howTo(curPath(), $('#main')); };
A.howtoPlay = (d) => {
  const k = HOWTO_VIDS[d.v] ? d.v : 'first-steps'; const [title, slug] = HOWTO_VIDS[k]; const path = curPath();
  const others = (HOWTO_PAGES[path] || []).filter((x) => x !== k && HOWTO_VIDS[x]);
  const help = company.account && company.account.helpUrl;
  const b = modal(title, `<div class="howto-vid"><video controls playsinline autoplay preload="metadata" poster="/video/help/${k}.jpg" src="/video/help/${k}.mp4"><template data-track><track kind="captions" src="/video/help/${k}.vtt" srclang="en" label="English"></template></video></div>
<p class="muted howto-cap">Turn on captions with CC.${help ? ` Prefer to read? <a href="${esc(help.replace(/\/$/, ''))}/articles/${esc(slug)}" target="_blank" rel="noopener">Open the step-by-step guide</a>.` : ''}</p>
${others.length ? `<div class="howto-list"><span class="howto-k">More for this page</span>${others.map((x) => `<button type="button" class="howto-li" data-act="howtoPlay" data-v="${x}"><img src="/video/help/${x}.jpg" alt="" loading="lazy"><span><strong>${esc(HOWTO_VIDS[x][0])}</strong><small class="muted">${howtoLen(HOWTO_VIDS[x][2])}</small></span></button>`).join('')}</div>` : ''}`, true);
  const v = $('video', b);
  const ts = [...v.querySelectorAll('template[data-track]')]; const add = () => ts.forEach((t) => { v.appendChild(t.content.cloneNode(true)); t.remove(); }); // iPhones won't play a video whose captions are in the markup at load
  if (v.readyState >= 1) add(); else v.addEventListener('loadedmetadata', add, { once: true });
  v.addEventListener('play', () => { if ((howtoState().seen || {})[k]) return; howtoSave((s) => { (s.seen = s.seen || {})[k] = 1; }); howTo(path, $('#main')); }, { once: true }); // watched: the tile becomes the small button
};
// switch the sidebar's column without closing the phone menu drawer
const sideSwitch = (mode, focus) => { sideMode = mode; fillSide(curPath()); const f = $(focus, $('#side')); if (f) f.focus(); };
A.openSettings = () => sideSwitch('settings', '.side-back');
A.sideBack = () => sideSwitch('main', '.side-set-btn');
// Settings menu → Desktop View (phones): this page again in a new window, laid out as on a computer (index.html widens that window's viewport).
// The size asks for a window; phone browsers that only have tabs open it as a tab.
A.desktopView = () => { const u = new URL(location.href); u.searchParams.set('desktop', '1'); window.open(u.href, 'desktopView', 'popup,width=1280,height=800'); };
// collapsed menu: hovering (or tabbing to) an icon shows its name in a bubble to the right, pointing at the icon
const sideTip = document.createElement('div'); sideTip.className = 'side-tip'; sideTip.setAttribute('role', 'tooltip'); sideTip.hidden = true; document.body.appendChild(sideTip);
const showSideTip = (e) => {
  const a = e.target.closest && e.target.closest('#side.mini [data-tip]'); if (!a) { sideTip.hidden = true; return; }
  const r = a.getBoundingClientRect(); sideTip.textContent = a.dataset.tip; sideTip.hidden = false;
  sideTip.style.top = (r.top + r.height / 2) + 'px'; sideTip.style.left = (r.right + 12) + 'px';
};
$('#side').addEventListener('mouseover', showSideTip); $('#side').addEventListener('focusin', showSideTip);
$('#side').addEventListener('mouseleave', () => { sideTip.hidden = true; }); $('#side').addEventListener('focusout', () => { sideTip.hidden = true; });
$('#side').addEventListener('scroll', () => { sideTip.hidden = true; }); $('#side').addEventListener('click', (e) => {
  sideTip.hidden = true;
  // collapsed: a click on the menu's blank space (not an icon, the logo or the search box) expands it, like the round button
  if (e.currentTarget.classList.contains('mini') && !e.target.closest('a, button, input, .side-search')) A.sideMini();
});
A.sideMini = () => { sideMini = !sideMini; try { localStorage.setItem('sideMini', sideMini ? '1' : '0'); } catch (e) { /* this visit only */ } fillSide(curPath()); };
// the QR code drawn the way Settings → Business Page → QR code appearance sets it (plain until it loads, or if it can't)
let qrLook = null;
A.businessQr = async () => {
  const url = qrLink(); const name = company.name || (company.account && company.account.productName) || 'Your business';
  const body = modal('QR code', `<div class="qr-pop"><h2>${esc(name)}</h2><div class="qr-img" id="qrImg">${qrLook ? qrStyled(url, qrLook) : qrSvg(url)}</div>${['owner', 'admin'].includes(role()) ? '<button type="button" class="qr-edit" data-act="qrEditPage">' + svgIcon('<path d="M17 3a2.85 2.85 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>', 18) + '<span>Edit business page</span></button>' : ''}
<div class="qr-acts"><a href="${esc(pageLink())}?preview=1">${svgIcon(ICONS.eye)}<span>Preview</span></a><button type="button" data-act="qrDownload">${svgIcon(ICONS.download)}<span>Download</span></button><button type="button" data-act="qrCopy">${svgIcon(ICONS.link)}<span>Copy link</span></button>${navigator.share ? `<button type="button" data-act="qrShare">${svgIcon(SHARE_IC)}<span>Share</span></button>` : ''}</div></div>`);
  body.closest('.modal').classList.add('qr-modal');
  try { const V = await api('GET', '/api/business-page'); qrLook = qrStyleFor(V.page.qr, V.companyLogo); const box = $('#qrImg'); if (box) box.innerHTML = qrStyled(url, qrLook) || qrSvg(url); } catch (e) { /* keep the plain code */ }
};
A.qrDownload = async () => { const a = document.createElement('a'); a.href = qrLook ? await qrStyledPng(qrLink(), await qrInline(qrLook)).catch(() => qrPng(qrLink())) : qrPng(qrLink()); a.download = `${(company.name || 'qr-code').replace(/[^\w-]+/g, '-').toLowerCase()}-qr.png`; a.click(); };
// Share (phones and browsers that have a share sheet): the Business Page link through Messages, Mail, WhatsApp and the rest
const SHARE_IC = '<path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>';
A.qrShare = async () => {
  const name = company.name || 'our business';
  try { await navigator.share({ title: name, text: `Here’s ${name}’s page:`, url: pageLink() }); }
  catch (e) { if (e && e.name !== 'AbortError') A.qrCopy(); } // closing the share sheet is fine; anything else copies the link instead
};
A.qrCopy = async () => { await navigator.clipboard.writeText(pageLink()); toast('Link copied'); };
A.qrEditPage = () => { closeModal(); navigate('/settings/business-page'); }; // hidden on phones (styles.css), like the Business Page
A.feedbackForm = () => feedbackForm();
A.closeHelp = closeHelp;
A.helpTopic = (d) => openHelp(d.id);
A.supportForm = (d) => supportForm({ title: d.title, topic: d.topic });
A.focusSearch = focusSearch;
A.setTheme = (d) => { applyTheme(d.t); $$('.ap-card').forEach((b) => { b.classList.toggle('on', b.dataset.t === d.t); b.setAttribute('aria-pressed', b.dataset.t === d.t); }); };

/* ===== line items editor (quotes + invoices) ===== */
const round2 = (n) => Math.round(n * 100) / 100;
// price = unit price the client sees (cost plus markup as % of cost or flat $ per unit); the server recomputes it the same way
const itemOf = (r, k) => {
  const cost = Number($('.cost', r).value) || 0; const markup = Number($('.markup', r).value) || 0; const markupType = $('.mtype', r).value;
  return { desc: $('.desc', r).value.trim(), details: $('.details', r).value, qty: Number($('.qty', r).value) || 0, cost, markup, markupType, price: round2(markupType === 'flat' ? cost + markup : cost * (1 + markup / 100)), ...($('.iopt', r) ? { opt: $('.iopt', r).value } : {}), ...(r.dataset.np && !(Number($('.cost', r).value) > 0) ? { needsPrice: true } : {}), ...(r.dataset.fee ? { lateFee: true } : {}), ...(r.dataset.job ? { job: r.dataset.job } : {}), ...(k && r.classList.contains('sub') ? { sub: true } : {}) }; // Snap to quote: still to be priced; a late fee line; a combined invoice's job
};
// deposit types: $ (flat), % of the total, or products + % of labor: items saved as a Product in Products & services count in full, and the
// rest (the labor) at the %. Tax and discount are shared out evenly. A matrix line's sizes go with their heading line. Same math as the server.
const DEP_TYPES = [['flat', '$'], ['percent', '% of total'], ['products', 'Products + % of labor']];
const isProductName = (name) => { const k = String(name || '').trim().toLowerCase(); return !!k && (D.services || []).some((x) => x.type === 'product' && String(x.name || '').trim().toLowerCase() === k); };
const prodSum = (list) => { let on = false; let n = 0; for (const i of list) { if (i.lateFee) continue; if (!i.mx) on = isProductName(i.desc); if (on) n += i.qty * i.price; } return round2(n); };
const depAmount = (type, value, t) => {
  const v = Math.max(0, Number(value) || 0);
  if (type === 'products') { const share = t.base > 0 ? Math.min(1, Math.max(0, t.prod / t.base)) : 0; return Math.min(t.total, round2(t.total * (share + (1 - share) * Math.min(100, v) / 100))); }
  return Math.min(t.total, round2(type === 'percent' ? t.total * v / 100 : v));
};
const rowItems = (r, k) => (r.classList.contains('mx') ? mxItemsOf(r) : [itemOf(r, k)]); // a matrix row (matrix line items) is several
const readItems = (root) => $$('.item-row', root).flatMap(rowItems);
// ---- line items not in Products & services yet: offered for the catalog after a quote, job or invoice is saved (phones: a checkbox on the line page) ----
// Names you said no to, and "Don't ask me again", are kept in this browser; only people who can manage Products & services are asked.
const CAT_SKIP = 'catalogSkip';
const catSkip = () => { try { return JSON.parse(localStorage.getItem(CAT_SKIP) || '{}') || {}; } catch (x) { return {}; } };
const catSkipSave = (v) => { try { localStorage.setItem(CAT_SKIP, JSON.stringify(v)); } catch (x) { /* private window: it just asks again */ } };
const catKey = (n) => String(n || '').trim().toLowerCase();
// a catalog item on a line: with a Unit cost (or a Home Depot store price) below its price, the line's cost is that and its markup the difference
// in $ per unit, so the line still comes to the item's price; without one, the price is the line's cost, as before
const svcCost = (sv) => (Number(sv.cost) > 0 ? Number(sv.cost) : Number(sv.hdCost) > 0 ? Number(sv.hdCost) : 0);
const svcLine = (sv) => { const c = svcCost(sv); const pr = Number(sv.price) || 0; return c > 0 && c < pr ? { cost: c, markup: round2(pr - c), markupType: 'flat' } : { cost: pr, markup: 0, markupType: 'percent' }; };
const canAddCatalog = () => planHas('services') && canDo('services') && !catSkip().off;
function newCatalogItems(items) {
  if (!canAddCatalog()) return [];
  const known = new Set([...(D.services || []).map((s) => catKey(s.name)), ...(catSkip().names || [])]); const out = [];
  for (const i of items || []) { const k = catKey(i.desc); if (!k || i.lateFee || i.matrix || i.mx || known.has(k)) continue; known.add(k); out.push(i); }
  return out;
}
// a catalog item's price is what the line's Unit cost fills in from, so the line's unit cost is saved (its markup stays on the line).
// The line's description isn't saved: what's typed on one quote, job or invoice stays on it; a catalog item's description is set on Products & services.
const addToCatalog = async (items) => { const r = await api('POST', '/api/services/import', { services: items.map((i) => { const c = Number(i.cost ?? i.price) || 0; const pr = Number(i.price) || c; return { name: i.desc.trim(), price: pr, ...(c > 0 && c < pr ? { cost: c } : {}), type: 'service' }; }) }); await refresh(); return r.added; };
const catSkipNames = (items) => { const s = catSkip(); s.names = [...new Set([...(s.names || []), ...items.map((i) => catKey(i.desc))])].slice(-300); catSkipSave(s); };
function offerCatalog(items) {
  const list = newCatalogItems(items); if (!list.length) return;
  const one = list.length === 1;
  const mb = modal('Add to Products & services?', `<form><p>${one ? 'This line item isn’t' : 'These line items aren’t'} in your Products &amp; services. Add ${one ? 'it' : 'them'} so ${one ? 'it fills' : 'they fill'} in next time?</p>
<div class="cat-offer">${list.map((i, n) => `<label><input type="checkbox" name="pick" value="${n}" checked><span>${esc(i.desc)}</span><span class="muted">${money(Number(i.cost ?? i.price) || 0)}</span></label>`).join('')}</div>
<label class="cat-never"><input type="checkbox" name="never"> Don’t ask me again</label>
<div class="foot"><button type="button" class="btn alt" data-no>Not now</button><button class="btn">Add</button></div></form>`);
  const f = $('form', mb); const btn = $('.foot .btn:not(.alt)', f);
  const sync = () => { const n = $$('[name=pick]:checked', f).length; btn.disabled = !n; btn.textContent = n > 1 ? `Add ${n} items` : 'Add'; }; sync();
  f.addEventListener('change', sync);
  const never = () => { if (f.never.checked) catSkipSave({ ...catSkip(), off: true }); };
  $('[data-no]', f).addEventListener('click', () => { never(); catSkipNames(list); closeModal(); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const picked = $$('[name=pick]', f).map((b) => b.checked);
    btn.disabled = true; never(); catSkipNames(list.filter((_, n) => !picked[n]));
    try { const n = await addToCatalog(list.filter((_, n) => picked[n])); closeModal(); toast(`Added ${n} item${n === 1 ? '' : 's'} to Products & services`); } catch (x) { toast(x.message, true); btn.disabled = false; }
  });
}
function recalc(root) {
  if (!$('.calc', root)) return; // no Product / Service section (job page for technicians)
  if (root._optRows) root._optRows(); // quote options: every line item has its Option box
  const items = readItems(root); const rate = Number($('[name=taxRate]', root).value) || 0;
  $$('.item-row', root).forEach((r, i) => { const its = rowItems(r, i); $('.amt', r).textContent = money(its.reduce((s, x) => s + x.qty * x.price, 0)); r.classList.toggle('np-on', its.some((x) => x.needsPrice)); if (r.classList.contains('mx')) { mxSums(r); mxShowPrices(r, mxRead(r, mxBase(r))); } });
  // discount comes off the subtotal before tax (the server computes it the same way)
  const dv = Math.max(0, Number($('[name=discountValue]', root).value) || 0); const dPct = $('[name=discountType]', root).value === 'percent';
  // late fee lines are in the subtotal but never discounted or taxed
  const calc = (list) => { const sub = round2(list.reduce((s, i) => s + i.qty * i.price, 0)); const base = round2(sub - list.filter((i) => i.lateFee).reduce((s, i) => s + i.qty * i.price, 0)); const disc = Math.min(base, round2(dPct ? base * dv / 100 : dv)); const tax = round2((base - disc) * rate / 100); return { sub, base, prod: prodSum(list), disc, tax, total: round2(sub - disc + tax) }; };
  const shownT = calc(root._optFilter ? root._optFilter(items) : items); const { sub, disc, tax, total } = shownT; if (root._optSum) root._optSum(items, calc);
  $('.t-sub', root).textContent = money(sub); $('.t-discount', root).textContent = disc ? '−' + money(disc) : money(0);
  $('.t-tax', root).textContent = money(tax); $('.t-total', root).textContent = money(total);
  if ($('[name=depositValue]', root)) { // quotes: requested deposit
    const od = root._optDep && root._optDep(); // Good / Better / Best: the shown option's own deposit, if it has one
    const dep = od ? depAmount(od.type, od.value, shownT) : depAmount($('[name=depositType]', root).value, $('[name=depositValue]', root).value, shownT);
    $('.t-deposit', root).textContent = money(dep); $('.dep-out', root).textContent = dep ? `Balance after deposit ${money(total - dep)}` : '';
  }
  if (root._afterRecalc) root._afterRecalc(total);
}
// typing or picking a catalog service name in a line's name box fills its cost and (empty) description
function wireItems(root) {
  root.addEventListener('input', () => recalc(root));
  root.addEventListener('change', (e) => {
    if (e.target.classList.contains('mtype')) e.target.closest('.mk').classList.toggle('flat', e.target.value === 'flat');
    if (e.target.classList.contains('desc')) {
      const s = D.services.find((x) => x.name === e.target.value); const row = e.target.closest('.item-row');
      if (s) { const L = svcLine(s); $('.cost', row).value = L.cost; $('.markup', row).value = L.markup; $('.mtype', row).value = L.markupType; $('.mk', row).classList.toggle('flat', L.markupType === 'flat'); if (!$('.details', row).value) $('.details', row).value = s.description || ''; }
    }
    recalc(root);
  });
  recalc(root);
}
// catalog suggestions under a line item's name box (replaces the browser's datalist popup, which it positions badly)
const svcAc = { input: null, box: null, idx: -1, list: [] };
// catalog items to pick from, A–Z, grouped by category (A–Z, items without one last) when the catalog has categories; head(c) draws a group's heading
const svcGrouped = (list) => { const k = (s) => String(s.category || '').trim().toLowerCase(); const n = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base', numeric: true }); return [...list].sort(svcCats().length ? (a, b) => (k(a) ? 0 : 1) - (k(b) ? 0 : 1) || k(a).localeCompare(k(b)) || n(a, b) : n); };
const svcRows = (list, row, head) => { const on = svcCats().length; let last = null; return list.map((s, i) => { const c = String(s.category || '').trim(); const h = on && c.toLowerCase() !== last ? head(c || 'No category') : ''; last = c.toLowerCase(); return h + row(s, i); }).join(''); };
function svcAcClose() { if (svcAc.box) svcAc.box.remove(); Object.assign(svcAc, { input: null, box: null, idx: -1, list: [] }); }
function svcAcOpen(input) {
  const q = input.value.trim().toLowerCase();
  const list = svcGrouped(D.services.filter((s) => !q || s.name.toLowerCase().includes(q) || String(s.category || '').toLowerCase().includes(q)));
  if (!list.length || (list.length === 1 && list[0].name.toLowerCase() === q)) return svcAcClose();
  if (svcAc.input !== input) { svcAcClose(); svcAc.input = input; svcAc.box = document.createElement('div'); svcAc.box.className = 'svc-ac'; svcAc.box.setAttribute('role', 'listbox'); input.after(svcAc.box); }
  svcAc.list = list; svcAc.idx = Math.min(svcAc.idx, list.length - 1);
  svcAc.box.innerHTML = svcRows(list, (s, i) => `<div role="option" class="${i === svcAc.idx ? 'on' : ''}" data-i="${i}"><span>${esc(s.name)}</span><span class="muted">${money(s.price)}${s.unit ? ' / ' + esc(s.unit) : ''}</span></div>`, (c) => `<p class="svc-ac-cat" role="presentation">${esc(c)}</p>`);
  const on = $('[data-i].on', svcAc.box); if (on) on.scrollIntoView({ block: 'nearest' });
}
function svcAcPick(i) {
  const s = svcAc.list[i]; const input = svcAc.input; if (!s || !input) return;
  input.value = s.name; svcAcClose(); input.dispatchEvent(new Event('change', { bubbles: true })); // wireItems fills cost + description
}
document.addEventListener('focusin', (e) => { if (e.target.matches('.qform .desc')) svcAcOpen(e.target); else if (!e.target.closest('.svc-ac')) svcAcClose(); });
document.addEventListener('input', (e) => { if (e.target.matches('.qform .desc')) { svcAc.idx = -1; svcAcOpen(e.target); } });
document.addEventListener('keydown', (e) => {
  if (!svcAc.box || e.target !== svcAc.input) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); svcAc.idx = (svcAc.idx + (e.key === 'ArrowDown' ? 1 : -1) + svcAc.list.length) % svcAc.list.length; svcAcOpen(svcAc.input); }
  else if (e.key === 'Enter' && svcAc.idx >= 0) { e.preventDefault(); svcAcPick(svcAc.idx); }
  else if (e.key === 'Escape') { e.stopPropagation(); svcAcClose(); }
  else if (e.key === 'Tab') svcAcClose();
}, true);
document.addEventListener('mousedown', (e) => {
  const opt = e.target.closest('.svc-ac [data-i]');
  if (opt) { e.preventDefault(); svcAcPick(Number(opt.dataset.i)); } else if (e.target.closest('.svc-ac')) e.preventDefault(); else if (svcAc.box && e.target !== svcAc.input) svcAcClose();
});
A.addItem = (d, el) => { const root = el.closest('form'); $('#items', root).insertAdjacentHTML('beforeend', qItemRow({})); recalc(root); $$('.item-row', root).pop().querySelector('.desc').focus(); };
// line items reorder by dragging the dotted handle on the left (mouse or touch), or with the arrow keys while it has focus
const DRAG_DOTS = '<svg width="12" height="18" viewBox="0 0 12 18" fill="currentColor" aria-hidden="true"><circle cx="3" cy="3" r="1.6"/><circle cx="9" cy="3" r="1.6"/><circle cx="3" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="3" cy="15" r="1.6"/><circle cx="9" cy="15" r="1.6"/></svg>';
const flashRow = (row) => { row.classList.remove('moved'); void row.offsetWidth; row.classList.add('moved'); }; // brief highlight so it's clear what moved
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('.item-row .drag-h'); if (!h || e.button !== 0) return;
  e.preventDefault(); const row = h.closest('.item-row'); const list = row.parentElement; const start = row.nextElementSibling;
  row.classList.add('dragging'); document.body.classList.add('row-drag'); // listened for on the window: moving the row would drop a pointer capture on the handle
  const move = (ev) => { // put the row before the first other row whose middle is below the pointer
    const next = [...list.children].filter((r) => r !== row).find((r) => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
    if ((next || null) !== row.nextElementSibling) list.insertBefore(row, next || null);
    if (ev.clientY < 60) window.scrollBy(0, -12); else if (ev.clientY > innerHeight - 60) window.scrollBy(0, 12);
  };
  const end = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    row.classList.remove('dragging'); document.body.classList.remove('row-drag');
    if (row.nextElementSibling !== start) { flashRow(row); recalc(row.closest('form')); }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
document.addEventListener('keydown', (e) => {
  const h = e.target.closest('.item-row .drag-h'); if (!h || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault(); const row = h.closest('.item-row'); const other = e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
  if (!other) return;
  if (e.key === 'ArrowUp') other.before(row); else other.after(row);
  h.focus(); flashRow(row); recalc(row.closest('form'));
});
A.rmItem = (d, el) => { // the last remaining line is cleared instead of removed
  const root = el.closest('form'); const row = el.closest('.item-row');
  if ($$('.item-row', root).length > 1) row.remove(); else row.outerHTML = qItemRow({});
  recalc(root);
};
// ⋯ → Add line item below: a blank line right under this one (on a quote with options, in the same option), cursor in its name
A.addItemBelow = (d, el) => {
  const root = el.closest('form'); const row = el.closest('.item-row'); const menu = el.closest('details'); if (menu) menu.open = false;
  const opt = $('.iopt', row) ? $('.iopt', row).value : row.dataset.opt || '';
  row.insertAdjacentHTML('afterend', qItemRow({ ...(opt ? { opt } : {}), ...(row.classList.contains('sub') ? { sub: true } : {}) })); const added = row.nextElementSibling;
  recalc(root); flashRow(added); $('.desc', added).focus();
};
// ⋯ → Duplicate line item: an exact copy right below it (what's typed so far, its option on a quote with options), as an ordinary line (not a late fee)
A.dupItem = (d, el) => {
  const root = el.closest('form'); const row = el.closest('.item-row'); const menu = el.closest('details'); if (menu) menu.open = false;
  const { lateFee, ...it } = rowItems(row, $$('.item-row', root).indexOf(row))[0];
  row.insertAdjacentHTML('afterend', it.matrix ? mxRow(it) : qItemRow(it)); const copy = row.nextElementSibling;
  recalc(root); flashRow(copy); $('.desc, .mx-name', copy).focus();
};
// ⋯ → Make sub item: indented under the main line above it (still priced and counted on its own; at $0 the client sees "Included")
A.subItem = (d, el) => {
  const row = el.closest('.item-row'); const menu = el.closest('details'); if (menu) menu.open = false;
  const on = !row.classList.contains('sub');
  if (on && !(row.previousElementSibling && row.previousElementSibling.classList.contains('item-row'))) return toast('The first line can’t be a sub item. Drag it under its main item first.', true);
  row.classList.toggle('sub', on); $('.sub-tog', row).textContent = on ? 'Make main item' : 'Make sub item'; flashRow(row);
};
// the Product / Service card shared by the quote and invoice editors; `extra` goes under the totals
const itemsCard = (items, extra, t) => `<div class="qcard"><h2>Product / Service</h2>
<div id="items">${((items || []).filter((i) => !i.mx).length ? items.filter((i) => !i.mx) : [{}]).map((i) => (i.matrix ? mxRow(i) : qItemRow(i))).join('')}</div>
<div class="add-items"><button type="button" class="btn alt sm" data-act="addItem">+ Add line item</button>${mxOn() ? '<button type="button" class="btn alt sm" data-act="addMx">+ Add matrix item</button>' : ''}</div>
<div class="totals qtotals"><div class="calc">${totalsRows(t || {})}</div>${extra}</div></div>`;
// ---- matrix line items (App Settings → General → Matrix line items; company.matrixItems { on, sizes, colors }) ----
// A separate kind of line, beside the regular ones (which don't change): sizes across, each with its own price, colors down, a quantity in each box.
// The line itself (item.matrix) is a heading; each box with a quantity becomes a sub item under it ("M · Navy", qty × that size's price; item.mx),
// so totals, PDFs, the client's pages and quote → job → invoice work as for any line. The server rebuilds those sub items from the grid.
const MX_SIZES = ['S', 'M', 'L', 'XL', '2XL'];
const mxAllowed = () => !!(company.account && company.account.matrixPricing); // Alpha turns them on per business (always on for the default account)
const mxOn = () => mxAllowed() && !!(company.matrixItems && company.matrixItems.on);
const mxDefaults = () => { const m = company.matrixItems || {}; return { sizes: m.sizes && m.sizes.length ? m.sizes : MX_SIZES, colors: m.colors || [], price: {}, qty: {}, markup: 0, markupType: 'percent' }; };
const mxList = (v) => [...new Set(String(v || '').split(',').map((s) => s.replace(/\|/g, '/').trim().slice(0, 30)).filter((s) => s && s !== '__proto__'))].slice(0, 20);
const mxKey = (s, c) => `${s}|${c}`;
// m.price holds each size's cost (the name stayed from before markup); the client pays the cost plus the item's markup (% of cost, or $ per piece)
const mxMt = (m) => (m.markupType === 'flat' ? 'flat' : 'percent');
const mxUnit = (m, s) => { const c = Number(m.price[s]) || 0; const k = Number(m.markup) || 0; return round2(mxMt(m) === 'flat' ? c + k : c * (1 + k / 100)); };
const mxLines = (m, opt) => (m.colors.length ? m.colors : ['']).flatMap((c) => m.sizes.map((s) => {
  const q = Number(m.qty[mxKey(s, c)]) || 0; const p = Number(m.price[s]) || 0;
  return q > 0 ? { desc: [s, c].filter(Boolean).join(' · '), details: '', qty: q, cost: p, markup: Number(m.markup) || 0, markupType: mxMt(m), price: mxUnit(m, s), sub: true, mx: true, ...(opt !== undefined ? { opt } : {}) } : null;
}).filter(Boolean));
// the sub items that belong to the matrix line at index i
const mxGroup = (items, i) => { const out = []; for (let k = i + 1; items[k] && items[k].mx; k++) out.push(items[k]); return out; };
const mxSum = (items, i) => round2(mxGroup(items, i).reduce((s, x) => s + x.qty * x.price, 0));
const mxCount = (items, i) => mxGroup(items, i).reduce((s, x) => s + (Number(x.qty) || 0), 0);
// the grid, shared by the computer editor and the phone page
const mxTable = (m) => { const rows = m.colors.length ? m.colors : ['']; return `<div class="mx-scroll"><table class="mx-tbl"><thead><tr><th></th>${m.sizes.map((s) => `<th>${esc(s)}</th>`).join('')}<th class="mx-rt">Qty</th></tr></thead><tbody>
<tr class="mx-pr"><th>Cost</th>${m.sizes.map((s) => `<td><div class="affix"><i>$</i><input class="mx-p" type="number" step="any" min="0" inputmode="decimal" data-s="${esc(s)}" value="${m.price[s] ? esc(m.price[s]) : ''}" placeholder="0" aria-label="Cost, ${esc(s)}"></div></td>`).join('')}<td></td></tr>
<tr class="mx-upr"><th>Price</th>${m.sizes.map((s) => `<td class="mx-up" data-s="${esc(s)}">${money(mxUnit(m, s))}</td>`).join('')}<td></td></tr>
${rows.map((c) => `<tr><th>${c ? esc(c) : 'Quantity'}</th>${m.sizes.map((s) => `<td><input class="mx-q" type="number" step="any" min="0" inputmode="numeric" data-s="${esc(s)}" data-c="${esc(c)}" value="${m.qty[mxKey(s, c)] ? esc(m.qty[mxKey(s, c)]) : ''}" placeholder="0" aria-label="How many${c ? ` ${esc(c)}` : ''}, ${esc(s)}"></td>`).join('')}<td class="mx-rt mx-rq"></td></tr>`).join('')}</tbody>
${rows.length > 1 ? `<tfoot><tr><th>Qty</th>${m.sizes.map((s) => `<td class="mx-cq" data-s="${esc(s)}"></td>`).join('')}<td class="mx-rt mx-tq"></td></tr></tfoot>` : ''}</table></div>`; };
const mxRead = (el, base) => {
  const mk = $('.mx-mk', el); const t = $('select.mx-mt', el) || $('input.mx-mt:checked', el); // the markup: from the page when it's there
  const m = { sizes: base.sizes, colors: base.colors, price: {}, qty: {}, markup: mk ? Number(mk.value) || 0 : Number(base.markup) || 0, markupType: t ? (t.value === 'flat' ? 'flat' : 'percent') : mxMt(base) };
  $$('.mx-p', el).forEach((i) => { m.price[i.dataset.s] = Math.max(0, Number(i.value) || 0); });
  $$('.mx-q', el).forEach((i) => { const n = Math.max(0, Number(i.value) || 0); if (n) m.qty[mxKey(i.dataset.s, i.dataset.c)] = n; });
  return m;
};
function mxSums(el) { // how many in each color row, each size column, and in all
  const v = (i) => Math.max(0, Number(i.value) || 0); const qs = $$('.mx-q', el); const fmt = (n) => (n ? String(round2(n)) : '');
  $$('tbody tr:not(.mx-pr):not(.mx-upr)', el).forEach((tr) => { $('.mx-rq', tr).textContent = fmt($$('.mx-q', tr).reduce((s, i) => s + v(i), 0)); });
  $$('.mx-cq', el).forEach((td) => { td.textContent = fmt(qs.filter((i) => i.dataset.s === td.dataset.s).reduce((s, i) => s + v(i), 0)); });
  const t = $('.mx-tq', el); if (t) t.textContent = fmt(qs.reduce((s, i) => s + v(i), 0));
}
const mxShowPrices = (el, m) => $$('.mx-up', el).forEach((td) => { td.textContent = money(mxUnit(m, td.dataset.s)); }); // the Price row
// keeps the prices and quantities still in the grid after its sizes or colors change
const mxReshape = (m, sizes, colors) => {
  const n = { sizes, colors, price: {}, qty: {}, markup: Number(m.markup) || 0, markupType: mxMt(m) };
  for (const s of sizes) { if (m.price[s]) n.price[s] = m.price[s]; for (const c of colors.length ? colors : ['']) { const q = m.qty[mxKey(s, c)]; if (q) n.qty[mxKey(s, c)] = q; } }
  // colors added to a grid without any: its quantities go to the first color (and back when the last color is removed)
  if (!m.colors.length && colors.length) for (const s of sizes) { if (m.qty[mxKey(s, '')] && !n.qty[mxKey(s, colors[0])]) n.qty[mxKey(s, colors[0])] = m.qty[mxKey(s, '')]; }
  if (m.colors.length === 1 && !colors.length) for (const s of sizes) { if (m.qty[mxKey(s, m.colors[0])]) n.qty[mxKey(s, '')] = m.qty[mxKey(s, m.colors[0])]; }
  return n;
};
const mxBase = (r) => ({ sizes: JSON.parse(r.dataset.sizes || '[]'), colors: JSON.parse(r.dataset.colors || '[]') });
// a matrix line on the computer editor: [heading line, ...its sub items]
function mxItemsOf(r) {
  const m = mxRead(r, mxBase(r)); const opt = $('.iopt', r) ? $('.iopt', r).value : undefined; const lines = mxLines(m, opt);
  const desc = $('.mx-name', r).value.trim() || (lines.length ? 'Item' : '');
  return [{ desc, details: $('.details', r).value, qty: 1, cost: 0, markup: 0, markupType: 'percent', price: 0, matrix: m, ...(opt !== undefined ? { opt } : {}) }, ...lines];
}
function mxRow(it) {
  const m = it.matrix;
  return `<div class="item-row qi mx" data-opt="${esc(it.opt || '')}" data-sizes="${esc(JSON.stringify(m.sizes))}" data-colors="${esc(JSON.stringify(m.colors))}"><button type="button" class="drag-h" aria-label="Drag to reorder (or use the arrow keys)" title="Drag to reorder">${DRAG_DOTS}</button><label class="fl qi-name"><span>Matrix item</span><input class="mx-name" autocomplete="off" placeholder="Item name, e.g. Custom t-shirt" value="${esc(it.desc || '')}"></label>
<label class="fl mk mx-mkf${mxMt(m) === 'flat' ? ' flat' : ''}"><span>Markup</span><div class="affix"><i class="pre">$</i><input class="mx-mk" type="number" step="any" inputmode="decimal" value="${Number(m.markup) || 0}" aria-label="Markup"><select class="mtype mx-mt" aria-label="Markup type"><option value="percent">%</option><option value="flat" ${mxMt(m) === 'flat' ? 'selected' : ''}>$</option></select></div></label>
<div class="fl amt-box"><span>Total</span><div class="amt"></div></div>
<details class="menu row-menu"><summary aria-label="Line item options" title="Line item options">⋯</summary><div class="menu-list">
<button type="button" data-act="mxAxes">Edit sizes &amp; colors</button><button type="button" data-act="addItemBelow">Add line item below</button><button type="button" data-act="dupItem">Duplicate line item</button><button type="button" class="danger-text" data-act="rmItem">Remove line item</button></div></details>
<label class="fl qi-desc"><span>Description</span><textarea class="details" rows="2" placeholder="Shown to the client, e.g. Printed on 3 sides">${esc(it.details || '')}</textarea></label>
<div class="mx-grid">${mxTable(m)}</div></div>`;
}
function mxAxesDialog(m, done, title, okLabel) {
  const mb = modal(title, `<form><p class="muted" style="margin-top:0">Separate them with commas. Each size has its own price. Colors are optional.</p>
<label>Sizes<input name="sizes" value="${esc(m.sizes.join(', '))}" placeholder="S, M, L, XL, 2XL"></label>
<label>Colors<input name="colors" value="${esc(m.colors.join(', '))}" placeholder="e.g. Navy, Black, White"></label>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">${okLabel || 'Done'}</button></div></form>`);
  const f = $('form', mb);
  f.addEventListener('submit', (e) => { e.preventDefault(); const sizes = mxList(f.sizes.value); if (!sizes.length) return toast('Enter at least one size', true); closeModal(); done(mxReshape(m, sizes, mxList(f.colors.value))); });
  f.sizes.focus();
}
// + Add matrix item: choose the sizes and colors (the App Settings ones to start), then fill in the grid
A.addMx = (d, el) => {
  const root = el.closest('form');
  mxAxesDialog(mxDefaults(), (m) => {
    const rows = $$('.item-row', root); const only = rows.length === 1 && !rows[0].classList.contains('mx') && !$('.desc', rows[0]).value.trim() ? rows[0] : null; // replaces the empty starting line
    const html = mxRow({ matrix: m }); if (only) only.outerHTML = html; else $('#items', root).insertAdjacentHTML('beforeend', html);
    const row = $$('.item-row.mx', root).pop(); recalc(root); flashRow(row); $('.mx-name', row).focus();
  }, 'Add matrix item', 'Add');
};
A.mxAxes = (d, el) => {
  const row = el.closest('.item-row'); const menu = el.closest('details'); if (menu) menu.open = false;
  mxAxesDialog(mxRead(row, mxBase(row)), (m) => {
    row.dataset.sizes = JSON.stringify(m.sizes); row.dataset.colors = JSON.stringify(m.colors); $('.mx-grid', row).innerHTML = mxTable(m);
    recalc(row.closest('form')); flashRow(row);
  }, 'Sizes & colors');
};
// phones: a list line for a matrix item (its sizes' total) or one of its sub items
const mItemInner = (items, it, i) => `<strong>${esc(it.desc)}</strong>${it.details ? `<span class="md-det">${esc(it.details)}</span>` : ''}<span class="md-qp">${it.matrix ? `<span>${mxCount(items, i)} in all</span><span>${money(mxSum(items, i))}</span>` : `<span>${esc(it.qty)} × ${money(it.price)}</span><span>${money(round2(it.qty * it.price))}</span>`}</span>`;
const mxLineHtml = (items, it, i) => `<div class="md-tap md-item sub mx-ln">${mItemInner(items, it, i)}</div>`; // edited from its matrix line
// phones: the matrix line's page (name, description, sizes, colors, the grid)
function mMatrix(kind, d, i, x) {
  const it = i >= 0 ? d.items[i] : { desc: '', details: '', matrix: mxDefaults(), opt: x.opt || '' };
  let m = it.matrix;
  const f = mSheet(i >= 0 ? 'Edit matrix item' : 'Add matrix item', `${mField('Name', `<input name="desc" value="${esc(it.desc || '')}" maxlength="200" autocomplete="off" placeholder="e.g. Custom t-shirt">`)}
<label class="mf"><span>Description</span><textarea name="details" rows="3" placeholder="Shown to the client">${esc(it.details || '')}</textarea></label>
${mField('Sizes', `<input name="sizes" value="${esc(m.sizes.join(', '))}" placeholder="S, M, L, XL" autocomplete="off">`)}
${mField('Colors', `<input name="colors" value="${esc(m.colors.join(', '))}" placeholder="Optional, e.g. Navy, Black" autocomplete="off">`)}
<div class="mseg mk-seg" role="radiogroup" aria-label="Markup type">${[['percent', 'Percent (%)'], ['flat', 'Fixed ($)']].map(([k, l]) => `<label><input type="radio" class="mx-mt" name="mxMarkupType" value="${k}" ${(mxMt(m) === 'flat') === (k === 'flat') ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
<label class="mf mf-mk${mxMt(m) === 'flat' ? ' flat' : ''}"><span>Markup</span><span class="mf-in"><b class="pre">$</b><input class="mx-mk" name="mxMarkup" type="number" inputmode="decimal" step="any" value="${Number(m.markup) || 0}"><b class="suf">%</b></span></label>
<p class="mnt-sh">Cost for each size, and how many</p><div class="mx-grid m-mx">${mxTable(m)}</div>
${kind === 'quote' && qHasOpts(d) ? mField('Option', `<select name="opt"><option value="">All options</option>${d.options.map((o) => `<option value="${esc(o.id)}" ${it.opt === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`) : ''}
<div class="m-total"><span>Total</span><strong class="m-tot"></strong></div>`, { full: true, foot: `${mSaveBtn('Save Line Item')}${i >= 0 ? `<button type="button" class="btn alt ms-more ms-del" data-act="mRmItem" aria-label="Delete line item" title="Delete line item">${svgIcon('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>', 22)}</button>` : ''}` });
  f._ctx = { kind, d, i };
  const grid = $('.mx-grid', f);
  const tot = () => { const now = mxRead(f, m); mxSums(grid); mxShowPrices(grid, now); $('.m-tot', f).textContent = money(round2(mxLines(now).reduce((s, l) => s + l.qty * l.price, 0))); };
  const regrid = () => { const sizes = mxList(f.sizes.value); const now = mxRead(f, m); m = mxReshape(now, sizes.length ? sizes : m.sizes, mxList(f.colors.value)); grid.innerHTML = mxTable(m); tot(); };
  f.sizes.addEventListener('change', regrid); f.colors.addEventListener('change', regrid); grid.addEventListener('input', tot); f.mxMarkup.addEventListener('input', tot);
  $('.mk-seg', f).addEventListener('change', () => { $('.mf-mk', f).classList.toggle('flat', f.mxMarkupType.value === 'flat'); tot(); }); tot();
  onSubmit(f, (fd) => {
    regrid(); const mm = mxRead(f, m); const desc = String(fd.get('desc')).trim(); if (!desc) throw new Error('Enter the item’s name');
    const opt = fd.has('opt') ? String(fd.get('opt')) : undefined;
    const head = { desc, details: String(fd.get('details')), qty: 1, cost: 0, markup: 0, markupType: 'percent', price: 0, matrix: mm, ...(opt !== undefined ? { opt } : {}) };
    const items = [...(d.items || [])];
    if (i >= 0) items.splice(i, 1 + mxGroup(items, i).length, head, ...mxLines(mm, opt)); else items.push(head, ...mxLines(mm, opt));
    return mSave(kind, d, { items }, i >= 0 ? 'Line item saved' : 'Line item added');
  });
}
// ---- saved discounts (App Settings → Payments → Saved discounts; company.savedDiscounts): a name, $ or %, and the amount ----
// On quotes, jobs and invoices "Add Discount" opens them for a quick pick (or Custom amount); the ▾ beside the discount's name switches.
// A picked one's name is saved with the document (discountName) and shows on it instead of "Discount"; typing your own amount drops the name.
const savedDiscs = () => company.savedDiscounts || [];
const discLabel = (d) => `${d.discountName || 'Discount'}${d.discountType === 'percent' ? ` (${d.discountValue}%)` : ''}`;
const discAmt = (x) => (x.type === 'percent' ? `${x.value}%` : money(x.value));
const discMenu = (on) => (savedDiscs().length || isAdminMe() ? `<details class="menu disc-menu"${on ? '' : ' hidden'}><summary aria-label="Saved discounts" title="Saved discounts">▾</summary><div class="menu-list"></div></details>` : '');
const discMenuHtml = () => `${savedDiscs().map((x, i) => `<button type="button" data-act="discPick" data-i="${i}"><span>${esc(x.name)}</span><span class="muted">${discAmt(x)}</span></button>`).join('')}<button type="button" data-act="discCustom">Custom amount</button>${isAdminMe() ? '<hr class="mi-sep"><button type="button" data-act="discManage">Edit saved discounts…</button>' : ''}`;
function discSetName(row, name) { const h = $('[name=discountName]', row); if (!h) return; h.value = name; $('.disc-name', row).textContent = name || 'Discount'; }
const discShow = (row, on) => { $('.opt-edit', row).hidden = !on; $('.opt-amt', row).hidden = !on; $('.t-rm', row).hidden = !on; $('.opt-add', row).hidden = on; const m = $('.disc-menu', row); if (m) { m.hidden = !on; m.open = false; } };
// Add Discount with saved ones: the same menu, opened beside the label
A.discOpen = (d, el) => { const row = el.closest('.tl'); const m = $('.disc-menu', row); if (!m) return A.addOpt(d, el); m.hidden = false; setTimeout(() => { m.open = true; }, 0); }; // after this click, which closes open menus
document.addEventListener('toggle', (e) => {
  const m = e.target; if (!m.matches || !m.matches('.disc-menu')) return;
  if (m.open) $('.menu-list', m).innerHTML = discMenuHtml(); else if (!Number($('[name=discountValue]', m.closest('.tl')).value) && $('.opt-edit', m.closest('.tl')).hidden) m.hidden = true;
}, true);
A.discPick = (d, el) => {
  const x = savedDiscs()[Number(d.i)]; const row = el.closest('.tl'); if (!x) return;
  $('[name=discountValue]', row).value = x.value; $('[name=discountType]', row).value = x.type; discSetName(row, x.name); discShow(row, true); recalc(el.closest('form'));
};
A.discCustom = (d, el) => { const row = el.closest('.tl'); discSetName(row, ''); discShow(row, true); $('[name=discountValue]', row).focus(); };
A.discManage = (d, el) => { const m = el.closest('details'); if (m) m.open = false; savedDiscountsDialog(); };
// typing an amount or switching $/% by hand: it's your own discount now, not the saved one
document.addEventListener('input', (e) => { if (e.isTrusted && e.target.matches && e.target.matches('.qtotals [name=discountValue], .qtotals [name=discountType]')) discSetName(e.target.closest('.tl'), ''); });
// the list's editor (App Settings card and the discount menu); owners and admins only (the server takes it through PUT /api/company)
function savedDiscountsDialog(after) {
  const rowHtml = (x = {}) => `<div class="sd-row"><input name="name" placeholder="Name, e.g. Senior discount" maxlength="60" value="${esc(x.name || '')}" aria-label="Discount name"><span class="unit"><input name="value" type="number" step="any" min="0" inputmode="decimal" value="${x.value ?? ''}" placeholder="0" aria-label="Amount"><select name="type" aria-label="Type"><option value="percent" ${x.type !== 'flat' ? 'selected' : ''}>%</option><option value="flat" ${x.type === 'flat' ? 'selected' : ''}>$</option></select></span><button type="button" class="t-rm" data-sd-rm aria-label="Remove" title="Remove">${TRASH}</button><input type="hidden" name="id" value="${esc(x.id || '')}"></div>`;
  const mb = modal('Saved discounts', `<form><p class="muted" style="margin-top:0">Pick these on quotes, jobs and invoices instead of typing the amount. The name shows to your client, like “Senior discount (10%)”.</p>
<div class="sd-list">${(savedDiscs().length ? savedDiscs() : [{}]).map(rowHtml).join('')}</div><button type="button" class="link-btn" data-sd-add>+ Add a discount</button>
<p class="muted sm">Changes apply to what you pick from now on. Quotes and invoices already made keep their discount.</p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
  const f = $('form', mb); const list = $('.sd-list', f);
  f.addEventListener('click', (e) => {
    if (e.target.closest('[data-sd-add]')) { list.insertAdjacentHTML('beforeend', rowHtml()); $$('.sd-row', list).pop().querySelector('[name=name]').focus(); }
    const rm = e.target.closest('[data-sd-rm]'); if (rm) rm.closest('.sd-row').remove();
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rows = $$('.sd-row', list).map((r) => ({ id: $('[name=id]', r).value, name: $('[name=name]', r).value.trim(), value: Number($('[name=value]', r).value) || 0, type: $('[name=type]', r).value }));
    const keep = rows.filter((x) => x.name || x.value); const bad = keep.find((x) => !x.name || !(x.value > 0));
    if (bad) { toast(bad.name ? `Give “${bad.name}” an amount` : 'Give each discount a name', true); return; }
    try { const saved = await api('PUT', '/api/company', { savedDiscounts: keep }); company = { ...company, ...saved }; closeModal(); toast('Saved discounts updated'); if (after) after(); } catch (x) { toast(x.message, true); }
  });
}
// Subtotal / Discount / Tax / Total rows (layout modeled on Jobber's): discount and tax are optional; without one, its row is an "Add …" link.
// The trash button on the tax row clears the rate (no tax); Add Tax fills in the company's default rate.
const totalsRows = (d) => { const rate = Number(d.taxRate ?? company.taxRate ?? 0); const on = rate > 0; return `<div class="tl"><span>Subtotal</span><span></span><span class="t-sub"></span><span></span></div>
${optRow({ label: 'Discount', name: 'discount', value: d.discountValue, type: d.discountType, pctLabel: '%', dname: d.discountName })}
<div class="tl opt-row"><span>Tax</span><span class="opt-edit" ${on ? '' : 'hidden'}><span class="unit tax-in"><input name="taxRate" type="number" step="any" min="0" value="${on ? esc(rate) : ''}" placeholder="0" aria-label="Tax rate"><span>%</span></span></span>
<span class="opt-amt" ${on ? '' : 'hidden'}><span class="t-tax"></span></span><button type="button" class="link-btn opt-add" data-act="addOpt" data-fill="${Number(company.taxRate) > 0 ? esc(company.taxRate) : ''}" ${on ? 'hidden' : ''}>Add Tax</button>
<span class="t-rm-c"><button type="button" class="t-rm" data-act="rmOpt" aria-label="Remove tax" title="Remove tax" ${on ? '' : 'hidden'}>${TRASH}</button></span></div>
<div class="tl grand"><strong>Total</strong><span></span><strong class="t-total"></strong><span></span></div>`; };
// an optional amount row (discount, deposit): "Add …" link until used, then amount + $/% picker + computed value + trash button.
// Inputs are named ${name}Value / ${name}Type; recalc fills .t-${name}.
const optRow = ({ label, name, value, type, pctLabel, dname, products }) => { const on = Number(value) > 0; const disc = name === 'discount'; return `<div class="tl opt-row"><span${disc ? ' class="disc-lbl"' : ''}>${disc ? `<span class="disc-name">${esc((on && dname) || label)}</span><input type="hidden" name="discountName" value="${esc((on && dname) || '')}">${discMenu(on)}` : label}</span><span class="opt-edit" ${on ? '' : 'hidden'}><span class="unit"><input name="${name}Value" type="number" step="any" min="0" value="${on ? esc(value) : ''}" placeholder="0" aria-label="${label} amount">
<select name="${name}Type" aria-label="${label} type"><option value="flat" ${type !== 'percent' ? 'selected' : ''}>$</option><option value="percent" ${type === 'percent' ? 'selected' : ''}>${pctLabel}</option>${products ? `<option value="products" ${type === 'products' ? 'selected' : ''} title="Every item saved as a Product in Products &amp; services in full, plus this % of everything else (the labor)">Products + %</option>` : ''}</select></span></span>
<span class="opt-amt" ${on ? '' : 'hidden'}><span class="t-${name}"></span></span><button type="button" class="link-btn opt-add" data-act="${disc && savedDiscs().length ? 'discOpen' : 'addOpt'}" ${on ? 'hidden' : ''}>Add ${label}</button>
<span class="t-rm-c"><button type="button" class="t-rm" data-act="rmOpt" aria-label="Remove ${label.toLowerCase()}" title="Remove ${label.toLowerCase()}" ${on ? '' : 'hidden'}>${TRASH}</button></span></div>`; };
const TRASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>';
// invoice: take the quote deposit credit off this invoice (or put it back); saved with the invoice
// invoice: referral credits (server referralOnInvoice): what each takes off a total, and the line's note
const refWho = (r) => (r.kind === 'friend' ? `welcome offer${r.who ? `, referred by ${esc(r.who)}` : ''}` : `for referring ${esc(r.who || 'a friend')}`);
const refAmounts = (refs, total, deposit) => { let left = Math.max(0, round2(total - deposit)); return refs.map((r) => { const a = Math.min(left, round2(r.type === 'percent' ? total * r.value / 100 : r.value)); left = round2(left - a); return { ...r, amount: a }; }); };
const setRefCredit = (el, removed) => { const form = el.closest('form'); $('[name=referralCreditRemoved]', form).value = removed ? 'yes' : ''; recalc(form); };
A.rmRefCredit = (d, el) => setRefCredit(el, true);
A.applyRefCredit = (d, el) => setRefCredit(el, false);
const setDepCredit = (el, removed) => { const form = el.closest('form'); $('[name=depositCreditRemoved]', form).value = removed ? 'yes' : ''; recalc(form); };
A.applyDepCredit = (d, el) => setDepCredit(el, false);
A.addOpt = (d, el) => {
  const row = el.closest('.tl'); const input = $('.opt-edit input', row); el.hidden = true; $('.opt-edit', row).hidden = false; $('.opt-amt', row).hidden = false; $('.t-rm', row).hidden = false;
  if (!input.value && d.fill) { input.value = d.fill; recalc(el.closest('form')); } // tax: the company's default rate
  input.focus();
};
A.rmOpt = (d, el) => { const row = el.closest('.tl'); $('.opt-edit input', row).value = ''; discSetName(row, ''); $('.opt-edit', row).hidden = true; $('.opt-amt', row).hidden = true; el.hidden = true; $('.opt-add', row).hidden = false; recalc(el.closest('form')); };

/* ===== send dialog ===== */
function sendDialog(kind, doc, only) { // only: 'email' | 'sms' ticks just that channel; 'text' sends a text message and nothing else
  const c = byId(D.clients, doc.clientId) || {};
  if (only === 'text') return textDialog(kind, doc, c);
  if (only === 'email') return emailDialog(kind, doc, c);
  const imgs = noteImgsOf(kind, doc);
  const mb = modal(`Send ${kind} ${doc.number}`, `<p>To <strong>${esc(c.name)}</strong></p>
<form><div class="chk"><label><input type="checkbox" name="ch" value="email" ${only === 'sms' ? '' : 'checked'}> Email ${c.email ? `(${esc(c.email)})` : '<span class="muted">(no email on file)</span>'}</label>
${planHas('sms') ? `<label><input type="checkbox" name="ch" value="sms" ${canText(c) ? (only === 'sms' ? 'checked' : '') : 'disabled'}> Text message ${!c.phone ? '<span class="muted">(no phone on file)</span>' : canText(c) ? `(${esc(c.phone)})${phoneTexts() ? ' <span class="muted">from your phone</span>' : ''}` : '<span class="muted">(hasn’t agreed to texts)</span>'}</label>` : ''}</div>
<p class="muted">The client gets a link to ${kind === 'invoice' ? 'view and pay this invoice online' : 'view and approve this quote'}. Every message is recorded in the Notifications Log.</p>
<div class="sd-att"><h3 class="em-nh">Attach to the email</h3><label class="em-file"><input type="checkbox" name="pdf">${fileIco(true)}<span><b>${esc(kind)}_${esc(String(doc.number).replace(/[^\w-]+/g, ''))}.pdf</b><small><a href="/api/${kind}s/${doc.id}/pdf" target="_blank">Preview</a></small></span></label>${noteImgsHtml(imgs)}<p class="muted em-nsub sd-use" hidden></p></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Send</button></div></form>`);
  // attachments go with the email (the template's subject and message, as usual): the PDF and any photos from the notes
  const emailOn = () => !!$('[name=ch][value=email]:checked', mb); const att = $('.sd-att', mb);
  const show = () => { att.hidden = !emailOn(); const n = total(); $('.sd-use', mb).hidden = !n; $('.sd-use', mb).textContent = `${files.length} photo${files.length === 1 ? '' : 's'} · ${fmtSize(n)} of 10 MB`; };
  let files = []; const total = () => files.reduce((n, x) => n + x.size, 0);
  wireNoteImgs(mb, imgs, { total, add: (x) => { files.push(x); show(); }, drop: (ni) => { files = files.filter((fl) => fl.ni !== ni); show(); } });
  $$('[name=ch]', mb).forEach((x) => x.addEventListener('change', show)); show();
  // Text message ticked: any email goes now, then the text page opens so the wording can be changed before the text goes
  $('form', mb).addEventListener('submit', async (e) => {
    if (!$('[name=ch][value=sms]:checked', mb)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (emailOn()) {
      const zero = zeroOkAsk(kind, doc); if (!zero) return;
      const pdf = $('[name=pdf]', mb).checked; const btn = $('.foot .btn:not(.alt)', mb); btn.disabled = true;
      try { const r = await api('POST', `/api/${kind}s/${doc.id}/send`, { channels: ['email'], ...zero, ...(pdf || files.length ? { email: { pdf, files: files.map(({ name, type, data }) => ({ name, type, data })) } } : {}) }); const x = (r.results || [])[0] || {}; toast(x.status === 'failed' ? `The email wasn’t sent: ${x.detail}` : 'Email sent', x.status === 'failed'); }
      catch (x) { btn.disabled = false; return toast(x.message, true); }
    }
    closeModal(); textDialog(kind, byId(D[kind + 's'], doc.id) || doc, c);
  }, true);
  return sendSubmit(kind, doc, mb, () => $$('[name=ch]:checked', mb).map((x) => x.value), () => {
    const pdf = $('[name=pdf]', mb).checked;
    return emailOn() && (pdf || files.length) ? { email: { pdf, files: files.map(({ name, type, data }) => ({ name, type, data })) } } : {};
  });
}
// Email (More → Send as… → Email): To, subject and message start from the email template; a copy to yourself; attachments
// (files up to 10 MB in all, and the quote / invoice as a PDF). The server puts the template's button under the message (emailDoc in server.js).
const EMAIL_FILES_MAX = 10 * 1024 * 1024;
const fileIco = (pdf) => `<span class="em-ic${pdf ? ' pdf' : ''}">${QI(pdf ? '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>' : '<path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>')}</span>`;
const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
// photos in the notes, to attach to the email: the quote / invoice's own, and (an invoice) its job's. None ticked to start
function noteImgsOf(kind, doc) {
  const jobsOf = kind === 'invoice' ? (D.jobs || []).filter((j) => j.id === doc.jobId || (doc.jobIds || []).includes(j.id)) : [];
  const seen = new Set();
  return [[doc, ''], ...jobsOf.map((j) => [j, `Job #${j.number}`])]
    .flatMap(([x, from]) => (x.noteEntries || []).flatMap((n) => (n.files || []).filter((fl) => fl.type !== 'pdf' && fl.url).map((fl) => ({ url: fl.url, name: fl.name || 'photo.jpg', from }))))
    .filter((x) => !seen.has(x.url) && seen.add(x.url));
}
const noteImgsHtml = (imgs) => (imgs.length ? `<h3 class="em-nh">Photos from notes</h3><p class="muted em-nsub">Tick the ones to attach.</p><div class="em-nimgs">${imgs.map((x, i) => `<label class="em-nimg" title="${esc(x.name)}${x.from ? ` (from ${esc(x.from)})` : ''}"><input type="checkbox" data-ni="${i}"><img src="${esc(x.url)}" alt="" loading="lazy"><span>${esc(x.from || x.name)}</span></label>`).join('')}</div>` : '');
// a ticked photo is fetched and attached like an uploaded file (it counts toward the 10 MB); unticked, it's taken off
function wireNoteImgs(mb, imgs, { total, add, drop }) {
  $$('[data-ni]', mb).forEach((box) => box.addEventListener('change', async () => {
    const ni = Number(box.dataset.ni); const x = imgs[ni];
    if (!box.checked) return drop(ni);
    try {
      const r = await fetch(x.url, { credentials: 'same-origin' }); if (!r.ok) throw new Error(); const blob = await r.blob(); if (!box.checked) return;
      if (total() + blob.size > EMAIL_FILES_MAX) { box.checked = false; return toast(`${x.name} doesn’t fit in the 10 MB limit`, true); }
      const data = await new Promise((ok, no) => { const rd = new FileReader(); rd.onload = () => ok(String(rd.result).split(',')[1] || ''); rd.onerror = no; rd.readAsDataURL(blob); });
      const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      add({ name: /\.\w{2,5}$/.test(x.name) ? x.name : `${x.name}.${ext}`, type: blob.type || 'image/jpeg', size: blob.size, data, ni });
    } catch { box.checked = false; toast(`Couldn’t attach ${x.name}`, true); }
  }));
}
function emailDialog(kind, doc, c, receipt = false) { // receipt: a paid invoice's receipt (the Payment receipt template)
  const word = kind === 'invoice' ? 'invoice' : 'quote'; let files = []; let typed = false;
  const noteImgs = noteImgsOf(kind, doc);
  const mb = modal(`Email ${receipt ? 'receipt for ' : ''}${word} #${doc.number} to ${c.name || 'the client'}`, `<form class="em-form" data-sticky novalidate><div class="em-grid"><div class="em-main">
<label class="fl"><span>To</span><input name="to" value="${esc(c.email || '')}" placeholder="Email address (separate several with commas)" autocomplete="off"></label>
<label class="fl"><span>Subject</span><input name="subject" maxlength="200" placeholder="Loading…"></label>
<label class="fl"><span>Message</span><textarea name="message" rows="11" placeholder="Loading…"></textarea></label>
<p class="muted em-note">Under your message, your client sees a button to ${receipt ? 'view their receipt online' : kind === 'invoice' ? 'view and pay this invoice online' : 'view and approve this quote online'}.</p>
<label class="em-copy" hidden><input type="checkbox" name="copy"> Send me a copy <span class="muted em-me"></span></label></div>
<div class="em-side"><h3>Attachments</h3>
<div class="em-drop"><button type="button" class="btn alt sm em-pick">Select</button><span>Select or drag files here to upload</span><input type="file" multiple hidden></div>
<p class="em-use"></p><div class="em-bar"><i></i></div>
<div class="em-files"><label class="em-file"><input type="checkbox" name="pdf" ${receipt ? 'checked' : ''}>${fileIco(true)}<span><b>${esc(word)}_${esc(String(doc.number).replace(/[^\w-]+/g, ''))}.pdf</b><small><a href="/api/${kind}s/${doc.id}/pdf" target="_blank" title="${esc(word)} ${esc(doc.number)}">Preview</a></small></span></label><div class="em-up"></div></div>
${noteImgsHtml(noteImgs)}</div></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Send Email</button></div></form>`, true);
  const f = $('form', mb); const picker = $('input[type=file]', mb); const drop = $('.em-drop', mb);
  f.message.addEventListener('input', () => { typed = true; }); f.subject.addEventListener('input', () => { typed = true; });
  api('GET', `/api/${kind}s/${doc.id}/email-draft${receipt ? '?receipt=1' : ''}`).then((r) => {
    if (!typed) { f.subject.value = r.subject; f.message.value = r.message; } f.subject.placeholder = ''; f.message.placeholder = '';
    if (r.me) { $('.em-me', mb).textContent = `(${r.me})`; $('.em-copy', mb).hidden = false; }
    const L = r.lang && r.lang !== 'en' && ((company.account && company.account.languages) || []).find((l) => l.code === r.lang); // the client's language
    if (L) $('.em-note', mb).insertAdjacentHTML('beforeend', ` <strong>Sends in ${esc(L.native)}:</strong> this client’s language is ${esc(L.name)}, so the email, its button and the PDF are in ${esc(L.name)}. Your line items stay as you typed them.`);
  }).catch((x) => toast(x.message, true));
  const total = () => files.reduce((n, x) => n + x.size, 0);
  const draw = () => {
    $('.em-up', mb).innerHTML = files.map((x, i) => `<div class="em-file">${fileIco(false)}<span><b>${esc(x.name)}</b><small>${fmtSize(x.size)}</small></span><button type="button" class="icon-btn em-x" data-i="${i}" aria-label="Remove ${esc(x.name)}" title="Remove">${X_ICO}</button></div>`).join('');
    $('.em-use', mb).textContent = `You’ve attached ${(total() / 1048576).toFixed(2)} MB of the 10.00 MB limit.`;
    $('.em-bar i', mb).style.width = Math.min(100, total() / EMAIL_FILES_MAX * 100) + '%';
  };
  const add = (list) => [...list].forEach((file) => {
    if (total() + file.size > EMAIL_FILES_MAX) return toast(`${file.name} doesn’t fit in the 10 MB limit`, true);
    const rd = new FileReader();
    rd.onload = () => { files.push({ name: file.name, type: file.type || 'application/octet-stream', size: file.size, data: String(rd.result).split(',')[1] || '' }); draw(); };
    rd.onerror = () => toast(`Couldn’t read ${file.name}`, true); rd.readAsDataURL(file);
  });
  $('.em-pick', mb).addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => { add(picker.files); picker.value = ''; });
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); add(e.dataTransfer.files); });
  $('.em-up', mb).addEventListener('click', (e) => { const b = e.target.closest('.em-x'); if (!b) return; const [gone] = files.splice(Number(b.dataset.i), 1); if (gone && gone.ni != null) { const box = $(`[data-ni="${gone.ni}"]`, mb); if (box) box.checked = false; } draw(); });
  wireNoteImgs(mb, noteImgs, { total, add: (x) => { files.push(x); draw(); }, drop: (ni) => { files = files.filter((fl) => fl.ni !== ni); draw(); } });
  draw();
  return sendSubmit(kind, doc, mb, () => ['email'], () => {
    if (!f.message.value.trim()) throw new Error('Write a message first');
    return { email: { to: f.to.value, subject: f.subject.value, message: f.message.value, copy: f.copy.checked, pdf: f.pdf.checked, files: files.map(({ name, type, data }) => ({ name, type, data })) } };
  }, receipt ? 'receipt' : 'send');
}
// Send Text (the button beside More): the client's mobile number, a message to edit and a preview of the text as it arrives,
// with the link and opt-out the server adds (smsWithLink in server.js). Texts only go to a client who agreed to them.
const TEXT_MAX = 160;
// To: on every text page. The client's number as a chip; ✕ removes a number, + adds another (5 at most). The returned function reads them
const PH_X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const phoneChip = (p) => `<span class="mtx-chip" data-ph="${esc(p)}">${esc(fmtUsPhone(p))}<button type="button" class="mtx-x" aria-label="Remove ${esc(fmtUsPhone(p))}">${PH_X}</button></span>`;
const phoneChips = (c) => `<div class="mtx-to"><span>To:</span><div class="mtx-chips">${c && c.phone ? phoneChip(String(c.phone).replace(/[^\d+]/g, '')) : ''}</div><button type="button" class="mtx-add" aria-label="Add a phone number" title="Add a phone number">+</button></div>`;
function wirePhones(root) {
  const box = $('.mtx-chips', root); const list = () => $$('.mtx-chip', root).map((s) => s.dataset.ph);
  const digits = (v) => String(v || '').replace(/[^\d+]/g, ''); const okNum = (d) => d.replace(/\D/g, '').length >= 10;
  const add = (inp) => {
    const d = digits(inp.value);
    if (!inp.value.trim()) return inp.remove();
    if (!okNum(d)) return toast('Enter a 10-digit phone number', true);
    if (list().length >= 5) { inp.remove(); return toast('Text 5 numbers at most', true); }
    if (!list().includes(d)) inp.insertAdjacentHTML('beforebegin', phoneChip(d));
    inp.remove();
  };
  root.addEventListener('click', (e) => {
    const x = e.target.closest('.mtx-x'); if (x) { x.closest('.mtx-chip').remove(); return; }
    if (!e.target.closest('.mtx-add')) return;
    let inp = $('.mtx-new', root);
    if (!inp) {
      inp = document.createElement('input'); inp.type = 'tel'; inp.className = 'mtx-new'; inp.placeholder = 'Phone number'; inp.autocomplete = 'tel'; inp.inputMode = 'tel'; inp.dataset.noCc = ''; // no country picker here: 10 digits are a US number (server.js toE164), or type +44… for another country
      box.appendChild(inp);
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); add(inp); } });
      inp.addEventListener('blur', () => { if (inp.isConnected && (!inp.value.trim() || okNum(digits(inp.value)))) add(inp); });
    }
    inp.focus();
  });
  return () => { const inp = $('.mtx-new', root); const d = inp ? digits(inp.value) : ''; return [...new Set([...list(), ...(okNum(d) ? [d] : [])])]; };
}
const notAgreed = 'This client hasn’t agreed to get texts. Ask them first, then tick “Agreed to receive text messages” on their client page.';
// how a send went, for the text pages: Messages to open (texts from the phone), else a note
function textSent(rs) {
  rs = [].concat(rs || []).filter(Boolean); if (openText(rs)) return;
  const bad = rs.filter((x) => x.status === 'failed');
  toast(bad.length ? `Not sent to ${bad.map((x) => fmtUsPhone(x.to || '') || 'a number').join(', ')}: ${bad[0].detail || 'it failed'}` : rs.some((x) => x.status === 'simulated') ? 'Text recorded, not delivered (no text provider connected)' : rs.length > 1 ? `Text sent to ${rs.length} numbers` : 'Text sent', !!bad.length);
}
function textDialog(kind, doc, c, receipt = false) { // receipt: a paid invoice's receipt
  const word = kind === 'invoice' ? 'invoice' : 'quote'; const co = company.name || '';
  const label = receipt ? 'View your receipt here' : kind === 'invoice' ? 'View and pay your invoice here' : 'View your quote here';
  const why = phoneTexts() || c.smsConsent ? '' : notAgreed;
  const start = receipt ? `Hi ${c.name || 'there'}, thank you for your payment to ${co}. Here's your receipt.` : `Hi ${c.name || 'there'}, here's your ${word} from ${co}.`;
  if (isPhone()) return mTextPage(kind, doc, c, { receipt, why, start });
  const mb = modal(`Send ${receipt ? 'receipt for ' : ''}${word} #${doc.number} to ${c.name || 'the client'} as a text message`, `<form class="tx-form">
${phoneChips(c)}
${why ? `<div class="notice">${why}</div>` : ''}
<div class="tx-grid"><div><label class="fl"><span>Message</span><textarea name="message" rows="5" maxlength="${TEXT_MAX}">${esc(start)}</textarea></label><span class="tx-left"></span></div>
<div><div class="tx-bubble"></div><p class="muted tx-note">The link opens the ${receipt ? 'receipt' : word} so they can ${receipt ? 'view it online' : kind === 'invoice' ? 'view and pay it online' : 'view and approve it'}. ${phoneTexts() ? 'Send opens the messaging app on this phone or computer with the text ready: tap send there. It’s recorded in the Notifications Log.' : 'Every text is recorded in the Notifications Log.'}</p></div></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn" ${why ? 'disabled' : ''}>Send Text</button></div></form>`, true);
  const ta = $('textarea', mb); let link = '…'; const phones = wirePhones($('form', mb));
  const show = () => {
    const m = ta.value.trim(); const sig = `Message sent by ${(company.account && company.account.productName) || 'Worklio Pro'}`; // what notify() sends (smsBranded)
    $('.tx-bubble', mb).textContent = phoneTexts() ? `${ta.value.trim()}\n\n${label}\n${link}` : `${m}\n\n${label}\n${link}\n\nReply STOP to opt out.\n\n${sig}`; // from their own phone: no sender name or STOP line
    $('.tx-left', mb).textContent = TEXT_MAX - ta.value.length;
  };
  ta.addEventListener('input', show); show();
  // the short link the text will carry (…/s/CODE); the server adds the same one when it sends
  api('GET', `/api/${kind}s/${doc.id}/short-link${receipt ? '?receipt=1' : ''}`).then((r) => { link = r.url; if (r.text && ta.value === start) ta.value = r.text; show(); }).catch((x) => toast(x.message, true));
  return sendSubmit(kind, doc, mb, () => ['sms'], () => {
    if (!phones().length) throw new Error('Add a phone number to text');
    if (!ta.value.trim()) throw new Error('Write a message first');
    return { message: ta.value.trim(), phones: phones() };
  }, receipt ? 'receipt' : 'send');
}
// phones: Send / Resend on a quote or invoice opens a sheet from the bottom (Email, Text message)
function mSendPick(kind, d) {
  const f = mSheet(`Send ${kind}`, `<div class="ms-list"><button type="button" data-ch="email">${CHEV('M3 6h18v12H3zM3 7l9 6 9-6')}Email</button>${planHas('sms') ? `<button type="button" data-ch="text">${CHEV('M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z')}Text message</button>` : ''}</div>`);
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-ch]'); if (!b) return; mClose(true); sendDialog(kind, d, b.dataset.ch); });
}
// phones: the text is a full page that slides up from the bottom (To, Message, Send Text / Resend Text). Closing it asks "Leave this form?"
function mTextPage(kind, doc, c, { receipt, why, start }) {
  const f = mSheet(receipt ? 'Text receipt' : `Text ${kind}`, `${phoneChips(c)}
${why ? `<div class="notice">${why}</div>` : ''}${mField('Message', `<textarea name="message" rows="2" maxlength="${TEXT_MAX}">${esc(start)}</textarea>`)}`,
  { full: true, guard: true, foot: `<button class="btn ms-save" ${why ? 'disabled' : ''}>Send Text</button>` });
  const phones = wirePhones(f);
  const ta = $('textarea', f); const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  ta.addEventListener('input', fit); requestAnimationFrame(fit);
  api('GET', `/api/${kind}s/${doc.id}/short-link${receipt ? '?receipt=1' : ''}`).then((r) => { if (r.text && ta.value === start) { ta.value = r.text; fit(); } }).catch(() => {}); // the wording from Message Templates
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const msg = ta.value.trim(); if (!msg) return toast('Write a message first', true);
    const to = phones(); if (!to.length) return toast('Add a phone number to text', true);
    const zero = zeroOkAsk(kind, doc); if (!zero) return;
    const b = $('.ms-save', f); b.disabled = true; let r;
    try { r = await api('POST', `/api/${kind}s/${doc.id}/${receipt ? 'receipt' : 'send'}`, { channels: ['sms'], ...zero, message: msg, phones: to }); } catch (x) { b.disabled = false; return toast(x.message, true); }
    mClose(true); refresh(); textSent(r.results);
  });
}
// every text sent by hand shows first, so the wording can be changed: a reminder, On my way, a site visit's details.
// start: the server's wording (preview); send(text, phones) posts it and returns the notify() results. Phones get the full page, computers a box
function textPage({ title, c, start, again = false, send, done, stay = false }) { // stay: don't draw the page again behind it
  const btnLabel = again ? 'Resend Text' : 'Send Text';
  let f; let close;
  if (isPhone()) {
    f = mSheet(title, `${phoneChips(c)}${mField('Message', `<textarea name="message" rows="2" maxlength="480">${esc(start)}</textarea>`)}`,
      { full: true, guard: true, foot: `<button class="btn ms-save">${btnLabel}</button>` });
    close = () => mClose(true);
  } else {
    const mb = modal(title, `<form class="tx-form">${phoneChips(c)}
<label class="fl"><span>Message</span><textarea name="message" rows="5" maxlength="480">${esc(start)}</textarea></label>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn ms-save">${btnLabel}</button></div></form>`);
    f = $('form', mb); close = closeModal;
  }
  const phones = wirePhones(f);
  const ta = $('textarea', f); const fit = () => { if (!isPhone()) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  ta.addEventListener('input', fit); requestAnimationFrame(fit);
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const text = ta.value.trim(); if (!text) return toast('Write a message first', true);
    const to = phones(); if (!to.length) return toast('Add a phone number to text', true);
    const b = $('.ms-save', f); b.disabled = true; let rs;
    try { rs = [].concat(await send(text, to) || []); } catch (err) { b.disabled = false; return toast(err.message, true); }
    if (rs.length && rs.every((x) => x.status === 'failed')) { b.disabled = false; return toast(rs[0].detail || 'The text wasn’t sent', true); }
    close(); if (done) done(rs); if (!stay) refresh(); textSent(rs);
  });
}
// "Leave this form?" over a phone page that would lose what's typed: Cancel stays, Leave closes it
function leaveAsk(leave) {
  if ($('#leaveAsk')) return;
  const o = document.createElement('div'); o.id = 'leaveAsk'; o.className = 'leave-ask';
  o.innerHTML = '<div class="la-box" role="alertdialog" aria-modal="true" aria-labelledby="laT" aria-describedby="laD"><h3 id="laT">Leave this form?</h3><p id="laD">Your progress will be lost</p><div class="la-btns"><button type="button" class="btn alt" data-k="stay">Cancel</button><button type="button" class="btn alt" data-k="leave">Leave</button></div></div>';
  o.addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (!k && e.target !== o) return; o.remove(); if (k && k.dataset.k === 'leave') leave(); });
  document.body.appendChild(o); $('[data-k=stay]', o).focus();
}
// a quote with Snap to quote items still at $0 (Needs a price): ask whether $0 is right. null = the business said no (go back and price them)
const zeroOkAsk = (kind, doc) => {
  const q = kind === 'quote' && byId(D.quotes, doc.id) || doc; const z = (q.items || []).filter((i) => i.needsPrice && !(Number(i.price) > 0)).map((i) => `“${i.desc}”`);
  if (!z.length) return {};
  return confirm(`${z.join(', ')} ${z.length === 1 ? 'is' : 'are'} at $0. Is $0 right?\n\nOK goes ahead at $0. Cancel lets you set a price first.`) ? { zeroOk: true } : null;
};
// sends on the chosen channels (plus anything extra, like a text's message), then shows how each one went
function sendSubmit(kind, doc, mb, pick, extra = () => ({}), path = 'send') { // path 'receipt': a paid invoice's receipt
  $('form', mb).addEventListener('submit', async (e) => {
    e.preventDefault();
    const channels = pick();
    if (!channels.length) return toast('Choose email, text, or both', true);
    const btn = e.submitter || $('.foot .btn:not(.alt)', mb); let r;
    const zero = zeroOkAsk(kind, doc); if (!zero) return;
    try { if (btn) btn.disabled = true; r = await api('POST', `/api/${kind}s/${doc.id}/${path}`, { channels, ...zero, ...extra() }); } // extra() can refuse too (no message yet)
    catch (x) { if (btn) btn.disabled = false; return toast(x.message, true); }
    const dev = r.results.find((x) => x.status === 'device');
    if (dev && r.results.every((x) => x.status === 'device')) { refresh(); return openText(r.results); }
    const rows = r.results.map((x) => `<tr><td>${x.channel === 'email' ? 'Email' : 'Text'}</td><td>${esc(x.to || '—')}</td><td>${badge(x.status)}</td></tr>`).join('');
    const sim = r.results.some((x) => x.status === 'simulated');
    mb.innerHTML = `<div class="tablewrap"><table><tr><th>Channel</th><th>To</th><th>Status</th></tr>${rows}</table></div>
${dev ? `<div class="notice" style="margin-top:12px">The text is ready: tap <strong>Open in Messages</strong> and send it from there.</div>` : ''}${sim ? '<div class="notice" style="margin-top:12px">Messages were recorded but not delivered because no email/SMS provider is connected yet. Contact support to get them switched on.</div>' : ''}
<div class="foot">${dev ? `<button class="btn alt" data-act="closeModal">Done</button><a class="btn" href="${esc(smsHref(dev.to, dev.body))}">${QI(SMS_IC)}Open in Messages</a>` : '<button class="btn" data-act="closeModal">Done</button>'}</div>`;
    refresh();
  });
}

/* ===== clients ===== */
// Status is derived: a client with any job or invoice is Active, otherwise a Lead.
function clientInfo() {
  const today = ymd(new Date()); const info = {};
  D.clients.forEach((c) => { info[c.id] = { active: false, last: (c.createdAt || '').slice(0, 10) }; });
  const touch = (id, d, active) => { const x = info[id]; if (!x) return; if (active) x.active = true; d = (d || '').slice(0, 10); if (d && d <= today && d > x.last) x.last = d; };
  D.quotes.forEach((q) => touch(q.clientId, q.createdAt, false));
  D.jobs.forEach((j) => touch(j.clientId, j.date <= today ? j.date : j.createdAt, true));
  D.invoices.forEach((i) => { touch(i.clientId, i.issueDate, true); touch(i.clientId, i.paidAt, true); });
  return info;
}
function activityLabel(d) {
  if (!d) return '';
  const days = Math.round((parseD(ymd(new Date())) - parseD(d)) / 864e5);
  if (days === 0) return 'Today';
  if (days < 7) return parseD(d).toLocaleDateString('en-US', { weekday: 'short' });
  return parseD(d).toLocaleDateString('en-US', d.slice(0, 4) === String(new Date().getFullYear()) ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
// possible duplicates: same email, same 10-digit phone, or same name
function duplicateIds() {
  const groups = {}; const add = (k, id) => { if (k) (groups[k] = groups[k] || new Set()).add(id); };
  D.clients.forEach((c) => {
    const em = String(c.email || '').trim().toLowerCase(); if (em) add('e:' + em, c.id);
    const p = String(c.phone || '').replace(/\D/g, '').slice(-10); if (p.length === 10) add('p:' + p, c.id);
    add('n:' + String(c.name || '').trim().toLowerCase(), c.id);
  });
  const ids = new Set(); let count = 0;
  Object.values(groups).forEach((g) => { if (g.size > 1) { count++; g.forEach((id) => ids.add(id)); } });
  return { ids, count };
}
const clientTags = (c) => (Array.isArray(c.tags) ? c.tags : String(c.tags || '').split(',')).map((t) => t.trim()).filter(Boolean);
// the Clients list shows 10 per page on phone screens (matches the 760px CSS breakpoint) and 20 on larger ones
const phoneMq = matchMedia('(max-width:760px)'); const mOpenNow = () => !!document.querySelector('.mpage, #msheet'); // a page or sheet is open: turning the phone mustn't redraw behind it, which would close it
phoneMq.addEventListener('change', () => { if ($('#cq') && !mOpenNow()) refresh(); });
// The Clients page opens on Needs attention: clients who owe money past due, new leads (past 60 days) with no quote yet, and
// active clients with no job in over a year and nothing booked. Same look as Quotes, Jobs and Invoices: status tabs, a one-line stats
// strip, rows grouped by why, and each row's buttons (Call, Email, New quote, New job) on hover.
let clientView = { status: 'attention', tag: '', q: '', since: '', dupes: false, sort: 'name', dir: 1, page: 0 }; const clientSel = new Set();
const clientInitials = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const avHue = (s) => [...String(s || '')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 6, 0);
PAGES['/clients'] = {
  title: 'Clients',
  async render(main) {
    const info = clientInfo(); const v = clientView; const vst = phoneMq.matches ? 'all' : v.status; const today = ymd(new Date()); // phones: no status tabs, so every client but the archived
    const ago = (n) => ymd(addDays(new Date(), -n)); const yStart = new Date().getFullYear() + '-01-01';
    const created = (c) => (c.createdAt || '').slice(0, 10);
    const between = (c, from, to) => created(c) >= from && created(c) < to;
    const tomorrow = ymd(addDays(new Date(), 1));
    const leadsNow = D.clients.filter((c) => !info[c.id].active && between(c, ago(30), tomorrow)).length;
    const leadsPrev = D.clients.filter((c) => !info[c.id].active && between(c, ago(60), ago(30))).length;
    const actNow = D.clients.filter((c) => info[c.id].active && between(c, ago(30), tomorrow)).length;
    const actPrev = D.clients.filter((c) => info[c.id].active && between(c, ago(60), ago(30))).length;
    const ytd = D.clients.filter((c) => created(c) >= yStart).length;
    const change = (now, prev) => (prev ? `<span class="chg ${now >= prev ? 'up' : 'down'}">${now >= prev ? '↑' : '↓'} ${Math.abs(Math.round(((now - prev) / prev) * 100))}%</span>` : '');
    const dup = duplicateIds(); const tags = [...new Set(D.clients.flatMap(clientTags))].sort();
    // per client: paid to date and owed (sent invoices), next booked visit, last visit, number of quotes
    const fin = {}; D.clients.forEach((c) => { fin[c.id] = { paid: 0, owed: 0, late: 0, next: '', lastJob: '', quotes: 0 }; });
    D.invoices.forEach((i) => { const f = fin[i.clientId]; if (!f || i.status === 'draft') return; const b = invBalance(i); f.paid += Math.max(0, (i.total || 0) - b); if (i.status !== 'paid') { f.owed += b; if (i.displayStatus === 'overdue') f.late += b; } });
    D.jobs.forEach((j) => { const f = fin[j.clientId]; if (!f || j.status === 'cancelled' || !j.date) return; if (j.status === 'scheduled' && j.date >= today && (!f.next || j.date < f.next)) f.next = j.date; if (j.date <= today && j.date > f.lastJob) f.lastJob = j.date; });
    D.quotes.forEach((q) => { const f = fin[q.clientId]; if (f) f.quotes++; });
    const why = (c) => { if (c.archived) return ''; const f = fin[c.id];
      return f.late > 0 ? 'owes' : !info[c.id].active && !f.quotes && created(c) >= ago(60) ? 'lead' : info[c.id].active && f.lastJob && f.lastJob < ago(365) && !f.next ? 'quiet' : ''; };
    const inTab = (c, s) => (s === 'attention' ? !!why(c) : s === 'archived' ? !!c.archived : !c.archived && (s === 'all' || (s === 'lead') === !info[c.id].active));
    let list = D.clients.filter((c) => {
      if (!inTab(c, vst)) return false;
      if (v.tag && !clientTags(c).includes(v.tag)) return false;
      if (v.since && created(c) < v.since) return false;
      if (v.dupes && !dup.ids.has(c.id)) return false;
      const s = [c.name, c.company, c.email, c.phone, c.address, ...clientTags(c)].join(' ').toLowerCase();
      return !v.q || s.includes(v.q.toLowerCase());
    });
    const key = { name: (c) => (c.name || c.company || '').toLowerCase(), last: (c) => info[c.id].last, next: (c) => fin[c.id].next || '9999', paid: (c) => fin[c.id].paid, owed: (c) => fin[c.id].owed, created }[v.sort] || ((c) => (c.name || c.company || '').toLowerCase());
    list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * v.dir);
    [...clientSel].forEach((id) => { if (!byId(D.clients, id)) clientSel.delete(id); });
    const grouped = vst === 'attention' && !v.dupes && v.sort === 'name' && v.dir === 1; // a column sort shows one plain list
    const per = phoneMq.matches ? 10 : 20; const pages = grouped ? 1 : Math.max(1, Math.ceil(list.length / per)); v.page = Math.min(v.page, pages - 1);
    const shown = grouped ? list : list.slice(v.page * per, (v.page + 1) * per);
    const sinceLabel = v.since === yStart ? 'this year' : 'past 30 days';
    const arrow = (k) => `<span class="sort ${v.sort === k ? 'on' : ''}">${v.sort === k ? (v.dir > 0 ? '▲' : '▼') : '⇅'}</span>`;
    const thb = (k, label) => `<button class="th-btn" data-act="clientSort" data-k="${k}">${label} ${arrow(k)}</button>`;
    const dash = '<span class="muted">—</span>'; const sub = (s) => (s ? `<div class="muted sm-l">${s}</div>` : '');
    const stBadge = (c) => (c.archived ? '<span class="cstatus q-draft">Archived</span>' : info[c.id].active ? '<span class="cstatus active">Active</span>' : '<span class="cstatus lead">Lead</span>');
    const tel = (p) => String(p).replace(/[^\d+]/g, '');
    const ico = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const PHONE = ico('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>');
    const MAIL = ico('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>');
    const acts = (c) => `${c.phone ? `<a class="btn alt sq" href="tel:${esc(tel(c.phone))}" aria-label="Call ${esc(c.name)}" title="Call">${PHONE}</a>` : ''}${c.email ? `<a class="btn alt sq" href="mailto:${esc(c.email)}" aria-label="Email ${esc(c.name)}" title="Email">${MAIL}</a>` : ''}${c.archived ? '' : `<a class="btn alt need-quotes" href="/quotes/new?client=${c.id}" data-link>New quote</a><a class="btn need-jobs-edit" href="/jobs/new?client=${c.id}" data-link>New job</a>`}`;
    const owedCell = (c) => { const f = fin[c.id]; if (!f.owed) return `<td class="m-hide r need-invoices">${dash}</td>`;
      return `<td class="m-hide r need-invoices"><strong class="${f.late ? 'cl-late' : ''}">${money(f.owed)}</strong>${f.late && f.late < f.owed ? sub(money(f.late) + ' past due') : f.late ? sub('Past due') : ''}</td>`; };
    const telA = (c) => (c.phone ? `<a href="tel:${esc(tel(c.phone))}">${esc(c.phone)}</a>` : ''); const mailA = (c) => (c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : '');
    // the columns after Client, chosen with the column picker (filter icon); Client always shows
    const CCOLS = [
      { k: 'phone', label: 'Phone', off: true, th: '<th class="m-hide">Phone</th>', td: (c) => `<td class="m-hide cl-nowrap">${telA(c) || dash}</td>` },
      { k: 'email', label: 'Email', off: true, th: '<th class="m-hide">Email</th>', td: (c) => `<td class="m-hide">${mailA(c) || dash}</td>` },
      { k: 'address', label: 'Address', th: '<th class="m-hide">Address</th>', td: (c) => `<td class="m-hide">${esc(c.address)}</td>` },
      { k: 'tags', label: 'Tags', th: '<th class="m-hide">Tags</th>', td: (c) => `<td class="m-hide">${clientTags(c).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</td>` },
      { k: 'status', label: 'Status', off: true, th: '<th class="m-hide">Status</th>', td: (c) => `<td class="m-hide">${stBadge(c)}</td>` },
      { k: 'next', label: 'Next visit', th: `<th class="m-hide">${thb('next', 'Next visit')}</th>`, td: (c) => `<td class="m-hide cl-nowrap">${fin[c.id].next ? esc(mDay(fin[c.id].next)) : dash}</td>` },
      { k: 'paid', label: 'Paid to date', th: `<th class="m-hide r need-invoices">${thb('paid', 'Paid to date')}</th>`, td: (c) => `<td class="m-hide r need-invoices">${fin[c.id].paid ? money(fin[c.id].paid) : dash}</td>` },
      { k: 'owed', label: 'Owed', th: `<th class="m-hide r need-invoices">${thb('owed', 'Owed')}</th>`, td: owedCell },
      { k: 'created', label: 'Created', off: true, th: `<th class="m-hide">${thb('created', 'Created')}</th>`, td: (c) => `<td class="m-hide cl-nowrap">${created(c) ? esc(fmtDate(created(c))) : dash}</td>` },
      { k: 'last', label: 'Last activity', th: `<th class="m-hide">${thb('last', 'Last activity')}</th>`, td: (c) => `<td class="m-hide cl-nowrap">${activityLabel(info[c.id].last)}</td>` },
    ];
    const cols = listCols('clients', CCOLS); const has = (k) => cols.some((x) => x.k === k);
    const row = (c) => { const nm = c.name || c.company; const contact = has('phone') || has('email') ? '' : [telA(c), mailA(c)].filter(Boolean).join(' · ');
      return `<tr class="crow" data-id="${c.id}"><td class="admin-only sel-td"><input type="checkbox" class="sel" value="${c.id}" ${clientSel.has(c.id) ? 'checked' : ''} aria-label="Select ${esc(c.name)}"></td>
<td class="cl-name"><div class="cl-who"><span class="av av${avHue(nm)}" aria-hidden="true">${esc(clientInitials(nm))}</span><div class="cl-txt"><div class="cl-top"><strong>${esc(nm)}</strong>${has('status') ? '' : `<span class="m-hide">${stBadge(c)}</span>`}</div>${c.company && c.name && c.name !== c.company ? `<div>${esc(c.company)}</div>` : ''}${contact ? `<div class="m-hide muted sm-l cl-contact">${contact}</div>` : ''}<div class="m-only cl-sub">${stBadge(c)}</div></div></div></td>
${cols.map((x) => x.td(c)).join('')}<td class="racts m-hide"><div>${acts(c)}</div></td></tr>`; };
    const grp = (dot, title, note) => `<tr class="lgrp"><td colspan="11"><div><i class="dot ${dot}"></i><strong>${title}</strong><span class="muted">${note}</span></div></td></tr>`;
    let body;
    if (grouped) {
      const of = (w) => shown.filter((c) => why(c) === w); const s = (n) => (n === 1 ? '' : 's');
      const owes = of('owes').sort((a, b) => fin[b.id].late - fin[a.id].late); const leads = of('lead').sort((a, b) => created(b).localeCompare(created(a))); const quiet = of('quiet').sort((a, b) => fin[a.id].lastJob.localeCompare(fin[b.id].lastJob));
      body = (owes.length ? `<tr class="lgrp need-invoices"><td colspan="11"><div><i class="dot q-declined"></i><strong>Owes you money</strong><span class="muted">${owes.length} client${s(owes.length)} · ${money(owes.reduce((t, c) => t + fin[c.id].late, 0))} past due</span></div></td></tr>` + owes.map(row).join('') : '')
        + (leads.length ? grp('q-sent', 'New leads with no quote', 'Added in the past 60 days') + leads.map(row).join('') : '')
        + (quiet.length ? grp('q-draft', 'Gone quiet', 'Active clients with no job in over a year and nothing booked') + quiet.map(row).join('') : '');
    } else body = shown.map(row).join('');
    const count = (s) => D.clients.filter((c) => inTab(c, s)).length;
    const tabs = [['attention', 'Needs attention'], ['lead', 'Leads'], ['active', 'Active'], ['archived', 'Archived'], ['all', 'All']];
    main.innerHTML = `<div class="head"><h1>Clients</h1><div class="actions need-clients-edit"><button class="btn" data-act="newClient">New Client</button>
</div></div>
<div class="lstrip m-hide"><span class="ls-l">Past 30 days</span><button type="button" class="ls-b" data-act="clientCard" data-k="leads">New leads <strong>${leadsNow}</strong> ${change(leadsNow, leadsPrev)}</button>
<button type="button" class="ls-b" data-act="clientCard" data-k="active">New clients <strong>${actNow}</strong> ${change(actNow, actPrev)}</button><button type="button" class="ls-b" data-act="clientCard" data-k="ytd">This year <strong>${ytd}</strong> new client${ytd === 1 ? '' : 's'}</button></div>
${dup.count && !v.dupes ? `<div class="notice admin-only cl-dupes"><span>${dup.count} possible duplicate client${dup.count === 1 ? '' : 's'} found. Merging them keeps each client’s history in one profile.</span><button type="button" class="btn alt sm" data-act="clientDupes">Review and merge</button></div>` : ''}
<div class="ltabs m-hide" role="tablist" aria-label="Client status">${tabs.map(([s, label]) => `<button type="button" role="tab" aria-selected="${v.status === s}" class="ltab${v.status === s ? ' on' : ''}" data-act="clientTab" data-s="${s}"><span class="lt-t">${label}<span class="lt-n">${count(s)}</span></span></button>`).join('')}</div>
<div class="cfilters"><label class="pill m-hide">Tag<select data-cv="tag"><option value="">All tags</option>${tags.map((t) => `<option ${v.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
${v.since ? `<button class="pill on" data-act="clientClear" data-k="since">Created ${sinceLabel} ×</button>` : ''}${v.dupes ? '<button class="pill on" data-act="clientClear" data-k="dupes">Possible duplicates ×</button>' : ''}
${clientSel.size ? `<div class="bulk admin-only"><strong>${clientSel.size} selected</strong><button class="btn sm" data-act="mergeClients" ${clientSel.size > 1 ? '' : 'disabled title="Select at least two clients"'}>Merge</button><button class="btn danger sm" data-act="deleteSelClients">Delete</button><button class="btn alt sm" data-act="clientClearSel">Clear selection</button></div>` : ''}
<input id="cq" class="csearch" type="search" placeholder="Search clients…" value="${esc(v.q)}"><span class="m-hide">${colPicker('clients', CCOLS, cols)}</span></div>
${v.dupes ? '<div class="notice">Showing clients that share an email, phone number or name. Tick the profiles that are the same client, then click Merge.</div>' : ''}
<div class="card ctable clist"><div class="tablewrap"><table><tr><th class="admin-only sel-td"><input type="checkbox" id="selAll" aria-label="Select all" ${shown.length && shown.every((c) => clientSel.has(c.id)) ? 'checked' : ''}></th>
<th>${thb('name', 'Client')}</th>${cols.map((x) => x.th).join('')}<th class="m-hide" aria-label="Actions"></th></tr>
${body || `<tr><td colspan="11" class="empty">${v.status === 'attention' && !v.q && !v.tag && !v.since && D.clients.length ? 'Nothing needs attention: no one owes you money past due, every new lead has a quote, and no regular has gone quiet.' : D.clients.length ? 'No clients match these filters' : 'No clients yet'}</td></tr>`}</table></div>
${!grouped && list.length > per ? `<div class="tfoot"><span>Showing ${v.page * per + 1}–${Math.min(list.length, (v.page + 1) * per)} of ${list.length}</span>
<span class="pager"><button class="btn alt sm arw" data-act="clientPage" data-d="-1" ${v.page ? '' : 'disabled'} aria-label="Previous page">‹</button><button class="btn alt sm arw" data-act="clientPage" data-d="1" ${v.page < pages - 1 ? '' : 'disabled'} aria-label="Next page">›</button></span></div>` : ''}</div>`;
    $$('[data-cv]').forEach((s) => s.addEventListener('change', (e) => { clientView[e.target.dataset.cv] = e.target.value; clientView.page = 0; refresh(); }));
    let t; $('#cq').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(async () => { clientView.q = e.target.value; clientView.page = 0; await refresh(); const q = $('#cq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); });
    $('#selAll').addEventListener('change', (e) => { shown.forEach((c) => (e.target.checked ? clientSel.add(c.id) : clientSel.delete(c.id))); refresh(); });
    $$('.sel').forEach((b) => b.addEventListener('change', (e) => { e.target.checked ? clientSel.add(e.target.value) : clientSel.delete(e.target.value); refresh(); }));
    $$('.crow').forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('input, a, button')) navigate('/clients/view?id=' + r.dataset.id); }));
  },
};
A.clientTab = (d) => { clientView = { ...clientView, status: d.s, dupes: false, sort: 'name', dir: 1, page: 0 }; clientSel.clear(); refresh(); };
document.addEventListener('click', (e) => { $$('details.menu[open]').forEach((m) => { if (!m.contains(e.target)) m.open = false; }); });
A.clientCard = (d) => {
  const yStart = new Date().getFullYear() + '-01-01'; const ago30 = ymd(addDays(new Date(), -30));
  clientView = { ...clientView, status: d.k === 'leads' ? 'lead' : d.k === 'active' ? 'active' : 'all', since: d.k === 'ytd' ? yStart : ago30, dupes: false, page: 0 };
  refresh();
};
A.clientDupes = () => { clientView = { ...clientView, status: 'all', tag: '', q: '', since: '', dupes: true, sort: 'name', dir: 1, page: 0 }; refresh(); };
A.clientClear = (d) => { clientView[d.k] = d.k === 'dupes' ? false : ''; clientView.page = 0; refresh(); };
A.clientPage = (d) => { clientView.page += Number(d.d); refresh(); };
A.clientSort = (d) => { clientView.dir = clientView.sort === d.k ? -clientView.dir : (['last', 'paid', 'owed', 'created'].includes(d.k) ? -1 : 1); clientView.sort = d.k; clientView.page = 0; refresh(); };
A.clientClearSel = () => { clientSel.clear(); refresh(); };
A.deleteSelClients = async () => {
  if (!confirm(`Delete ${clientSel.size} client${clientSel.size === 1 ? '' : 's'}? Their quotes, jobs and invoices stay in the system.`)) return;
  for (const id of clientSel) await api('DELETE', '/api/clients/' + id);
  toast(`Deleted ${clientSel.size} client${clientSel.size === 1 ? '' : 's'}`); clientSel.clear(); refresh();
};
A.mergeClients = () => {
  const picked = [...clientSel].map((id) => byId(D.clients, id)).filter(Boolean);
  const count = (c) => ['quotes', 'jobs', 'invoices'].map((k) => D[k].filter((x) => x.clientId === c.id).length).reduce((a, b) => a + b, 0);
  const mb = modal(`Merge ${picked.length} clients`, `<form><p>Choose the profile to keep. The other ${picked.length - 1 === 1 ? 'profile is' : 'profiles are'} merged into it and deleted:</p>
<div class="merge-pick">${picked.map((c, i) => `<label><input type="radio" name="keep" value="${c.id}" ${i === 0 ? 'checked' : ''}><span><strong>${esc(c.name || c.company)}</strong>${c.company && c.company !== c.name ? ` · ${esc(c.company)}` : ''}<br><span class="muted">${esc([c.email, c.phone, c.address].filter(Boolean).join(' · ')) || 'No contact details'} · ${count(c)} quotes/jobs/invoices</span></span></label>`).join('')}</div>
<p class="muted">All quotes, jobs, invoices and messages move to the kept profile. Empty details on it (email, phone, address, company) are filled in from the others, tags are combined, and notes are added together.</p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Merge clients</button></div></form>`);
  $('form', mb).addEventListener('submit', async (e) => {
    e.preventDefault(); const keepId = new FormData(e.target).get('keep');
    await api('POST', '/api/clients/merge', { keepId, mergeIds: picked.map((c) => c.id).filter((id) => id !== keepId) });
    closeModal(); clientSel.clear(); toast('Clients merged'); refresh();
  });
};
A.exportClients = () => {
  const info = clientInfo();
  downloadCsv('clients.csv', [['Name', 'Company', 'Email', 'Phone', 'Address', 'Tags', 'Status', 'Notes', 'Created'], ...D.clients.map((c) => [c.name, c.company || '', c.email, c.phone, c.address, clientTags(c).join(', '), info[c.id].active ? 'Active' : 'Lead', c.notes || '', (c.createdAt || '').slice(0, 10)])]);
};
// a map with a pin on the service address, under the address field; it follows the address as it's typed
function clientMap(mb) {
  const box = $('.cmap', mb); const input = $('[name=address]', mb); let t; let shown = '';
  const show = () => {
    const a = input.value.trim(); box.hidden = !a; if (!a || a === shown) return; shown = a;
    $('iframe', box).src = 'https://maps.google.com/maps?q=' + encodeURIComponent(a) + '&z=15&output=embed'; // Google's own “Open in Maps” link is on the map
  };
  show(); input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(show, 700); });
}
// New client / Edit client: a page of its own (/clients/new, /clients/edit), or shown in place of the quote, job or invoice
// being edited (clientOverEditor), which comes back unchanged afterwards
const LEAD_SOURCES = ['Google', 'Facebook', 'Instagram', 'Nextdoor', 'Yelp', 'Referral', 'Repeat client', 'Website', 'Online booking', 'Yard sign', 'Vehicle', 'Other'];
const TITLES = ['Mr.', 'Mrs.', 'Ms.', 'Miss', 'Dr.'];
// older clients have just a name: the first word is the first name; a company client's name is the company
const nameParts = (c) => {
  if (c.firstName != null || c.lastName != null) return { first: c.firstName || '', last: c.lastName || '', commercial: !!c.commercial };
  if (c.company && c.name === c.company) return { first: '', last: '', commercial: true };
  const w = String(c.name || '').trim().split(/\s+/).filter(Boolean); return { first: w[0] || '', last: w.slice(1).join(' '), commercial: false };
};
// languages are on once App Settings → General → Languages is set to something other than English
const langsOn = () => (company.clientLang || 'en') !== 'en';
// the language this client gets quotes, invoices, emails and PDFs in; blank follows App Settings → General → Languages
const clientLangField = (c) => {
  const langs = (company.account && company.account.languages) || []; if (langs.length < 2 || !langsOn()) return '';
  const def = langs.find((l) => l.code === (company.clientLang || 'en')) || langs[0]; const name = (l) => (l.native === l.name ? l.name : `${l.native} (${l.name})`);
  return `<label>Preferred language<select name="lang"><option value="">Business default (${esc(def.native)})</option>${langs.map((l) => `<option value="${l.code}" ${c.lang === l.code ? 'selected' : ''}>${esc(name(l))}</option>`).join('')}</select></label><p class="muted ce-note">Quotes, invoices, emails and PDFs go to this client in this language.</p>`;
};
const blankProp = () => ({ id: '', name: '', street1: '', street2: '', city: '', state: '', zip: '', country: 'United States', contacts: [], taxRate: null });
// opts.cancel / opts.saved(client): shown over an editor; otherwise Cancel and Save go to the client's profile
function clientEditPage(main, c, opts = {}) {
  const isNew = !c.id; const n = nameParts(c); const back = isNew ? '/clients' : '/clients/view?id=' + c.id;
  let props = structuredClone(clientProps(c)); if (!props.length) props = [blankProp()];
  const contacts = structuredClone(c.contacts || []);
  let billing = props.findIndex((p) => sameAddr(propAddr(p), c.address)); if (billing < 0 && !String(c.address || '').trim()) billing = 0; // -1: a billing address of its own
  const rate = Number(company.taxRate) || 0; const dom = location.hostname.split('.').slice(-2).join('.');
  // phone numbers (Main first: texts and calls use it) and email addresses (the starred one gets quotes, invoices and messages)
  const phones = c.phones && c.phones.length ? c.phones : [{ number: c.phone || '', type: 'Main' }];
  const emails = c.emails && c.emails.length ? c.emails : [{ address: c.email || '', type: 'Personal', primary: true }];
  if (!emails.some((m) => m.primary)) emails[0].primary = true;
  const typeSel = (attr, types, cur) => `<select ${attr} aria-label="Type">${types.map((t) => `<option ${cur === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const lineBtn = (i, what) => (i === 0 ? `<button type="button" class="ce-lbtn" data-ce-more="${what}" aria-label="Add another ${what}" title="Add another ${what}">${cvIcons().plus}</button>`
    : `<button type="button" class="ce-lbtn bad" data-ce-less aria-label="Remove this ${what}" title="Remove">${PI.trash}</button>`);
  const phoneLine = (p, i) => `<div class="ce-line" data-ph><label>Phone number<input type="tel" data-num value="${esc(p.number)}" placeholder="+17135550100"></label>${typeSel('data-type', ['Main', 'Mobile', 'Work', 'Home', 'Fax', 'Other'], p.type)}${lineBtn(i, 'phone number')}</div>
${i === 0 ? `<label class="sw-row ce-sms"><span>Receives messages <small class="muted">${c.smsStoppedAt ? 'Off: the client texted STOP (Communication settings)' : 'Texts go to this number once the client agrees (Communication settings)'}</small></span><input type="checkbox" class="sw" name="smsConsent" ${c.smsConsent ? 'checked' : ''}${c.smsStoppedAt ? ' disabled' : ''}><i></i></label>` : ''}`;
  const emailLine = (m, i) => `<div class="ce-line ce-email" data-em><button type="button" class="ce-star${m.primary ? ' on' : ''}" data-ce-star aria-pressed="${!!m.primary}" title="Primary email: gets quotes, invoices and messages" aria-label="Make this the primary email">★</button><label>Email<input type="email" data-addr value="${esc(m.address)}"></label>${typeSel('data-type', ['Personal', 'Work', 'Other'], m.type)}${lineBtn(i, 'email')}</div>`;
  const commText = `${smsAgreed(c)}Only turn on Receives messages if the client said yes after you read them: “Can we sign you up for text messages from ${esc((company.account && company.account.productName) || 'Worklio Pro')}, the system we use, about your quotes, invoices and appointments with us? Message frequency varies, and msg &amp; data rates may apply. Reply HELP for help or STOP at any time to opt out. The text terms and privacy policy are at ${esc(dom)}/terms and ${esc(dom)}/privacy. Agreeing isn’t required to do business with us. Do you agree to receive texts?” If they say yes: “Thanks, you’re signed up. You’ll get a text from ${esc((company.account && company.account.productName) || 'Worklio Pro')} confirming it.” Turning it on sends them that confirmation text.`; // Communication settings (the link beside the Communication heading): when and how they agreed, and what to read them
  main.innerHTML = `<form class="ce" novalidate>${opts.cancel ? '' : `<a class="back" href="${back}" data-link>← ${isNew ? 'Clients' : esc(c.name)}</a>`}<h1>${isNew ? 'New Client' : 'Edit Client'}</h1>
<section class="ce-sec"><div class="ce-l"><h2>Primary contact details</h2><p class="muted">Provide the main point of contact to ensure smooth communication and reliable client records.</p></div><div class="ce-r">
<div class="ce-name"><label>Title<select name="title"><option value="">No title</option>${TITLES.map((t) => `<option ${c.title === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>First name<input name="firstName" value="${esc(n.first)}" autocomplete="off"></label><label>Last name<input name="lastName" value="${esc(n.last)}" autocomplete="off"></label></div>
<label>Company name<input name="company" value="${esc(c.company)}" autocomplete="off"></label><label>Role<input name="role" value="${esc(c.role)}" placeholder="e.g. Owner, property manager" autocomplete="off"></label>
<div class="chk ce-chks"><label><input type="checkbox" name="billingContact" ${c.billingContact !== false ? 'checked' : ''}> Set as billing contact</label><label><input type="checkbox" name="commercial" ${n.commercial ? 'checked' : ''}> Commercial client: Use company name as client name</label></div>
<div class="ce-commh"><h4>Communication</h4><button type="button" class="ce-commbtn" data-ce-comm aria-expanded="${!!(c.smsConsent || c.smsStoppedAt)}" aria-controls="ceComm">Communication settings</button></div>
<p class="muted ce-commtext" id="ceComm"${c.smsConsent || c.smsStoppedAt ? '' : ' hidden'}>${commText}</p><div class="ce-lines" data-ce-phones>${phones.map((p, i) => phoneLine(p, i)).join('')}</div>
<div class="ce-lines" data-ce-emails>${emails.map((m, i) => emailLine(m, i)).join('')}</div>
${clientLangField(c)}
<h4>Payment terms</h4><label>Payment terms<select name="paymentTerms"><option value="">Company default (Due upon receipt)</option>${TERMS.filter(([k]) => k !== 'custom').map(([k, l]) => `<option value="${k}" ${c.paymentTerms === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><p class="muted ce-note">Sets the due date on this client's new invoices.</p>
<h4>Lead information</h4><label>Lead source<input name="leadSource" list="ceLeads" value="${esc(c.leadSource || ((c.tags || []).includes('Online booking') ? 'Online booking' : ''))}" autocomplete="off"></label><datalist id="ceLeads">${LEAD_SOURCES.map((s) => `<option value="${s}">`).join('')}</datalist>
<details class="ce-acc"${contacts.length ? ' open' : ''}><summary>Additional contacts</summary><div class="ce-list" data-ce-contacts></div></details>
</div></section>
<section class="ce-sec"><div class="ce-l"><h2>Property address</h2><p class="muted">Enter the primary service address, billing address, or any additional locations where services may take place.</p><button type="button" class="btn alt" data-ce-add>Add Another Address</button></div><div class="ce-r" data-ce-props></div></section>
<div class="ce-foot">${isNew || opts.cancel ? '' : `<button type="button" class="btn alt ce-del admin-only" data-act="delClient" data-id="${c.id}">Delete</button>`}<span></span><button type="button" class="btn alt" data-ce-cancel>Cancel</button><button class="btn">${isNew ? 'Save Client' : 'Update Client'}</button></div></form>`;
  const f = $('form', main);
  const contactRows = (list, at) => `${list.map((x, i) => `<div class="ce-ct"><span><strong>${esc(x.name)}</strong>${[x.role, x.billing ? 'Billing contact' : '', x.phone, x.email].filter(Boolean).map((t) => ` <span class="muted">· ${esc(t)}</span>`).join('')}</span><button type="button" class="icon-btn cv-ib" data-ce-ctrm="${at}:${i}" aria-label="Remove ${esc(x.name)}">${cvIcons().x}</button></div>`).join('')}
<div class="ce-ctadd"><span class="muted">${at === 'c' ? 'Other people at this client you communicate with.' : 'For contacts with access limited to this property, e.g., tenants.'}</span><button type="button" class="btn alt sm" data-ce-ctadd="${at}">Add Contact</button></div>`;
  const drawContacts = () => { $('[data-ce-contacts]', f).innerHTML = contactRows(contacts, 'c'); };
  // property blocks: values are read back into props before anything redraws them
  const sync = () => $$('.ce-prop', f).forEach((el) => { const p = props[el.dataset.i]; $$('[data-k]', el).forEach((i) => { p[i.dataset.k] = i.value.trim(); });
    const m = $('[data-tax]', el).value; p.taxRate = m === 'default' ? null : m === 'none' ? 0 : Math.max(0, Number($('[data-taxrate]', el).value) || 0); });
  const drawProps = () => {
    $('[data-ce-props]', f).innerHTML = props.map((p, i) => { const m = p.taxRate == null || p.taxRate === '' ? 'default' : Number(p.taxRate) === 0 ? 'none' : 'custom';
      return `<div class="ce-prop" data-i="${i}">${props.length > 1 ? `<div class="ce-ph"><strong>${i === 0 ? 'Primary property' : `Property ${i + 1}`}</strong><button type="button" class="link-btn danger" data-ce-rm="${i}">Remove</button></div>` : ''}
<label>Property name<input data-k="name" value="${esc(p.name)}" placeholder="Optional, e.g. Rental home"></label>
<div class="pf-addr"><label class="pf-w">Street 1<input data-k="street1" value="${esc(p.street1)}" autocomplete="off"></label><label class="pf-w">Street 2<input data-k="street2" value="${esc(p.street2)}" autocomplete="off"></label>
<label>City<input data-k="city" value="${esc(p.city)}"></label><label>State<input data-k="state" value="${esc(p.state)}"></label><label>ZIP code<input data-k="zip" value="${esc(p.zip)}"></label>
<label>Country<select data-k="country">${['United States', 'Canada', 'Mexico', 'Other'].map((x) => `<option ${(p.country || 'United States') === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
<div class="ce-tax"><label>Tax rate<select data-tax><option value="default" ${m === 'default' ? 'selected' : ''}>Company default (${rate}%)</option><option value="none" ${m === 'none' ? 'selected' : ''}>No tax (0%)</option><option value="custom" ${m === 'custom' ? 'selected' : ''}>Custom rate</option></select></label>
<label ${m === 'custom' ? '' : 'hidden'}>Rate (%)<input data-taxrate type="number" step="any" min="0" value="${m === 'custom' ? esc(p.taxRate) : ''}"></label></div>
<div class="chk"><label><input type="checkbox" data-ce-bill="${i}" ${billing === i ? 'checked' : ''}> Billing address is the same as property address</label></div>
<details class="ce-acc"${(p.contacts || []).length ? ' open' : ''}><summary>Property contacts</summary><div class="ce-list">${contactRows(p.contacts || [], i)}</div></details></div>`; }).join('')
      + (billing < 0 ? `<label class="ce-billing">Billing address<input name="billingAddress" value="${esc(c.address)}" placeholder="Street, city, state, ZIP"></label>` : '');
  };
  drawContacts(); drawProps();
  const redraw = () => { const b = f.billingAddress && f.billingAddress.value; sync(); drawProps(); if (b != null && f.billingAddress) f.billingAddress.value = b; };
  f.addEventListener('change', (e) => {
    if (e.target.matches('[data-tax]')) { const r = e.target.closest('.ce-tax').lastElementChild; r.hidden = e.target.value !== 'custom'; if (!r.hidden) $('input', r).focus(); }
    if (e.target.matches('[data-ce-bill]')) { billing = e.target.checked ? Number(e.target.dataset.ceBill) : -1; redraw(); }
  });
  const cb = $('[data-ce-comm]', f); cb.addEventListener('click', () => { const p = $('#ceComm', f); p.hidden = !p.hidden; cb.setAttribute('aria-expanded', String(!p.hidden)); });
  f.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ce-add], [data-ce-rm], [data-ce-ctadd], [data-ce-ctrm], [data-ce-cancel], [data-ce-more], [data-ce-less], [data-ce-star]'); if (!t) return;
    if (t.matches('[data-ce-more]')) { const ph = t.dataset.ceMore === 'phone number'; const box = $(ph ? '[data-ce-phones]' : '[data-ce-emails]', f); box.insertAdjacentHTML('beforeend', ph ? phoneLine({ number: '', type: 'Mobile' }, 1) : emailLine({ address: '', type: 'Work' }, 1)); $('input', box.lastElementChild).focus(); return; }
    if (t.matches('[data-ce-less]')) { const line = t.closest('.ce-line'); const star = $('.ce-star.on', line); line.remove(); if (star) { const first = $('[data-em] .ce-star', f); first.classList.add('on'); first.setAttribute('aria-pressed', 'true'); } return; }
    if (t.matches('[data-ce-star]')) { $$('.ce-star', f).forEach((b) => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', String(b === t)); }); return; }
    if (t.matches('[data-ce-cancel]')) return opts.cancel ? opts.cancel() : navigate(back);
    if (t.matches('[data-ce-add]')) { sync(); props.push(blankProp()); drawProps(); $$('.ce-prop', f).pop().querySelector('[data-k=street1]').focus(); return; }
    if (t.matches('[data-ce-rm]')) { const i = Number(t.dataset.ceRm); sync(); props.splice(i, 1); billing = billing === i ? -1 : billing > i ? billing - 1 : billing; drawProps(); return; }
    if (t.matches('[data-ce-ctadd]')) { const at = t.dataset.ceCtadd; sync(); contactModal((x) => { if (at === 'c') { contacts.splice(0, contacts.length, ...withContact(contacts, x)); drawContacts(); } else { props[at].contacts = withContact(props[at].contacts || [], x); drawProps(); } }); return; }
    const [at, i] = t.dataset.ceCtrm.split(':'); sync(); if (at === 'c') { contacts.splice(Number(i), 1); drawContacts(); } else { props[at].contacts.splice(Number(i), 1); drawProps(); }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); sync(); const v = (k) => f[k].value.trim();
    const name = (f.commercial.checked && v('company')) || [v('firstName'), v('lastName')].filter(Boolean).join(' ') || v('company');
    if (!name) { toast('Enter the client’s first name or company name', true); return f.firstName.focus(); }
    if (f.commercial.checked && !v('company')) { toast('Enter the company name, or untick Commercial client', true); return f.company.focus(); }
    const phoneList = $$('[data-ph]', f).map((l) => ({ number: $('[data-num]', l).value.trim(), type: $('[data-type]', l).value })).filter((p) => p.number);
    const emailEls = $$('[data-em]', f); const badEmail = emailEls.map((l) => $('[data-addr]', l)).find((i) => i.value.trim() && !i.checkValidity());
    if (badEmail) { toast('Check the email address', true); return badEmail.focus(); }
    const emailList = emailEls.map((l) => ({ address: $('[data-addr]', l).value.trim(), type: $('[data-type]', l).value, primary: $('.ce-star', l).classList.contains('on') })).filter((m) => m.address);
    if (emailList.length && !emailList.some((m) => m.primary)) emailList[0].primary = true;
    const kept = props.map((p, i) => ({ p, i })).filter(({ p }) => p.street1);
    const properties = kept.map(({ p }) => ({ ...p, id: p.id || rid() })); const bi = kept.findIndex(({ i }) => i === billing);
    const body = { title: v('title'), firstName: v('firstName'), lastName: v('lastName'), company: v('company'), commercial: f.commercial.checked, name, role: v('role'), billingContact: f.billingContact.checked,
      phones: phoneList, phone: phoneList[0] ? phoneList[0].number : '', emails: emailList, email: (emailList.find((m) => m.primary) || {}).address || '',
      smsConsent: f.smsConsent.checked, ...(f.lang ? { lang: f.lang.value } : {}), paymentTerms: f.paymentTerms.value, leadSource: v('leadSource'), contacts, properties,
      address: bi >= 0 ? propAddr(properties[bi]) : f.billingAddress ? v('billingAddress') : properties[0] ? propAddr(properties[0]) : '' };
    const btn = $('.ce-foot button:not([type])', f); btn.disabled = true;
    try {
      const saved = isNew ? await api('POST', '/api/clients', body) : await api('PUT', '/api/clients/' + c.id, body);
      toast(isNew ? 'Client saved' : 'Client updated'); if (opts.saved) opts.saved(saved); else navigate('/clients/view?id=' + saved.id);
    } catch (err) { btn.disabled = false; toast(err.message, true); }
  });
  (n.commercial ? f.company : f.firstName).focus();
}
PAGES['/clients/new'] = { title: 'New client', render: (main) => clientEditPage(main, {}) };
PAGES['/clients/edit'] = {
  title: 'Edit client',
  render(main) { const c = byId(D.clients, qp('id')); if (!c) { main.innerHTML = '<div class="card"><h1>Client not found</h1><p><a href="/clients" data-link>Back to Clients</a></p></div>'; return; } clientEditPage(main, c); },
};
// Edit client details / Create new client from a quote, job or invoice: the client page shows in its place and, on Save or Cancel,
// the quote, job or invoice comes back exactly as it was (unsaved changes and all). done(client) gets the saved client.
function clientOverEditor(c, done, cancelled) {
  const main = $('#main'); const held = [...main.childNodes]; const y = window.scrollY; const title = document.title;
  const sheet = $('#msheet'); if (sheet) sheet.hidden = true; // a phone edit sheet waits underneath
  const restore = () => { main.replaceChildren(...held); document.title = title; window.scrollTo(0, y); if (sheet) sheet.hidden = false; };
  main.replaceChildren(); window.scrollTo(0, 0); document.title = `${c.id ? 'Edit' : 'New'} client · ${company.name || ''}`;
  clientEditPage(main, c, { cancel: () => { restore(); if (cancelled) cancelled(); }, saved: (saved) => { restore(); done(saved); } });
}
// a client saved from an editor: the editor's own copy and its client picker show the change
function clientSavedInEditor(saved) {
  const c = byId(D.clients, saved.id); if (c) Object.assign(c, saved); else D.clients.push(saved);
  const pick = $('main form select[name=clientId]'); if (!pick) return;
  const o = $(`option[value="${saved.id}"]`, pick); if (o) o.textContent = saved.name;
  if (pick.value === saved.id) { pick._refreshing = true; pick.dispatchEvent(new Event('change', { bubbles: true })); pick._refreshing = false; } // same client, new details: not a change of client
}

/* ===== phones: a page that slides in from the right, over whatever is open. A second one stacks on top; everything saved closes them all ===== */
function mPage(title, html, right = '', up = false) {
  const o = document.createElement('div'); o.className = `mpage${up ? ' up' : ''}`; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', title);
  o.innerHTML = `<div class="ms-head"><button type="button" class="ms-x" data-act="mPageBack" aria-label="${up ? 'Close' : 'Back'}">${up ? X_ICO : CHEV('M15 18l-6-6 6-6')}</button><h2>${esc(title)}</h2>${right || '<span class="ms-sp"></span>'}</div><div class="mp-page">${html}</div>`;
  o.addEventListener('click', (e) => { if (e.target.closest('a[data-link]')) mPagesClose(); });
  document.body.append(o); requestAnimationFrame(() => o.classList.add('on'));
  return o;
}
const mPagesClose = () => $$('.mpage').forEach((o) => o.remove());
/* ===== a client's profile (/clients/view?id=) ===== */
// "702 Old Oyster Trail, Sugar Land, TX 77479" → street, city, state and ZIP; anything else stays whole in the street column
function splitAddr(a) {
  const p = String(a || '').split(',').map((s) => s.trim()).filter(Boolean); if (p.length && /^(usa?|united states)$/i.test(p[p.length - 1])) p.pop();
  const m = p.length > 2 && /^(.+?)\s+(\d{5}(?:-\d{4})?)$/.exec(p[p.length - 1]);
  return m ? { street: p.slice(0, -2).join(', '), city: p[p.length - 2], state: m[1], zip: m[2] } : { street: p.join(', '), city: '', state: '', zip: '' };
}
const cvIcons = () => ({ // profile icons (QI is defined further down the file)
  mail: QI('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 6L2 7"/>'), pin: QI('<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'),
  edit: QI('<path d="M17 3a2.85 2.85 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>'), plus: QI('<path d="M12 5v14M5 12h14"/>'), contact: QI('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17a3.5 3.5 0 0 1 7 0M15 9h3M15 13h3"/>'),
  user: QI('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M6.2 18.4a7 7 0 0 1 11.6 0"/>'), archive: QI('<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>'),
  merge: QI('<path d="M3 7h5l8 10h5M3 17h5l2.5-3.1M13.5 10.1L16 7h5M18 4l3 3-3 3M18 14l3 3-3 3"/>'), gear: QI('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  chev: QI('<path d="M9 6l6 6-6 6"/>'), note: QI('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'), x: QI('<path d="M18 6L6 18M6 6l12 12"/>'),
});
/* ===== properties: a client can have several; each quote, job, invoice, request and task is for one of them ===== */
const propAddr = (p) => [p.street1, p.street2, p.city, [p.state, p.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
const propFromAddr = (a, id = 'p0') => { const s = splitAddr(a); return { id, name: '', street1: s.street, street2: '', city: s.city, state: s.state, zip: s.zip, country: 'United States', contacts: [] }; };
// saved properties, or (clients from before properties) one made from their address
const clientProps = (c) => (!c ? [] : Array.isArray(c.properties) ? c.properties : String(c.address || '').trim() ? [propFromAddr(c.address)] : []);
const sameAddr = (a, b) => !!String(a || '').trim() && String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
// the property something is for: by its propertyId, else by its address (a blank address means the client's billing address)
const docProp = (c, x) => { const ps = clientProps(c); return ps.find((p) => x.propertyId && p.id === x.propertyId) || ps.find((p) => sameAddr(propAddr(p), x.address || c.address)); };
// the property's name above its address on a quote, job or invoice, when the client has more than one property (with one, the address says it all)
const propNameHtml = (c, x) => { if (clientProps(c).length < 2) return ''; const p = docProp(c, x || {}); return p && p.name ? `<div class="qprop-name">${esc(p.name)}</div>` : ''; };
// the form being edited: its property, by the hidden propertyId and the address
const formProp = (form) => ({ propertyId: ($('[name=propertyId]', form) || {}).value || '', address: form.address.value });
const rid = () => Math.random().toString(36).slice(2, 10);
// a US ZIP code typed into any address (properties, clients, team, profile) fills in the city and state (zippopotam.us, free, no key).
// Only a blank city or state, or one this filled in before, is filled; a country other than the United States is left alone.
const zipCache = new Map();
document.addEventListener('input', async (e) => {
  const z = e.target; if (!z.matches || !z.matches('input[name=zip], input[data-k=zip]')) return;
  const m = /^(\d{5})(-\d{4})?$/.exec(z.value.trim()); if (!m) return;
  const box = z.closest('.ce-prop, .pf-addr, .addr, form'); if (!box) return;
  const f = (k) => $(`[name=${k}], [data-k=${k}]`, box); const city = f('city'), state = f('state'), country = f('country');
  if (country && country.value && country.value !== 'United States') return;
  if (!zipCache.has(m[1])) zipCache.set(m[1], fetch('https://api.zippopotam.us/us/' + m[1]).then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.places && j.places[0]) || null).catch(() => null));
  const pl = await zipCache.get(m[1]); if (!pl || z.value.trim().slice(0, 5) !== m[1]) return; // still the same ZIP
  const put = (el, v) => {
    if (!el || !v || (el.value.trim() && el.value !== el.dataset.zipAuto)) return; // something typed by hand stays
    if (el.tagName === 'SELECT' && ![...el.options].some((o) => o.value === v)) return;
    el.value = v; el.dataset.zipAuto = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  put(city, pl['place name']); put(state, pl['state abbreviation']);
});
// address suggestions while typing a street (client, property, billing, job and profile addresses), from /api/address-suggest.
// Picking one fills the street, city, state, ZIP and country boxes beside it; a one-line address box gets the whole address.
const ADDR_SPLIT = 'input[name=street1], input[data-k=street1], input[name=street], input[name=addrStreet1]';
const ADDR_LINE = 'input[name=address]:not([type=hidden]), input[name=billingAddress]';
const addrAc = { input: null, box: null, idx: -1, list: [], seq: 0, timer: 0 };
function addrAcClose() { clearTimeout(addrAc.timer); addrAc.seq++; if (addrAc.box) addrAc.box.remove(); Object.assign(addrAc, { input: null, box: null, idx: -1, list: [], all: [] }); }
const addrAcBox = (input) => input.closest('.ce-prop, .pfm-col, .pf-addr, .addr, .fl-group') || input.form;
const addrAcField = (box, ...ks) => { for (const k of ks) { const el = box && $(`[name=${k}], [data-k=${k}]`, box); if (el) return el; } return null; };
const addrAcState = (a) => (a.country === 'United States' && (US_STATES.find(([k, n]) => n.toLowerCase() === a.state.toLowerCase()) || [])[0]) || a.state;
const addrAcLine = (a) => [a.street, a.city, [addrAcState(a), a.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
function addrAcPlace() {
  const r = addrAc.input.getBoundingClientRect(); const s = addrAc.box.style;
  s.left = r.left + 'px'; s.width = Math.max(r.width, 280) + 'px'; s.top = r.bottom + 4 + 'px';
}
function addrAcDraw() {
  const { input, list } = addrAc; if (!input || !list.length) { if (addrAc.box) addrAc.box.remove(); addrAc.box = null; return; }
  if (!addrAc.box) { addrAc.box = document.createElement('div'); addrAc.box.className = 'svc-ac addr-ac'; addrAc.box.setAttribute('role', 'listbox'); document.body.append(addrAc.box); }
  addrAc.box.innerHTML = list.map((a, i) => `<div role="option" class="${i === addrAc.idx ? 'on' : ''}" data-i="${i}"><span>${QI('<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>')}<strong>${esc(a.street)}</strong> <span class="muted">${esc([a.city, addrAcState(a), a.zip].filter(Boolean).join(', '))}</span></span></div>`).join('')
    + '<p class="addr-ac-osm">Addresses © OpenStreetMap</p>';
  addrAcPlace();
}
// the same lookup as /api/address-suggest, straight from the browser (Photon allows it), used when the server can't answer
async function addrAcDirect(q, countryName) {
  const names = { US: 'United States', CA: 'Canada', MX: 'Mexico' }; const want = Object.keys(names).find((k) => names[k] === (countryName || 'United States')) || '';
  const num = (/^(\d+[a-z]?(-\d+)?)\s/i.exec(q) || [])[1] || ''; const seen = new Set(); const out = [];
  try {
    const r = await fetch('https://photon.komoot.io/api/?limit=10&lang=en&layer=house&layer=street&q=' + encodeURIComponent(q)); if (!r.ok) return [];
    for (const p of ((await r.json()).features || []).map((f) => f.properties || {})) {
      const cc = String(p.countrycode || '').toUpperCase(); if (want && cc && cc !== want) continue;
      const road = p.type === 'street' ? p.name : p.street; if (!road) continue;
      const x = { street: [p.housenumber || num, road].filter(Boolean).join(' '), city: p.city || p.town || p.village || p.district || p.county || '', state: p.state || '', zip: p.postcode || '', country: names[cc] || p.country || '' };
      const k = [x.street, x.city, x.state].join('|').toLowerCase(); if (seen.has(k)) continue; seen.add(k); out.push(x); if (out.length === 6) break;
    }
  } catch (e) { /* no suggestions */ }
  return out;
}
let addrAcDirectOnly = false; // this server has no /api/address-suggest
// each word typed starts a word of the address ('s glen' matches South Glenstone), so the list already showing narrows at once while typing on
const addrAcFits = (a, q) => { const w = addrAcLine(a).toLowerCase().split(/[\s,]+/); return q.toLowerCase().split(/[\s,]+/).filter((t) => t.length > 1 || /\d/.test(t)).every((t) => w.some((x) => x.startsWith(t))); };
const addrAcSeen = new Map(); // answers already fetched on this page, by what was typed
function addrAcAsk(input) {
  clearTimeout(addrAc.timer); const q = input.value.trim();
  if (q.length < 4 || !/[a-z]/i.test(q) || (input.matches(ADDR_LINE) && q.split(',').length > 2)) { addrAc.list = []; return addrAcDraw(); } // a full address is already there
  const country = addrAcField(addrAcBox(input), 'country', 'addrCountry'); const cv = (country && country.value) || ''; const key = q.toLowerCase() + '|' + cv;
  const show = (list) => { addrAc.list = list.slice(0, 6); addrAc.idx = -1; addrAcDraw(); };
  if (addrAcSeen.has(key)) { addrAc.seq++; return show(addrAcSeen.get(key)); }
  if ((addrAc.all || []).length) show(addrAc.all.filter((x) => addrAcFits(x, q))); // instant: only what still fits, until the fresh answer comes
  const seq = ++addrAc.seq;
  addrAc.timer = setTimeout(async () => {
    let list = null;
    if (!addrAcDirectOnly) { try { const r = await fetch('/api/address-suggest?q=' + encodeURIComponent(q) + (cv ? '&country=' + encodeURIComponent(cv) : '')); if (r.ok) list = await r.json(); else if (r.status === 404) addrAcDirectOnly = true; } catch (e) { /* asked directly below */ } }
    if (!Array.isArray(list)) list = await addrAcDirect(q, cv); // the server couldn't answer: ask Photon from here
    addrAcSeen.set(key, list);
    if (addrAc.input !== input) return; // left the box
    if (seq === addrAc.seq) { addrAc.all = list; return show(list); }
    const fit = list.filter((x) => addrAcFits(x, input.value.trim())); if (fit.length && !addrAc.list.length) show(fit); // typed on: still useful while the newer one comes
  }, 150);
}
function addrAcPick(i) {
  const a = addrAc.list[i]; const input = addrAc.input; if (!a || !input) return; addrAcClose();
  const set = (el, v) => {
    if (!el || v == null) return;
    if (el.tagName === 'SELECT') { const o = [...el.options].find((x) => [x.value, x.text].some((t) => t.toLowerCase() === String(v).toLowerCase())); if (!o) return; el.value = o.value; } else el.value = v;
    addrAc.filling = true; try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } finally { addrAc.filling = false; }
  };
  if (input.matches(ADDR_LINE)) return set(input, addrAcLine(a));
  const box = addrAcBox(input); const country = addrAcField(box, 'country', 'addrCountry');
  if (country && a.country) set(country, a.country); // first: the phone form swaps its state box by country
  set(input, a.street);
  const city = addrAcField(box, 'city', 'addrCity'), state = addrAcField(box, 'state', 'addrState'), zip = addrAcField(box, 'zip', 'addrZip');
  set(city, a.city); set(state, addrAcState(a));
  set(zip, a.zip);
  const two = addrAcField(box, 'street2', 'addrStreet2'); if (two) two.focus();
}
document.addEventListener('focusin', (e) => { if (addrAc.input && e.target !== addrAc.input && !e.target.closest('.addr-ac')) addrAcClose(); });
document.addEventListener('input', (e) => {
  const t = e.target; if (!t.matches || !t.matches(`${ADDR_SPLIT}, ${ADDR_LINE}`) || addrAc.filling) return; // not the values filled in by a pick
  if (addrAc.input !== t) { addrAcClose(); addrAc.input = t; t.setAttribute('autocomplete', 'off'); }
  addrAcAsk(t);
});
document.addEventListener('keydown', (e) => {
  if (!addrAc.box || e.target !== addrAc.input) return; const n = addrAc.list.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); addrAc.idx = (addrAc.idx + (e.key === 'ArrowDown' ? 1 : -1) + n + (addrAc.idx < 0 && e.key === 'ArrowUp' ? 1 : 0)) % n; addrAcDraw(); }
  else if (e.key === 'Enter' && addrAc.idx >= 0) { e.preventDefault(); e.stopPropagation(); addrAcPick(addrAc.idx); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); addrAcClose(); }
  else if (e.key === 'Tab') addrAcClose();
}, true);
document.addEventListener('mousedown', (e) => {
  const opt = e.target.closest('.addr-ac [data-i]');
  if (opt) { e.preventDefault(); addrAcPick(Number(opt.dataset.i)); } else if (e.target.closest('.addr-ac')) e.preventDefault(); else if (addrAc.box && e.target !== addrAc.input) addrAcClose();
});
window.addEventListener('scroll', () => { if (addrAc.box && addrAc.input) { if (!addrAc.input.isConnected) addrAcClose(); else addrAcPlace(); } }, true);
window.addEventListener('resize', () => { if (addrAc.box) addrAcClose(); });
const PI = { // icons for what can be made for a client or property (QI is defined further down the file, so they're made when used)
  get request() { return QI('<path d="M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/><path d="M4 14h4l1.5 2h5l1.5-2h4M12 3v9M8.5 8.5L12 12l3.5-3.5"/>', 'pi-req'); },
  get quote() { return QI('<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20M8 10h4"/>', 'pi-quote'); },
  get job() { return QI('<path d="M15 12l-8.5 8.5a2.12 2.12 0 0 1-3-3L12 9"/><path d="M17.64 15L22 10.64M20.91 11.7l-1.25-1.25a3.2 3.2 0 0 1-.93-2.25v-.86L16 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"/>', 'ok'); },
  get task() { return QI('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 13l2 2 4-4"/>'); },
  get home() { return QI('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>'); },
  get pin() { return QI('<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'); },
  get cal() { return QI('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'); },
  get trash() { return QI('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>', 'bad'); },
};
const R_STATUS = { new: ['New', 'q-sent'], converted: ['Converted', 'q-converted'], closed: ['Closed', 'q-draft'], archived: ['Archived', 'q-draft'] };
// a client's work (requests, quotes, jobs and invoices), newest first, with the property each is for. Open = still needs something done
function clientWork(c, reqs) {
  const mine = (k) => D[k].filter((x) => x.clientId === c.id); const pid = (x) => (docProp(c, x) || {}).id || '';
  return [
    ...reqs.map((r) => { const [l, cls] = R_STATUS[r.status] || [r.status, 'q-draft']; return { type: 'requests', item: 'Request', title: r.title, addr: r.address, pid: pid(r), date: r.createdAt, label: l, cls, open: r.status === 'new', amount: null }; }),
    ...mine('quotes').map((q) => { const st = quoteStatus(q); return { type: 'quotes', item: `Quote #${q.number}`, title: q.title, addr: q.address || c.address, pid: pid(q), date: q.createdAt, label: Q_STATUS[st] || st, cls: 'q-' + st, open: !['converted', 'declined'].includes(st), amount: q.total, href: '/quotes/view?id=' + q.id }; }),
    ...mine('jobs').map((j) => { const st = jobStatus(j); return { type: 'jobs', item: `Job #${j.number}`, title: j.title, addr: j.address, pid: pid(j), date: j.date, label: J_STATUS[st], cls: J_CLASS[st], open: !['archived', 'cancelled'].includes(st), amount: canDo('jobs.prices') ? jobTotal(j) : null, href: '/jobs/edit?id=' + j.id }; }),
    ...mine('invoices').map((i) => ({ type: 'invoices', item: `Invoice #${i.number}`, title: i.subject, addr: i.address || c.address, pid: pid(i), date: i.issueDate, label: I_STATUS[i.displayStatus] || i.displayStatus, cls: I_CLASS[i.displayStatus], open: i.displayStatus !== 'paid', amount: i.total, href: '/invoices/view?id=' + i.id })),
  ].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
const workFilter = (work, v) => work.filter((w) => (!v.types.length || v.types.includes(w.type)) && (v.status === 'all' || (v.status === 'open') === w.open));
const workChips = (v, sel, act = 'cvType') => `<label class="pill">Status${sel('status', [['all', 'All'], ['open', 'Open'], ['closed', 'Closed']])}</label>
${[['requests', 'Requests', '', PI.request], ['quotes', 'Quotes', 'need-quotes', PI.quote], ['jobs', 'Jobs', '', PI.job], ['invoices', 'Invoices', 'need-invoices', QM.invoice]].map(([k, l, cls, ic]) => `<button type="button" class="pill cv-chip ${cls} ${v.types.includes(k) ? 'on' : ''}" data-act="${act}" data-k="${k}" aria-pressed="${v.types.includes(k)}">${ic}${l}</button>`).join('')}`;
const workTable = (work, showProp) => `<div class="tablewrap"><table class="cv-t"><tr><th>Item</th>${showProp ? '<th>Property</th>' : ''}<th>Date</th><th>Status</th><th class="r">Amount</th></tr>
${work.map((w) => `<tr${w.href ? ` class="crow" data-href="${w.href}"` : ''}><td><strong>${esc(w.item)}</strong>${w.title ? `<div class="muted">${esc(w.title)}</div>` : ''}</td>${showProp ? `<td>${esc(splitAddr(w.addr).street)}</td>` : ''}<td>${w.date ? fmtDate(String(w.date).slice(0, 10)) : ''}</td><td><span class="cstatus ${w.cls}">${esc(w.label)}</span></td><td class="r">${w.amount == null ? '' : money(w.amount)}</td></tr>`).join('') || `<tr><td colspan="${showProp ? 5 : 4}" class="empty">No results match your search</td></tr>`}</table></div>`;
// a client's visits (jobs) and tasks, newest first
function clientSched(c) {
  const pid = (x) => (docProp(c, x) || {}).id || '';
  return [...D.jobs.filter((j) => j.clientId === c.id).map((j) => ({ kind: 'job', pid: pid(j), date: j.date, time: j.anytime || !j.startTime ? '' : fmtTime(j.startTime), title: `Visit for Job #${j.number} - ${j.title}`, sub: j.description, staff: j.staffIds, done: j.status === 'completed', off: j.status === 'cancelled', href: '/jobs/edit?id=' + j.id })),
    ...(D.tasks || []).filter((t) => t.clientId === c.id).map((t) => ({ kind: 'task', pid: pid(t), date: t.date, time: t.anytime || !t.startTime ? '' : fmtTime(t.startTime), title: t.title, sub: t.description || t.notes || '', staff: t.staffIds, done: !!t.done, off: false }))]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
const schedTable = (sched) => { const today = ymd(new Date()); const state = (s) => (s.off ? 'Cancelled' : s.done ? 'Completed' : s.date < today ? 'Overdue' : s.date === today ? 'Today' : 'Upcoming');
  return `<div class="tablewrap"><table class="cv-t"><tr><th>Schedule</th><th>Title</th><th>Assigned</th></tr>${sched.map((s) => `<tr${s.href ? ` class="crow" data-href="${s.href}"` : ''}><td><strong>${fmtDate(s.date)}${s.time ? ', ' + s.time : ''}</strong><div class="muted">${state(s)}</div></td><td><strong>${esc(s.title)}</strong>${s.sub ? `<div class="muted cv-clip">${esc(s.sub)}</div>` : ''}</td><td>${staffDots(s.staff)}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">Nothing scheduled</td></tr>'}</table></div>`; };
// Request, Quote and Job for a client, or for one of their properties
// the client page's Create menu holds Request, Quote, Job and Invoice, each needing its own permission: no button when none of them is allowed
const canCreateWork = () => ['clients.edit', 'quotes', 'jobs.edit', 'invoices'].some(canDo);
const workMenuItems = (c, p) => { const q = `client=${c.id}${p ? '&property=' + encodeURIComponent(p.id) : ''}`;
  return `<button type="button" class="mi need-clients-edit" data-act="propRequest" data-client="${c.id}"${p ? ` data-id="${esc(p.id)}"` : ''}>${PI.request}Request</button><a class="mi need-quotes" href="/quotes/new?${q}" data-link>${PI.quote}Quote</a><a class="mi need-jobs-edit" href="/jobs/new?${q}" data-link>${PI.job}Job</a>`; };
// contacts: everyone at the client, or the people at one property (e.g. tenants)
function contactsCard(c, p, edit) {
  const list = (p ? p.contacts : c.contacts) || []; const at = `data-client="${c.id}"${p ? ` data-prop="${esc(p.id)}"` : ''}`;
  return `<section class="cv-card cv-contacts cvs-contacts"><div class="cv-cbar">${cvIcons().contact}<span><strong>Contacts</strong> – ${p ? 'People at this property, e.g. tenants' : 'Add contacts to keep track of everyone you communicate with'}</span>${edit ? `<button type="button" class="link-btn" data-act="contactAdd" ${at}>Add Contact</button>` : ''}</div>
${list.length ? `<div class="tablewrap"><table class="cv-t"><tr><th>Name</th><th>Role</th><th>Phone</th><th>Email</th><th></th></tr>${list.map((x) => `<tr><td><strong>${esc(x.name)}</strong>${x.billing ? '<div class="muted">Billing contact</div>' : ''}</td><td>${esc(x.role)}</td><td>${x.phone ? `<a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>` : ''}</td><td>${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}</td><td class="actions">${edit ? `<button type="button" class="icon-btn cv-ib" data-act="contactDel" ${at} data-cid="${esc(x.id)}" aria-label="Remove ${esc(x.name)}" title="Remove">${cvIcons().x}</button>` : ''}</td></tr>`).join('')}</table></div>` : ''}</section>`;
}
// save a client's properties (and, with extra, other details) and keep the loaded copy in step
async function saveProps(c, props, extra = {}) { const saved = await api('PUT', '/api/clients/' + c.id, { properties: props, ...extra }); Object.assign(c, saved); return saved; }
const contactsOf = (c, propId) => (propId ? (clientProps(c).find((p) => p.id === propId) || {}).contacts || [] : c.contacts || []);
async function saveContacts(c, propId, list) {
  if (!propId) { Object.assign(c, await api('PUT', '/api/clients/' + c.id, { contacts: list })); return; }
  await saveProps(c, clientProps(c).map((p) => (p.id === propId ? { ...p, contacts: list } : p)));
}
// Add contact popup; onAdd(contact) keeps it (on a saved client or property, or in the Edit client form until it's saved)
function contactModal(onAdd) {
  const sw = (n, l, on) => switchRow(n, l, on);
  const mb = modal('Add contact', `<form class="ctf"><h4>Details</h4><div class="ct-name"><label>Title<select name="title">${['No title', 'Mr.', 'Mrs.', 'Ms.', 'Miss', 'Dr.'].map((t, i) => `<option value="${i ? t : ''}">${t}</option>`).join('')}</select></label><label>First name<input name="firstName" required autocomplete="off"></label><label>Last name<input name="lastName" autocomplete="off"></label></div>
<label>Role<input name="role" placeholder="e.g. Property manager, tenant"></label><div class="chk"><label><input type="checkbox" name="billing"> Set as billing contact</label></div>
<h4>Communication</h4><label>Phone number<input name="phone" type="tel"></label><label>Email<input name="email" type="email"></label>
<h4>Communication settings</h4><div class="ct-notify"><strong>Quotes and invoices</strong>${sw('quoteFollowups', 'Outstanding quote follow-ups', false)}${sw('invoiceFollowups', 'Overdue invoice follow-ups', false)}
<strong>Jobs and visits</strong>${sw('visitReminders', 'Upcoming assessment or visit reminders', true)}${sw('jobFollowups', 'Job closure follow-ups', false)}</div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Add Contact</button></div></form>`);
  const f = $('form', mb); f.firstName.focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const on = (n) => $(`input.sw[name=${n}]`, f).checked; const v = (n) => f[n].value.trim();
    const x = { id: rid(), title: v('title'), firstName: v('firstName'), lastName: v('lastName'), name: [v('title'), v('firstName'), v('lastName')].filter(Boolean).join(' '), role: v('role'), billing: f.billing.checked, phone: v('phone'), email: v('email'),
      notify: { quoteFollowups: on('quoteFollowups'), invoiceFollowups: on('invoiceFollowups'), visitReminders: on('visitReminders'), jobFollowups: on('jobFollowups') } };
    await onAdd(x); closeModal();
  });
}
const withContact = (list, x) => [...list.map((o) => (x.billing ? { ...o, billing: false } : o)), x]; // one billing contact
A.contactAdd = (d) => { const c = byId(D.clients, d.client); contactModal(async (x) => { await saveContacts(c, d.prop, withContact(contactsOf(c, d.prop), x)); toast('Contact added'); refresh(); }); };
A.contactDel = async (d) => { const c = byId(D.clients, d.client); if (!confirm('Remove this contact?')) return; await saveContacts(c, d.prop, contactsOf(c, d.prop).filter((x) => x.id !== d.cid)); toast('Contact removed'); refresh(); };
const US_STATES = [['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['PR', 'Puerto Rico'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming']];
// phones: the property form as a page from the bottom. The state is a list in the United States (a saved value that isn't on it stays as a choice) and typed elsewhere
function propertyPhoneHtml(c, p, { isNew, wasBilling, mode, rate, countries }) {
  const txt = (name, label, val, extra = '') => mField(label, `<input name="${name}" value="${esc(val)}" placeholder=" " ${extra}>`);
  const pick = (label, inner, cls = '') => `<label class="mf mf-sel ${cls}"><span>${label}</span>${inner}</label>`;
  const s = String(p.state || '').trim(); const us = US_STATES.find(([k, n]) => [k.toLowerCase(), n.toLowerCase()].includes(s.toLowerCase()));
  const other = !isNew && p.country && !countries.includes(p.country) ? p.country : '';
  return `<form class="pf pfm" novalidate><div class="pfm-row"><span class="pfm-ic">${PI.pin}</span><div class="pfm-col">${txt('name', 'Property name', p.name)}${txt('street1', 'Property address', p.street1, 'required')}${txt('street2', 'Address line 2', p.street2)}${txt('city', 'City', p.city)}
${pick('State', `<select name="state"><option value="">Choose a state</option>${s && !us ? `<option selected>${esc(s)}</option>` : ''}${US_STATES.map(([k, n]) => `<option value="${k}" ${us && us[0] === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`, 'pfm-st-us')}
<div class="pfm-st-o" hidden>${txt('stateOther', 'State / province', s)}</div>${txt('zip', 'Zip code', p.zip, 'inputmode="numeric"')}
${pick('Country', `<select name="country">${countries.map((x) => `<option ${(p.country || 'United States') === x || (x === 'Other' && other) ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}</div></div>
<div class="pfm-row"><span class="pfm-ic">${svgIcon('<path d="M4 7h7M15 7h5M4 12h3M11 12h9M4 17h9M17 17h3"/>', 22)}</span><div class="pfm-col">${pick('Tax rate', `<select name="taxMode"><option value="default" ${mode === 'default' ? 'selected' : ''}>Company default (${rate}%)</option><option value="none" ${mode === 'none' ? 'selected' : ''}>No tax (0%)</option><option value="custom" ${mode === 'custom' ? 'selected' : ''}>Custom rate</option></select>`)}
<div class="pf-rate" ${mode === 'custom' ? '' : 'hidden'}>${mField('Tax rate for this property (%)', `<input name="taxRate" type="number" step="any" min="0" inputmode="decimal" value="${mode === 'custom' ? esc(p.taxRate) : ''}">`)}</div>
<label class="m-chk"><input type="checkbox" name="billing" ${wasBilling || (isNew && !String(c.address || '').trim()) ? 'checked' : ''} ${wasBilling ? 'disabled' : ''}> Billing address is the same as property address</label>
<details class="pf-contacts"><summary>Property contacts${(p.contacts || []).length ? ` (${p.contacts.length})` : ''}</summary><div class="pf-cbody"><span class="muted">For contacts with access limited to this property, e.g., tenants.${(p.contacts || []).length ? ' ' + p.contacts.map((x) => esc(x.name)).join(', ') : ''}</span><button type="button" class="btn alt sm" data-pf-contact>Add Contact</button></div></details>
${isNew ? '' : `<button type="button" class="pfm-del admin-only" data-act="propDelete" data-client="${c.id}" data-id="${esc(p.id)}">Delete property</button>`}</div></div>
<div class="pfm-foot"><button class="btn">Save Property</button></div></form>`;
}
// New property / Edit property. after(property): instead of redrawing the page (the quote, job and invoice editors keep their unsaved changes)
function propertyForm(c, p, after) {
  const isNew = !p; p = p || { id: '', name: '', street1: '', street2: '', city: '', state: '', zip: '', country: 'United States', contacts: [] };
  const wasBilling = !isNew && sameAddr(propAddr(p), c.address); const rate = Number(company.taxRate) || 0;
  const mode = p.taxRate == null || p.taxRate === '' ? 'default' : Number(p.taxRate) === 0 ? 'none' : 'custom';
  const countries = ['United States', 'Canada', 'Mexico', 'Other'];
  const phone = phoneMq.matches; const close = phone ? mPagesClose : closeModal;
  const mb = phone ? mPage(isNew ? 'New property' : 'Edit property', propertyPhoneHtml(c, p, { isNew, wasBilling, mode, rate, countries }), '', true) : modal(isNew ? 'New property' : 'Edit ' + propAddr(p), `<form class="pf"><label>Property name<input name="name" value="${esc(p.name)}" placeholder="Optional, e.g. Rental home"></label>
<div class="pf-addr"><label class="pf-w">Street 1<input name="street1" required value="${esc(p.street1)}"></label><label class="pf-w">Street 2<input name="street2" value="${esc(p.street2)}"></label>
<label>City<input name="city" value="${esc(p.city)}"></label><label>State<input name="state" value="${esc(p.state)}"></label><label>ZIP code<input name="zip" value="${esc(p.zip)}"></label>
<label>Country<select name="country">${countries.map((x) => `<option ${(p.country || 'United States') === x || (x === 'Other' && p.country && !countries.includes(p.country)) ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
<label>Tax rate<select name="taxMode"><option value="default" ${mode === 'default' ? 'selected' : ''}>Company default (${rate}%)</option><option value="none" ${mode === 'none' ? 'selected' : ''}>No tax (0%)</option><option value="custom" ${mode === 'custom' ? 'selected' : ''}>Custom rate</option></select></label>
<label class="pf-rate" ${mode === 'custom' ? '' : 'hidden'}>Tax rate for this property (%)<input name="taxRate" type="number" step="any" min="0" value="${mode === 'custom' ? esc(p.taxRate) : ''}"></label>
<div class="chk"><label><input type="checkbox" name="billing" ${wasBilling || (isNew && !String(c.address || '').trim()) ? 'checked' : ''} ${wasBilling ? 'disabled title="Make another property the billing address to change this"' : ''}> Billing address is the same as property address</label></div>
<details class="pf-contacts"><summary>Property contacts${(p.contacts || []).length ? ` (${p.contacts.length})` : ''}</summary><div class="pf-cbody"><span class="muted">For contacts with access limited to this property, e.g., tenants.${(p.contacts || []).length ? ' ' + p.contacts.map((x) => esc(x.name)).join(', ') : ''}</span><button type="button" class="btn alt sm" data-pf-contact>Add Contact</button></div></details>
<div class="foot">${isNew ? '' : `<button type="button" class="btn danger admin-only" style="margin-right:auto" data-act="propDelete" data-client="${c.id}" data-id="${esc(p.id)}">Delete</button>`}<button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
  const f = $('form', mb); if (!phone) f.street1.focus();
  if (phone) { const st = () => { const us = f.country.value === 'United States'; $('.pfm-st-us', f).hidden = !us; $('.pfm-st-o', f).hidden = us; $('.pfm-st-us select', f).name = us ? 'state' : ''; $('.pfm-st-o input', f).name = us ? '' : 'state'; }; f.country.addEventListener('change', st); st(); }
  f.taxMode.addEventListener('change', () => { $('.pf-rate', f).hidden = f.taxMode.value !== 'custom'; if (f.taxMode.value === 'custom') f.taxRate.focus(); });
  const save = async () => {
    const v = (n) => f[n].value.trim();
    const np = { ...p, id: p.id || rid(), name: v('name'), street1: v('street1'), street2: v('street2'), city: v('city'), state: v('state'), zip: v('zip'), country: v('country'), contacts: p.contacts || [],
      taxRate: f.taxMode.value === 'default' ? null : f.taxMode.value === 'none' ? 0 : Math.max(0, Number(f.taxRate.value) || 0) };
    const props = clientProps(c).slice(); const i = props.findIndex((x) => x.id === np.id); if (i >= 0) props[i] = np; else props.push(np);
    await saveProps(c, props, wasBilling || f.billing.checked ? { address: propAddr(np) } : {}); // the billing address follows its property
    return np;
  };
  f.addEventListener('submit', async (e) => { e.preventDefault(); if (!f.reportValidity()) return; const np = await save(); close(); toast(isNew ? 'Property added' : 'Property saved'); if (after) after(np); else refresh(); });
  $('[data-pf-contact]', f).addEventListener('click', async () => { if (!f.reportValidity()) return; const np = await save(); mPagesClose(); refresh(); A.contactAdd({ client: c.id, prop: np.id }); }); // saves the property first
}
A.propEdit = (d) => { const c = byId(D.clients, d.client); propertyForm(c, d.id ? clientProps(c).find((p) => p.id === d.id) : null); };
// a request taken down by the business (a call, a text, a visit)
A.propRequest = (d) => {
  const c = byId(D.clients, d.client); const props = clientProps(c); const p = props.find((x) => x.id === d.id);
  const mb = modal('New request', `<form><p class="muted" style="margin-top:0">For ${esc(c.name)}${p ? ` at ${esc(propAddr(p))}` : ''}</p><label>What do they need?<input name="title" required placeholder="e.g. Gutter repair"></label>
${!p && props.length > 1 ? `<label>Property<select name="propertyId">${props.map((x) => `<option value="${esc(x.id)}">${esc(propAddr(x))}</option>`).join('')}</select></label>` : ''}
<label>Details<textarea name="details" rows="4"></textarea></label><div class="row"><label>Preferred day<input type="date" name="preferredDate"></label><label>Preferred time<select name="preferredTime"><option value="any">Any time</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option></select></label></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save request</button></div></form>`);
  const f = $('form', mb); f.title.focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const body = Object.fromEntries(new FormData(f)); const pp = p || props.find((x) => x.id === body.propertyId) || props[0];
    if (pp) { body.propertyId = pp.id; body.address = propAddr(pp); }
    await api('POST', `/api/clients/${c.id}/requests`, body); closeModal(); toast('Request saved'); refresh();
  });
};
// a task for a client or one of their properties (on the calendar like other tasks)
A.propTask = (d) => {
  if (!canCal()) return toast('Only owners, admins and managers can add to the calendar', true);
  const c = byId(D.clients, d.client); const p = clientProps(c).find((x) => x.id === d.id); const team = D.staff.filter((s) => s.status !== 'deactivated');
  const mb = modal('New task', `<form><p class="muted" style="margin-top:0">For ${esc(c.name)}${p ? ` at ${esc(propAddr(p))}` : ''}</p><label>Title<input name="title" required></label>
<div class="row3"><label>Date<input type="date" name="date" required value="${ymd(new Date())}"></label><label>Start<input type="time" name="startTime" value="09:00"></label><label>End<input type="time" name="endTime" value="10:00"></label></div>
<div class="chk"><label><input type="checkbox" name="anytime"> Anytime${anytimeInfo()}</label><label><input type="checkbox" name="allDay"> All day${allDayInfo()}</label></div>
<div class="muted qlabel">Assigned team</div><div class="team-pick">${team.map((s) => `<label><input type="checkbox" name="staff" value="${s.id}">${avatarHtml(s, 24)}${esc(s.name)}</label>`).join('') || '<span class="muted">Add team members on Manage Team first</span>'}</div>
<label>Notes<textarea name="description" rows="3"></textarea></label><div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save task</button></div></form>`);
  const f = $('form', mb); f.title.focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const fd = new FormData(f); const day = !!fd.get('allDay'); const any = day || !!fd.get('anytime');
    await api('POST', '/api/tasks', { title: fd.get('title'), date: fd.get('date'), startTime: any ? '' : fd.get('startTime'), endTime: any ? '' : fd.get('endTime'), anytime: any, allDay: day, clientId: c.id, address: p ? propAddr(p) : '', propertyId: p ? p.id : '', description: fd.get('description'), staffIds: fd.getAll('staff') });
    closeModal(); toast('Task saved'); refresh();
  });
};
A.propDelete = async (d) => {
  const c = byId(D.clients, d.client); const props = clientProps(c); const p = props.find((x) => x.id === d.id);
  if (props.length < 2) return toast('A client needs at least one property. Edit this one instead.', true);
  if (!confirm(`Delete the property at ${propAddr(p)}? Quotes, jobs and invoices for it keep its address.`)) return;
  const rest = props.filter((x) => x.id !== p.id);
  await saveProps(c, rest, sameAddr(propAddr(p), c.address) ? { address: propAddr(rest[0]) } : {}); closeModal(); mPagesClose(); toast('Property deleted'); navigate('/clients/view?id=' + c.id);
};
// a property's page (/clients/property?client=&id=): its client, tax rate, work, schedule and contacts
let ppState = { key: '', types: [], status: 'all' };
PAGES['/clients/property'] = {
  title: 'Property',
  async render(main) {
    const c = byId(D.clients, qp('client')); const p = clientProps(c).find((x) => x.id === qp('id'));
    if (!p) { main.innerHTML = `<div class="card"><h1>Property not found</h1><p><a href="${c ? '/clients/view?id=' + c.id : '/clients'}" data-link>Back</a></p></div>`; return; }
    if (ppState.key !== c.id + p.id) ppState = { key: c.id + p.id, types: [], status: 'all' };
    const v = ppState; const edit = canDo('clients.edit'); const CI = cvIcons(); const active = (clientInfo()[c.id] || {}).active;
    const reqs = await api('GET', `/api/clients/${c.id}/requests`).catch(() => []);
    const work = workFilter(clientWork(c, reqs).filter((w) => w.pid === p.id), v); const sched = clientSched(c).filter((s) => s.pid === p.id);
    const sel = (k, opts) => `<select data-ppf="${k}" aria-label="${k}">${opts.map(([val, l]) => `<option value="${val}" ${v[k] === val ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const rate = p.taxRate == null || p.taxRate === '' ? `Company default (${Number(company.taxRate) || 0}%)` : Number(p.taxRate) === 0 ? 'No tax (0%)' : `${p.taxRate}%`;
    const at = `data-client="${c.id}" data-id="${esc(p.id)}"`;
    main.innerHTML = `<div class="pp"><a class="back pp-back" href="/clients/view?id=${c.id}" data-link>← Back to ${esc(c.name)}</a>
<div class="pp-head"><div class="pp-title">${PI.home}<h1>${esc(propAddr(p))}</h1>${p.name ? `<div class="muted">${esc(p.name)}</div>` : ''}</div>
<div class="pp-acts"><details class="menu cv-more">${MORE_SUM}<div class="menu-list"><div class="mi-h">Create new</div>${workMenuItems(c, p)}<button type="button" class="mi need-jobs-edit" data-act="propTask" ${at}${canCal() ? '' : ' hidden'}>${PI.task}Task</button>
${edit ? `<hr class="mi-sep"><button type="button" class="mi admin-only" data-act="propDelete" ${at}>${PI.trash}Delete property</button>` : ''}</div></details>
<a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(propAddr(p))}" target="_blank" rel="noopener">${PI.pin}Show on Map</a></div>
${edit ? `<button type="button" class="icon-btn cv-ib pp-edit" data-act="propEdit" ${at} title="Edit Property" aria-label="Edit Property">${CI.edit}</button>` : ''}</div>
<div class="pp-info"><a class="pp-client" href="/clients/view?id=${c.id}" data-link><strong>${esc(c.name)} <span class="cdot ${active ? 'active' : 'lead'}"></span></strong>${c.phone ? `<span>${esc(c.phone)}</span>` : ''}${c.email ? `<span class="pp-mail">${esc(c.email)}</span>` : ''}</a>
<div class="cv-f"><span>Tax rate</span><div>${esc(rate)}</div></div></div>
<section class="cv-card"><div class="cv-ch"><h2>Work overview</h2><details class="menu cv-create"><summary class="cv-plus" aria-label="Create" title="Create">${CI.plus}</summary><div class="menu-list">${workMenuItems(c, p)}</div></details></div>
<div class="cv-filters">${workChips(v, sel, 'ppType')}</div>${workTable(work, false)}</section>
<section class="cv-card cv-contacts"><div class="cv-cbar">${PI.cal}<span><strong>Property schedule</strong> – ${sched.length ? 'Visits and tasks at this property' : 'Scheduled items will appear here'}</span>
<details class="menu cv-create"><summary class="link-btn">Add</summary><div class="menu-list"><button type="button" class="mi need-jobs-edit" data-act="propTask" ${at}${canCal() ? '' : ' hidden'}>${PI.task}Task</button><button type="button" class="mi need-clients-edit" data-act="propRequest" ${at}>${PI.request}Request</button></div></details></div>
${sched.length ? `<div class="pp-sched">${schedTable(sched)}</div>` : ''}</section>
${equipCard(c, p)}${contactsCard(c, p, edit)}</div>`;
    $$('[data-ppf]', main).forEach((s) => s.addEventListener('change', (e) => { ppState[e.target.dataset.ppf] = e.target.value; PAGES['/clients/property'].render(main); }));
    $$('tr[data-href]', main).forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('a, button')) navigate(r.dataset.href); }));
  },
};
A.ppType = (d) => { const s = new Set(ppState.types); s.has(d.k) ? s.delete(d.k) : s.add(d.k); ppState.types = [...s]; PAGES['/clients/property'].render($('#main')); };
// the quote, job or invoice being edited is for this property: its address, and its tax rate when it has its own
function setProp(form, p) {
  const a = $('[name=address]', form); a.value = propAddr(p); const id = $('[name=propertyId]', form); if (id) id.value = p.id;
  a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true }));
  const t = $('[name=taxRate]', form);
  if (t && p.taxRate != null && p.taxRate !== '') {
    t.value = Number(p.taxRate) ? p.taxRate : ''; const row = t.closest('.tl');
    if (row && Number(p.taxRate)) { [$('.opt-edit', row), $('.opt-amt', row), $('.t-rm', row)].forEach((el) => { if (el) el.hidden = false; }); const add = $('.opt-add', row); if (add) add.hidden = true; }
    recalc(form);
  }
}
// Select a property: when the client has several, a new quote, job or invoice has to be for one of them
function propertyPick(form, c) {
  const cur = $('[name=propertyId]', form); const props = clientProps(c);
  const mb = modal('Select a property', `<p class="muted" style="margin-top:0">${esc(c.name)} has ${props.length} properties. Which one is this for?</p>
<div class="pp-pick">${props.map((p) => `<button type="button" class="pp-opt${cur && cur.value === p.id ? ' on' : ''}" data-id="${esc(p.id)}">${PI.home}<span><strong>${esc(p.name || p.street1)}</strong><span class="muted">${esc(propAddr(p))}${sameAddr(propAddr(p), c.address) ? ' · Billing address' : ''}</span></span></button>`).join('')}</div>
<div class="foot">${canDo('clients.edit') ? '<button type="button" class="btn alt" data-pp-new>+ New property</button>' : ''}<button type="button" class="btn alt" data-pp-other>Enter a different address</button></div>`);
  $$('.pp-opt', mb).forEach((b) => b.addEventListener('click', () => { closeModal(); setProp(form, props.find((p) => p.id === b.dataset.id)); }));
  const nw = $('[data-pp-new]', mb); if (nw) nw.addEventListener('click', () => propertyForm(c, null, (np) => setProp(form, np)));
  $('[data-pp-other]', mb).addEventListener('click', () => { const id = $('[name=propertyId]', form); if (id) id.value = ''; changePropertyAddr(); });
}
// on every quote, job and invoice form: a hidden propertyId beside the address; a property is asked for when the client has several
function propertyField(sel) {
  const form = sel.form; const addr = form && $('[name=address]', form); if (!addr || $('[name=propertyId]', form)) return;
  const pid = document.createElement('input'); pid.type = 'hidden'; pid.name = 'propertyId'; pid.value = (form._doc && form._doc.propertyId) || ''; addr.after(pid);
  let changed = !(form._doc && form._doc.id) && !/\/jobs\/edit$/.test(curPath()); // a new one; an existing one with no property keeps the client's address
  const many = () => clientProps(byId(D.clients, sel.value)).length > 1;
  const need = () => changed && many() && !pid.value && !addr.value.trim();
  addr.addEventListener('input', (e) => { if (e.isTrusted) pid.value = ''; }); // typed in: an address of its own, not a saved property
  sel.addEventListener('change', () => { if (sel._refreshing) return; pid.value = ''; changed = true; if (many()) setTimeout(() => propertyPick(form, byId(D.clients, sel.value)), 0); });
  form.addEventListener('submit', (e) => { if (!need()) return; e.preventDefault(); e.stopImmediatePropagation(); toast('Choose the property this is for', true); propertyPick(form, byId(D.clients, sel.value)); }, true);
  const c = byId(D.clients, sel.value); const pre = c && clientProps(c).find((p) => p.id === qp('property'));
  if (pre && !addr.value.trim()) setTimeout(() => setProp(form, pre), 0); // Create new from a property's page
  else if (need()) setTimeout(() => propertyPick(form, c), 0);
}
let cvState = { id: '', tab: 'info', types: [], status: 'all', prop: '', propQ: '', sType: 'all', sStatus: 'all', edit: '' };
PAGES['/clients/view'] = {
  title: 'Client',
  async render(main) {
    const c = byId(D.clients, qp('id'));
    if (!c) { main.innerHTML = '<div class="card"><h1>Client not found</h1><p><a href="/clients" data-link>Back to Clients</a></p></div>'; return; }
    if (cvState.id !== c.id) cvState = { id: c.id, tab: 'info', types: [], status: 'all', prop: '', propQ: '', sType: 'all', sStatus: 'all', edit: '' };
    const v = cvState; const CI = cvIcons(); const edit = canDo('clients.edit'); const today = ymd(new Date());
    const [reqs, notifs, plansV] = await Promise.all([api('GET', `/api/clients/${c.id}/requests`).catch(() => []), canDo('notifications') ? api('GET', '/api/notifications').catch(() => null) : null, planHas('servicePlans') && spOn() && canDo('servicePlans') ? api('GET', '/api/service-plans').catch(() => null) : null]);
    if (plansV) SP = plansV; const members = plansV ? plansV.memberships.filter((m) => m.clientId === c.id && m.status === 'active') : null;
    const msgs = notifs && notifs.filter((n) => n.clientId === c.id); window.__notifs = notifs || [];
    const invoices = D.invoices.filter((x) => x.clientId === c.id);
    const active = (clientInfo()[c.id] || {}).active;
    const props = clientProps(c);
    const propList = props.filter((p) => !v.propQ || [p.name, propAddr(p)].join(' ').toLowerCase().includes(v.propQ.toLowerCase()));
    const work = workFilter(clientWork(c, reqs), v).filter((w) => !v.prop || w.pid === v.prop);
    // billing: sent invoices and the payments against them (deposits too); balance = what's still owed on sent invoices
    const sent = invoices.filter((i) => i.status !== 'draft');
    const pays = paymentRows().filter((p) => p.clientId === c.id).map((p) => ({ ...p, net: round2(p.amount - (p.refunded || 0)) }));
    const balance = round2(sent.reduce((s, i) => s + invBalance(i), 0)); const lifetime = round2(pays.reduce((s, p) => s + p.net, 0));
    const bill = [...sent.map((i) => ({ date: i.issueDate, html: `<td><a href="/invoices/view?id=${i.id}" data-link class="cv-it">${QM.invoice}Invoice #${esc(i.number)}</a></td><td>—</td><td>${fmtDate(i.issueDate)}</td><td class="r">${money(i.total)}</td>` })),
      ...pays.map((p) => ({ date: p.date, html: `<td><a href="/payments/view?id=${encodeURIComponent(p.id)}" data-link class="cv-it">${QM.pay}${p.doc[0] === 'quote' ? 'Deposit' : 'Payment'}</a></td><td>${p.doc[0] === 'quote' ? 'Quote' : 'Invoice'} #${esc(p.doc[1].number)}</td><td>${fmtDate(p.date)}</td><td class="r">−${money(p.net)}</td>` }))]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const sched = clientSched(c).filter((s) => (v.sType === 'all' || s.kind === v.sType) && (v.sStatus === 'all' || (v.sStatus === 'done' ? s.done : !s.done && !s.off)));
    const contacts = c.contacts || []; const tags = clientTags(c); const last = msgs && msgs[0];
    const portal = c.portalToken && planHas('clientPortal') ? location.origin + '/client-portal?c=' + c.portalToken : '';
    if (phoneMq.matches && qp('full') !== '1') { main.innerHTML = mobileClientPage(c, { reqs, msgs, balance, portal, edit, props }); return; } // phones: Client, Work and Notes tabs (⋯ → Full profile for everything else)
    const sel = (k, opts) => `<select data-cvf="${k}" aria-label="${k}">${opts.map(([val, l]) => `<option value="${val}" ${v[k] === val ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const field = (l, val) => `<div class="cv-f"><span>${l}</span><div>${val || '<span class="muted">—</span>'}</div></div>`;
    const card = (title, body, act = '', cls = '') => `<section class="cv-card ${cls}"><div class="cv-ch"><h2>${title}</h2>${act}</div>${body}</section>`;
    const plus = (a, label, extra = '') => `<button type="button" class="cv-plus" data-act="${a}" aria-label="${label}" title="${label}"${extra}>${CI.plus}</button>`;
    const createMenu = (summary) => `<details class="menu cv-create">${summary}<div class="menu-list">${workMenuItems(c)}<button type="button" class="mi need-invoices" data-act="cvNewInvoice" data-id="${c.id}">${QM.invoice}Invoice</button></div></details>`;
    const info = `${card('Properties', `<div class="tablewrap"><table class="cv-t"><tr><th>Address</th><th>City</th><th>State</th><th>ZIP code</th><th></th></tr>
${propList.map((p) => `<tr class="crow" data-href="/clients/property?client=${c.id}&id=${encodeURIComponent(p.id)}"><td><strong>${esc([p.street1, p.street2].filter(Boolean).join(', '))}</strong>${p.name || sameAddr(propAddr(p), c.address) ? `<div class="muted">${esc([p.name, sameAddr(propAddr(p), c.address) ? 'Billing address' : ''].filter(Boolean).join(' · '))}</div>` : ''}</td><td>${esc(p.city)}</td><td>${esc(p.state)}</td><td>${esc(p.zip)}</td>
<td class="actions"><a class="icon-btn cv-ib" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(propAddr(p))}" target="_blank" rel="noopener" title="Show on map" aria-label="Show on map">${CI.pin}</a>${edit ? `<button type="button" class="icon-btn cv-ib" data-act="propEdit" data-client="${c.id}" data-id="${esc(p.id)}" title="Edit property" aria-label="Edit property">${CI.edit}</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="5" class="empty">${props.length ? 'No properties match your search' : 'No properties yet'}</td></tr>`}</table></div>`,
    `<div class="cv-acts">${props.length > 1 ? `<input type="search" class="cv-search" id="cvPropQ" placeholder="Search properties" value="${esc(v.propQ)}">` : ''}${edit ? plus('propEdit', 'New property', ` data-client="${c.id}"`) : ''}</div>`, 'cvs-properties')}
${equipCard(c, null)}${contactsCard(c, null, edit)}
${card('Work overview', `<div class="cv-filters">${props.length > 1 ? `<label class="pill">Property${sel('prop', [['', 'All'], ...props.map((p) => [p.id, esc(p.name || p.street1)])])}</label>` : ''}${workChips(v, sel)}</div>${workTable(work, props.length > 1)}`,
  canCreateWork() ? createMenu(`<summary class="cv-plus" aria-label="Create" title="Create">${CI.plus}</summary>`) : '', 'cvs-work')}
${planHas('invoices') ? card('Billing', `<div class="tablewrap"><table class="cv-t"><tr><th>Item</th><th>Applied to</th><th>Date</th><th class="r">Amount</th></tr>${bill.map((b) => `<tr>${b.html}</tr>`).join('') || '<tr><td colspan="4" class="empty">No invoices or payments yet</td></tr>'}
<tr class="cv-bal"><td colspan="3"><strong>Current balance</strong></td><td class="r"><strong>${money(balance)}</strong></td></tr></table></div>`, plus('cvNewInvoice', 'New invoice', ` data-id="${c.id}"`), 'need-invoices cvs-billing') : ''}
${card('Client schedule', `<div class="cv-filters"><label class="pill">Type${sel('sType', [['all', 'All'], ['job', 'Visits'], ['task', 'Tasks']])}</label><label class="pill">Status${sel('sStatus', [['all', 'All'], ['open', 'Not done'], ['done', 'Completed']])}</label></div>${schedTable(sched)}`,
  `<details class="menu cv-create need-jobs-edit"><summary class="cv-plus" aria-label="Schedule" title="Schedule">${CI.plus}</summary><div class="menu-list"><button type="button" class="mi" data-act="newJobFor" data-id="${c.id}">${QM.job}Job</button><button type="button" class="mi" data-act="propTask" data-client="${c.id}"${canCal() ? '' : ' hidden'}>${PI.task}Task</button></div></details>`, 'cvs-schedule')}`;
    const comms = card('Communication', msgs ? `<div class="tablewrap"><table class="cv-t"><tr><th>Sent</th><th>Message</th><th>Channel</th><th>Status</th></tr>${msgs.map((n) => `<tr class="crow" data-act="viewNotif" data-id="${n.id}"><td>${esc(fmtStamp(n.at))}</td><td><strong>${esc(n.direction === 'in' ? 'Texted: ' + n.body : n.subject || n.kind)}</strong><div class="muted">${esc(n.to || '')}</div></td><td>${n.channel === 'sms' ? 'Text' : 'Email'}</td><td>${badge(n.status)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No emails or texts yet</td></tr>'}</table></div>`
      : '<p class="muted" style="margin:0">Your access level doesn’t include the notifications log.</p>');
    main.innerHTML = `<div class="cv" data-hide="${cvHidden().join(' ')}"><div class="cv-main">
<div class="cv-top"><a class="back" href="/clients" data-link>← Clients</a>${c.archived ? '<span class="cstatus q-draft">Archived</span>' : `<span class="cstatus ${active ? 'active' : 'lead'}">${active ? 'Active' : 'Lead'}</span>`}
<div class="cv-tacts">${c.email ? `<a class="btn alt cv-sq" href="mailto:${esc(c.email)}" title="Email ${esc(c.name)}" aria-label="Email ${esc(c.name)}">${CI.mail}</a>` : ''}
<details class="menu cv-more"><summary class="btn alt cv-sq" title="More actions" aria-label="More actions"><span class="more-dots" aria-hidden="true">•••</span></summary><div class="menu-list">
${planHas('clientPortal') && (portal || (c.email && canDo('clients.edit'))) ? `${c.email ? `<button type="button" class="mi need-clients-edit" data-act="cvLoginEmail">${CI.mail}Send Login Email</button>` : ''}${portal ? `<a class="mi" href="${esc(portal)}" target="_blank" rel="noopener">${CI.user}Log in as Client</a>` : ''}<hr class="mi-sep">` : ''}
<button type="button" class="mi need-clients-edit" data-act="cvArchive">${CI.archive}${c.archived ? 'Unarchive' : 'Archive'}</button><button type="button" class="mi admin-only" data-act="cvMerge" ${D.clients.length > 1 ? '' : 'disabled'}>${CI.merge}Merge Client</button><button type="button" class="mi admin-only" data-act="delClient" data-id="${c.id}">${QM.trash}Delete Client</button>
${canDo('clients.edit') ? '<hr class="mi-sep">' : ''}<button type="button" class="mi" data-act="cvCustomize">${CI.gear}Customize view</button></div></details>
${canCreateWork() ? createMenu('<summary class="btn">+ Create</summary>') : ''}</div></div>
<div class="cv-name"><h1>${esc(c.name)}</h1>${edit ? `<a class="icon-btn cv-ib" href="/clients/edit?id=${c.id}" data-link title="Edit client" aria-label="Edit client">${CI.edit}</a>` : ''}</div>${c.company && c.company !== c.name ? `<div class="muted cv-co">${esc(c.company)}</div>` : ''}
<div class="cv-info"><div>${(c.phones && c.phones.length ? c.phones : [{ number: c.phone, type: 'Main' }]).map((p) => field(`${esc(p.type || 'Main')} phone`, p.number ? `<a href="tel:${esc(p.number)}">${esc(p.number)}</a>` : '')).join('')}${(c.emails && c.emails.length ? c.emails : [{ address: c.email, type: '' }]).map((m) => field(m.type ? `${esc(m.type)} email` : 'Email', m.address ? `<a href="mailto:${esc(m.address)}">${esc(m.address)}</a>${c.emails && c.emails.length > 1 && m.primary ? ' <span class="muted">· primary</span>' : ''}` : '')).join('')}${field('Text messages', c.smsConsent ? `Agreed ${esc(fmtDate(c.smsConsent.at.slice(0, 10)))}` : 'Not agreed')}${(() => { const L = langsOn() && c.lang && ((company.account && company.account.languages) || []).find((l) => l.code === c.lang); return L ? field('Preferred language', esc(L.native)) : ''; })()}</div>
<div>${field('Payment terms', esc((TERMS.find(([k]) => k === c.paymentTerms) || [, 'Company default (Due upon receipt)'])[1]))}${field('Lead source', esc(c.leadSource || ((c.tags || []).includes('Online booking') ? 'Online booking' : '')))}${c.company && c.company !== c.name ? field('Company', esc(c.company)) : ''}${c.role ? field('Role', esc(c.role)) : ''}${field('Client since', c.createdAt ? fmtDate(c.createdAt.slice(0, 10)) : '')}</div></div>
<div class="cv-tabs" role="tablist"><button type="button" role="tab" class="${v.tab === 'info' ? 'on' : ''}" aria-selected="${v.tab === 'info'}" data-act="cvTab" data-t="info">Client information</button><button type="button" role="tab" class="${v.tab === 'comms' ? 'on' : ''}" aria-selected="${v.tab === 'comms'}" data-act="cvTab" data-t="comms">Communication</button></div>
${v.tab === 'comms' ? comms : info}</div>
<aside class="cv-side">
${card('Overview', `<div class="cv-ov"><strong class="money">${money(lifetime)}</strong><span class="muted">Lifetime value</span></div><div class="cv-ov"><strong class="money">${money(balance)}</strong><span class="muted">Current balance</span></div>`, '', 'need-invoices cvs-overview')}
${members ? card('Service plan', members.map((m) => `<div class="cv-sp"><strong>${esc(m.name)}</strong> <span class="muted">${spPrice(m)}</span><div class="muted sm">Since ${fmtDate(m.start)} · next bill ${fmtDate(m.nextBill)}${m.nextVisit ? ` · next visit <a href="/jobs/edit?id=${esc(m.nextVisit.id)}" data-link>${fmtDate(m.nextVisit.date)}</a>` : ''}${m.discount ? ` · ${m.discount}% off other work` : ''}</div><button type="button" class="link-btn danger-text" data-act="spCancel" data-id="${m.id}">Cancel membership</button></div>`).join('') || '<p class="muted" style="margin:0">Not on a service plan</p>', plus('spJoin', 'Add to a service plan', ` data-client="${c.id}"`), 'cvs-plan') : ''}
${card('Tags', `${tags.length ? `<div class="cv-tags">${tags.map((t) => `<span class="tag">${esc(t)}${edit ? `<button type="button" data-act="cvTagDel" data-t="${esc(t)}" aria-label="Remove tag ${esc(t)}">×</button>` : ''}</span>`).join('')}</div>` : '<p class="muted" style="margin:0">This client has no tags</p>'}
${v.edit === 'tag' ? '<form class="cv-tagf"><input name="tag" placeholder="New tag" required autocomplete="off"><button class="btn sm">Add</button></form>' : ''}`, edit ? plus('cvEdit', 'Add a tag', ' data-k="tag"') : '', 'cvs-tags')}
<section class="cv-card cvs-last"><button type="button" class="cv-last" data-act="cvTab" data-t="comms"><div class="cv-ch"><h2>Last communication</h2>${CI.chev}</div>${last ? `<div class="muted">${esc(fmtStamp(last.at))}</div><div class="cv-clip">${esc(last.subject || last.kind)}</div>` : `<p class="muted" style="margin:0">${msgs ? 'No emails or texts yet' : 'See the Communication tab'}</p>`}</button></section>
${card('Notes', v.edit === 'notes' ? `<form class="cv-notef"><textarea name="notes" rows="6" placeholder="Leave an internal note for yourself or a team member">${esc(c.notes)}</textarea><div class="foot"><button type="button" class="btn alt sm" data-act="cvEdit" data-k="">Cancel</button><button class="btn sm">Save</button></div></form>`
      : c.notes ? `<div class="cv-note">${esc(c.notes)}</div>${edit ? '<button type="button" class="link-btn" data-act="cvEdit" data-k="notes">Edit note</button>' : ''}`
        : edit ? `<button type="button" class="cv-empty-note" data-act="cvEdit" data-k="notes">${CI.note}<span>Leave an internal note for yourself or a team member</span></button>` : '<p class="muted" style="margin:0">No notes</p>', '', 'cvs-notes')}
</aside></div>`;
    $$('[data-cvf]', main).forEach((s) => s.addEventListener('change', (e) => { cvState[e.target.dataset.cvf] = e.target.value; cvDraw(); }));
    const pq = $('#cvPropQ', main); let t;
    if (pq) pq.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => { cvState.propQ = pq.value; await cvDraw(); const q = $('#cvPropQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); });
    $$('tr[data-href]', main).forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('a, button')) navigate(r.dataset.href); }));
    const save = async (body, msg) => { await api('PUT', '/api/clients/' + c.id, body); cvState.edit = ''; toast(msg); refresh(); };
    const tf = $('.cv-tagf', main); if (tf) { tf.tag.focus(); tf.addEventListener('submit', (e) => { e.preventDefault(); save({ tags: [...new Set([...tags, ...tf.tag.value.split(',').map((x) => x.trim()).filter(Boolean)])] }, 'Tag added').catch((err) => toast(err.message, true)); }); }
    const nf = $('.cv-notef', main); if (nf) { nf.notes.focus(); nf.addEventListener('submit', (e) => { e.preventDefault(); save({ notes: nf.notes.value }, 'Note saved').catch((err) => toast(err.message, true)); }); }
  },
};
// redraw the profile with its current filters and tab (the data is already loaded)
const cvDraw = () => PAGES['/clients/view'].render($('#main'));
/* ===== phones: a client's profile: name, balance and Create, then the Client, Work and Notes tabs ===== */
const mcvStar = (outline) => `<svg class="mcv-star" width="22" height="22" viewBox="0 0 24 24" fill="${outline ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3 6.6 7 .8-5.200 4.800 1.400 7.100L12 17.700 5.800 21.300l1.400-7.100L2 9.400l7-.8z"/></svg>`;
const mcvRate = (p) => (p.taxRate == null || p.taxRate === '' ? Number(company.taxRate) || 0 : Number(p.taxRate));
const mcvProp = (c, p) => { const body = `<span class="mcv-pt"><span>${p.name ? `<strong>${esc(p.name)}</strong>` : ''}${esc(propAddr(p))}</span>${ARROW}</span><small>Tax rate</small>${mcvRate(p)}%`;
  return canDo('clients.edit') ? `<button type="button" class="mcv-prop" data-act="propEdit" data-client="${c.id}" data-id="${esc(p.id)}" aria-label="Edit property">${body}</button>` : `<a class="mcv-prop" href="/clients/property?client=${c.id}&id=${encodeURIComponent(p.id)}" data-link>${body}</a>`; };
function mobileClientPage(c, { reqs, msgs, balance, edit, props }) {
  const v = cvState; const tab = v.m || 'client'; const type = v.mType || '';
  const head = (title, right) => `<div class="mcv-sh"><h2>${title}</h2>${right || ''}</div>`;
  const toEdit = edit ? `<a href="/clients/edit?id=${c.id}" data-link aria-label="Edit client">${ARROW}</a>` : '';
  const kv = (l, val) => `<div class="mcv-kv"><small>${l}</small><div>${val || '—'}</div></div>`;
  const billingFirst = [...props].sort((a, b) => sameAddr(propAddr(b), c.address) - sameAddr(propAddr(a), c.address));
  const phones = (c.phones && c.phones.length ? c.phones : [{ number: c.phone, type: 'Phone' }]).filter((p) => p.number);
  const mails = (c.emails && c.emails.length ? c.emails : [{ address: c.email, type: 'Email' }]).filter((m) => m.address);
  const STAR = mcvStar();
  const client = `<section class="mcv-sec">${head(esc(c.name), edit ? `<button type="button" class="mcv-add" data-act="cvmClient" aria-label="Edit client">${ARROW}</button>` : '')}${c.company && c.company !== c.name ? kv('Company', esc(c.company)) : ''}${c.role ? kv('Role', esc(c.role)) : ''}${kv('Lead source', esc(c.leadSource || ((c.tags || []).includes('Online booking') ? 'Online booking' : '')))}${kv('Payment terms', esc((TERMS.find(([k]) => k === c.paymentTerms) || [, 'Company default (Due upon receipt)'])[1]))}</section>
<section class="mcv-sec">${head('Properties', edit ? `<button type="button" class="mcv-add" data-act="propEdit" data-client="${c.id}" aria-label="New property">${CHEV('M12 5v14M5 12h14')}</button>` : '')}${billingFirst[0] ? mcvProp(c, billingFirst[0]) : '<p class="muted mcv-none">No properties yet</p>'}${props.length > 1 ? `<button type="button" class="mcv-all" data-act="cvPropsAll" data-id="${c.id}">View All</button>` : ''}</section>
${equipCard(c, null, { phone: true })}
<section class="mcv-sec">${head('Billing address', toEdit)}<div>${c.address ? esc(c.address) : '<span class="muted">No billing address</span>'}</div></section>
<section class="mcv-sec">${head('Contact details', edit ? `<button type="button" class="mcv-add" data-act="cvmContact" aria-label="Edit contact details">${ARROW}</button>` : '')}${phones.map((p) => kv(esc(p.type || 'Phone'), `<a href="tel:${esc(p.number)}">${esc(p.number)}</a>`)).join('')}${mails.map((m) => kv(esc(m.type || 'Email'), `<a href="mailto:${esc(m.address)}">${esc(m.address)}</a>${mails.length > 1 && m.primary ? STAR : ''}`)).join('')}${(c.contacts || []).map((x) => kv(esc(x.role || 'Contact'), [esc(x.name), x.phone ? `<a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>` : '', x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''].filter(Boolean).join('<br>'))).join('')}${!phones.length && !mails.length && !(c.contacts || []).length ? '<p class="muted mcv-none">No contact details yet</p>' : ''}</section>
${msgs ? `<section class="mcv-sec">${head('Communication')}${msgs.slice(0, 10).map((n) => `<button type="button" class="mcv-msg" data-act="viewNotif" data-id="${n.id}"><span class="mcv-mt"><strong>${esc(n.to || c.name)}</strong><span>${esc(fmtDate(String(n.at).slice(0, 10)))}</span></span><span class="muted">${esc(n.direction === 'in' ? 'Texted: ' + n.body : n.subject || n.kind)}</span></button>`).join('') || '<p class="muted mcv-none">No emails or texts yet</p>'}</section>` : ''}`;
  const WORK = [['requests', 'Requests', '', PI.request], ['quotes', 'Quotes', 'need-quotes', PI.quote], ['jobs', 'Jobs', '', PI.job], ['invoices', 'Invoices', 'need-invoices', QM.invoice]];
  const icon = Object.fromEntries(WORK.map(([k, , , ic]) => [k, ic]));
  const rows = clientWork(c, reqs).filter((w) => !type || w.type === type).map((w) => { const body = `<span class="ml-ic">${icon[w.type]}</span><span class="ml-main"><strong>${esc(w.title || w.item)}</strong><span class="ml-meta">${[mDay(w.date), w.amount == null ? '' : mAmt(w.amount), w.addr ? esc(splitAddr(w.addr).street) : ''].filter(Boolean).join('<i>|</i>')}</span></span><span class="ml-st"><span>${esc(w.label)}</span><i class="cstatus ${w.cls}"></i></span>`;
    return w.href ? `<button type="button" class="ml-row" data-act="mlOpen" data-href="${esc(w.href)}">${body}</button>` : `<div class="ml-row">${body}</div>`; }).join('');
  const work = `<div class="ml-chips"><button type="button" class="ml-chip${type ? '' : ' on mcv-allchip'}" data-act="cvmType" data-k="" aria-pressed="${!type}">All</button>${WORK.map(([k, l, cls, ic]) => `<button type="button" class="ml-chip mcv-chip ${cls}${type === k ? ' on mcv-allchip' : ''}" data-act="cvmType" data-k="${k}" aria-pressed="${type === k}">${ic}${l}</button>`).join('')}</div>
<h2 class="ml-sub">Recently active</h2><div class="ml-rows">${rows || `<p class="muted ml-empty">No ${type || 'work'} for this client yet</p>`}</div>`;
  const notes = `<div class="mcv-notes">${c.notes ? `<div class="cv-note mcv-note">${esc(c.notes)}</div>` : `<p class="muted">${esc(c.name)} has no notes</p>`}${edit ? `<button type="button" class="btn alt mcv-noteb" data-act="cvmNote">${c.notes ? 'Edit Note' : 'Add Note'}</button>` : ''}</div>`;
  const tabs = [['client', 'Client'], ['work', 'Work'], ['notes', 'Notes']];
  return `<div class="mdoc mcv"><div class="mcv-top"><a href="/clients" data-link class="md-back" aria-label="Back to clients">${CHEV('M15 18l-6-6 6-6')}</a><span class="mcv-acts">${c.phone ? `<a href="tel:${esc(c.phone)}" aria-label="Call ${esc(c.name)}">${svgIcon(MCV_PHONE, 22)}</a>` : ''}<button type="button" data-act="cvmMore" aria-label="More actions"><span class="more-dots" aria-hidden="true">•••</span></button></span></div>
<h1 class="mcv-name">${esc(c.name)}${c.archived ? ' <span class="cstatus q-draft">Archived</span>' : ''}</h1>
<div class="mcv-bal need-invoices"><span>Client balance</span><span>${money(balance)}</span></div>
${canCreateWork() ? `<button type="button" class="btn mcv-create" data-act="cvmCreate" data-id="${c.id}">${CHEV('M12 5v14M5 12h14')}Create</button>` : ''}
<div class="md-tabs mcv-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-act="cvmTab" data-k="${k}">${l}</button>`).join('')}</div>
${tabs.map(([k]) => `<div class="md-pane" data-pane="${k}" ${tab === k ? '' : 'hidden'}>${{ client, work, notes }[k]}</div>`).join('')}</div>`;
}
const MCV_PHONE = '<path d="M22 16.900v3a2 2 0 0 1-2.200 2 19.800 19.800 0 0 1-8.600-3.100 19.500 19.500 0 0 1-6-6A19.800 19.800 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700c.1 1 .4 1.900.7 2.800a2 2 0 0 1-.5 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.4c.9.300 1.800.6 2.800.7a2 2 0 0 1 1.700 2z"/>';
A.mPageBack = (d, el) => { const o = el.closest('.mpage'); o.classList.remove('on'); setTimeout(() => o.remove(), 220); };
A.cvmTab = (d, el) => { cvState.m = d.k; A.mTab(d, el); };
A.cvmType = (d) => { cvState.mType = d.k; cvDraw(); };
A.cvPropsAll = (d) => { const c = byId(D.clients, d.id); mPage('Properties', `<div class="mcv-plist">${clientProps(c).map((p) => mcvProp(c, p)).join('')}</div>`, canDo('clients.edit') ? `<button type="button" class="ms-x" data-act="propEdit" data-client="${c.id}" aria-label="New property">${CHEV('M12 5v14M5 12h14')}</button>` : ''); };
A.cvmCreate = (d) => { const c = byId(D.clients, d.id); const f = mSheet('Create', `<div class="ms-list">${workMenuItems(c)}<button type="button" class="mi need-invoices" data-act="cvNewInvoice" data-id="${c.id}">${QM.invoice}Invoice</button></div>`); f.addEventListener('click', (e) => { if (e.target.closest('a, button[data-act]')) mClose(true); }); };
A.cvmMore = () => {
  const c = cvClient(); const portal = c.portalToken && planHas('clientPortal') ? location.origin + '/client-portal?c=' + c.portalToken : '';
  const f = mSheet('More', `<div class="ms-list">${c.email ? `<a href="mailto:${esc(c.email)}">Email client</a>` : ''}${planHas('clientPortal') && c.email ? '<button type="button" class="need-clients-edit" data-act="cvLoginEmail">Send login email</button>' : ''}${portal ? `<a href="${esc(portal)}" target="_blank" rel="noopener">Log in as client</a>` : ''}<a href="/clients/view?id=${c.id}&full=1" data-link>Full profile</a>
<button type="button" class="need-clients-edit" data-act="cvArchive">${c.archived ? 'Unarchive' : 'Archive'}</button><button type="button" class="admin-only" data-act="cvMerge" ${D.clients.length > 1 ? '' : 'disabled'}>Merge client</button><button type="button" class="admin-only danger-text" data-act="delClient" data-id="${c.id}">Delete client</button></div>`);
  f.addEventListener('click', (e) => { if (e.target.closest('a, button[data-act]')) mClose(true); });
};
// the Contact details arrow: phone numbers and emails. The first phone is the one texts and calls use; the starred email gets quotes, invoices and messages (the same data as Edit client)
A.cvmContact = () => {
  const c = cvClient(); const dom = location.hostname.split('.').slice(-2).join('.');
  const phones = (c.phones && c.phones.length ? c.phones : [{ number: c.phone || '', type: 'Main' }]).map((p) => ({ number: p.number, type: p.type }));
  const emails = (c.emails && c.emails.length ? c.emails : [{ address: c.email || '', type: 'Personal' }]).map((m) => ({ address: m.address, type: m.type, primary: !!m.primary }));
  if (emails.some((m) => m.primary)) emails.sort((a, b) => b.primary - a.primary); emails[0].primary = true;
  let sms = !!c.smsConsent; let open = false;
  const label = (i, kind, types, cur) => `<label class="mf mf-sel"><span>Label</span><select data-t="${kind}" data-i="${i}">${[...new Set([...types, ...(cur ? [cur] : [])])].map((t) => `<option ${cur === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const PT = ['Main', 'Mobile', 'Work', 'Home', 'Fax', 'Other']; const ET = ['Personal', 'Work', 'Other'];
  const num = (p, i) => `${mField('Phone number', `<input type="tel" data-n="${i}" value="${esc(p.number)}" placeholder=" " autocomplete="off">`)}${label(i, 'p', PT, p.type)}`;
  const adr = (m, i) => `${mField('Email address', `<input type="email" data-a="${i}" value="${esc(m.address)}" placeholder=" " autocomplete="off" autocapitalize="off">`)}${label(i, 'e', ET, m.type)}`;
  const addRow = (title, k) => `<div class="mcd-h"><h3>${title}</h3><button type="button" class="mcv-add" data-add="${k}" aria-label="Add ${title.toLowerCase()}">${CHEV('M12 5v14M5 12h14')}</button></div>`;
  const rm = (k, i) => `<button type="button" class="pfm-del" data-rm="${k}" data-i="${i}">Remove</button>`;
  const body = () => `<div class="mcd-h">${mcvStar()}<h3>Default phone number</h3></div>${num(phones[0], 0)}
<label class="sw-row mcd-sms"><span>Receives text messages</span><input type="checkbox" class="sw" name="smsConsent" ${sms ? 'checked' : ''}${c.smsStoppedAt ? ' disabled' : ''}><i></i></label>
<details class="mcd-consent"${open || c.smsStoppedAt ? ' open' : ''}><summary>Before turning this on</summary><p class="muted">${smsAgreed(c)}Only turn it on if the client said yes after you read them: “Can we sign you up for text messages from ${esc((company.account && company.account.productName) || 'Worklio Pro')}, the system we use, about your quotes, invoices and appointments with us? Message frequency varies, and msg &amp; data rates may apply. Reply HELP for help or STOP at any time to opt out. The text terms and privacy policy are at ${esc(dom)}/terms and ${esc(dom)}/privacy. Agreeing isn’t required to do business with us. Do you agree to receive texts?” Turning it on sends them a confirmation text.</p></details>
${phones.slice(1).map((p, i) => `<div class="mcd-h"><h3>Additional phone number</h3></div>${num(p, i + 1)}${rm('p', i + 1)}`).join('')}${addRow('Additional phone number', 'p')}
<div class="mcd-h mcd-gap">${mcvStar()}<h3>Default email address</h3></div>${adr(emails[0], 0)}
${emails.slice(1).map((m, i) => `<div class="mcd-h mcd-gap"><h3>Additional email address</h3></div>${adr(m, i + 1)}<button type="button" class="mcd-def" data-def="${i + 1}">${mcvStar(true)}Make default email address</button><p class="muted mcd-note">Making this default will send all automated client reminders to this email.</p>${rm('e', i + 1)}`).join('')}${addRow('Additional email address', 'e')}`;
  const page = mPage('Edit contact details', `<form class="pfm mcd" novalidate><div class="pfm-col mcd-body">${body()}</div><div class="pfm-foot"><button class="btn">Save</button></div></form>`, '', true);
  const f = $('form', page); const box = $('.mcd-body', f);
  const sync = () => { $$('[data-n]', f).forEach((x) => { phones[x.dataset.n].number = x.value; }); $$('[data-a]', f).forEach((x) => { emails[x.dataset.a].address = x.value; }); $$('[data-t]', f).forEach((x) => { (x.dataset.t === 'p' ? phones : emails)[x.dataset.i].type = x.value; }); sms = f.smsConsent.checked; open = $('.mcd-consent', f).open; };
  const draw = () => { box.innerHTML = body(); };
  f.addEventListener('click', (e) => {
    const t = e.target.closest('[data-add], [data-rm], [data-def]'); if (!t) return; sync();
    if (t.dataset.add === 'p') { phones.push({ number: '', type: 'Mobile' }); draw(); $(`[data-n="${phones.length - 1}"]`, f).focus(); return; }
    if (t.dataset.add === 'e') { emails.push({ address: '', type: 'Work', primary: false }); draw(); $(`[data-a="${emails.length - 1}"]`, f).focus(); return; }
    if (t.dataset.rm) (t.dataset.rm === 'p' ? phones : emails).splice(Number(t.dataset.i), 1);
    if (t.dataset.def) { const [m] = emails.splice(Number(t.dataset.def), 1); emails.forEach((x) => { x.primary = false; }); m.primary = true; emails.unshift(m); }
    draw();
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); sync(); const bad = $$('[data-a]', f).find((x) => x.value.trim() && !x.checkValidity()); if (bad) { toast('Check the email address', true); return bad.focus(); }
    const phoneList = phones.map((p) => ({ number: p.number.trim(), type: p.type })).filter((p) => p.number);
    const emailList = emails.map((m) => ({ ...m, address: m.address.trim() })).filter((m) => m.address); if (emailList.length && !emailList.some((m) => m.primary)) emailList[0].primary = true;
    const btn = $('.pfm-foot .btn', f); btn.disabled = true;
    try { await api('PUT', '/api/clients/' + c.id, { phones: phoneList, phone: phoneList[0] ? phoneList[0].number : '', emails: emailList, email: (emailList.find((m) => m.primary) || {}).address || '', smsConsent: sms }); mPagesClose(); toast('Contact details saved'); refresh(); } catch (x) { toast(x.message, true); btn.disabled = false; }
  });
};
// the name card's arrow: name, company, lead source and payment terms (saved the same way as Edit client)
A.cvmClient = () => {
  const c = cvClient(); const n = nameParts(c); const lead = c.leadSource || ((c.tags || []).includes('Online booking') ? 'Online booking' : '');
  const txt = (name, label, val) => mField(label, `<input name="${name}" value="${esc(val)}" placeholder=" " autocomplete="off">`);
  const row = (ic, inner) => `<div class="pfm-row"><span class="pfm-ic">${ic}</span><div class="pfm-col">${inner}</div></div>`;
  const leadField = `${mField('Lead source', `<input name="leadSource" list="mcvLeads" value="${esc(lead)}" placeholder=" " autocomplete="off">`)}<datalist id="mcvLeads">${LEAD_SOURCES.map((s) => `<option value="${s}">`).join('')}</datalist>`;
  const page = mPage('Edit client', `<form class="pfm" novalidate>${row(svgIcon('<rect x="5" y="3" width="15" height="18" rx="2"/><circle cx="12.500" cy="10" r="2.500"/><path d="M8.500 17a4 4 0 0 1 8 0M3 8h3M3 12h3M3 16h3"/>', 24), txt('firstName', 'First name', n.first) + txt('lastName', 'Last name', n.last))}
${row(svgIcon('<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M2 21h20M10 7h.01M14 7h.01M10 11h.01M14 11h.01M10 15h4v6h-4z"/>', 24), `${txt('company', 'Company name', c.company || '')}<label class="sw-row mcd-sms mec-com"><span>Commercial client: Use company name as client name</span><input type="checkbox" class="sw" name="commercial" ${n.commercial ? 'checked' : ''}><i></i></label>`)}
${row(svgIcon('<path d="M4 7h7M15 7h5M4 12h3M11 12h9M4 17h9M17 17h3"/>', 24), `<div class="mec-lead">${lead ? leadField : '<button type="button" class="mcd-def mec-add">Add Lead Source</button>'}</div>`)}
${row(QM.invoice, `<label class="mf mf-sel"><span>Payment terms</span><select name="paymentTerms"><option value="">Company default (Due upon receipt)</option>${TERMS.filter(([k]) => k !== 'custom').map(([k, l]) => `<option value="${k}" ${c.paymentTerms === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`)}
<div class="pfm-foot"><button class="btn">Save</button></div></form>`, '', true);
  const f = $('form', page);
  const add = $('.mec-add', f); if (add) add.addEventListener('click', () => { $('.mec-lead', f).innerHTML = leadField; f.leadSource.focus(); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = (k) => (f[k] ? f[k].value.trim() : '');
    const name = (f.commercial.checked && v('company')) || [v('firstName'), v('lastName')].filter(Boolean).join(' ') || v('company');
    if (!name) { toast('Enter the client’s first name or company name', true); return f.firstName.focus(); }
    if (f.commercial.checked && !v('company')) { toast('Enter the company name, or turn off Commercial client', true); return f.company.focus(); }
    const btn = $('.pfm-foot .btn', f); btn.disabled = true;
    try { await api('PUT', '/api/clients/' + c.id, { firstName: v('firstName'), lastName: v('lastName'), company: v('company'), commercial: f.commercial.checked, name, paymentTerms: f.paymentTerms.value, leadSource: f.leadSource ? v('leadSource') : (c.leadSource || '') }); mPagesClose(); toast('Client updated'); refresh(); } catch (x) { toast(x.message, true); btn.disabled = false; }
  });
};
A.cvmNote = () => {
  const c = cvClient(); const f = mSheet(c.notes ? 'Edit note' : 'Add note', `${mField('Internal note', `<textarea name="notes" rows="6" placeholder="Leave an internal note for yourself or a team member">${esc(c.notes)}</textarea>`)}${mSaveBtn()}`);
  f.notes.focus();
  f.addEventListener('submit', async (e) => { e.preventDefault(); try { await api('PUT', '/api/clients/' + c.id, { notes: f.notes.value }); mClose(); toast('Note saved'); refresh(); } catch (x) { toast(x.message, true); } });
};
const cvClient = () => byId(D.clients, cvState.id);
A.cvTab = (d) => { cvState.tab = d.t; cvDraw(); };
A.cvEdit = (d) => { cvState.edit = d.k; cvDraw(); };
A.cvType = (d) => { const s = new Set(cvState.types); s.has(d.k) ? s.delete(d.k) : s.add(d.k); cvState.types = [...s]; cvDraw(); };
A.cvTagDel = async (d) => { const c = cvClient(); await api('PUT', '/api/clients/' + c.id, { tags: clientTags(c).filter((t) => t !== d.t) }); toast('Tag removed'); refresh(); };
A.cvLoginEmail = async () => { const c = cvClient(); const r = await api('POST', `/api/clients/${c.id}/portal-email`, {}); toast(r.status === 'simulated' ? 'Login email logged (email isn’t set up yet)' : `Login email sent to ${c.email}`); refresh(); };
// archived clients leave the Clients list (Status: Archived shows them) and the client picker; their records stay
A.cvArchive = async () => { const c = cvClient(); await api('PUT', '/api/clients/' + c.id, { archived: !c.archived }); toast(c.archived ? 'Client unarchived' : 'Client archived'); refresh(); };
// merge another profile into this one (the Clients list's Merge does the same for ticked clients)
A.cvMerge = () => {
  const c = cvClient(); const dup = duplicateIds().ids; const same = (o) => dup.has(c.id) && dup.has(o.id) && (o.name.trim().toLowerCase() === c.name.trim().toLowerCase() || (o.email && o.email.toLowerCase() === String(c.email).toLowerCase()) || (o.phone && o.phone.replace(/\D/g, '').slice(-10) === String(c.phone || '').replace(/\D/g, '').slice(-10)));
  const others = D.clients.filter((o) => o.id !== c.id).sort((a, b) => same(b) - same(a) || a.name.localeCompare(b.name));
  const mb = modal('Merge client', `<form><p>Choose the profile to merge into <strong>${esc(c.name)}</strong>. It’s deleted once its details are moved over.</p>
<label>Client to merge<select name="other" required><option value="">Select a client…</option>${others.map((o) => `<option value="${o.id}">${esc(o.name)}${o.email || o.phone ? ' · ' + esc(o.email || o.phone) : ''}${same(o) ? ' (possible duplicate)' : ''}</option>`).join('')}</select></label>
<p class="muted">All their quotes, jobs, invoices and messages move to ${esc(c.name)}. Empty details here (email, phone, address, company) are filled in from theirs, tags are combined, and notes are added together.</p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Merge clients</button></div></form>`);
  $('form', mb).addEventListener('submit', async (e) => {
    e.preventDefault(); await api('POST', '/api/clients/merge', { keepId: c.id, mergeIds: [e.target.other.value] }); closeModal(); toast('Clients merged'); refresh();
  });
};
// Customize view: which cards the profile shows, remembered in this browser
const CV_SECTIONS = [['properties', 'Properties'], ['equipment', 'Equipment'], ['contacts', 'Contacts'], ['work', 'Work overview'], ['billing', 'Billing'], ['schedule', 'Client schedule'], ['overview', 'Overview'], ['tags', 'Tags'], ['last', 'Last communication'], ['notes', 'Notes']];
const cvHidden = () => { try { return JSON.parse(localStorage.getItem('clientViewHidden')) || []; } catch (e) { return []; } };
A.cvCustomize = () => {
  const hidden = cvHidden();
  const mb = modal('Customize view', `<form><p class="muted" style="margin-top:0">Choose the cards to show on client profiles. This is saved in this browser.</p>
<div class="cv-cust">${CV_SECTIONS.map(([k, l]) => `<label><input type="checkbox" name="${k}" ${hidden.includes(k) ? '' : 'checked'}> ${l}</label>`).join('')}</div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
  $('form', mb).addEventListener('submit', (e) => {
    e.preventDefault(); const off = CV_SECTIONS.map(([k]) => k).filter((k) => !e.target[k].checked);
    try { localStorage.setItem('clientViewHidden', JSON.stringify(off)); } catch (err) { /* private mode: applies until the page reloads */ }
    closeModal(); const root = $('.cv'); if (root) root.dataset.hide = off.join(' ');
  });
};
A.cvNewInvoice = (d) => navigate('/invoices/new?client=' + d.id);
A.newClient = () => navigate('/clients/new');
// from a quote, invoice or job page: open the client's profile, or edit them, in the page. In an editor, Edit client shows the
// client page in the editor's place (the unsaved quote, invoice or job comes back afterwards) and the profile opens in a new tab.
const inEditor = () => !!$('main form select[name=clientId]');
A.editClient = (d) => (inEditor() ? clientOverEditor(byId(D.clients, d.id || clientMenuId()), clientSavedInEditor) : navigate('/clients/edit?id=' + d.id));
A.viewClient = (d) => { const id = d.id || clientMenuId(); if (inEditor()) window.open('/clients/view?id=' + id, '_blank', 'noopener'); else navigate('/clients/view?id=' + id); };
// the client chosen in a quote, invoice or job being edited
const clientMenuId = () => { const s = $('main form select[name=clientId]'); if (!s || !s.value) throw new Error('Choose a client first'); return s.value; };
// the ••• on the client card of every quote, invoice and job (page and editor): view the client, or edit their details.
// Without a client it acts on the one chosen in the editor, which also offers Change property and Change client (it shows once a client is chosen).
const clientMenu = (c) => `<details class="menu client-menu noprint"><summary class="icon-btn" title="Client options" aria-label="Client options"><span class="more-dots" aria-hidden="true">•••</span></summary><div class="menu-list">
<button type="button" class="mi" data-act="viewClient"${c ? ` data-id="${c.id}"` : ''}>${QM.eye}View client profile</button><button type="button" class="mi need-clients-edit" data-act="editClient"${c ? ` data-id="${c.id}"` : ''}>${QM.sign}Edit client details</button>
${c ? '' : `<button type="button" class="mi" data-act="changeProperty">${QI('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>')}Change property</button><button type="button" class="mi danger-text" data-act="changeClient">${QM.declined}Change client</button>`}</div></details>`;
// the property (service) address of the quote, invoice or job being edited: its own address field, else the client's address
const propInput = () => $('main form [name=address]');
// the client card's Change property: one of the client's properties, or any address for this one only
A.changeProperty = () => { const c = byId(D.clients, clientMenuId()); const f = propInput() && propInput().form; if (f && clientProps(c).length) propertyPick(f, c); else changePropertyAddr(); };
function changePropertyAddr() {
  const c = byId(D.clients, clientMenuId()); const inp = propInput(); if (!inp) return;
  const mb = modal('Change property', `<form><label>Property address<input name="address" value="${esc(inp.value || c.address || '')}" placeholder="Street, city, state, ZIP" autocomplete="off"></label>
<div class="cmap" hidden><iframe title="Map of the property address" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
<p class="muted" style="font-size:13px">For this ${inp.form._kind || 'job'} only. ${c.address ? `The client’s address is ${esc(c.address)}.` : 'The client has no address on file.'}</p>
<div class="foot">${c.address ? '<button type="button" class="btn alt" data-use-client>Use client’s address</button>' : ''}<button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
  clientMap(mb); const f = $('form', mb);
  // quotes and invoices: blank follows the client's address
  const set = (v) => { inp.value = inp.type === 'hidden' && v === c.address ? '' : v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); closeModal(); };
  f.addEventListener('submit', (e) => { e.preventDefault(); set(f.address.value.trim()); });
  const same = $('[data-use-client]', mb); if (same) same.addEventListener('click', () => set(c.address));
}
A.changeClient = () => { const s = $('main form select[name=clientId]'); if (s && s._changeClient) s._changeClient(); };
// the client picker on quotes, invoices and jobs: a searchable list (name, address, email and phone, Active / Lead) with
// "Create new client" at the bottom. It drives the form's own <select name=clientId>, which stays hidden, so saving and the
// forms' change listeners work as before. Added to every such select as it appears (pages, editors and phone sheets).
// On a quote, invoice or job editor's client card, a chosen client shows as their name (the ••• menu's Change client brings the list back).
function clientPick(sel) {
  sel.dataset.cpick = '1'; sel.classList.add('cpick-native'); sel.tabIndex = -1;
  const box = document.createElement('div'); box.className = 'cpick';
  box.innerHTML = `<input class="cpick-in" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-label="Client" placeholder="Select a client" autocomplete="off">
<div class="cpick-pop" hidden><div class="cpick-list" role="listbox"></div>${canDo('clients.edit') ? `<button type="button" class="cpick-new"><span aria-hidden="true">+</span> Create new client</button>` : ''}</div><div class="cpick-err" hidden>Choose a client</div>`;
  sel.after(box);
  const card = sel.closest('.qclient-pick'); let changing = false; let chosen = null;
  if (card) { chosen = document.createElement('div'); chosen.className = 'cpick-chosen'; chosen.innerHTML = '<strong></strong><span class="cdot"></span>'; box.before(chosen); }
  const input = $('.cpick-in', box); const pop = $('.cpick-pop', box); const list = $('.cpick-list', box); const err = $('.cpick-err', box);
  let hits = []; let at = -1;
  const label = () => {
    input.value = sel.value ? clientName(sel.value) : ''; if (!card) return;
    const c = byId(D.clients, sel.value); card.classList.toggle('picked', !!c && !changing); if (!c) return;
    const active = (clientInfo()[c.id] || {}).active; $('strong', chosen).textContent = c.name;
    const dot = $('.cdot', chosen); dot.className = 'cdot ' + (active ? 'active' : 'lead'); dot.title = active ? 'Active client' : 'Lead';
  };
  const draw = () => {
    const q = input.value.trim().toLowerCase(); const cur = byId(D.clients, sel.value); const info = clientInfo();
    hits = D.clients.filter((c) => (!c.archived || c.id === sel.value) && (!q || (cur && q === cur.name.toLowerCase()) || [c.name, c.company, c.email, c.phone, c.address].some((v) => String(v || '').toLowerCase().includes(q))))
      .sort((a, b) => a.name.localeCompare(b.name));
    at = Math.max(0, hits.findIndex((c) => c.id === sel.value));
    list.innerHTML = hits.length ? hits.map((c, i) => { const contact = [c.email, c.phone].filter(Boolean).map(esc).join(' · '); const active = info[c.id] && info[c.id].active;
      return `<div class="cpick-opt${i === at ? ' on' : ''}" role="option" id="cpo-${c.id}" data-id="${c.id}" aria-selected="${c.id === sel.value}"><div class="cpick-txt"><strong>${esc(c.name)}</strong>${c.address || c.company ? `<span>${esc(c.address || c.company)}</span>` : ''}${contact ? `<span>${contact}</span>` : ''}</div><span class="cstatus ${active ? 'active' : 'lead'}">${active ? 'Active' : 'Lead'}</span></div>`; }).join('')
      : `<div class="cpick-none">${D.clients.length ? 'No clients match' : 'No clients yet'}</div>`;
  };
  const mark = () => { $$('.cpick-opt', list).forEach((o, i) => o.classList.toggle('on', i === at)); const o = $$('.cpick-opt', list)[at]; if (o) { o.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', o.id); } };
  // phones: the full-screen Add client chooser instead of the drop-down
  const phoneOpen = () => { input.blur(); clientSheet({ current: sel.value, onPick: (c) => choose(c.id), onNew: (typed) => { const w = typed.split(/\s+/).filter(Boolean); clientOverEditor(w.length ? { firstName: w[0], lastName: w.slice(1).join(' ') } : {}, (c) => { clientSavedInEditor(c); choose(c.id); }); } }); };
  const open = () => { if (phoneMq.matches) return phoneOpen(); if (!pop.hidden) return; draw(); pop.hidden = false; input.setAttribute('aria-expanded', 'true'); input.select(); mark(); };
  const close = () => { changing = false; pop.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); label(); };
  const choose = (id) => {
    if (!$(`option[value="${id}"]`, sel)) sel.insertAdjacentHTML('beforeend', `<option value="${id}">${esc(clientName(id))}</option>`); // a client just created
    sel.value = id; err.hidden = true; box.classList.remove('bad'); close(); sel.dispatchEvent(new Event('change', { bubbles: true }));
  };
  input.addEventListener('focus', open); input.addEventListener('click', open);
  input.addEventListener('input', () => { if (pop.hidden) open(); draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (pop.hidden) return open(); at = Math.max(0, Math.min(hits.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!pop.hidden && hits[at]) choose(hits[at].id); }
    else if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); close(); }
    else if (e.key === 'Tab') close();
  });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the box while choosing
  list.addEventListener('click', (e) => { const o = e.target.closest('.cpick-opt'); if (o) choose(o.dataset.id); });
  const add = $('.cpick-new', box);
  if (add) { add.addEventListener('mousedown', (e) => e.preventDefault()); add.addEventListener('click', () => { const typed = input.value.trim(); close(); clientOverEditor(hits.length || !typed ? {} : { firstName: typed.split(' ')[0], lastName: typed.split(' ').slice(1).join(' ') }, (c) => { clientSavedInEditor(c); choose(c.id); }); }); }
  document.addEventListener('mousedown', (e) => { if (!pop.hidden && !box.contains(e.target)) close(); });
  sel.addEventListener('change', () => { if (pop.hidden) label(); });
  sel.addEventListener('invalid', (e) => { e.preventDefault(); err.hidden = false; box.classList.add('bad'); input.focus(); }); // the hidden select can't show the browser's own message
  sel._changeClient = () => { const m = card && $('details', card); if (m) m.open = false; changing = true; label(); input.focus(); };
  label(); propertyField(sel);
}
new MutationObserver(() => $$('select[name=clientId]:not([data-cpick])').forEach(clientPick)).observe(document.body, { childList: true, subtree: true });
A.delClient = async (d) => { if (!confirm('Delete this client? Their quotes, jobs and invoices stay in the system.')) return; await api('DELETE', '/api/clients/' + d.id); closeModal(); toast('Client deleted'); curPath().startsWith('/clients/') ? navigate('/clients') : refresh(); };

/* ===== quotes + invoices ===== */
// recorded deposit payment on a quote: edit amount/date, or mark it for removal (applied when the quote is saved)
// how a payment was made (the server accepts the same list); stripe / demo / manual are set by the app, not chosen
const PAY_METHODS = [['cash', 'Cash'], ['check', 'Check'], ['card', 'Credit/debit card'], ['bank', 'Bank payment'], ['zelle', 'Zelle'], ['cashapp', 'Cash App'], ['paypal', 'PayPal'], ['venmo', 'Venmo'], ['other', 'Other']];
const payLabel = (m) => (PAY_METHODS.find(([k]) => k === m) || [, { stripe: 'Online card (Stripe)', demo: 'Demo checkout', manual: 'Other' }[m] || m || 'Other'])[1];
const methodOptions = (sel) => PAY_METHODS.map(([k, l]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${l}</option>`).join('');
// tip: on invoices, a Tip field for money the client added on top (starts from the tip they reported with a Zelle/Venmo… payment); not part of the invoice
function payDialog({ title, amount, max, method, note, save, tip }) {
  const mb = modal(title, `<form class="pay-form">${note ? `<p class="notice">${esc(note)}</p>` : ''}
<div class="row"><label class="fl"><span>Amount received</span><div class="affix"><i>$</i><input name="amount" type="number" step="0.01" min="0.01" ${max ? `max="${round2(max)}"` : ''} required value="${round2(amount || 0).toFixed(2)}"></div></label>
<label class="fl"><span>Payment method</span><select name="method" required><option value="" disabled ${method ? '' : 'selected'}>Choose…</option>${methodOptions(method)}</select></label></div>
<div class="row"><label class="fl"><span>Date received</span><input name="date" type="date" required max="${ymd(new Date())}" value="${ymd(new Date())}"></label>
<label class="fl"><span>Reference (optional)</span><input name="reference" maxlength="120" placeholder="Check #, transaction ID or note"></label></div>
${tip !== undefined ? `<div class="row"><label class="fl"><span>Tip (optional)</span><div class="affix"><i>$</i><input name="tip" type="number" step="0.01" min="0" placeholder="0.00" value="${tip > 0 ? round2(tip).toFixed(2) : ''}"></div></label>
<p class="muted" style="align-self:end">Extra the client added on top. It isn’t part of the invoice.</p></div>` : ''}
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Record payment</button></div></form>`);
  $('form', mb).addEventListener('submit', async (e) => {
    e.preventDefault(); const body = Object.fromEntries(new FormData(e.target)); const btn = $('.foot .btn:not(.alt)', mb);
    if (!body.method) return toast('Choose how the payment was made', true);
    btn.disabled = true; try { await save(body); closeModal(); } catch (err) { toast(err.message, true); btn.disabled = false; }
  });
  $('[name=amount]', mb).select();
}
/* ===== invoice editor (layout modeled on Jobber's invoice page) ===== */
const TERMS = [['0', 'Due upon receipt'], ['7', 'Net 7'], ['14', 'Net 14'], ['15', 'Net 15'], ['30', 'Net 30'], ['45', 'Net 45'], ['60', 'Net 60'], ['custom', 'Custom date']];
// deposit paid on the quote behind the linked job, credited on that job's first invoice (mirrors invoiceCredits on the server)
function invDepositCredit(inv, jobId, total) {
  const job = byId(D.jobs, jobId); const q = job && job.quoteId && byId(D.quotes, job.quoteId);
  if (!q || !q.depositPaidAt) return null;
  const earlier = D.invoices.filter((i) => i.jobId === jobId && i.id !== inv.id && (!inv.id || (i.createdAt || '') < (inv.createdAt || '') || ((i.createdAt || '') === (inv.createdAt || '') && String(i.number) < String(inv.number))));
  if (earlier.length && !(inv.stageIds || []).length) return null; // a payment schedule: what the earlier stages didn't use carries over
  let pot = round2(Number(q.depositPaidAmount ?? q.depositFee) || 0); for (const i of earlier) pot = Math.max(0, round2(pot - (i.depositCreditRemoved ? Math.min(i.total || 0, pot) : i.depositApplied || 0))); if (earlier.length && !(pot > 0)) return null;
  return { amount: Math.min(total, pot), date: q.depositPaidAt, quote: q.number, quoteId: q.id };
}
function invoiceForm(main, doc, preset) {
  const d = doc || {}; const p = preset || {}; const items = d.items && d.items.length ? d.items : [{}];
  const issue = d.issueDate || ymd(new Date());
  const due = d.dueDate || issue; // new invoices default to "Due upon receipt"
  const days = Math.round((parseD(due) - parseD(issue)) / 864e5);
  const terms = d.paymentTerms || (TERMS.some(([k]) => k === String(days)) ? String(days) : 'custom');
  const st = d.id ? d.displayStatus : 'draft';
  const on = (k) => d[k] !== 'off';
  main.innerHTML = `<form class="qform iform sform"><div class="qpage"><div class="qmain">
<div class="qtop"><div class="qtop-l"><a href="/invoices" data-link class="back">← Invoices</a>${iBadge(st)}${d.zelleSentAt && d.status !== 'paid' ? `<span class="badge zelle">${sentName(d)} sent</span>` : ''}</div></div>
<input name="subject" class="qtitle" value="${esc(d.subject || '')}" placeholder="Invoice subject (e.g. Camera System Install)" aria-label="Invoice subject">
<div class="qhead"><div class="qclient"><div class="qclient-pick"><select name="clientId" required aria-label="Client">${clientOptions(d.clientId || p.clientId)}</select>${clientMenu()}</div><div class="iclient"></div><input type="hidden" name="address" value="${esc(d.address || '')}"></div>
<dl class="qmeta"><dt>Invoice #</dt><dd><input name="number" class="num-in" maxlength="30" value="${esc(d.number || '')}" placeholder="Automatic" aria-label="Invoice number" title="Leave blank for the next automatic number"></dd>
<dt>Invoice for</dt><dd><select name="jobId" aria-label="Linked job or site visit">${invForOpts(d.id ? invForSel(d) : p.visitId ? 'v:' + p.visitId : p.jobId || '')}</select></dd>
<dt>Issued</dt><dd><input type="date" name="issueDate" value="${esc(issue)}" aria-label="Issue date"></dd>
<dt>Payment terms</dt><dd><select name="paymentTerms" aria-label="Payment terms" ${d.payPlan ? 'disabled title="Set by the payment schedule"' : ''}>${TERMS.map(([k, l]) => `<option value="${k}" ${terms === k ? 'selected' : ''}>${l}</option>`).join('')}</select></dd>
<dt>Due date</dt><dd><input type="date" name="dueDate" value="${esc(due)}" aria-label="Due date" ${d.payPlan ? 'disabled title="Set by the payment schedule"' : ''}></dd>${sentMeta(d)}</dl></div>
${itemsCard(items, `<input type="hidden" name="depositCreditRemoved" value="${d.depositCreditRemoved ? 'yes' : ''}"><input type="hidden" name="referralCreditRemoved" value=""><div class="icredit"></div>`, d)}
<div class="qcard"><h2>Client message</h2><div class="ai-box"><textarea name="notes" rows="3" placeholder="A message to your client, shown on the invoice">${esc(d.id || d.notes ? d.notes || '' : invForNotes(p.visitId ? 'v:' + p.visitId : p.jobId))}</textarea>${aiTextBar('invoice', 'notes')}</div></div>
${discCard('invoice', d.id || 'disclaimer' in d ? d.disclaimer || '' : company.invoiceDisclaimer ?? '')}
</div>
<aside class="qside"><div class="qcard pay-c"><h3>Client payments</h3><p class="muted">How the client can pay this invoice.</p>
${planHas('onlinePayments') ? switchRow('allowCard', 'Card payments', on('allowCard') && cardReady(), cardReady() ? '' : cardHint(), !cardReady()) : ''}${achSw('invoice', d)}
${planHas('zelle') ? switchRow('allowZelle', 'Zelle', on('allowZelle') && !!company.zelleRecipient, company.zelleRecipient ? '' : zelleHint(), !company.zelleRecipient) : ''}${payAppRows(d)}${partSw(d)}${tipSw(d)}${lateSw(d)}</div>
<div class="qcard view-c"><h3>Client view</h3><p class="muted">What the client sees on their invoice.</p>
${switchRow('showQty', 'Quantities', on('showQty'))}${switchRow('showUnit', 'Unit prices', on('showUnit'))}${switchRow('showLineTotals', 'Line item totals', on('showLineTotals'))}
${switchRow('showAccountBalance', 'Account balance', on('showAccountBalance'))}${switchRow('showLateStamp', 'Late stamp (if overdue)', on('showLateStamp'))}</div>
<div class="qcard"><h3>Notes</h3><textarea name="internalNotes" rows="6" placeholder="Leave an internal note for yourself or a team member. Clients never see this.">${esc(d.internalNotes || '')}</textarea></div></aside></div>
<div class="qsave noprint"><a class="btn alt" href="/invoices${d.id ? '/view?id=' + d.id : ''}" data-link>Cancel</a><button class="btn">Save</button></div></form>`;
  const form = $('form', main);
  const clientBox = () => {
    const c = byId(D.clients, $('[name=clientId]', form).value); const jv = $('[name=jobId]', form).value; const job = byId(D.jobs, jv) || (jv.startsWith('v:') ? byId(D.tasks || [], jv.slice(2)) : null); // a site visit: its address
    $('.iclient', form).innerHTML = !c ? '<div class="muted">Choose a client</div>' : `<div class="muted qlabel">Billing address</div><div class="qaddr">${esc(c.address) || '<span class="muted">No address on file</span>'}</div>
<div class="muted qlabel" style="margin-top:10px">Property address</div><div class="qaddr">${propNameHtml(c, { propertyId: formProp(form).propertyId || (job && job.propertyId), address: form.address.value || (job && job.address) })}${invProperty(form.address.value, job, c) ? esc(invProperty(form.address.value, job, c)) : '(Same as billing address)'}</div>
${c.phone ? `<a class="qphone" href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : ''}${c.email ? `<a class="qphone" href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}`;
  };
  // deposit credit, invoice balance and the client's account balance, refreshed with the totals
  form._afterRecalc = (total) => {
    const found = invDepositCredit(d, $('[name=jobId]', form).value, total); const removed = $('[name=depositCreditRemoved]', form).value === 'yes';
    const credit = removed ? null : found; const pays = d.payments || []; const paid = pays.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const refOff = $('[name=referralCreditRemoved]', form).value === 'yes'; const refs = refAmounts(d.referralCredits || [], total, credit ? credit.amount : 0);
    const refTotal = refOff ? 0 : round2(refs.reduce((s, r) => s + r.amount, 0)); const refEdit = d.status !== 'paid' && !pays.length;
    const balance = Math.max(0, round2(total - (credit ? credit.amount : 0) - refTotal - paid));
    const others = D.invoices.filter((i) => i.clientId === $('[name=clientId]', form).value && i.id !== d.id && i.status !== 'paid' && i.status !== 'draft').reduce((s, i) => s + invBalance(i), 0);
    $('.icredit', form).innerHTML = `${credit ? `<div class="crow-line dep-credit"><span>Deposit collected <span class="muted">· quote ${esc(credit.quote)}, ${fmtDate(credit.date)}</span></span><span>−${money(credit.amount)}</span></div>`
      : found ? `<div class="crow-line dep-credit off"><span class="muted">Deposit of ${money(found.amount)} from quote ${esc(found.quote)} not applied</span><button type="button" class="link-btn" data-act="applyDepCredit">Apply deposit</button></div>` : ''}
${refOff ? (refs.length ? `<div class="crow-line dep-credit off"><span class="muted">Referral credit taken off. It goes on this client’s next invoice when you save.</span><button type="button" class="link-btn" data-act="applyRefCredit">Put it back</button></div>` : '')
  : refs.map((r) => `<div class="crow-line dep-credit"><span>Referral credit <span class="muted">· ${refWho(r)}${r.type === 'percent' ? ` (${r.value}%)` : ''}</span>${refEdit ? ' <button type="button" class="link-btn" data-act="rmRefCredit">Remove</button>' : ''}</span><span>−${money(r.amount)}</span></div>`).join('')}
${[...pays].sort((a, b) => a.date.localeCompare(b.date)).map((p) => `<div class="crow-line dep-credit"><span>Payment · ${esc(payLabel(p.method))} <span class="muted">· ${fmtDate(p.date)}${p.reference ? ' · ' + esc(p.reference) : ''}</span></span><span>−${money(p.amount)}</span></div>`).join('')}
${d.id && d.status !== 'paid' && balance > 0 ? `<div class="collect-row"><button type="button" class="btn alt sm" data-act="collectPayment" data-id="${d.id}">+ Collect payment</button></div>` : ''}
<div class="ibal"><div><strong>Invoice balance</strong><strong>${money(d.status === 'paid' ? 0 : balance)}</strong></div><div><span>Account balance (including this ${d.status === 'paid' ? 'invoice' : d.status === 'draft' || !d.id ? 'draft' : 'invoice'})</span><span>${money(others + (d.status === 'paid' ? 0 : balance))}</span></div></div>`;
  };
  wireItems(form); clientBox();
  form._doc = d; form._kind = 'invoice';
  // a new invoice takes its client's payment terms (Edit client → Payment terms)
  const clientTerms = () => { const t = !d.id && (byId(D.clients, form.clientId.value) || {}).paymentTerms; if (t) { form.paymentTerms.value = t; setDue(); } };
  const setDue = () => { const t = $('[name=paymentTerms]', form).value; if (t !== 'custom') $('[name=dueDate]', form).value = ymd(addDays(parseD($('[name=issueDate]', form).value || ymd(new Date())), Number(t))); };
  let autoNotes = d.id ? null : form.notes.value; // a new invoice: the Client message follows "Invoice for" until it's edited
  form.addEventListener('change', (e) => {
    if (e.target.name === 'jobId' && autoNotes !== null && form.notes.value === autoNotes) form.notes.value = autoNotes = invForNotes(e.target.value);
    if (e.target.name === 'clientId') form.address.value = ''; // a new client: their address (or the job's)
    if (e.target.name === 'clientId') clientTerms();
    if (e.target.name === 'clientId' || e.target.name === 'jobId' || e.target.name === 'address') { clientBox(); recalc(form); }
    if ((e.target.name === 'paymentTerms' || e.target.name === 'issueDate') && !d.payPlan) setDue();
    if (e.target.name === 'dueDate') $('[name=paymentTerms]', form).value = 'custom';
  });
  clientTerms();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = invForBody(Object.fromEntries(new FormData(form)));
    body.items = readItems(form).filter((i) => i.desc);
    if (!body.items.length) return toast('Add at least one line item', true);
    const saved = d.id ? await api('PUT', `/api/invoices/${d.id}`, body) : await api('POST', '/api/invoices', body);
    if ($('#discDefault', form).checked) { await api('PUT', '/api/company', { invoiceDisclaimer: body.disclaimer }); company.invoiceDisclaimer = body.disclaimer; }
    toast('Invoice saved'); await navigate('/invoices/view?id=' + saved.id); offerCatalog(body.items);
  });
}
const qp = (k) => new URLSearchParams(location.search).get(k);
function docPage(kind, isNew) {
  const form = kind === 'quote' ? quoteForm : invoiceForm;
  return {
    title: `${isNew ? 'New' : 'Edit'} ${kind}`,
    async render(main) {
      const copy = isNew && qp('copy') ? (kind === 'quote' ? quoteCopy(byId(D.quotes, qp('copy'))) : invoiceCopy(byId(D.invoices, qp('copy')))) : null; // Create Similar Quote / Invoice: filled in, the client to pick
      if (isNew) return phoneMq.matches ? mobileNew(kind, main, { clientId: qp('client'), visitId: qp('visit'), copy }) : form(main, copy, { clientId: qp('client'), visitId: qp('visit') });
      const doc = byId(D[kind + 's'], qp('id'));
      if (!doc) { main.innerHTML = `<div class="card"><h1>${kind === 'quote' ? 'Quote' : 'Invoice'} not found</h1><p><a href="/${kind}s" data-link>Back to the list</a></p></div>`; return; }
      form(main, doc);
      const at = { top: '.qtitle', items: '#items', message: '[name=notes]', terms: '[name=disclaimer]', notes: '[name=internalNotes]' }[location.hash.slice(1)];
      const el = at && $(at, main); if (el) { el.closest('.qcard, .qtitle').scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); }
    },
  };
}

// Contract / Disclaimer section: saved with the rest of the quote or invoice; the trash button removes it right away
// shared by the quote and invoice editors (form._kind = 'quote' | 'invoice'); the default lives in company.quoteDisclaimer / invoiceDisclaimer
const discCard = (kind, text) => `<div class="qcard disc"><div class="qcard-h"><h2>Contract / Disclaimer</h2><button type="button" class="icon-btn" data-act="discDelete" title="Remove disclaimer" aria-label="Remove disclaimer"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg></button></div>
<label class="fl ai-box"><span>Description</span><textarea name="disclaimer" rows="4" placeholder="${kind === 'quote' ? 'Terms the client agrees to, e.g. how long the quote is valid' : 'e.g. Thank you for your business. Payment terms, late fees, warranty'}">${esc(text)}</textarea>${aiTextBar(kind, 'disclaimer')}</label>
<div class="chk admin-only"><label><input type="checkbox" id="discDefault"> Apply to all future ${kind}s</label></div></div>`;
async function saveDisclaimer(form, text, msg) {
  const doc = form._doc; const kind = form._kind; const asDefault = $('#discDefault', form).checked;
  if (asDefault) { await api('PUT', '/api/company', { [kind + 'Disclaimer']: text }); company[kind + 'Disclaimer'] = text; }
  if (doc.id) { await api('PUT', `/api/${kind}s/${doc.id}`, { disclaimer: text, ...(form._removeSig ? { removeSignature: true } : {}) }); doc.disclaimer = text; }
  $('#discDefault', form).checked = false;
  toast(doc.id ? msg + (asDefault ? `, and set as the default for new ${kind}s` : '') : asDefault ? `Set as the default for new ${kind}s. It will be saved with this ${kind}.` : `It will be saved with this ${kind}`);
}
A.discDelete = (d, el) => {
  const form = el.closest('form'); if (!confirm(`Remove the contract / disclaimer from this ${form._kind}?`)) return;
  $('[name=disclaimer]', form).value = ''; return saveDisclaimer(form, '', 'Disclaimer removed');
};

/* ===== quote editor (layout modeled on Jobber's quote page) ===== */
const DEFAULT_DISCLAIMER = 'This quote is valid for the next 30 days, after which values may be subject to change.';
function qItemRow(it) {
  // Jobber-style row: labeled boxes (name, qty, unit cost, markup, total) with the description full width underneath and a ⋯ menu.
  // Unit cost shows $; markup shows $ when flat, or % (percent of cost) from its selector.
  return `<div class="item-row qi${it.sub ? ' sub' : ''}" data-opt="${esc(it.opt || '')}"${it.needsPrice ? ' data-np="1"' : ''}${it.lateFee ? ' data-fee="1"' : ''}${it.job ? ` data-job="${esc(it.job)}"` : ''}><button type="button" class="drag-h" aria-label="Drag to reorder (or use the arrow keys)" title="Drag to reorder">${DRAG_DOTS}</button><label class="fl qi-name"><span>Name</span><input class="desc" autocomplete="off" placeholder="Item name or catalog service" value="${esc(it.desc || '')}"></label>
<label class="fl"><span>Quantity</span><input class="qty" type="number" step="any" min="0" value="${it.qty ?? 1}"></label>
<label class="fl"><span>Unit cost</span><div class="affix"><i>$</i><input class="cost" type="number" step="any" min="0" value="${it.cost ?? it.price ?? 0}"></div></label>
<label class="fl mk${it.markupType === 'flat' ? ' flat' : ''}"><span>Markup</span><div class="affix"><i class="pre">$</i><input class="markup" type="number" step="any" value="${it.markup ?? 0}"><select class="mtype" aria-label="Markup type"><option value="percent">%</option><option value="flat" ${it.markupType === 'flat' ? 'selected' : ''}>$</option></select></div></label>
<div class="fl amt-box"><span>Total</span><div class="amt"></div></div>
<details class="menu row-menu"><summary aria-label="Line item options" title="Line item options">⋯</summary><div class="menu-list">
<button type="button" data-act="addItemBelow">Add line item below</button><button type="button" data-act="dupItem">Duplicate line item</button><button type="button" class="sub-tog" data-act="subItem">${it.sub ? 'Make main item' : 'Make sub item'}</button><button type="button" class="danger-text" data-act="rmItem">Remove line item</button></div></details>
<label class="fl qi-desc"><span>Description</span><textarea class="details" rows="3" placeholder="Shown to the client (optional)">${esc(it.details || '')}</textarea>${aiOn() ? AI_BTN : ''}</label></div>`;
}
// Rewrite in a line's description box (bottom left): a menu of tones (Cheerful, Casual, Professional, Shorter). It drafts from the line's name,
// or rewrites what's typed there. The revert button beside it puts back what was there before the first rewrite (and Ctrl/⌘ Z still works).
// Needs the plan's AI feature and AI turned on in App Settings.
const aiOn = () => planHas('ai') && company.account.aiDescriptions !== false;
const aiIco = (d) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const AI_SPARK = aiIco('<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>');
const AI_TONES = [['cheerful', 'Cheerful', '<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>'],
  ['casual', 'Casual', '<path d="M3 15h16.5a2 2 0 0 1 0 4H5a2 2 0 0 1-2-2zM3 15V9l4 1 3 3h4l5.5 2"/>'],
  ['professional', 'Professional', '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'],
  ['shorter', 'Shorter', '<path d="M4 9h6M14 9h6M4 15h16"/>']];
const aiBar = (act, undo, what, data = '') => `<div class="ai-bar"><details class="menu ai-menu"><summary class="ai-desc" title="Rewrite the ${what} with AI">${AI_SPARK}<span>Rewrite</span></summary><div class="menu-list"><div class="ai-h">Make this more</div>
${AI_TONES.map(([k, l, d]) => `<button type="button" class="mi" data-act="${act}" data-tone="${k}"${data}>${aiIco(d)}${l}</button>`).join('')}</div></details>
<button type="button" class="ai-undo" data-act="${undo}" disabled aria-label="Put back the original ${what}" title="Put back the original ${what}">${aiIco('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>')}</button></div>`;
const AI_BTN = aiBar('aiItemDesc', 'aiUndo', 'description');
// the same Rewrite in a quote's or invoice's Client message and Contract / Disclaimer boxes (box name: notes or disclaimer)
const aiTextBar = (kind, name) => (planHas('ai') && company.account.aiRewrite !== false ? aiBar('aiText', 'aiTextUndo', name === 'notes' ? 'message' : 'terms', ` data-doc="${kind}"`) : '');
const setBox = (box, text) => { box.focus(); box.select(); if (!document.execCommand('insertText', false, text)) box.value = text; box.dispatchEvent(new Event('input', { bubbles: true })); }; // insertText keeps undo working
A.aiItemDesc = async (d, el) => {
  const row = el.closest('.item-row'); const name = $('.desc', row); const box = $('.details', row); const menu = $('.ai-menu', row); const sum = $('summary', menu);
  menu.open = false;
  if (!name.value.trim()) { toast('Enter the item’s name first', true); return name.focus(); }
  const svc = D.services.find((s) => s.name === name.value.trim());
  menu.classList.add('busy'); $('span', sum).textContent = 'Writing…';
  try {
    const { description } = await api('POST', '/api/services/describe', { name: name.value, type: svc ? svc.type : 'service', notes: box.value, tone: d.tone });
    if (row._aiOrig === undefined) row._aiOrig = box.value; // the text from before the first rewrite, for revert
    setBox(box, description); $('.ai-undo', row).disabled = false;
  } finally { menu.classList.remove('busy'); $('span', sum).textContent = 'Rewrite'; }
};
A.aiText = async (d, el) => {
  const wrap = el.closest('.ai-box'); const box = $('textarea', wrap); const menu = $('.ai-menu', wrap); const sum = $('summary', menu);
  menu.open = false;
  if (!box.value.trim()) { toast('Type something first, then rewrite it', true); return box.focus(); }
  menu.classList.add('busy'); $('span', sum).textContent = 'Writing…';
  try {
    const { text } = await api('POST', '/api/ai/rewrite', { field: box.name, doc: d.doc, text: box.value, tone: d.tone });
    if (box._aiOrig === undefined) box._aiOrig = box.value; // the text from before the first rewrite, for revert
    setBox(box, text); $('.ai-undo', wrap).disabled = false;
  } finally { menu.classList.remove('busy'); $('span', sum).textContent = 'Rewrite'; }
};
A.aiTextUndo = (d, el) => { const box = $('textarea', el.closest('.ai-box')); if (box._aiOrig === undefined) return; setBox(box, box._aiOrig); delete box._aiOrig; el.disabled = true; };
A.aiUndo = (d, el) => { const row = el.closest('.item-row'); if (row._aiOrig === undefined) return; setBox($('.details', row), row._aiOrig); delete row._aiOrig; el.disabled = true; };
// hidden "off" + checkbox "on" with the same name: FormData keeps the last one, so unchecked saves "off".
// A disabled switch submits nothing, leaving the saved value alone.
// card payments are set up (App Settings → Payments → Card payments); until then the switch on quotes and invoices is off and greyed out
const cardReady = () => !!(company.account && company.account.cardReady);
// bank payments (ACH): a switch of their own on quotes and invoices, shown while card payments are set up and ACH is on for that kind
// in App Settings → Payments → Client payments (d.allowAch 'off' = no bank option on this one)
const achOn = (kind) => { const p = company.paySettings || {}; return planHas('onlinePayments') && cardReady() && !p.disabled && !!p[kind + 'Ach']; };
// off in Payment settings (it starts off, separately for quotes and invoices): show the row greyed out with where to turn it on, so it can be found
const achSw = (kind, d, pre = '') => (achOn(kind) ? switchRow('allowAch', pre + 'Bank payments (ACH)', d.allowAch !== 'off')
  : planHas('onlinePayments') && cardReady() && !(company.paySettings || {}).disabled ? switchRow('allowAch', pre + 'Bank payments (ACH)', false, ['owner', 'admin'].includes(role()) ? `Turn on for ${kind}s in <a href="/payments/settings" data-link>Payment settings</a>` : `Off for ${kind}s in Payment settings: ask your account owner`, true) : '');
// partial payments: the client can pay part of an invoice's balance online (d.allowPartial 'on'; off by default), shown while online payments are set up
const partOn = () => planHas('onlinePayments') && cardReady() && !(company.paySettings || {}).disabled;
// tips: the client can add a tip when paying this invoice (d.allowTips 'off' = not on this one), while tips are on in Payment settings
const tipsOn = () => !!(company.paySettings || {}).tips;
const tipSw = (d, pre = '') => (tipsOn() ? switchRow('allowTips', pre + 'Tips', d.allowTips !== 'off', 'Client can add a tip when they pay')
  : planHas('onlinePayments') || planHas('zelle') ? switchRow('allowTips', pre + 'Tips', false, ['owner', 'admin'].includes(role()) ? 'Turn on in <a href="/payments/settings" data-link>Payment settings</a>' : 'Off in Payment settings: ask your account owner', true) : '');
const partSw = (d, pre = '') => (partOn() ? switchRow('allowPartial', pre + 'Partial payments', d.allowPartial === 'on', 'Client can pay part of the balance online') : '');
const cardHint = () => (['owner', 'admin'].includes(role()) ? 'Set up card payments in <a href="/settings#payments" data-link>App Settings</a>' : 'Not set up yet: ask your account owner');
// Zelle needs the business's Zelle details (App Settings → Payments → Zelle payments)
const zelleHint = () => (['owner', 'admin'].includes(role()) ? 'Add your Zelle details in <a href="/settings#zelle" data-link>App Settings</a>' : 'Not set up yet: ask your account owner');
// Venmo, Cash App and PayPal (App Settings → Payments): a switch each on quotes and invoices, shown once the business has added that app
const PAY_APPS = [['allowVenmo', 'Venmo', 'venmoHandle'], ['allowCashapp', 'Cash App', 'cashappTag'], ['allowPaypal', 'PayPal', 'paypalHandle']];
const payAppsOn = () => (planHas('zelle') ? PAY_APPS.filter(([, , f]) => company[f]) : []);
const payAppRows = (d, pre = '') => payAppsOn().map(([k, l]) => switchRow(k, pre + l, d[k] !== 'off')).join('');
// the client said they paid outside the app (zelleSentAt is when, for any method; sentVia is how)
const SENT_VIA = { zelle: 'Zelle', venmo: 'Venmo', cashapp: 'Cash App', paypal: 'PayPal' };
const sentVia = (d) => (SENT_VIA[d.sentVia] ? d.sentVia : 'zelle');
const sentName = (d) => SENT_VIA[sentVia(d)];
// late fees (App Settings → Payments → Late fees): an invoice's switch, shown while they're turned on (inv.lateFee 'off' = none on this invoice)
const lateFeesOn = () => !!(company.lateFee && company.lateFee.on);
const lateFeeText = () => { const l = company.lateFee || {}; return l.type === 'percent' ? `${l.amount}% of the balance` : money(l.amount || 0); };
const lateSw = (d) => (lateFeesOn() ? switchRow('lateFee', 'Late fees', d.lateFee !== 'off', `${lateFeeText()} if paid late`) : '');
const switchRow = (name, label, on, note, disabled) => `<label class="sw-row"><span>${label}${note ? `<small class="muted">${note}</small>` : ''}</span>${disabled ? '<input type="checkbox" class="sw" disabled>' : `<input type="hidden" name="${name}" value="off"><input type="checkbox" class="sw" name="${name}" value="on" ${on ? 'checked' : ''}>`}<i></i></label>`;
/* ===== Good / Better / Best (a plan feature): 2–3 options on a quote, each with its own line items and total; the client picks one when they approve.
   An item's opt is its option's id, or '' for an item in every option. The quote's totals are the chosen option's, else the recommended (or first) one's. ===== */
const qHasOpts = (q) => !!q && Array.isArray(q.options) && q.options.length >= 2;
const qOptItems = (q, id) => (q.items || []).filter((i) => !i.opt || i.opt === id);
const qShown = (q) => (qHasOpts(q) ? q.options.find((o) => o.id === q.chosenOption) || q.options.find((o) => o.id === q.recommended) || q.options[0] : null);
// what a quote shows: each option with its items and totals until one is chosen, then only that one (as the server's quoteParts)
const qParts = (q) => (!qHasOpts(q) ? [{ doc: q }] : q.chosenOption ? [{ opt: qShown(q), chosen: true, doc: { ...q, items: qOptItems(q, q.chosenOption) } }]
  : q.options.map((o) => ({ opt: o, recommended: q.recommended === o.id, doc: { ...q, items: qOptItems(q, o.id), ...((q.optionTotals || {})[o.id] || {}) } })));
const optId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => b.toString(16).padStart(2, '0')).join('');
const OPT_NAMES = ['Good', 'Better', 'Best'];
// an option's own deposit (blank: the quote's deposit; 0: none for that option), as the server's optDeposit
const optDepOf = (o) => (o.depositValue === '' || o.depositValue == null || !(Number(o.depositValue) >= 0) ? null : { type: DEP_TYPES.some(([k]) => k === o.depositType) ? o.depositType : 'flat', value: Number(o.depositValue) });
const optDepBody = (o) => { const d = optDepOf(o); return d ? { depositType: d.type, depositValue: d.value } : {}; };
const optDepInput = (o, i) => `<span class="unit qo-dep"><input class="qo-dv" type="number" step="any" min="0" inputmode="decimal" value="${o.depositValue ?? ''}" placeholder="Deposit" aria-label="Option ${i + 1} deposit" title="This option’s deposit. Leave blank to use the quote’s deposit."><select class="qo-dt" aria-label="Option ${i + 1} deposit type">${[['flat', '$'], ['percent', '%'], ['products', 'Products + %']].map(([k, l]) => `<option value="${k}" ${(o.depositType || 'flat') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></span>`;
const optDepRead = (o, el) => { if (el.classList.contains('qo-dv')) o.depositValue = el.value; if (el.classList.contains('qo-dt')) o.depositType = el.value; };
const optHead = (p, many) => (p.opt ? `<div class="qo-h"><strong>${p.chosen ? 'Client chose: ' : ''}${esc(p.opt.name)}</strong>${p.recommended ? '<span class="qo-rec">Recommended</span>' : ''}${many ? `<span class="qo-tot">${money(p.doc.total || 0)}</span>` : ''}</div>${p.opt.desc ? `<p class="muted qo-d">${esc(p.opt.desc)}</p>` : ''}` : '');
// the quote page's Product / Service card: one block per option (or the chosen one), each with its totals and deposit
function quoteItemsView(d) {
  const parts = qParts(d); const many = parts.length > 1; const paid = depositPaid(d);
  return parts.map((p) => `<div class="${p.opt ? `qo-part${p.recommended ? ' rec' : ''}` : ''}">${optHead(p, many)}${viewItems(p.doc)}<div class="vtotals">${viewTotals(p.doc)}${p.doc.depositFee > 0 ? vt('Required deposit', money(p.doc.depositFee))
    + (!many && d.depositPaidAt ? vt(payLink('q-' + d.id, 'Deposit collected', d.depositPaidAt), '−' + money(paid)) : '') + (!many ? vt('Outstanding deposit', money(Math.max(0, round2(p.doc.depositFee - paid)))) : '') : ''}</div></div>`).join('');
}
// which option the client picked (Mark approved, a signature on the phone): a popup on computers, a sheet on phones
function qPickOption(q, title, then) {
  const html = `<p class="muted" style="margin-top:0">This quote has ${q.options.length} options. Pick the one the client chose; its line items go on the job and invoice.</p><div class="qo-pick">${q.options.map((o) => `<button type="button" class="jf-row" data-o="${esc(o.id)}"><span class="jf-main"><strong>${esc(o.name)}${q.recommended === o.id ? ' <span class="qo-rec">Recommended</span>' : ''}</strong>${o.desc ? `<small>${esc(o.desc)}</small>` : ''}</span>${(q.optionTotals || {})[o.id] ? `<strong>${money(q.optionTotals[o.id].total)}</strong>` : ''}</button>`).join('')}</div>`;
  const box = phoneMq.matches ? mSheet(title, html) : modal(title, html);
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-o]'); if (!b) return; closeModal(); mClose(true); then(b.dataset.o); });
}
// saving an approved quote with options needs the option the client picked: when it isn't set (the box is in another section, or on a phone
// sheet that doesn't show it), ask for it and save again with the answer
const withChoice = (q, save) => save({}).catch((x) => {
  if (!/Choose the option the client picked/.test(x.message) || !qHasOpts(q)) throw x;
  return new Promise((res, rej) => qPickOption(q, 'Which option did the client pick?', (id) => save({ chosenOption: id }).then(res, rej)));
});
// the quote editor (computers): Offer options, then a row per option (name, what's included, recommended) and an Option box on each line item;
// the totals under the items are the option shown to the client first, with every option's total above them
function quoteOptionsEditor(form, d) {
  const card = $('#items', form).closest('.qcard'); let opts = qHasOpts(d) ? d.options.map((o) => ({ ...o })) : null; let rec = d.recommended || '';
  $('h2', card).insertAdjacentHTML('afterend', '<div class="qo-ed"></div>'); const box = $('.qo-ed', card);
  $('.qmeta', form).insertAdjacentHTML('beforeend', '<dt class="qo-ch">Client chose</dt><dd class="qo-ch"><select name="chosenOption" aria-label="The option the client chose"></select></dd>');
  const ch = $('[name=chosenOption]', form); const status = $('[name=status]', form);
  const nameOf = (o, i) => o.name.trim() || OPT_NAMES[i] || `Option ${i + 1}`;
  const syncChosen = () => {
    const v = ch.value || d.chosenOption || ''; ch.innerHTML = `<option value="">Choose…</option>${(opts || []).map((o, i) => `<option value="${o.id}">${esc(nameOf(o, i))}</option>`).join('')}`; ch.value = (opts || []).some((o) => o.id === v) ? v : '';
    $$('.qo-ch', form).forEach((el) => { el.hidden = !opts || status.value !== 'approved'; });
  };
  const syncSelects = () => $$('.item-row', form).forEach((r) => {
    let s = $('.iopt', r); const fresh = !s;
    if (!opts) { if (s) s.closest('.qi-opt').remove(); return; }
    if (!s) { $('.qi-desc', r).insertAdjacentHTML('beforebegin', '<label class="fl qi-opt"><span>Option</span><select class="iopt"></select></label>'); s = $('.iopt', r); }
    // the saved option only seeds a new dropdown; once it exists its own value wins, so "All options" (empty) sticks
    const v = fresh ? r.dataset.opt || '' : s.value; s.innerHTML = `<option value="">All options</option>${opts.map((o, i) => `<option value="${o.id}">${esc(nameOf(o, i))}</option>`).join('')}`; s.value = opts.some((o) => o.id === v) ? v : '';
  });
  const shownId = () => (opts ? (status.value === 'approved' && opts.some((o) => o.id === ch.value) ? ch.value : opts.some((o) => o.id === rec) ? rec : opts[0].id) : '');
  form._optFilter = (items) => (opts ? items.filter((i) => !i.opt || i.opt === shownId()) : items);
  form._optDep = () => { const o = opts && opts.find((x) => x.id === shownId()); return o ? optDepOf(o) : null; };
  const depOf = (o, t) => { const d = optDepOf(o); return d ? depAmount(d.type, d.value, t) : depAmount(($('[name=depositType]', form) || {}).value, ($('[name=depositValue]', form) || {}).value, t); };
  form._optSum = (items, calc) => {
    const sum = $('.qo-sum', box); if (!sum || !opts) return; const shown = shownId();
    sum.innerHTML = opts.map((o, i) => { const t = calc(items.filter((x) => !x.opt || x.opt === o.id)); const dep = depOf(o, t); return `<span class="${o.id === shown ? 'on' : ''}">${esc(nameOf(o, i))}<b>${money(t.total)}</b>${dep ? `<em class="qo-sd">· deposit ${money(dep)}</em>` : ''}</span>`; }).join('') + `<small class="muted">The totals below are for ${esc(nameOf(opts.find((o) => o.id === shown), opts.findIndex((o) => o.id === shown)))}.</small>`;
  };
  // with options on, each option has its own deposit and the quote's Deposit row is hidden: its amount moves into any option without one (kept to put back
  // if options are turned off), so a blank option deposit means no deposit
  const depIn = $('[name=depositValue]', form); const depTy = $('[name=depositType]', form); let qDep = null;
  const takeQuoteDep = () => { if (!opts || !depIn || !(Number(depIn.value) > 0)) return; qDep = { v: depIn.value, t: depTy ? depTy.value : 'flat' };
    opts.forEach((o) => { if (o.depositValue === '' || o.depositValue == null) { o.depositValue = qDep.v; o.depositType = qDep.t; } }); depIn.value = ''; };
  const showDepRow = () => { const row = depIn && depIn.closest('.tl'); if (!row) return; row.hidden = !!opts;
    if (!opts && qDep && !depIn.value) { depIn.value = qDep.v; if (depTy) depTy.value = qDep.t; discShow(row, true); qDep = null; } };
  const draw = () => {
    takeQuoteDep(); showDepRow();
    box.innerHTML = !opts ? '<button type="button" class="btn alt sm qo-on" data-q="on">Offer options (Good / Better / Best)</button>'
      : `<div class="qo-list">${opts.map((o, i) => `<div class="qo-row" data-o="${o.id}"><span class="qo-n">${i + 1}</span><input class="qo-name" maxlength="40" value="${esc(o.name)}" placeholder="${OPT_NAMES[i]}" aria-label="Option ${i + 1} name">
<input class="qo-desc" maxlength="500" value="${esc(o.desc || '')}" placeholder="What’s included (optional)" aria-label="Option ${i + 1}: what’s included">${optDepInput(o, i)}<label class="qo-r"><input type="radio" name="qoRec" value="${o.id}" ${rec === o.id ? 'checked' : ''}> Recommended</label>
${opts.length > 2 ? `<button type="button" class="icon-btn qo-rm" data-q="rm" aria-label="Remove option ${i + 1}" title="Remove this option">${TRASH}</button>` : '<span></span>'}</div>`).join('')}</div>
<div class="qo-acts">${opts.length < 3 ? '<button type="button" class="link-btn" data-q="add">+ Add option</button>' : ''}<button type="button" class="link-btn" data-q="off">Turn off options</button></div>
<p class="muted sm qo-hint">Pick each line item’s option below. Items set to “All options” are in every option, like a service call fee. Leave an option’s deposit blank for no deposit on that option.</p><div class="qo-sum"></div>`;
    syncSelects(); syncChosen(); recalc(form);
  };
  box.addEventListener('input', (e) => { const r = e.target.closest('.qo-row'); if (!r) return; const o = opts.find((x) => x.id === r.dataset.o);
    if (e.target.classList.contains('qo-name')) o.name = e.target.value; if (e.target.classList.contains('qo-desc')) o.desc = e.target.value; optDepRead(o, e.target); syncSelects(); syncChosen(); recalc(form); });
  box.addEventListener('change', (e) => { if (e.target.name === 'qoRec') { rec = e.target.value; recalc(form); } const r = e.target.closest('.qo-row'); if (r && e.target.classList.contains('qo-dt')) { optDepRead(opts.find((x) => x.id === r.dataset.o), e.target); recalc(form); } });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]'); if (!b) return; const k = b.dataset.q;
    if (k === 'on') { opts = [{ id: optId(), name: OPT_NAMES[0], desc: '' }, { id: optId(), name: OPT_NAMES[1], desc: '' }]; rec = ''; }
    if (k === 'add') opts.push({ id: optId(), name: OPT_NAMES[opts.length] || '', desc: '' });
    if (k === 'rm') { const id = b.closest('.qo-row').dataset.o; opts = opts.filter((o) => o.id !== id); if (rec === id) rec = ''; $$('.iopt', form).forEach((s) => { if (s.value === id) s.value = ''; }); }
    if (k === 'off') { if (!confirm('Turn off options? Every line item stays on the quote, and the client approves the whole quote.')) return; opts = null; rec = ''; }
    draw(); if (k === 'on' || k === 'add') { const n = $$('.qo-name', box).pop(); if (n) n.select(); }
  });
  form.addEventListener('change', (e) => { if (e.target === status) { syncChosen(); recalc(form); } if (e.target === ch || e.target.classList.contains('iopt')) recalc(form); });
  form._optRows = syncSelects; // new line items get their Option box
  form._optBody = () => (opts ? { options: opts.map((o, i) => ({ id: o.id, name: nameOf(o, i), desc: (o.desc || '').trim(), ...optDepBody(o) })), recommended: rec, chosenOption: status.value === 'approved' ? ch.value || null : null } : { options: [], chosenOption: null });
  draw();
}
// phones: the quote's options, from the Options section of the quote page
function mQuoteOptions(kind, d) {
  let opts = qHasOpts(d) ? d.options.map((o) => ({ ...o })) : [{ id: optId(), name: OPT_NAMES[0], desc: '' }, { id: optId(), name: OPT_NAMES[1], desc: '' }]; let rec = d.recommended || '';
  const qv = d.depositValue ?? (d.depositType === 'flat' || !d.depositType ? d.depositFee : null); if (Number(qv) > 0) opts.forEach((o) => { if (o.depositValue === '' || o.depositValue == null) { o.depositValue = qv; o.depositType = d.depositType || 'flat'; } }); // the quote's deposit moves into each option
  const itemOpt = (d.items || []).map((i) => i.opt || ''); // each line item's option, set here too, so a sent quote's options save with their items in one go
  const f = mSheet('Options', '<div class="mqo"></div>', { full: true, foot: `${mSaveBtn('Save options')}${qHasOpts(d) ? '<button type="button" class="btn alt" data-q="off">Turn off</button>' : ''}` });
  const box = $('.mqo', f);
  const draw = () => { box.innerHTML = `<p class="muted mqo-p">Offer the client ${opts.length} options, like Good, Better and Best. They pick one when they approve. Then give each line item its option.</p>
${opts.map((o, i) => `<div class="mqo-o" data-o="${o.id}"><div class="mqo-oh"><strong>Option ${i + 1}</strong>${opts.length > 2 ? `<button type="button" class="link-btn" data-q="rm">Remove</button>` : ''}</div>
${mField('Name', `<input class="qo-name" maxlength="40" value="${esc(o.name)}" placeholder="${OPT_NAMES[i]}">`)}${mField('What’s included', `<textarea class="qo-desc" rows="2" maxlength="500" placeholder="Optional">${esc(o.desc || '')}</textarea>`)}${mField('Deposit', `${optDepInput(o, i)}<small class="muted">Leave blank for no deposit on this option.</small>`)}
<label class="jf-share"><input type="radio" name="qoRec" value="${o.id}" ${rec === o.id ? 'checked' : ''}><span>Recommended</span></label></div>`).join('')}
${opts.length < 3 ? '<button type="button" class="btn alt" data-q="add">+ Add option</button>' : ''}
${(d.items || []).length ? `<h3 class="mqo-ih">Line items</h3><p class="muted mqo-p">Pick each item’s option. “All options” items are in every option.</p>${d.items.map((it, k) => mField(esc(it.desc), `<select class="mqo-io" data-k="${k}"><option value="">All options</option>${opts.map((o, i) => `<option value="${o.id}" ${itemOpt[k] === o.id ? 'selected' : ''}>${esc(o.name.trim() || OPT_NAMES[i])}</option>`).join('')}</select>`)).join('')}` : ''}`; };
  draw();
  f.addEventListener('input', (e) => { const r = e.target.closest('.mqo-o'); if (!r) return; const o = opts.find((x) => x.id === r.dataset.o); if (e.target.classList.contains('qo-name')) o.name = e.target.value; if (e.target.classList.contains('qo-desc')) o.desc = e.target.value; optDepRead(o, e.target); });
  f.addEventListener('change', (e) => { const r = e.target.closest('.mqo-o'); if (r && e.target.classList.contains('qo-dt')) optDepRead(opts.find((x) => x.id === r.dataset.o), e.target); if (e.target.name === 'qoRec') rec = e.target.value; if (e.target.classList.contains('mqo-io')) itemOpt[Number(e.target.dataset.k)] = e.target.value; if (e.target.classList.contains('qo-name')) draw(); });
  f.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-q]'); if (!b) return; const k = b.dataset.q;
    if (k === 'add') { opts.push({ id: optId(), name: OPT_NAMES[opts.length] || '', desc: '' }); draw(); }
    if (k === 'rm') { const id = b.closest('.mqo-o').dataset.o; opts = opts.filter((o) => o.id !== id); if (rec === id) rec = ''; draw(); }
    if (k === 'off') { if (!confirm('Turn off options? Every line item stays on the quote, and the client approves the whole quote.')) return; try { await mSave(kind, d, { options: [] }, 'Options turned off'); } catch (x) { toast(x.message, true); } }
  });
  onSubmit(f, () => {
    const items = (d.items || []).map((i, k) => ({ ...i, opt: opts.some((o) => o.id === itemOpt[k]) ? itemOpt[k] : '' }));
    return mSave(kind, d, { options: opts.map((o, i) => ({ id: o.id, name: o.name.trim() || OPT_NAMES[i], desc: (o.desc || '').trim(), ...optDepBody(o) })), recommended: rec, items, depositType: 'flat', depositValue: 0 }, 'Options saved');
  });
}
// Estimate first: the client approves the price with no signature or deposit, then it becomes the quote to sign and pay (on the same page)
const ESTIMATE_NOTE = 'The client approves the price first, with nothing to sign or pay. Then it becomes the quote to sign and pay the deposit.';
const estOn = (d) => (d.id || 'estimate' in d ? !!d.estimate : !!company.quoteEstimateFirst); // a copy (Create Similar Quote) keeps the original's
// Site visit (with Estimate): approving the estimate asks the client to book a visit; the quote is sent after it
const SURVEY_NOTE = 'When the client approves the estimate, they book a site visit on the same page instead of getting the quote. After the visit, update the quote and send it. Who they can book, and when, is set in App Settings → General → Site visits.';
const qSvyStage = (q) => !!q.estimate && !!q.survey && !!q.estimateApprovedAt && !q.quoteSentAt && ['draft', 'sent'].includes(q.status);
const qSvyTask = (q) => (q.surveyTaskId && byId(D.tasks || [], q.surveyTaskId)) || null;
const qSvyDone = (q) => { const t = qSvyTask(q); return !!t && `${t.date} ${t.startTime}` < `${ymd(new Date())} ${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`; };
const qSvyText = (q) => { const t = qSvyTask(q); const s = t && byId(D.staff, (t.staffIds || [])[0]);
  return q.quoteSentAt ? 'Done, quote sent' : t ? `${fmtDate(t.date)}, ${fmtTime(t.startTime)}${s ? ` with ${esc(s.name)}` : ''}` : !q.estimate ? 'Not booked' : q.estimateApprovedAt ? 'Waiting for the client to book' : 'Booked after the estimate is approved'; };
/* ===== saved copies of a quote, kept for disputes: the estimate as the client approved it (estimateCopy, with its PDF in the notes) and every
   version sent (v1, v2…). "Why it changed" is shown to the client next to the approved estimate on the quote page. ===== */
const rangeTxt = (pct, amt) => (Number(pct) > 0 ? `${money(amt)} – ${money(round2(amt * (1 + Number(pct) / 100)))}` : money(amt));
function verCard(q) {
  const e = q.estimateCopy; const V = (q.versions || []).slice().reverse(); if (!q.id || (!e && !V.length)) return '';
  const diff = e ? round2((q.total || 0) - (e.total || 0)) : 0;
  return `<div class="qcard ver-c"><div class="qcard-h"><h2>Estimate &amp; versions</h2></div>
${e ? `<div class="ver-est"><div class="ver-top"><strong>Approved estimate</strong><strong>${rangeTxt(e.rangePct, e.total || 0)}</strong></div><div class="muted sm">${fmtStamp(e.approvedAt)}${e.approvedBy ? ` · ${esc(e.approvedBy)}` : ''}</div>
<div class="sm ver-now">Quote now: <strong>${money(q.total || 0)}</strong> ${Math.abs(diff) >= 0.005 ? `<span class="ver-diff">(${diff > 0 ? '+' : '−'}${money(Math.abs(diff))})</span>` : '<span class="muted">(same)</span>'}</div>
<div class="ver-links"><button type="button" class="link-btn" data-act="verOpen" data-id="${q.id}" data-v="est">View estimate</button>${e.pdf ? `<a href="${esc(e.pdf)}" target="_blank" rel="noopener">PDF</a>` : ''}</div>
<label class="ver-note"><span class="sm"><strong>Why it changed</strong> <span class="muted">· the client sees this on the quote</span></span><textarea name="changeNote" rows="3" maxlength="2000" data-q="${q.id}" placeholder="e.g. The subfloor needs replacing; we found water damage at the site visit.">${esc(q.changeNote || '')}</textarea></label></div>` : ''}
${V.length ? `<div class="ver-list"><div class="muted sm">Every version the client was sent</div>${V.map((v) => `<button type="button" class="ver-row" data-act="verOpen" data-id="${q.id}" data-v="${v.id}"><span>v${v.n} · ${v.stage === 'estimate' ? 'Estimate' : 'Quote'} ${v.approvedAt && !v.sentAt ? 'approved' : 'sent'}<small class="muted">${fmtStamp(v.sentAt || v.approvedAt || v.at)}</small></span><span>${rangeTxt(v.rangePct, v.total || 0)}</span></button>`).join('')}</div>` : ''}</div>`;
}
// "Why it changed": saved when the box loses focus
document.addEventListener('change', async (e) => { const t = e.target; if (!t.matches('textarea[name=changeNote][data-q]')) return; try { await api('PUT', '/api/quotes/' + t.dataset.q, { changeNote: t.value }); const q = byId(D.quotes, t.dataset.q); if (q) q.changeNote = t.value; toast('Saved. The client sees it on the quote.'); } catch (x) { toast(x.message, true); } });
A.verOpen = (d) => {
  const q = byId(D.quotes, d.id); const v = d.v === 'est' ? q.estimateCopy : (q.versions || []).find((x) => x.id === d.v); if (!v) return;
  const opts = v.options && v.options.length >= 2 ? v.options : null; const chosen = opts && v.chosenOption;
  const items = (v.items || []).filter((i) => !chosen || !i.opt || i.opt === v.chosenOption);
  const optName = (id) => ((opts || []).find((o) => o.id === id) || {}).name || '';
  const title = v === q.estimateCopy ? `Approved estimate · ${q.number}` : `${q.number} · v${v.n} (${v.stage === 'estimate' ? 'estimate' : 'quote'})`;
  modal(title, `<p class="muted" style="margin-top:0">${v.approvedAt ? `Approved ${fmtStamp(v.approvedAt)}${v.approvedBy ? ` by ${esc(v.approvedBy)}` : ''}` : `Sent ${fmtStamp(v.sentAt || v.at)}`}. This copy can’t be changed.</p>${v.title ? `<h3 style="margin:0 0 8px">${esc(v.title)}</h3>` : ''}
<table class="vitems"><thead><tr><th>Line Item</th><th class="r">Qty</th><th class="r">Unit Price</th><th class="r">Total</th></tr></thead><tbody>${items.map((i) => `<tr><td>${opts && i.opt && !chosen ? `<span class="muted sm">${esc(optName(i.opt))} · </span>` : ''}${esc(i.desc)}${i.details ? `<div class="muted sm" style="white-space:pre-line">${esc(i.details)}</div>` : ''}</td><td class="r">${esc(i.qty)}</td><td class="r">${money(i.price)}</td><td class="r">${money(i.qty * i.price)}</td></tr>`).join('')}</tbody></table>
<div class="vtotals">${vt('Subtotal', money(v.subtotal || 0))}${v.discount ? vt('Discount', '−' + money(v.discount)) : ''}${vt(`Tax (${v.taxRate || 0}%)`, money(v.tax || 0))}${vt('<strong>Total</strong>', `<strong>${rangeTxt(v.rangePct, v.total || 0)}</strong>`)}${v.stage !== 'estimate' && (v.stages || []).length ? psAmounts(v.stages, v.total).map((a, i) => vt(esc(v.stages[i].name), money(a))).join('') : ''}</div>${opts && !chosen ? '<p class="muted sm">No option was chosen yet; totals are for the recommended one.</p>' : ''}${v.pdf ? `<p><a href="${esc(v.pdf)}" target="_blank" rel="noopener">Download PDF</a></p>` : ''}`, true);
};
// the title, an "i" that shows what the switch does, and the switch on the right of the same row (Estimate, and Site visit under it)
const estInfoBtn = (id, what) => `<button type="button" class="est-i" aria-expanded="false" aria-controls="${id}" aria-label="What is ${what}?" title="What is this?" onclick="var p=document.getElementById(this.getAttribute('aria-controls'));p.hidden=!p.hidden;this.setAttribute('aria-expanded',!p.hidden)">i</button>`;
const estCard = (d, live) => { const done = !!d.estimateApprovedAt; if (!flow('estimate') && !d.estimate) return ''; const svyOk = flow('siteVisit') || !!d.survey; // How You Work: steps that are off don't show
  return `<div class="qcard est-c"${live ? ` data-est-live="${esc(d.id)}"` : ''}><div class="est-h"><h3>Estimate</h3>${estInfoBtn('estInfo', 'Estimate')}
${done ? '' : `<label class="sw-row"><input type="hidden" name="estimate" value="off"><input type="checkbox" class="sw" name="estimate" value="on" aria-label="Send as an estimate first" ${estOn(d) ? 'checked' : ''} onchange="var on=this.checked;this.closest('.est-c').querySelectorAll('.est-svy:not([data-off]),.est-rng').forEach(function(x){x.hidden=!on})"><i></i></label>`}</div>
<p class="muted est-info" id="estInfo" hidden>${done ? `The client approved the estimate on ${fmtDate(d.estimateApprovedAt)}. ${d.survey ? 'Next is the site visit.' : 'It’s now the quote.'}` : `Turn on to send this quote as an estimate first. ${ESTIMATE_NOTE}`}</p>
<div class="est-svy"${estOn(d) && (!done || d.survey) && svyOk ? '' : ' hidden'}${svyOk ? '' : ' data-off'}><div class="est-h"><h3 class="est-sh">Site visit</h3>${estInfoBtn('svyInfo', 'Site visit')}
${done ? '' : `<label class="sw-row"><input type="hidden" name="survey" value="off"><input type="checkbox" class="sw" name="survey" value="on" aria-label="Book a site visit before the quote" ${d.survey ? 'checked' : ''}><i></i></label>`}</div>
${done && d.survey ? `<p class="est-svy-at">${qSvyText(d)}</p>` : ''}<p class="muted est-info" id="svyInfo" hidden>${SURVEY_NOTE}</p></div>
${done ? '' : `<div class="est-rng"${estOn(d) ? '' : ' hidden'}><label class="est-rl">Show as a price range: up to <input type="number" name="rangePct" min="0" max="100" step="5" value="${esc(d.rangePct || 0)}" aria-label="Percent more">% more</label><p class="muted sm">0 shows one price. With 20, a $4,000 estimate reads $4,000 – $4,800 until the quote sets the final price.</p></div>`}</div>`; };
// New job → From quote: the quotes a job can still come from (not archived or declined, no job yet, and with options the client's pick made),
// the client's only when one is chosen; sel stays listed so a picked quote shows
const jobFromQuotes = (cid, sel) => (D.quotes || []).filter((q) => q.id === sel || (!q.archived && q.status !== 'declined' && !quoteJob(q) && !(qHasOpts(q) && !q.chosenOption) && (!cid || q.clientId === cid)));
const jobQuoteOpts = (cid, sel) => `<option value="">None</option>${jobFromQuotes(cid, sel).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).map((q) => `<option value="${q.id}" ${q.id === sel ? 'selected' : ''}>${esc([q.number, cid ? '' : (byId(D.clients, q.clientId) || {}).name, q.title, money(q.total || 0)].filter(Boolean).join(' · '))}</option>`).join('')}`;
const quoteJobItems = (q) => (qHasOpts(q) ? (q.chosenOption ? qOptItems(q, q.chosenOption) : []) : q.items || []).map(({ opt, ...i }) => i);
function quoteForm(main, doc, preset) {
  const d = doc || {}; const p = preset || {}; const items = d.items && d.items.length ? d.items : [{}];
  const status = d.id ? quoteStatus(d) : 'draft'; const job = d.id ? quoteJob(d) : null;
  const addr = (id) => esc((byId(D.clients, id) || {}).address || '');
  main.innerHTML = `<form class="qform sform"><div class="qpage"><div class="qmain">
<div class="qtop"><div class="qtop-l"><a href="/quotes" data-link class="back">← Quotes</a>${qBadge(status)}</div></div>
<input name="title" class="qtitle" value="${esc(d.title || '')}" placeholder="Quote title (e.g. Backyard cleanup)" aria-label="Quote title">
<div class="qhead"><div class="qclient"><div class="qclient-pick"><select name="clientId" required aria-label="Client">${clientOptions(d.clientId || p.clientId)}</select>${clientMenu()}</div>
<div class="muted qlabel">Property address</div><div class="qaddr">${propNameHtml(byId(D.clients, d.clientId || p.clientId), d)}${esc(d.address || '') || addr(d.clientId || p.clientId) || '<span class="muted">Choose a client</span>'}</div><input type="hidden" name="address" value="${esc(d.address || '')}"></div>
<dl class="qmeta"><dt>Quote #</dt><dd><input name="number" class="num-in" maxlength="30" value="${esc(d.number || '')}" placeholder="Automatic" aria-label="Quote number" title="Leave blank for the next automatic number"></dd>
<dt>Created</dt><dd>${fmtDate((d.createdAt || ymd(new Date())).slice(0, 10))}</dd>
<dt>Status</dt><dd><select name="status" aria-label="Status">${['draft', 'sent', 'approved', 'declined'].map((s) => `<option value="${s}" ${(d.status || 'draft') === s ? 'selected' : ''}>${Q_STATUS[s]}</option>`).join('')}</select></dd>${sentMeta(d, true)}</dl></div>
${itemsCard(items, `${optRow({ label: 'Deposit', name: 'deposit', value: d.id || d.depositValue != null ? d.depositValue ?? d.depositFee : company.quoteDepositValue, type: d.id || d.depositType ? d.depositType : company.quoteDepositType, pctLabel: '% of total', products: true })}<div class="dep-out muted"></div>${d.depositPaidAt ? `<div class="crow-line dep-credit"><span>Deposit collected <span class="muted">· ${fmtDate(d.depositPaidAt)}</span></span><span>−${money(depositPaid(d))}</span></div>` : ''}`, d)}
<div class="qcard"><h2>Client message</h2><div class="ai-box"><textarea name="notes" rows="3" placeholder="A message to your client, shown on the quote">${esc(d.notes || '')}</textarea>${aiTextBar('quote', 'notes')}</div></div>
${discCard('quote', d.id || 'disclaimer' in d ? d.disclaimer || '' : company.quoteDisclaimer ?? DEFAULT_DISCLAIMER)}
</div>
<aside class="qside">${estCard(d)}<div class="qcard pay-c"><h3>Client payments</h3><p class="muted">How the client can pay this quote's deposit.</p>
${planHas('onlinePayments') ? switchRow('allowCard', 'Card payments', d.allowCard !== 'off' && cardReady(), cardReady() ? '' : cardHint(), !cardReady()) : ''}${achSw('quote', d)}
${planHas('zelle') ? switchRow('allowZelle', 'Zelle', d.allowZelle !== 'off' && !!company.zelleRecipient, company.zelleRecipient ? '' : zelleHint(), !company.zelleRecipient) : ''}${payAppRows(d)}</div>
<div class="qcard"><h3>Notes</h3><textarea name="internalNotes" rows="6" placeholder="Leave an internal note for yourself or a team member. Clients never see this.">${esc(d.internalNotes || '')}</textarea></div></aside></div>
<div class="qsave noprint"><a class="btn alt" href="/quotes${d.id ? '/view?id=' + d.id : ''}" data-link>Cancel</a><button class="btn">Save</button></div></form>`;
  const form = $('form', main); if (planHas('quoteOptions') || qHasOpts(d)) quoteOptionsEditor(form, d); wireItems(form);
  form._doc = d; form._kind = 'quote'; placeChanges(form, d, true); placeSnap(form, d, true);
  if (qp('unsign') === '1') form._removeSig = true; // confirmed on the quote page before opening the editor
  if (d.id && d.signedAt && d.depositPaidAt) guardSignature(form);
  form.addEventListener('change', (e) => {
    if (e.target.name === 'clientId') form.address.value = ''; // a new client: their address
    if (e.target.name === 'clientId' || e.target.name === 'address') $('.qaddr', form).innerHTML = propNameHtml(byId(D.clients, form.clientId.value), formProp(form)) + (esc(form.address.value) || addr(form.clientId.value) || '<span class="muted">No address on file</span>');
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    body.items = readItems(form).filter((i) => i.desc); if (form._removeSig) body.removeSignature = true;
    if (!body.items.length) return toast('Add at least one line item', true);
    if (!d.id && d.stages) body.stages = d.stages; // a similar quote keeps its payment schedule
    delete body.qoRec; if (form._optBody) Object.assign(body, form._optBody()); // Good / Better / Best
    const saved = await withChoice({ ...d, ...body }, (extra) => (d.id ? api('PUT', `/api/quotes/${d.id}`, { ...body, ...extra }) : api('POST', '/api/quotes', { ...body, ...extra })));
    if ($('#discDefault', form).checked) { await api('PUT', '/api/company', { quoteDisclaimer: body.disclaimer }); company.quoteDisclaimer = body.disclaimer; }
    toast('Quote saved'); await navigate('/quotes/view?id=' + saved.id); offerCatalog(body.items);
  });
}
// a signed quote with its deposit paid: the first try at changing it (not the top bar, internal notes or payment switches)
// asks to confirm that saving removes the client's signature; nothing can change until they do
function guardSignature(form) {
  const stop = (e) => {
    const t = e.target;
    if (form._removeSig || !t.closest('.qmain') || t.closest('.qtop') || !t.closest('input, select, textarea, button, label')) return;
    e.preventDefault(); e.stopPropagation(); if (e.type === 'focusin') t.blur();
    if (!$('#overlay')) signatureDialog(() => { form._removeSig = true; toast('You can edit the quote now. The signature is removed when you save a change.'); });
  };
  ['pointerdown', 'click', 'focusin', 'keydown'].forEach((ev) => form.addEventListener(ev, stop, true));
}
function signatureDialog(onConfirm) {
  const mb = modal('Signature will be removed', `<p style="margin-top:0">Editing a paid quote will remove the client’s signature.</p>
<p>To request a new signature, mark the quote as Awaiting Response, and re-send.</p>
<label style="display:flex;align-items:center;gap:8px;font-weight:400"><input type="checkbox" class="sig-ok" style="width:auto;margin:0"> I understand</label>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button type="button" class="btn danger sig-rm" disabled>Remove Signature</button></div>`);
  $('.sig-ok', mb).addEventListener('change', (e) => { $('.sig-rm', mb).disabled = !e.target.checked; });
  $('.sig-rm', mb).addEventListener('click', () => { closeModal(); onConfirm(); });
}
/* ===== quote and invoice pages at /quotes/view and /invoices/view: read-only. The pencil at the top right of a section
   turns just that section into fields, with Cancel / Save at its bottom right. Payments show as links to their payment page and can't be edited anywhere. ===== */
const PENCIL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
const SECTION_NAMES = { visit: 'scheduled visit', top: 'details', items: 'products and services', message: 'client message', terms: 'contract / disclaimer', notes: 'internal notes', payments: 'client payments', clientView: 'client view' };
const editBtn = (kind, d, sec) => (kind === 'job' && jobLocked(d) ? '' : `<button type="button" class="icon-btn sec-edit${kind === 'job' ? ' need-jobs-edit' : ''}" data-act="editDoc" data-kind="${kind}" data-id="${d.id}" data-sec="${sec}" title="Edit ${SECTION_NAMES[sec]}" aria-label="Edit ${SECTION_NAMES[sec]}">${PENCIL}</button>`);
// a signed quote with its deposit paid: confirm first that editing removes the client's signature
A.editDoc = (x) => {
  const q = x.kind === 'quote' && byId(D.quotes, x.id);
  if (q && q.signedAt && q.depositPaidAt) return signatureDialog(() => editSection(x.kind, x.id, x.sec, true));
  return editSection(x.kind, x.id, x.sec);
};
// one section in edit mode on the quote / invoice page: the full editor is built (so its totals, deposit and client logic all work),
// then every other section is hidden behind its read-only copy from the page. Save sends the whole form, as the editor does.
function editSection(kind, id, sec, unsign) {
  const d = byId(D[kind + 's'], id); if (!d) return;
  const main = $('#main'); const y = window.scrollY;
  ({ quote: quoteForm, invoice: invoiceForm, job: jobPage })[kind](main, d);
  const form = $('form', main); form.classList.add('qview', 'sec-mode'); if (unsign) form._removeSig = true;
  const view = document.createElement('div'); view.innerHTML = ({ quote: quotePage, invoice: invoicePage, job: jobViewPage })[kind](d);
  const shown = (k) => { const b = $(`.sec-edit[data-sec="${k}"]`, view); return b && b.closest('.qcard, .vhead'); };
  const card = (sel) => { const el = $(sel, form); return el && el.closest('.qcard'); };
  const parts = { top: [$('.qtitle', form), $('.qhead', form)], items: [card('#items')], visit: [card('[name=date]')], message: [card('[name=notes]')],
    terms: [$('.disc', form)], notes: [card('[name=internalNotes]')], payments: [$('.pay-c', form)], clientView: [$('.view-c', form)] };
  Object.keys(parts).forEach((k) => { if (!parts[k][0] || !shown(k)) delete parts[k]; }); // only what this kind has (and this person may see)
  $('.qtop', form).replaceWith($('.qtop', view));
  const ps = $('.ps-card', view); if (ps && kind !== 'job') { ps.querySelectorAll('button').forEach((b) => b.remove()); parts.items[0].after(ps); } // the stages aren't fields of the form
  const sig = $('.sig-card', view); if (sig && !$('.sig-card', form)) parts.items[0].after(sig); // quotes: the form has no signature card
  Object.entries(parts).forEach(([k, els]) => { if (k === sec) return; els[0].before(shown(k)); els.forEach((el) => { el.hidden = true; }); });
  $('.qsave', form).remove();
  const last = parts[sec][parts[sec].length - 1]; const foot = '<div class="foot sec-foot"><button type="button" class="btn alt" data-act="secCancel">Cancel</button><button class="btn">Save</button></div>';
  if (sec === 'top') last.insertAdjacentHTML('afterend', foot); else last.insertAdjacentHTML('beforeend', foot);
  window.scrollTo(0, y);
  const first = $('input:not([type=hidden]), textarea, select', parts[sec][0]); if (first) first.focus({ preventScroll: true });
}
A.secCancel = () => refresh();
A.sendDoc = (x) => { const d = byId(D[x.kind + 's'], x.id); if (!(d.items || []).length) return toast('Add a line item first', true); if (!x.ch && isPhone()) return mSendPick(x.kind, d); return sendDialog(x.kind, d, x.ch); };
const depositPaid = (q) => (q.depositPaidAt ? round2(Number(q.depositPaidAmount ?? q.depositFee) || 0) : 0);
const vt = (label, value, cls = '') => `<div class="vt ${cls}"><span>${label}</span><span>${value}</span></div>`;
const payLink = (rowId, label, date, extra = '') => `<a href="/payments/view?id=${encodeURIComponent(rowId)}" data-link class="pay-link">${label}</a> • ${fmtDate(String(date).slice(0, 10))}${extra}`;
const viewItems = (d) => `<table class="vitems"><thead><tr><th>Line Item</th><th class="r">Quantity</th><th class="r">Unit Price</th><th class="r">Total</th></tr></thead><tbody>
${(d.items || []).map((i) => `<tr${i.sub ? ' class="sub"' : ''}><td><strong>${esc(i.desc)}</strong>${i.details ? `<div class="vd">${esc(i.details)}</div>` : ''}</td>${i.matrix ? '<td></td><td></td><td></td>' : `<td class="r">${esc(i.qty)}</td><td class="r">${money(i.price)}</td><td class="r">${money(round2(i.qty * i.price))}</td>`}</tr>`).join('') || '<tr><td colspan="4" class="muted">No line items</td></tr>'}</tbody></table>`;
const viewTotals = (d) => vt('Subtotal', money(d.subtotal || 0)) + (d.discount ? vt(esc(discLabel(d)), '−' + money(d.discount)) : '')
  + vt(`Tax (${Number(d.taxRate) || 0}%)`, money(d.tax || 0)) + vt('<strong>Total</strong>', `<strong>${money(d.total || 0)}</strong>`, 'grand');
const textCard = (kind, d, sec, title, text, empty) => `<div class="qcard"><div class="qcard-h"><h2>${title}</h2>${editBtn(kind, d, sec)}</div>${text ? `<p class="vtext">${esc(text)}</p>` : `<p class="muted" style="margin:0">${empty}</p>`}</div>`;
const docCards = (kind, d) => textCard(kind, d, 'message', 'Client Message', d.notes, 'No message for the client')
  + textCard(kind, d, 'terms', 'Contract / Disclaimer', d.disclaimer, 'No contract or disclaimer')

const vpill = (on) => `<span class="vpill${on ? ' on' : ''}">${on ? 'On' : 'Off'}</span>`;
const vopts = (rows, empty) => rows.map(([l, on]) => `<div class="vopt"><span>${l}</span>${vpill(on)}</div>`).join('') || `<p class="muted" style="margin:0">${empty}</p>`;
// the right column: client payments, client view (invoices) and internal notes, each with its pencil
const docSide = (kind, d) => {
  const on = (k) => d[k] !== 'off';
  const pays = [planHas('onlinePayments') ? ['Card payments', on('allowCard') && cardReady()] : null, achOn(kind) ? ['Bank payments (ACH)', on('allowAch')] : null, planHas('zelle') ? ['Zelle', on('allowZelle') && !!company.zelleRecipient] : null, ...payAppsOn().map(([k, l]) => [l, on(k)]), kind === 'invoice' && partOn() ? ['Partial payments', d.allowPartial === 'on'] : null, kind === 'invoice' && tipsOn() ? ['Tips', on('allowTips')] : null, kind === 'invoice' && lateFeesOn() ? ['Late fees', on('lateFee')] : null].filter(Boolean);
  const view = [['showQty', 'Quantities'], ['showUnit', 'Unit prices'], ['showLineTotals', 'Line item totals'], ['showAccountBalance', 'Account balance'], ['showLateStamp', 'Late stamp (if overdue)']].map(([k, l]) => [l, on(k)]);
  return `<aside class="qside">${kind === 'quote' ? estCard(d, true) + verCard(d) : ''}<div class="qcard"><div class="qcard-h"><h2>Client payments</h2>${editBtn(kind, d, 'payments')}</div>${vopts(pays, 'No online payment options on your plan')}</div>
${kind === 'invoice' ? `<div class="qcard"><div class="qcard-h"><h2>Client view</h2>${editBtn(kind, d, 'clientView')}</div>${vopts(view)}</div>` : ''}
${textCard(kind, d, 'notes', 'Internal Notes', d.internalNotes, 'No internal notes. Clients never see these.')}${noteFilesCard(kind, d)}</aside>`;
};
/* ===== the Profit box on the invoice and job pages (owner, admins, and anyone whose role opens Reports, managers by default):
   gross before tax, materials, labor and card fees, net profit and margin. Labor is a total only; pay rates stay with the owner and admins. ===== */
const canProfit = () => planHas('reports') && canDo('reports');
const pfHours = (h) => `${Math.round(h * 10) / 10} h`;
function profitCard(kind, r) {
  const row = (label, value, sub = '', cls = '') => `<div class="vt pf-row ${cls}"><span>${label}${sub ? `<small class="pf-sub">${sub}</small>` : ''}</span><span>${value}</span></div>`;
  const neg = (n) => (n ? '−' + money(n) : money(0));
  const m = r.materials; const L = r.labor; const F = r.fees;
  const matLabel = m.source === 'lines' ? 'Materials <span class="muted">(estimated)</span>' : 'Materials &amp; expenses';
  const Q = kind === 'quote';
  const matSub = Q ? (m.source === 'actual' ? [m.products ? `Line item costs ${money(m.products)}` : '', m.expenses ? `Expenses on the quote ${money(m.expenses)}` : ''].filter(Boolean).join(' · ') : m.amount ? 'From line item costs: Products at cost, and lines priced as cost + markup' : 'No line costs yet. Price lines as cost + markup, or save items as Products, to estimate this.') : m.source === 'actual' ? [m.products ? `Products ${money(m.products)}` : '', m.expenses ? `Expenses on the job ${money(m.expenses)}` : ''].filter(Boolean).join(' · ') : m.source === 'lines' ? 'From line item costs. Log receipts in Expenses for actuals.' : (kind === 'job' || r.jobs.length ? 'No expenses linked to the job yet' : 'Not linked to a job, so no expenses');
  const labSub = !r.timesheets ? '' : L.hours ? `${pfHours(L.hours)} clocked${L.unrated ? ` · ${pfHours(L.unrated)} with no pay rate` : ''}` : 'No time clocked on the job';
  const labNote = L.onClock ? `${L.onClock === 1 ? '1 person is' : L.onClock + ' people are'} still on the clock, not counted yet` : '';
  const feeSub = Q ? (F.pending ? 'The deposit payment is still settling' : F.amount ? 'Stripe’s fee on the deposit paid by card' : 'More when the deposit or invoice is paid by card') : F.pending ? `${F.pending} payment${F.pending === 1 ? '' : 's'} still settling` : F.amount ? 'Stripe’s fee on card and bank payments' : r.balance > 0 ? 'Added when paid by card' : 'No card payments';
  const split = r.jobs.filter((j) => j.share < 0.999);
  const notes = [Q ? 'An estimate from the quote’s line items. Labor isn’t included: time is clocked on the job, so the job’s Profit box shows it once work starts.' : '', Q && r.option ? `Figured for the ${esc(r.option)} option.` : '', r.tax ? `Tax collected ${money(r.tax)} isn’t yours, so it isn’t counted.` : '', r.tips ? `Tips ${money(r.tips)} go to your team, so they aren’t counted.` : '',
    ...split.map((j) => `Carries ${Math.round(j.share * 100)}% of job ${esc(j.number)}’s costs; its other invoices carry the rest.`)].filter(Boolean);
  const pos = r.profit >= 0;
  return `<div class="qcard pf-card" data-profit="${kind}"><div class="qcard-h"><h2>Profit<details class="pf-info"><summary aria-label="About these numbers" title="About these numbers"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg></summary>
<div class="pf-pop">${notes.map((n) => `<p>${n}</p>`).join('')}<p>Only people who can open Reports see this (owner, admins and managers).</p><p><a href="/reports/view?r=jobs" data-link>Job profit report</a></p></div></details></h2><span class="pf-margin ${pos ? 'ok' : 'bad'}">${r.margin == null ? '—' : r.margin + '%'}</span></div>
${row(Q ? 'Quote total' : r.estimatedRevenue ? 'Job total' : 'Gross', money(r.gross), Q ? `Before tax${r.option ? ` · ${esc(r.option)}` : ''}` : r.estimatedRevenue ? 'Not invoiced yet: from the job’s line items' : 'Before tax')}
${r.discount ? row('Discount', neg(r.discount)) : ''}${r.discount ? row('Revenue', money(r.revenue), '', 'strong') : ''}
${row(Q ? 'Materials <span class="muted">(estimated)</span>' : matLabel, neg(m.amount), matSub)}
${r.timesheets ? row('Labor', neg(L.amount), [labSub, labNote].filter(Boolean).join(' · ')) : ''}
${r.cards || F.amount ? row('Card fees', neg(F.amount), feeSub) : ''}
${row(Q ? '<strong>Estimated profit</strong>' : '<strong>Net profit</strong>', `<strong class="${pos ? '' : 'pf-loss'}">${pos ? money(r.profit) : '−' + money(-r.profit)}</strong>`, '', 'grand')}
${Q && (r.options || []).length ? `<div class="pf-opts"><div class="pf-oh"><span>Each option</span><span>Total</span><span>Profit</span></div>${r.options.map((x) => `<div class="pf-o${x.shown ? ' on' : ''}"><span>${esc(x.name)}${x.chosen ? ' <small>chosen</small>' : x.recommended ? ' <small>recommended</small>' : ''}</span><span>${money(x.total)}</span><span class="${x.profit < 0 ? 'pf-loss' : ''}">${x.profit < 0 ? '−' + money(-x.profit) : money(x.profit)}<small>${x.margin == null ? '—' : x.margin + '%'}</small></span></div>`).join('')}</div>` : ''}
${Q ? (r.paid ? `<p class="pf-paid">Deposit paid ${money(r.paid)}</p>` : '') : kind === 'invoice' || !r.estimatedRevenue ? `<p class="pf-paid">Paid ${money(r.paid)} · Due ${money(r.balance)}</p>` : ''}
</div>`;
}
// the ⓘ pop-up closes on a click anywhere else
document.addEventListener('click', (e) => { document.querySelectorAll('.pf-info[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
async function placeProfit(root, kind, id) {
  if (!canProfit() || !root) return;
  let r; try { r = await api('GET', `/api/${kind}s/${encodeURIComponent(id)}/profit`); } catch { return; }
  if (!root.isConnected || qp('id') !== id || $('.pf-card', root)) return; // moved on, or already shown
  const side = $('.qside', root); const totals = $('.md-totals', root);
  const notes = side && $('.sec-edit[data-sec="notes"]', side); const notesCard = notes && notes.closest('.qcard'); // computers: right under Internal Notes
  if (notesCard) notesCard.insertAdjacentHTML('afterend', profitCard(kind, r)); else if (side) side.insertAdjacentHTML('beforeend', profitCard(kind, r)); else { const pane = totals || $('.md-pane[data-pane="doc"]', root); const html = `<section class="md-block">${profitCard(kind, r)}</section>`; // phones: under the totals, else at the end of the Job tab
    if (totals) totals.insertAdjacentHTML('afterend', html); else if (pane) pane.insertAdjacentHTML('beforeend', html); }
}
function viewPage(kind) {
  return {
    title: kind === 'quote' ? 'Quote' : 'Invoice',
    async render(main) {
      const d = byId(D[kind + 's'], qp('id'));
      if (!d) { main.innerHTML = `<div class="card"><h1>${kind === 'quote' ? 'Quote' : 'Invoice'} not found</h1><p><a href="/${kind}s" data-link>Back to the list</a></p></div>`; return; }
      if (kind === 'invoice' && phoneMq.matches && qp('preview')) { main.innerHTML = qp('receipt') ? mobileReceipt(d, qp('receipt')) : mobileInvoicePreview(d); mpStatusBar(); return; }
      main.innerHTML = phoneMq.matches ? mobileDocPage(kind, d) : (kind === 'quote' ? quotePage : invoicePage)(d);
      placeProfit(main, kind, d.id); // quotes and invoices
      if (kind === 'quote') { placeChanges(main, d); placeSnap(main, d); } // the client's change request, then Snap to quote: the AI draft's banner, or Draft from photos
    },
  };
}
// the quote page's More menu (modeled on Jobber's): job and copy, Send as…, Mark as…, then preview, signature, PDF and delete
const QI = (d, cls = '') => `<svg class="mi-ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const QM = {
  job: QI('<path d="M15 12l-8.5 8.5a2.12 2.12 0 0 1-3-3L12 9"/><path d="M17.64 15L22 10.64"/><path d="M20.91 11.7l-1.25-1.25a3.2 3.2 0 0 1-.93-2.25v-.86L16 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"/>', 'ok'),
  goJob: QI('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  copy: QI('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  email: QI('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 6L2 7"/>'),
  text: QI('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
  awaiting: QI('<path d="M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9"/><path d="M22 7l-10 6L2 7"/><path d="M16 19h6M19 16v6"/>'),
  approved: QI('<path d="M20 6L9 17l-5-5"/>', 'ok'),
  declined: QI('<path d="M18 6L6 18M6 6l12 12"/>'),
  pay: QI('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>', 'ok'),
  invoice: QI('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', 'ok'),
  calendar: QI('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  deposit: QI('<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'),
  eye: QI('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  sign: QI('<path d="M17 3a2.85 2.85 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z"/><path d="M15 5l4 4"/>'),
  qr: QI('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4"/>', 'ok'),
  pdf: QI('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9.5 17.5c1.5-1 3-4 3.2-6.5.1-1.2-1.3-1.4-1.5-.3-.4 2.2 2.6 5.5 4.6 5.3 1.1-.1.9-1.5-.4-1.4-2.1.2-4.5 1.7-5.9 2.9z"/>', 'pdf'),
  trash: QI('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>', 'bad'),
};
function quoteMore(d, { job, canJob, c }) {
  const b = (act, icon, label, extra = '') => `<button type="button" class="mi" data-act="${act}" data-kind="quote" data-id="${d.id}" ${extra}>${QM[icon]}${label}</button>`;
  const marks = [d.status !== 'sent' ? b('markQuoteSent', 'awaiting', 'Awaiting Response') : '', d.status !== 'approved' ? b('approveQuote', 'approved', 'Approved') : '',
    d.status !== 'declined' && d.depositFee > 0 && !d.depositPaidAt ? b('markDepositPaid', 'deposit', `Deposit Paid${d.zelleSentAt ? ` (${sentName(d)} sent)` : ''}`) : ''].join('');
  return `<details class="menu more-menu">${MORE_SUM}<div class="menu-list">
${canJob ? b('quoteToJob', 'job', 'Convert to Job') : ''}${job ? `<a class="mi" href="/jobs/edit?id=${job.id}" data-link>${QM.goJob}Go to Job ${esc(job.number)}</a>` : ''}${b('copyQuote', 'copy', 'Create Similar Quote')}
<hr class="mi-sep"><div class="mi-h">Send as…</div>${b('sendDoc', 'email', 'Email', 'data-ch="email"')}${canText(c) ? b('sendDoc', 'text', 'Text Message', 'data-ch="text"') : ''}
${marks ? `<hr class="mi-sep"><div class="mi-h">Mark as…</div>${marks}` : ''}
<hr class="mi-sep"><a class="mi" href="/p/quote/${d.token}" target="_blank">${QM.eye}Preview as Client</a>
${d.signedAt ? '' : `<a class="mi" href="/p/quote/${d.token}?collect=1" target="_blank" title="Opens the client’s quote page, where they approve and sign">${QM.sign}Collect Signature</a>`}
<a class="mi" href="/api/quotes/${d.id}/pdf" target="_blank" title="Quote ${esc(d.number)}">${QM.pdf}Print or Save PDF</a>
${b('delDoc', 'trash', 'Delete')}</div></details>`;
}
const docSent = (d) => !!(d.sentAt || d.textedAt || d.lastSentAt); // emailed or texted to the client at least once
const sendBtn = (kind, d) => (planHas('sms')
  ? `<button type="button" class="btn send-text" data-act="sendDoc" data-kind="${kind}" data-id="${d.id}" data-ch="text">${QI('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>')}${docSent(d) ? "Resend" : "Send Text"}</button>`
  : ''); // no texting on the plan: no button (email is under More → Send as…)
// the invoice page's More menu, laid out like the quote's
function invoiceMore(d, c) {
  const b = (act, icon, label, extra = '') => `<button type="button" class="mi" data-act="${act}" data-kind="invoice" data-id="${d.id}" ${extra}>${QM[icon]}${label}</button>`;
  const open = d.status !== 'paid';
  return `<details class="menu more-menu">${MORE_SUM}<div class="menu-list">
${open ? b('collectPayment', 'pay', 'Collect Payment') + (invBalance(d) > 0 ? b('payQr', 'qr', 'Show Pay QR Code') : '') : ''}${b('copyInvoice', 'copy', 'Create Similar Invoice')}
<hr class="mi-sep"><div class="mi-h">${open ? 'Send as…' : 'Send receipt as…'}</div>${b(open ? 'sendDoc' : 'sendReceipt', 'email', 'Email', 'data-ch="email"')}${canText(c) ? b(open ? 'sendDoc' : 'sendReceipt', 'text', 'Text Message', 'data-ch="text"') : ''}
${d.status === 'draft' ? `<hr class="mi-sep"><div class="mi-h">Mark as…</div>${b('markInvoiceSent', 'awaiting', 'Awaiting Payment')}` : ''}
<hr class="mi-sep"><a class="mi" href="/pay/${d.token}" target="_blank">${QM.eye}${open ? 'Preview as Client' : 'View Receipt'}</a>
<a class="mi" href="/api/invoices/${d.id}/pdf" target="_blank" title="Invoice ${esc(d.number)}">${QM.pdf}Print or Save PDF</a>
${b('delDoc', 'trash', 'Delete')}</div></details>`;
}
// Create Similar Invoice: the New invoice form filled in with the same subject, line items, terms, payments and client view;
// the original's client is picked to start and can be changed, and nothing is saved until Save (not linked to the job, so no deposit credit twice)
const invoiceCopy = (i) => {
  if (!i) return null;
  const keep = ['subject', 'items', 'taxRate', 'discountType', 'discountValue', 'discountName', 'notes', 'disclaimer', 'internalNotes', 'allowCard', 'allowAch', 'allowZelle', 'allowVenmo', 'allowCashapp', 'allowPaypal', 'allowPartial', 'allowTips', 'lateFee', 'paymentTerms', 'showQty', 'showUnit', 'showLineTotals', 'showAccountBalance', 'showLateStamp'];
  const c = JSON.parse(JSON.stringify(Object.fromEntries(keep.filter((k) => i[k] !== undefined).map((k) => [k, i[k]]))));
  c.items = (c.items || []).filter((it) => !it.lateFee).map(({ job, ...it }) => it); // not its late fees, nor the batch invoice's job marks
  if (!c.paymentTerms || c.paymentTerms === 'custom') c.paymentTerms = '0';
  c.dueDate = ymd(addDays(new Date(), Number(c.paymentTerms))); return c;
};
A.copyInvoice = (x) => { const i = byId(D.invoices, x.id); return navigate('/invoices/new?copy=' + encodeURIComponent(x.id) + (i && i.clientId ? '&client=' + encodeURIComponent(i.clientId) : '')); };
A.markInvoiceSent = async (x) => { await api('PUT', '/api/invoices/' + x.id, { status: 'sent' }); toast('Invoice marked as awaiting payment'); return refresh(); };
// Create Similar Quote: the New quote form filled in with the same title, line items, options, prices, messages, payments and Estimate / Site visit;
// the client is left empty to pick, and nothing is saved until Save
const quoteCopy = (q) => {
  if (!q) return null;
  const keep = ['title', 'items', 'options', 'recommended', 'taxRate', 'discountType', 'discountValue', 'discountName', 'depositType', 'depositValue', 'stages', 'notes', 'disclaimer', 'internalNotes', 'estimate', 'survey', 'allowCard', 'allowAch', 'allowZelle', 'allowVenmo', 'allowCashapp', 'allowPaypal'];
  const c = JSON.parse(JSON.stringify(Object.fromEntries(keep.filter((k) => q[k] !== undefined).map((k) => [k, q[k]]))));
  c.estimate = !!q.estimate; c.survey = c.estimate && !!q.survey; return c;
};
A.copyQuote = (x) => navigate('/quotes/new?copy=' + encodeURIComponent(x.id));
// the quote page's Estimate box: turning Estimate or Site visit on or off saves it (Site visit only with Estimate)
document.addEventListener('change', async (e) => {
  const box = e.target.closest('[data-est-live]'); if (box && e.target.name === 'rangePct') { try { await api('PUT', '/api/quotes/' + box.dataset.estLive, { rangePct: Number(e.target.value) || 0 }); toast(Number(e.target.value) > 0 ? `The estimate shows a range, up to ${Number(e.target.value)}% more` : 'The estimate shows one price'); } catch (x) { toast(x.message, true); } return refresh(); }
  if (!box || !e.target.matches('input.sw')) return;
  const est = $('input.sw[name=estimate]', box); const svy = $('input.sw[name=survey]', box); if (!est) return;
  const body = { estimate: est.checked, survey: est.checked && !!(svy && svy.checked) };
  const q = byId(D.quotes, box.dataset.estLive) || {};
  if (body.estimate && !q.estimate && !['draft', 'sent'].includes(q.status) && q.depositPaidAt) { toast('The client already paid the deposit on this quote. Create a similar quote to send as an estimate.', true); return refresh(); }
  if (body.estimate && !q.estimate && !['draft', 'sent'].includes(q.status)) { // approved or declined: back to Draft to send again as an estimate
    if (!confirm(`Send this quote again as an estimate? It goes back to Draft${q.signedAt ? ' and the client’s signature is removed' : ''}. Then send it to the client.`)) return refresh();
    body.status = 'draft';
  }
  try { await api('PUT', '/api/quotes/' + box.dataset.estLive, body); } catch (x) { toast(x.message, true); return refresh(); }
  toast(!body.estimate ? 'It goes out as a quote' : body.survey ? 'It goes out as an estimate, then a site visit' : 'It goes out as an estimate first'); return refresh();
});
// Mark as Awaiting Response: back to Sent; if the client signed (and hasn't paid the deposit), they approve and sign again
A.markQuoteSent = async (x) => {
  const q = byId(D.quotes, x.id);
  if (q.signedAt && !confirm('Mark this quote as awaiting response? The client’s signature is removed and they approve and sign it again.')) return;
  const zero = zeroOkAsk('quote', q); if (!zero) return;
  await api('PUT', '/api/quotes/' + x.id, { status: 'sent', ...zero }); toast('Quote marked as awaiting response'); return refresh();
};
function quotePage(d) {
  const status = quoteStatus(d); const job = quoteJob(d); const c = byId(D.clients, d.clientId) || {};
  const canJob = d.status === 'approved' && !job && (!(d.depositFee > 0) || d.depositPaidAt); const paid = depositPaid(d);
  return `<div class="qview"><div class="qpage"><div class="qmain"><div class="qtop"><div class="qtop-l"><a href="/quotes" data-link class="back">← Quotes</a>${qBadge(status)}${d.signedAt ? `<span class="vsign">✓ Signed${d.signedName ? ' by ' + esc(d.signedName) : ''} · ${fmtDate(d.signedAt)}</span>` : ''}</div>
<div class="actions">${quoteMore(d, { job, canJob, c })}
${sendBtn('quote', d)}</div></div>
<div class="vhead"><div class="vtitle-row"><h1 class="vtitle">${esc(d.title || 'Untitled quote')}</h1>${editBtn('quote', d, 'top')}</div>
<div class="qhead"><div class="qclient"><div class="vclient"><span>${esc(c.name || 'No client')}</span>${c.id ? clientMenu(c) : ''}</div><div class="muted qlabel">Property address</div><div class="qaddr">${propNameHtml(c, d)}${esc(d.address || c.address || '') || '<span class="muted">No address on file</span>'}</div></div>
<dl class="qmeta"><dt>Quote #</dt><dd>${esc(d.number)}</dd><dt>Created</dt><dd>${fmtDate((d.createdAt || '').slice(0, 10))}</dd>${d.estimate || d.estimateApprovedAt ? `<dt>Estimate</dt><dd>${d.estimateApprovedAt ? `Approved ${fmtDate(d.estimateApprovedAt)}` : 'Client approves it first'}</dd>` : ''}${d.survey && (d.estimate || d.surveyTaskId) ? `<dt>Site visit</dt><dd>${qSvyText(d)}</dd>` : ''}${d.depositFee > 0 && !(qHasOpts(d) && !d.chosenOption) ? `<dt>Required deposit</dt><dd>${money(d.depositFee)}</dd>` : ''}${qHasOpts(d) && d.chosenOption ? `<dt>Client chose</dt><dd>${esc(qShown(d).name)}</dd>` : ''}${sentMeta(d, true)}</dl></div></div>
<div class="qcard"><div class="qcard-h"><h2>Product / Service</h2>${editBtn('quote', d, 'items')}</div>${qHasOpts(d) && !d.chosenOption ? `<p class="muted qo-intro">${d.options.length} options for the client to choose from.</p>` : ''}${quoteItemsView(d)}</div>
${psQuoteCard(d)}
${d.signedAt ? `<div class="qcard sig-card"><div class="qcard-h"><h2>Client signature</h2><span class="cstatus q-approved">Signed</span></div>
${d.signature ? `<div class="sig-show"><img class="sig-img" src="${esc(d.signature.file)}" alt="Signature of ${esc(d.signedName || 'the client')}"></div>` : ''}
<p class="sig-meta">Signed${d.signedName ? ` by <strong>${esc(d.signedName)}</strong>` : ''} on ${esc(fmtStamp(d.signedAt))}${d.signature && d.signature.method === 'typed' ? ' <span class="muted">· typed signature</span>' : ''}</p></div>` : ''}
${docCards('quote', d)}</div>${docSide('quote', d)}</div></div>`;
}
// an invoice's property address when it differs from the billing address: its own, else its job's
const invProperty = (own, job, c) => { const a = own || (job && job.address) || ''; return a && a !== (c || {}).address ? a : ''; };
// a big red PAID stamp on an invoice that's paid in full (desktop page, phone page and the client-view preview)
const paidStamp = (d) => (d && d.status === 'paid' ? '<div class="paid-stamp" aria-label="Paid in full">PAID</div>' : '');
function invoicePage(d) {
  const c = byId(D.clients, d.clientId) || {}; const job = byId(D.jobs, d.jobId); const st = d.displayStatus || d.status;
  const termsLabel = (TERMS.find(([k]) => k === String(d.paymentTerms)) || [, 'Custom date'])[1];
  const pays = [...(d.payments || [])].sort((a, b) => a.date.localeCompare(b.date));
  const others = D.invoices.filter((i) => i.clientId === d.clientId && i.id !== d.id && i.status !== 'paid' && i.status !== 'draft').reduce((s, i) => s + invBalance(i), 0);
  return `<div class="qview"><div class="qpage"><div class="qmain"><div class="qtop"><div class="qtop-l"><a href="/invoices" data-link class="back">← Invoices</a>${iBadge(st)}${d.zelleSentAt && d.status !== 'paid' ? `<span class="badge zelle">${sentName(d)} sent</span>` : ''}</div>
<div class="actions">${invoiceMore(d, c)}
${d.status !== 'paid' ? sendBtn('invoice', d) : ''}</div></div>
<div class="vhead">${paidStamp(d)}<div class="vtitle-row"><h1 class="vtitle">${esc(d.subject || `Invoice ${d.number}`)}</h1>${editBtn('invoice', d, 'top')}</div>
<div class="qhead"><div class="qclient"><div class="vclient"><span>${esc(c.name || 'No client')}</span>${c.id ? clientMenu(c) : ''}</div><div class="muted qlabel">Billing address</div><div class="qaddr">${esc(c.address || '') || '<span class="muted">No address on file</span>'}</div>
<div class="muted qlabel" style="margin-top:10px">Property address</div><div class="qaddr">${propNameHtml(c, { propertyId: d.propertyId || (job && job.propertyId), address: d.address || (job && job.address) })}${invProperty(d.address, job, c) ? esc(invProperty(d.address, job, c)) : '(Same as billing address)'}</div>
${c.phone || c.email ? `<div class="vclient-c">${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}</div>` : ''}</div>
<dl class="qmeta"><dt>Invoice #</dt><dd>${esc(d.number)}</dd>${job ? `<dt>Invoice for</dt><dd><a href="/jobs/edit?id=${job.id}" data-link>${esc(job.number + ' · ' + job.title)}</a></dd>` : invVisit(d) ? `<dt>Invoice for</dt><dd><a href="/jobs/site-visit?id=${invVisit(d).id}" data-link>Site visit · ${esc(fmtDate(invVisit(d).date))}</a></dd>` : ''}
<dt>Issued</dt><dd>${fmtDate(d.issueDate)}</dd><dt>Payment terms</dt><dd>${d.payPlan ? 'Paid in stages' : esc(termsLabel)}</dd><dt>${d.payPlan && d.status !== 'paid' ? 'Next due' : 'Due date'}</dt><dd>${fmtDate(d.dueDate)}</dd>${sentMeta(d)}</dl></div></div>
<div class="qcard"><div class="qcard-h"><h2>Product / Service</h2>${editBtn('invoice', d, 'items')}</div>${viewItems(d)}
<div class="vtotals">${viewTotals(d)}${d.depositApplied ? vt(payLink('q-' + d.depositQuoteId, 'Deposit collected', d.depositAppliedAt, ` <span class="muted">· quote ${esc(d.depositQuote)}</span>`), '−' + money(d.depositApplied)) : ''}${(d.referralCredits || []).filter((r) => r.amount > 0).map((r) => vt(`Referral credit <span class="muted">· ${refWho(r)}</span>`, '−' + money(r.amount))).join('')}
${pays.map((p) => vt(payLink(p.id, 'Payment collected', p.date, ` <span class="muted">· ${esc(payLabel(p.method))}${p.tip ? ` · plus ${money(p.tip)} tip` : ''}</span>`), '−' + money(p.amount))).join('')}
${!pays.length && d.status === 'paid' && d.paidAt ? vt(payLink('i-' + d.id, 'Paid', d.paidAt, d.paymentMethod ? ` <span class="muted">· ${esc(payLabel(d.paymentMethod))}</span>` : ''), '') : ''}
${vt('Invoice balance', money(invBalance(d)), 'strong')}${vt(`Account balance <span class="muted">(including this ${d.status === 'draft' ? 'draft' : 'invoice'})</span>`, money(others + invBalance(d)))}</div></div>
${psInvoiceCard(d)}${designInvoiceCard(d)}
${docCards('invoice', d)}</div>${docSide('invoice', d)}</div></div>`;
}
/* ===== phones: the quote and invoice pages work like an app. Tap a section to change it: a full-screen page
   (details, line items, discount, deposit, messages) or a sheet from the bottom (tax, client payments, more actions).
   Each change saves on its own. Payments only link to their payment page. ===== */
const X_ICO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const CHEV = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ARROW = '<svg class="md-arrow" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
// a full-screen page (full) or a sheet that slides up from the bottom; returns its form
function mSheet(title, html, { full = false, foot = "", guard = false } = {}) { // guard: closing asks "Leave this form?" (leaveAsk)
  mClose(true);
  const o = document.createElement("div"); o.id = "msheet"; o.className = `msheet ${full ? "full" : "bottom"}`; if (guard) o.dataset.guard = "1";
  o.innerHTML = `<div class="ms-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="ms-head"><button type="button" class="ms-x" data-act="mClose" aria-label="Close">${X_ICO}</button><h2>${esc(title)}</h2><span class="ms-sp"></span></div>
<form class="ms-body" novalidate>${html}${foot ? `<div class="ms-foot">${foot}</div>` : ''}</form></div>`;
  o.addEventListener('mousedown', (e) => { if (e.target === o) mClose(); });
  document.body.appendChild(o); document.body.classList.add('ms-open');
  requestAnimationFrame(() => o.classList.add('on'));
  return $('form', o);
}
function mClose(now) {
  const o = $("#msheet"); if (!o) return;
  if (now !== true && now !== "leave" && o.dataset.guard) return leaveAsk(() => mClose("leave"));
  document.body.classList.remove("ms-open");
  if (now === true) return o.remove();
  o.classList.remove('on'); setTimeout(() => o.remove(), 220);
}
A.mClose = () => mClose();
document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; const la = $("#leaveAsk"); if (la) return la.remove(); if ($("#msheet") && !$("#overlay")) mClose(); });
const mSaveBtn = (label = 'Save') => `<button class="btn ms-save">${label}</button>`;
const mField = (label, input) => `<label class="mf"><span>${label}</span>${input}</label>`;
// a signed quote with a paid deposit: confirmed once (signature dialog) before its first change on this page
let mUnsign = '';
async function mSave(kind, d, patch, msg) {
  if (d._local) { d._local(patch); mClose(); if (msg) toast(msg); return; } // not saved yet (New job on a phone): kept on the page
  if (d._fromQuote) patch = { items: d.items, taxRate: d.taxRate, discountType: d.discountType, discountValue: d.discountValue, discountName: d.discountName || '', ...patch };
  if (kind === 'job' && d.seriesId) { // a repeating job's visit: this visit only, or this and the following ones
    if (!(await saveJobWithRepeat(d, patch, repeatFromHere(d), null, msg || 'Saved'))) { const b = $('#msheet .ms-save'); if (b) b.disabled = false; return; }
    mClose(); return refresh();
  }
  const put = (extra) => api('PUT', `/api/${kind}s/${d.id}`, { ...patch, ...extra, ...(mUnsign === d.id ? { removeSignature: true } : {}) });
  await (kind === 'quote' ? withChoice({ ...d, ...patch }, put) : put({})); // a quote with options: which one the client picked, if it's needed
  mClose(); toast(msg || 'Saved'); return refresh();
}
const onSubmit = (form, fn) => form.addEventListener('submit', async (e) => {
  e.preventDefault(); const b = $('.ms-save', form); if (b) b.disabled = true;
  try { await fn(new FormData(form)); } catch (x) { toast(x.message, true); if (b) b.disabled = false; }
});
/* ===== notes on a quote, job or invoice: text, files and photos, and where else each one shows. Internal: clients never get them ===== */
const NOTE_ICO = { pdf: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 17c2-1 4-4 4-7 0 3 2 5 4 6-3-.3-5.500 0-8 1z"/></svg>' };
const NOTE_LINK = { quote: [['jobs', 'Jobs']], job: [['invoices', 'Invoices']], invoice: [['jobs', 'Jobs']] };
const noteFile = (f) => `<a class="mnt-file" href="${esc(f.url)}" target="_blank" rel="noopener" title="${esc(f.name)}"><span class="mnt-thumb">${f.type === 'pdf' ? NOTE_ICO.pdf : `<img src="${esc(f.url)}" alt="" loading="lazy">`}</span><span class="mnt-name">${esc(f.name)}</span></a>`;
// notes linked here from the quote this job came from, this job's invoices, or the job this invoice came from
function linkedNotes(kind, d) {
  const from = (k, list, to) => (list || []).flatMap((x) => (x.noteEntries || []).filter((n) => (n.links || []).includes(to)).map((n) => ({ n, label: `${k} #${x.number}` })));
  if (kind === 'job') return [...from('Quote', (D.quotes || []).filter((q) => q.id === d.quoteId), 'jobs'), ...from('Invoice', (D.invoices || []).filter((i) => i.jobId === d.id), 'jobs')];
  if (kind === 'invoice') return from('Job', (D.jobs || []).filter((j) => j.id === d.jobId), 'invoices');
  return [];
}
const noteView = (n, head) => `<section class="mnt"><div class="mnt-h"><span><strong>${esc(n.by || 'Note')}</strong><small>Created ${esc(fmtStamp(n.at))}${head.label ? ` · from ${esc(head.label)}` : ''}</small></span>${head.edit || ''}</div>${n.text ? `<p class="mnt-text">${esc(n.text)}</p>` : ''}${noteFiles(n.files || [])}</section>`;
// Long photo lists show the first few, with a link that reveals the rest in place.
const NOTE_FILES_SHOWN = 6;
const noteFiles = (files) => {
  if (!files.length) return '';
  const more = files.length - NOTE_FILES_SHOWN;
  if (more <= 1) return `<div class="mnt-files">${files.map(noteFile).join('')}</div>`;
  const allImgs = files.slice(NOTE_FILES_SHOWN).every((f) => f.type !== 'pdf');
  return `<div class="mnt-files mnt-capped">${files.map(noteFile).join('')}</div><button type="button" class="link-btn mnt-more" data-mnt-more>View ${more} more ${allImgs ? 'images' : 'files'}</button>`;
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-mnt-more]'); if (!b) return;
  b.previousElementSibling?.classList.remove('mnt-capped'); b.remove();
});
function mNotesPane(kind, d, older = '') {
  const at = `data-kind="${kind}" data-id="${d.id}"`; const CAM = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.500"/></svg>';
  const pencil = (n) => `<button type="button" class="mnt-edit" data-act="mNoteEdit" ${at} data-note="${esc(n.id)}" aria-label="Edit note">${svgIcon('<path d="M17 3a2.850 2.850 0 0 1 4 4L7.500 20.500 2 22l1.500-5.500z"/>', 22)}</button>`;
  const own = (d.noteEntries || []); const linked = linkedNotes(kind, d);
  return `<div class="mnt-acts"><button type="button" class="btn alt mcv-noteb" data-act="mNoteEdit" ${at}>Add Note</button><label class="btn alt mnt-cam" aria-label="Take a photo for a new note">${CAM}<input type="file" accept="image/*" capture="environment" hidden data-note-cam data-kind="${kind}" data-id="${d.id}"></label></div>
${own.map((n) => noteView(n, { edit: pencil(n) })).join('')}${linked.map((x) => noteView(x.n, { label: x.label })).join('')}${older}${!own.length && !linked.length && !older ? '<p class="muted mnt-none">No notes yet. Clients never see these.</p>' : ''}`;
}
// desktop: the same notes and files beside the internal notes; this page's own notes have Edit and Delete (notes linked from another page are changed there)
const NOTE_TRASH = '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>';
const noteBtns = (kind, d, n) => `<span class="mnt-btns"><button type="button" class="icon-btn" data-act="noteEdit" data-kind="${kind}" data-id="${d.id}" data-note="${esc(n.id)}" title="Edit note" aria-label="Edit note">${svgIcon('<path d="M17 3a2.850 2.850 0 0 1 4 4L7.500 20.500 2 22l1.500-5.500z"/>', 18)}</button><button type="button" class="icon-btn" data-act="noteDel" data-kind="${kind}" data-id="${d.id}" data-note="${esc(n.id)}" title="Delete note" aria-label="Delete note">${svgIcon(NOTE_TRASH, 18)}</button></span>`;
const noteFilesCard = (kind, d) => { const own = d.noteEntries || []; const linked = linkedNotes(kind, d); return own.length || linked.length ? `<div class="qcard mnt-card"><div class="qcard-h"><h2>Notes and files</h2></div>${own.map((n) => noteView(n, { edit: noteBtns(kind, d, n) })).join('')}${linked.map((x) => noteView(x.n, { label: x.label })).join('')}</div>` : ''; };
A.noteDel = async (x) => {
  if (!confirm('Delete this note and its files? This can’t be undone.')) return;
  try { await api('DELETE', `/api/${x.kind}s/${x.id}/notes/${x.note}`); toast('Note deleted'); refresh(); } catch (e) { toast(e.message, true); }
};
// desktop: Edit note in a popup: the text, its files (remove any, add more) and which linked pages share it
A.noteEdit = (x) => {
  const d = byId(D[x.kind + 's'], x.id); const note = d && (d.noteEntries || []).find((n) => n.id === x.note); if (!note) return;
  const keep = [...(note.files || [])]; const added = []; const links = new Set(note.links || []);
  const tiles = () => `${keep.map((f, i) => `<div class="mnt-tile">${noteFile(f)}<button type="button" class="mnt-x" data-rm-keep="${i}" aria-label="Remove ${esc(f.name)}">${X_ICO}</button></div>`).join('')}${added.map((f, i) => `<div class="mnt-tile"><span class="mnt-file"><span class="mnt-thumb">${f.dataUrl.startsWith('data:image') ? `<img src="${f.dataUrl}" alt="">` : NOTE_ICO.pdf}</span><span class="mnt-name">${esc(f.name)}</span></span><button type="button" class="mnt-x" data-rm-add="${i}" aria-label="Remove ${esc(f.name)}">${X_ICO}</button></div>`).join('')}
<label class="mnt-add" title="Attach files and photos" aria-label="Attach files and photos">${svgIcon('<path d="M12 5v14M5 12h14"/>', 26)}<input type="file" accept="image/*,application/pdf" multiple hidden data-add></label>`;
  const mb = modal('Edit note', `<form class="nte-form" novalidate><label class="fl"><span>Note</span><textarea name="text" rows="4" maxlength="5000">${esc(note.text || '')}</textarea></label>
<h3 class="nte-h">Files and photos</h3><div class="mnt-tiles">${tiles()}</div>
${(NOTE_LINK[x.kind] || []).length ? `<h3 class="nte-h">Share with</h3>${NOTE_LINK[x.kind].map(([k, l]) => `<label class="chk-row"><input type="checkbox" name="link" value="${k}" ${links.has(k) ? 'checked' : ''}> ${l} for this ${x.kind}</label>`).join('')}` : ''}
<div class="foot"><button type="button" class="btn alt nte-del" data-del>Delete note</button><span class="nte-sp"></span><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`, true);
  const f = $('form', mb); const box = $('.mnt-tiles', f); const draw = () => { box.innerHTML = tiles(); };
  f.addEventListener('change', async (e) => { if (!e.target.matches('[data-add]')) return; try { for (const fl of e.target.files) { if (fl.size > 12e6) { toast(`${fl.name} is too large (12 MB at most)`, true); continue; } added.push(await noteRead(fl)); } draw(); } catch { toast('Couldn’t read that file', true); } });
  f.addEventListener('click', (e) => {
    const t = e.target.closest('[data-rm-keep], [data-rm-add], [data-del]'); if (!t) return; e.preventDefault();
    if (t.dataset.rmKeep !== undefined) { keep.splice(Number(t.dataset.rmKeep), 1); return draw(); }
    if (t.dataset.rmAdd !== undefined) { added.splice(Number(t.dataset.rmAdd), 1); return draw(); }
    closeModal(); A.noteDel(x);
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const text = f.text.value.trim(); if (!text && !keep.length && !added.length) return toast('Write a note or attach a file', true);
    const btn = $('.foot .btn:last-child', f); btn.disabled = true;
    try { await api('PUT', `/api/${x.kind}s/${d.id}/notes/${note.id}`, { text, add: added, keep: keep.map((fl) => fl.url), links: $$('[name=link]:checked', f).map((i) => i.value) }); closeModal(); toast('Note saved'); refresh(); }
    catch (err) { toast(err.message, true); btn.disabled = false; }
  });
};
// phones: a note's PDF or photo opens inside the app with a Back link, so nobody gets stuck outside it. pdf.js draws every page (iPhones often show only a PDF's first page in a frame); without it, the browser's own view
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const pdfjsReady = () => (window.pdfjsLib ? Promise.resolve(window.pdfjsLib) : new Promise((res, rej) => { const s = document.createElement('script'); s.src = PDFJS + 'pdf.min.js'; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; res(window.pdfjsLib); }; s.onerror = rej; document.head.append(s); }));
// a PDF also gets Share (the phone's share sheet: save to Files, print, mail), or a plain download where sharing files isn't offered
async function mFileView(url, name, isPdf) {
  const share = isPdf ? `<button type="button" class="mfv-share" data-url="${esc(url)}" data-name="${esc(name)}">${svgIcon('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>', 20)}<span>Share</span></button>` : '';
  const page = mPage(name, `<div class="mfv">${isPdf ? '<p class="muted mfv-wait">Opening…</p>' : `<img src="${esc(url)}" alt="${esc(name)}">`}</div>`, share); page.classList.add('mfv-page');
  $('.ms-x', page).innerHTML = `${CHEV('M15 18l-6-6 6-6')}<span>Back</span>`; $('.ms-x', page).classList.add('mfv-back'); if (!isPdf) return; const box = $('.mfv', page);
  try {
    const [lib, data] = await Promise.all([pdfjsReady(), fetch(url).then((r) => { if (!r.ok) throw new Error('not found'); return r.arrayBuffer(); })]);
    const pdf = await lib.getDocument({ data }).promise; box.innerHTML = ''; const dpr = Math.min(3, window.devicePixelRatio || 1);
    for (let n = 1; n <= pdf.numPages && page.isConnected; n++) {
      const pg = await pdf.getPage(n); const w = box.clientWidth || innerWidth; const v = pg.getViewport({ scale: (w / pg.getViewport({ scale: 1 }).width) * dpr });
      const c = document.createElement('canvas'); c.width = v.width; c.height = v.height; box.append(c); await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
    }
  } catch (e) { box.innerHTML = `<iframe src="${esc(url)}" title="${esc(name)}"></iframe><a class="mfv-open" href="${esc(url)}" target="_blank" rel="noopener">Open in browser</a>`; }
}
// on phones, every PDF link in the app opens here too (quotes, invoices, receipts, checklists): the installed app has no browser Back to leave a PDF tab
const PDF_HREF = /^\/(?:api\/.+\/pdf|uploads\/[\w.-]+\.pdf)(?:\?|$)/i;
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href]'); if (!a || !phoneMq.matches) return; const href = a.getAttribute('href');
  const note = a.classList.contains('mnt-file'); if (!note && !PDF_HREF.test(href)) return;
  e.preventDefault(); e.stopPropagation(); $$('details.menu[open]').forEach((x) => { x.open = false; });
  const label = note ? a.title : (a.title && !/^print|save/i.test(a.title) ? a.title : '') || (href.split('?')[0].split('/').pop() === 'pdf' ? 'PDF' : href.split('/').pop());
  mFileView(href, label || 'File', /\.pdf$|\/pdf(\?|$)/i.test(href));
}, true);
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('.mfv-share'); if (!b) return; const { url } = b.dataset; const name = /\.pdf$/i.test(b.dataset.name) ? b.dataset.name : `${b.dataset.name.replace(/[^\w-]+/g, '-') || 'document'}.pdf`;
  try {
    const blob = await (await fetch(url)).blob(); const file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file], title: b.dataset.name });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (x) { if (x && x.name !== 'AbortError') toast('Couldn’t share the PDF', true); }
});
const noteRead = async (f) => ({ name: f.name || 'photo.jpg', dataUrl: f.type.startsWith('image/') ? await resizeImage(f, 1800) : await readFileAsDataUrl(f) });
// Add note / Edit note, from the bottom
function mNotePage(kind, d, note, firstFiles = []) {
  const col = kind + 's'; const keep = [...((note && note.files) || [])]; const added = [...firstFiles]; const links = new Set((note && note.links) || []); const opts = NOTE_LINK[kind];
  const tiles = () => `<label class="mnt-add" aria-label="Attach files and photos">${svgIcon('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.500" cy="8.500" r="1.500"/><path d="M21 15l-5-5L5 21"/>', 26)}<input type="file" accept="image/*,application/pdf" multiple hidden data-add></label>
${keep.map((f, i) => `<div class="mnt-tile">${noteFile(f)}<button type="button" class="mnt-x" data-rm-keep="${i}" aria-label="Remove ${esc(f.name)}">${X_ICO}</button></div>`).join('')}${added.map((f, i) => `<div class="mnt-tile"><span class="mnt-file"><span class="mnt-thumb">${f.dataUrl.startsWith('data:image') ? `<img src="${f.dataUrl}" alt="">` : NOTE_ICO.pdf}</span><span class="mnt-name">${esc(f.name)}</span></span><button type="button" class="mnt-x" data-rm-add="${i}" aria-label="Remove ${esc(f.name)}">${X_ICO}</button></div>`).join('')}`;
  const page = mPage(note ? 'Edit note' : 'Add note', `<form class="pfm mnt-form" novalidate>${mField('Write a note to your team', `<textarea name="text" rows="2" placeholder=" ">${esc((note && note.text) || '')}</textarea>`)}
<div><h3 class="mnt-sh">Attach files &amp; photos</h3><div class="mnt-tiles">${tiles()}</div></div>
<div><h3 class="mnt-sh">Link note</h3><p class="muted mnt-sub">Share note internally on selected client work</p>${opts.map(([k, l]) => `<label class="mnt-link"><span>${l}</span><input type="checkbox" name="link" value="${k}" ${links.has(k) ? 'checked' : ''}></label>`).join('')}</div>
<div class="pfm-foot mnt-foot"><button class="btn">Save</button>${note ? `<button type="button" class="btn alt ms-more ms-del" data-del aria-label="Delete note" title="Delete note">${svgIcon('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>', 22)}</button>` : ''}</div></form>`, '', true);
  const f = $('form', page); const box = $('.mnt-tiles', f); const draw = () => { box.innerHTML = tiles(); };
  const done = async (msg) => { mPagesClose(); toast(msg); await refresh(); const t = $('.md-tabs [data-k="notes"]'); if (t) t.click(); };
  f.addEventListener('change', async (e) => { if (!e.target.matches('[data-add]')) return; try { for (const x of e.target.files) { if (x.size > 12e6) { toast(`${x.name} is too large (12 MB at most)`, true); continue; } added.push(await noteRead(x)); } draw(); } catch (err) { toast('Couldn’t read that file', true); } });
  f.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-rm-keep], [data-rm-add], [data-del]'); if (!t) return; e.preventDefault();
    if (t.dataset.rmKeep !== undefined) { keep.splice(Number(t.dataset.rmKeep), 1); return draw(); }
    if (t.dataset.rmAdd !== undefined) { added.splice(Number(t.dataset.rmAdd), 1); return draw(); }
    if (!confirm('Delete this note and its files?')) return; try { await api('DELETE', `/api/${col}/${d.id}/notes/${note.id}`); await done('Note deleted'); } catch (x) { toast(x.message, true); }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const text = f.text.value.trim(); if (!text && !keep.length && !added.length) return toast('Write a note or attach a file', true); const btn = $('.pfm-foot .btn', f); btn.disabled = true;
    const body = { text, add: added, links: $$('[name=link]:checked', f).map((x) => x.value) };
    try { if (note) await api('PUT', `/api/${col}/${d.id}/notes/${note.id}`, { ...body, keep: keep.map((x) => x.url) }); else await api('POST', `/api/${col}/${d.id}/notes`, body); await done(note ? 'Note saved' : 'Note added'); } catch (x) { toast(x.message, true); btn.disabled = false; }
  });
}
A.mNoteEdit = (x) => { const d = byId(D[x.kind + 's'], x.id); if (d) mNotePage(x.kind, d, x.note ? (d.noteEntries || []).find((n) => n.id === x.note) : null); };
document.addEventListener('change', async (e) => { const i = e.target; if (!i.matches || !i.matches('[data-note-cam]') || !i.files[0]) return; const d = byId(D[i.dataset.kind + 's'], i.dataset.id); try { const f = await noteRead(i.files[0]); i.value = ''; if (d) mNotePage(i.dataset.kind, d, null, [f]); } catch (x) { toast('Couldn’t read that photo', true); } });
// phones: Add line item: the business's products and services to pick from. A pick opens the line item filled in; + starts a blank one
function mItemPicker(kind, d, x) {
  const f = mSheet('Add line item', `<label class="mli-search">${svgIcon(ICONS.search, 22)}<input type="search" name="q" placeholder="Search line items" aria-label="Search line items" autocomplete="off"></label><div class="mli-list"></div>`, { full: true });
  f.classList.add('mli'); f.addEventListener('submit', (e) => e.preventDefault());
  $('#msheet .ms-sp').outerHTML = `<button type="button" class="ms-x mli-new" aria-label="Add a custom line item">${CHEV('M12 5v14M5 12h14')}</button>`;
  const open = (svc) => M_EDIT.item(kind, d, { ...x, chosen: true, svc });
  const draw = () => { const q = f.q.value.trim().toLowerCase(); const list = svcGrouped(D.services.filter((s) => !q || [s.name, s.description, s.category].join(' ').toLowerCase().includes(q)));
    $('.mli-list', f).innerHTML = svcRows(list, (s) => `<button type="button" class="mli-row" data-svc="${esc(s.id)}"><strong>${esc(s.name)}</strong><span class="mli-sub"><span>${esc(s.description || '')}</span><span>${money(s.price || 0)}</span></span></button>`, (c) => `<p class="mli-cat">${esc(c)}</p>`) || `<p class="muted mli-none">${D.services.length ? 'No line items match' : 'No products or services saved yet. Tap + to add a line item.'}</p>`; };
  draw(); f.q.addEventListener('input', draw);
  if (mxOn()) { $('.mli-list', f).insertAdjacentHTML('beforebegin', '<button type="button" class="mli-row mli-mx"><strong>+ Matrix item</strong><span class="mli-sub"><span>Sizes and colors, with a price for each size</span></span></button>'); $('.mli-mx', f).addEventListener('click', () => M_EDIT.item(kind, d, { ...x, chosen: true, mx: true })); }
  $('.mli-list', f).addEventListener('click', (e) => { const b = e.target.closest('[data-svc]'); if (b) open(b.dataset.svc); });
  $('#msheet .mli-new').addEventListener('click', () => open(''));
}
A.mEdit = (x) => {
  const kind = x.kind; const found = byId(D[kind + 's'], x.id); if (!found) return; const d = kind === 'job' ? jobDoc(found) : found;
  const open = () => M_EDIT[x.sec](kind, d, x);
  if (kind === 'quote' && d.signedAt && d.depositPaidAt && mUnsign !== d.id) return signatureDialog(() => { mUnsign = d.id; open(); });
  return open();
};
// $ / % amount pages: discount and required deposit
function mAmount(kind, d, { title, label, type, value, name, pct }) {
  const f = mSheet(title, `<div class="mseg" role="radiogroup">${[['percent', `${pct} (%)`], ['flat', 'Fixed ($)'], ...(name === 'deposit' ? [['products', 'Products + %']] : [])].map(([k, l]) => `<label><input type="radio" name="${name}Type" value="${k}" ${(type || 'flat') === k || (k === 'flat' && !['percent', 'products'].includes(type)) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
<label class="mf mf-amt"><span>${label}</span><span class="mf-in"><b class="pre">$</b><input name="${name}Value" type="number" inputmode="decimal" step="any" min="0" value="${Number(value) > 0 ? esc(value) : ''}" placeholder="0"><b class="suf">%</b><button type="button" class="mf-clear" aria-label="Clear">${X_ICO}</button></span></label>`, { full: true, foot: mSaveBtn() });
  const sync = () => f.classList.toggle('pct', f[name + 'Type'].value !== 'flat'); sync();
  if (name === 'deposit') f.insertAdjacentHTML('beforeend', '<p class="muted sm">Products + %: every item saved as a Product in Products &amp; services in full, plus this % of everything else (the labor).</p>');
  f.addEventListener('change', sync); $('.mf-clear', f).addEventListener('click', () => { f[name + 'Value'].value = ''; f[name + 'Value'].focus(); });
  setTimeout(() => f[name + 'Value'].focus(), 260);
  if (name === 'discount' && savedDiscs().length) { // quick pick: saves right away, with its name
    f.insertAdjacentHTML('afterbegin', `<p class="mnt-sh">Saved discounts</p><div class="ms-list m-disc">${savedDiscs().map((x, i) => `<button type="button" data-i="${i}"><span>${esc(x.name)}</span><span class="muted">${discAmt(x)}</span></button>`).join('')}</div><p class="mnt-sh">Or enter an amount</p>`);
    $('.m-disc', f).addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); const x = b && savedDiscs()[Number(b.dataset.i)]; if (x) mSave(kind, d, { discountType: x.type, discountValue: x.value, discountName: x.name }, 'Discount added').catch((err) => toast(err.message, true)); });
  }
  onSubmit(f, (fd) => mSave(kind, d, { [name + 'Type']: fd.get(name + 'Type'), [name + 'Value']: Math.max(0, Number(fd.get(name + 'Value')) || 0), ...(name === 'discount' ? { discountName: '' } : {}) }));
}
function mText(kind, d, title, name, placeholder, extra = '') {
  const f = mSheet(title, `${mField(title, `<textarea name="${name}" rows="6" placeholder="${esc(placeholder)}">${esc(d[name] || '')}</textarea>`)}${extra}`, { full: true, foot: mSaveBtn() });
  const t = f[name]; if (name === 'notes' || name === 'disclaimer') { t.parentElement.classList.add('ai-box'); t.insertAdjacentHTML('afterend', aiTextBar(kind, name)); }
  const grow = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  t.addEventListener('input', grow); setTimeout(() => { grow(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }, 260);
  return f;
}
const M_EDIT = {
  options: (kind, d) => mQuoteOptions(kind, d),
  details(kind, d) {
    const q = kind === 'quote';
    const f = mSheet(q ? 'Quote details' : 'Invoice details', `${mField(q ? 'Title' : 'Subject', `<input name="${q ? 'title' : 'subject'}" value="${esc((q ? d.title : d.subject) || '')}" maxlength="120">`)}
${mField('Client', `<select name="clientId">${clientOptions(d.clientId)}</select>`)}
${mField(q ? 'Quote #' : 'Invoice #', `<input name="number" value="${esc(d.number || '')}" maxlength="30">`)}
${q ? (d.estimateApprovedAt ? '' : switchRow('estimate', 'Send as an estimate first', estOn(d), ESTIMATE_NOTE) + switchRow('survey', 'Site visit', !!d.survey, 'With an estimate: the client books a visit before getting the quote.')) + mField('Status', `<select name="status">${['draft', 'sent', 'approved', 'declined'].map((s) => `<option value="${s}" ${d.status === s ? 'selected' : ''}>${Q_STATUS[s]}</option>`).join('')}</select>`) + (qHasOpts(d) ? mField('Client chose', `<select name="chosenOption"><option value="">Not yet</option>${d.options.map((o) => `<option value="${esc(o.id)}" ${d.chosenOption === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`) : '')
    : `${mField('Invoice for', `<select name="jobId">${invForOpts(invForSel(d))}</select>`)}
${mField('Issued', `<input type="date" name="issueDate" value="${esc(d.issueDate || '')}">`)}
${d.payPlan ? '<p class="muted">Due dates are set by the payment schedule on this invoice.</p>' : ''}${d.payPlan ? '' : mField('Payment terms', `<select name="paymentTerms">${TERMS.map(([k, l]) => `<option value="${k}" ${String(d.paymentTerms || 'custom') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}
${d.payPlan ? '' : mField('Due date', `<input type="date" name="dueDate" value="${esc(d.dueDate || '')}">`)}`}`, { full: true, foot: mSaveBtn() });
    if (!q) f.addEventListener('change', (e) => {
      if (!f.paymentTerms) return; const t = f.paymentTerms.value; // paid in stages: no terms of its own
      if ((e.target.name === 'paymentTerms' || e.target.name === 'issueDate') && t !== 'custom') f.dueDate.value = ymd(addDays(parseD(f.issueDate.value || ymd(new Date())), Number(t)));
      if (e.target.name === 'dueDate') f.paymentTerms.value = 'custom';
    });
    onSubmit(f, (fd) => { const b = Object.fromEntries(fd); if (!b.clientId) throw new Error('Choose a client'); return mSave(kind, d, q ? b : invForBody(b)); });
  },
  item(kind, d, x) {
    const i = x.i === '' || x.i === undefined ? -1 : Number(x.i);
    if ((i >= 0 && d.items[i] && d.items[i].matrix) || (i < 0 && x.mx)) return mMatrix(kind, d, i, x); // matrix line items
    if (i < 0 && !x.chosen) return mItemPicker(kind, d, x); // a new line starts from the list of services
    const svc = x.svc && D.services.find((s) => s.id === x.svc);
    const it = i >= 0 ? d.items[i] : svc ? { qty: 1, desc: svc.name, details: svc.description || '', ...svcLine(svc) } : { qty: 1 };
    const f = mSheet(i >= 0 ? 'Edit line item' : 'Add line item', `<div class="item-row m-item">${mField('Name', `<input class="desc" name="desc" list="mSvc" value="${esc(it.desc || '')}" maxlength="200" autocomplete="off">`)}
<datalist id="mSvc">${svcGrouped(D.services).map((s) => `<option value="${esc(s.name)}">`).join('')}</datalist>
<label class="mf"><span>Description</span><textarea class="details" name="details" rows="4">${esc(it.details || '')}</textarea>${aiOn() ? AI_BTN : ''}</label></div>
${mField('Unit cost', `<span class="mf-in"><b class="pre">$</b><input name="cost" type="number" inputmode="decimal" step="any" min="0" value="${it.cost ?? it.price ?? ''}" placeholder="0"></span>`)}
<div class="mseg mk-seg" role="radiogroup" aria-label="Markup type">${[['percent', 'Percent (%)'], ['flat', 'Fixed ($)']].map(([k, l]) => `<label><input type="radio" name="markupType" value="${k}" ${(it.markupType === 'flat') === (k === 'flat') ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
<label class="mf mf-mk${it.markupType === 'flat' ? ' flat' : ''}"><span>Markup</span><span class="mf-in"><b class="pre">$</b><input name="markup" type="number" inputmode="decimal" step="any" value="${it.markup ?? 0}"><b class="suf">%</b></span></label>
${mField('Quantity', `<input name="qty" type="number" inputmode="decimal" step="any" min="0" value="${esc(it.qty ?? 1)}">`)}
${kind === 'quote' && qHasOpts(d) ? mField('Option', `<select name="opt"><option value="">All options</option>${d.options.map((o) => `<option value="${esc(o.id)}" ${(i >= 0 ? it.opt : x.opt) === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`) : ''}
${i !== 0 && (d.items || []).length ? `<label class="mnt-link">Sub item of the line above<input type="checkbox" name="sub" ${it.sub ? 'checked' : ''}></label>` : ''}
${canAddCatalog() ? '<label class="mnt-link m-tocat" hidden>Also save to Products &amp; services<input type="checkbox" name="toCatalog" checked></label>' : ''}
<div class="m-total"><span>Total</span><strong class="m-tot"></strong></div>`, { full: true, foot: `${mSaveBtn('Save Line Item')}${i >= 0 ? `<button type="button" class="btn alt ms-more ms-del" data-act="mRmItem" aria-label="Delete line item" title="Delete line item">${svgIcon('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>', 22)}</button>` : ''}` });
    f._ctx = { kind, d, i };
    // unit price = cost plus markup (% of cost, or flat $ per unit), as on the desktop editor and the server
    const unit = () => { const c = Math.max(0, Number(f.cost.value) || 0); const m = Number(f.markup.value) || 0; return round2(f.markupType.value === 'flat' ? c + m : c * (1 + m / 100)); };
    const tot = () => { $('.m-tot', f).textContent = money(round2(unit() * (Number(f.qty.value) || 0))); }; tot();
    f.addEventListener('input', tot);
    $('.mk-seg', f).addEventListener('change', () => { $('.mf-mk', f).classList.toggle('flat', f.markupType.value === 'flat'); tot(); });
    const toCat = $('.m-tocat', f); const syncCat = () => { if (toCat) toCat.hidden = !newCatalogItems([{ desc: f.desc.value }]).length; }; // only for a name not in the catalog
    syncCat(); f.desc.addEventListener('input', syncCat);
    f.desc.addEventListener('change', () => { syncCat(); const s = D.services.find((v) => v.name === f.desc.value.trim()); if (!s) return; if (!f.cost.value) { const L = svcLine(s); f.cost.value = L.cost; f.markup.value = L.markup; f.querySelectorAll('[name=markupType]').forEach((r) => { r.checked = r.value === L.markupType; }); $('.mf-mk', f).classList.toggle('flat', L.markupType === 'flat'); } if (!f.details.value) f.details.value = s.description || ''; tot(); });
    onSubmit(f, async (fd) => {
      const desc = String(fd.get('desc')).trim(); if (!desc) throw new Error('Enter the item’s name');
      const cost = Math.max(0, Number(fd.get('cost')) || 0); const markup = Number(fd.get('markup')) || 0; const markupType = fd.get('markupType') === 'flat' ? 'flat' : 'percent';
      const { sub: _sub, ...was } = i >= 0 ? it : {}; const item = { ...was, ...(fd.get('sub') ? { sub: true } : {}), desc, details: String(fd.get('details')), qty: Number(fd.get('qty')) || 0, cost, markup, markupType, price: unit(), ...(fd.has('opt') ? { opt: String(fd.get('opt')) } : {}) };
      const items = [...(d.items || [])]; if (i >= 0) items[i] = item; else items.push(item);
      const cat = toCat && !toCat.hidden ? (f.toCatalog.checked ? 'add' : 'skip') : '';
      await mSave(kind, d, { items }, i >= 0 ? 'Line item saved' : 'Line item added');
      if (cat === 'skip') catSkipNames([item]); // unchecked: don't offer this name again
      if (cat === 'add') { try { await addToCatalog([item]); toast('Line item saved and added to Products & services'); } catch (x) { toast(x.message, true); } }
    });
    if (i < 0 && !svc) setTimeout(() => f.desc.focus(), 260);
  },
  discount: (kind, d) => mAmount(kind, d, { title: d.discount ? 'Edit discount' : 'Add discount', label: 'Discount', type: d.discountType, value: d.discountValue, name: 'discount', pct: 'Percent' }),
  deposit: (kind, d) => mAmount(kind, d, { title: 'Required deposit', label: 'Deposit', type: d.depositType, value: d.depositValue ?? d.depositFee, name: 'deposit', pct: 'Percent' }),
  tax(kind, d) {
    const rate = Number(d.taxRate) || 0;
    const f = mSheet(rate ? `Tax (${rate}%)` : 'Tax', `<div class="ms-list">${rate ? `<button type="button" data-k="change">${CHEV('M4 7h16M4 12h10M4 17h7')}Change tax rate</button><button type="button" data-k="remove">${X_ICO}Remove tax rate</button>` : `<button type="button" data-k="change">${CHEV('M12 5v14M5 12h14')}Add tax rate</button>`}</div>`);
    f.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      if (b.dataset.k === 'remove') return mSave(kind, d, { taxRate: 0 }, 'Tax removed').catch((x) => toast(x.message, true));
      const g = mSheet('Tax rate', mField('Tax rate', `<span class="mf-in"><input name="taxRate" type="number" inputmode="decimal" step="any" min="0" value="${rate || company.taxRate || ''}" placeholder="0"><b class="suf on">%</b></span>`), { full: true, foot: mSaveBtn() });
      setTimeout(() => g.taxRate.focus(), 260);
      onSubmit(g, (fd) => mSave(kind, d, { taxRate: Math.max(0, Number(fd.get('taxRate')) || 0) }, 'Tax rate saved'));
    });
  },
  payments(kind, d) {
    const f = mSheet('Client payments', `<div class="ms-sw">${planHas('onlinePayments') ? switchRow('allowCard', 'Accept card payments', d.allowCard !== 'off' && cardReady(), cardReady() ? '' : cardHint(), !cardReady()) : ''}${achSw(kind, d, 'Accept ')}
${planHas('zelle') ? switchRow('allowZelle', 'Accept Zelle', d.allowZelle !== 'off' && !!company.zelleRecipient, company.zelleRecipient ? '' : zelleHint(), !company.zelleRecipient) : ''}${payAppRows(d, 'Accept ')}${kind === 'invoice' ? partSw(d, 'Accept ') + tipSw(d, 'Accept ') + lateSw(d) : ''}</div>
<p class="muted ms-note">Changes here only apply to this ${kind}.</p>`, { foot: mSaveBtn() });
    onSubmit(f, (fd) => mSave(kind, d, Object.fromEntries(fd)));
  },
  clientView(kind, d) {
    const on = (k) => d[k] !== 'off';
    const f = mSheet('Client view', `<div class="ms-sw">${switchRow('showQty', 'Quantities', on('showQty'))}${switchRow('showUnit', 'Unit prices', on('showUnit'))}${switchRow('showLineTotals', 'Line item totals', on('showLineTotals'))}
${switchRow('showAccountBalance', 'Account balance', on('showAccountBalance'))}${switchRow('showLateStamp', 'Late stamp (if overdue)', on('showLateStamp'))}</div>`, { foot: mSaveBtn() });
    onSubmit(f, (fd) => mSave(kind, d, Object.fromEntries(fd)));
  },
  message(kind, d) { onSubmit(mText(kind, d, 'Client message', 'notes', `A message to your client, shown on the ${kind}`), (fd) => mSave(kind, d, { notes: fd.get('notes') }, 'Message saved')); },
  terms(kind, d) {
    const f = mText(kind, d, 'Contract / disclaimer', 'disclaimer', kind === 'quote' ? 'Terms the client agrees to, e.g. how long the quote is valid' : 'e.g. Payment terms, late fees, warranty',
      isAdminMe() ? `<label class="m-chk"><input type="checkbox" name="asDefault"> Use for all future ${kind}s</label>` : '');
    onSubmit(f, async (fd) => {
      const text = String(fd.get('disclaimer')).trim();
      if (fd.get('asDefault')) { await api('PUT', '/api/company', { [kind + 'Disclaimer']: text }); company[kind + 'Disclaimer'] = text; }
      return mSave(kind, d, { disclaimer: text }, 'Contract / disclaimer saved');
    });
  },
  notes(kind, d) { onSubmit(mText(kind, d, 'Internal notes', 'internalNotes', 'Leave a note for yourself or a team member. Clients never see this.'), (fd) => mSave(kind, d, { internalNotes: fd.get('internalNotes') }, 'Notes saved')); },
};
A.mRmItem = async (x, el) => {
  const { kind, d, i } = el.closest('form')._ctx;
  if ((d.items || []).length < 2 && !d._local) return toast('A ' + kind + ' needs at least one line item', true);
  if (!confirm(`Delete “${d.items[i].desc}”?`)) return;
  await mSave(kind, d, { items: d.items.filter((_, j) => j !== i) }, 'Line item deleted');
};
// ⋯: the page's other actions, in a sheet
A.mMore = (x) => {
  const q = x.kind === 'quote'; const d = byId(D[x.kind + 's'], x.id); const job = q && quoteJob(d);
  const canJob = q && d.status === 'approved' && !job && (!(d.depositFee > 0) || d.depositPaidAt);
  const item = (act, label, extra = '') => `<button type="button" data-act="${act}" data-id="${d.id}" ${extra}>${label}</button>`;
  const f = mSheet('More', `<div class="ms-list">${q ? `<a href="/p/quote/${d.token}">View as client</a>
${d.status === 'sent' ? item('approveQuote', 'Mark approved') : ''}
${['draft', 'sent', 'approved'].includes(d.status) ? item('mSignQuote', d.signedAt ? 'Collect another signature' : 'Collect signature') : ''}
${d.status !== 'declined' && d.depositFee > 0 && !d.depositPaidAt ? item('markDepositPaid', `Record deposit payment${d.zelleSentAt ? ` (${sentName(d)} sent)` : ''}`) : ''}
${canJob ? item('quoteToJob', 'Create job') : ''}${job ? `<a href="/jobs/edit?id=${job.id}" data-link>Go to job ${esc(job.number)}</a>` : ''}${item('copyQuote', 'Create similar quote')}`
    : `<a href="/invoices/view?id=${d.id}&preview=1" data-link>${d.status === 'paid' ? 'View receipt' : 'View invoice'}</a>${d.status !== 'paid' ? item('collectPayment', 'Collect payment') : ''}${d.status !== 'paid' && invBalance(d) > 0 ? item('payQr', 'Show pay QR code') : ''}${planHas('signatures') ? item('mSignInvoice', d.signedAt ? 'Collect another signature' : 'Collect signature') : ''}`}
<a href="/${x.kind}s/edit?id=${d.id}" data-link>Edit everything at once</a>
${item('delDoc', `Delete ${x.kind}`, `data-kind="${x.kind}" class="danger-text"`)}</div>`);
  f.addEventListener('click', (e) => { if (e.target.closest('a, button[data-act]')) mClose(true); });
};
A.mTab = (x, el) => { $$('.md-tabs button').forEach((b) => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); $$('.md-pane').forEach((p) => { p.hidden = p.dataset.pane !== x.k; }); };
const mTap = (kind, d, sec, inner, cls = '', extra = '') => `<button type="button" class="md-tap ${cls}" data-act="mEdit" data-kind="${kind}" data-id="${d.id}" data-sec="${sec}" ${extra}>${inner}</button>`;
const mRow = (l, v, cls = '') => `<div class="md-tr ${cls}"><span>${l}</span><span class="md-v">${v}</span></div>`;
const mTapRow = (kind, d, sec, l, v) => mTap(kind, d, sec, `<span>${l}</span><span class="md-v">${v}</span>`, 'md-tr');
const mTextSec = (kind, d, sec, title, text, empty) => mTap(kind, d, sec, `<span class="md-sh">${title}${ARROW}</span>${text ? `<span class="md-text">${esc(text)}</span>` : `<span class="md-text muted">${empty}</span>`}`, 'md-sec');
/* ===== phones: an invoice and its receipts, full screen inside the app (/invoices/view?id=…&preview=1, plus &receipt=<payment> for one receipt) ===== */
// the phone's status bar matches the dark header while it's open (render() puts it back)
const mpStatusBar = () => { const m = document.createElement('meta'); m.name = 'theme-color'; m.id = 'mpTheme'; m.content = getComputedStyle(document.documentElement).getPropertyValue('--side').trim(); document.head.append(m); };
const mpShell = (title, back, body) => `<div class="mprev"><header class="mp-top"><a href="${back}" data-link class="mp-back" aria-label="Back">${CHEV('M15 18l-6-6 6-6')}</a><h1>${title}</h1><span></span></header>
<div class="mp-logo">${company.logo ? `<img src="${esc(company.logo)}" alt="${esc(company.name || '')}">` : `<strong>${esc(company.name || '')}</strong>`}</div><div class="mp-body">${body}</div></div>`;
// the same ids as the Payments list and the receipt PDF
const invReceipts = (d) => {
  const list = (d.payments || []).map((p) => ({ id: p.id, amount: Number(p.amount) || 0, date: p.date, method: p.method, reference: p.reference, refunded: (p.refunds || []).reduce((s, r) => s + (r.status === 'failed' ? 0 : Number(r.amount) || 0), 0) }));
  if (d.depositApplied) list.push({ id: 'q-' + d.depositQuoteId, amount: d.depositApplied, date: d.depositAppliedAt, method: '', label: 'Deposit' });
  if (!list.length && d.status === 'paid' && d.paidAt) list.push({ id: 'i-' + d.id, amount: Number(d.paidAmount || d.total) || 0, date: d.paidAt, method: d.paymentMethod });
  return list.sort((a, b) => String(a.date).localeCompare(String(b.date)));
};
function mobileInvoicePreview(d) {
  const c = byId(D.clients, d.clientId) || {}; const receipts = invReceipts(d); const on = (k) => d[k] !== 'off';
  const items = (d.items || []).map((it) => `<div class="mp-item${it.sub ? ' sub' : ''}"><div><strong>${esc(it.desc)}</strong>${it.details ? `<small>${esc(it.details)}</small>` : ''}${!it.matrix && (on('showQty') || on('showUnit')) ? `<small>${[on('showQty') ? `Qty ${esc(it.qty)}` : '', on('showUnit') ? money(it.price) : ''].filter(Boolean).join(' × ')}</small>` : ''}</div>${on('showLineTotals') && !it.matrix ? `<span>${money(round2(it.qty * it.price))}</span>` : ''}</div>`).join('');
  const row = (l, v, cls = '') => `<div class="mp-row ${cls}"><span>${l}</span><span>${v}</span></div>`;
  const invoice = `<div class="mp-inv">${paidStamp(d)}<div class="mp-title"><h2>Invoice #${esc(d.number)}</h2>${iBadge(d.displayStatus || d.status)}</div>
<p class="mp-meta">Billed to ${esc(c.name || 'no client')}${d.subject ? ` · ${esc(d.subject)}` : ''}<br>Issued ${fmtDate((d.issueDate || '').slice(0, 10))} · Due ${d.dueDate && d.dueDate > d.issueDate ? fmtDate(d.dueDate) : 'upon receipt'}</p>
${items}<div class="mp-totals">${row('Subtotal', money(d.subtotal || 0))}${d.discount ? row(esc(discLabel(d)), '−' + money(d.discount)) : ''}${d.tax ? row(`Tax${Number(d.taxRate) ? ` (${d.taxRate}%)` : ''}`, money(d.tax)) : ''}${row('Total', money(d.total || 0), 'b')}${d.status === 'paid' ? '' : row('Balance due', money(invBalance(d)), 'b')}</div>
${d.notes ? `<p class="mp-note">${esc(d.notes)}</p>` : ''}${d.disclaimer ? `<p class="mp-note muted">${esc(d.disclaimer)}</p>` : ''}</div>`;
  const acc = (title, body) => `<details class="mp-acc"><summary>${title}${CHEV('M6 9l6 6 6-6')}</summary>${body}</details>`;
  const rcpt = receipts.map((r) => `<div class="mp-rcpt"><span>${money(r.amount)} on ${fmtDate(String(r.date).slice(0, 10))}</span><a class="btn alt" href="/invoices/view?id=${d.id}&preview=1&receipt=${encodeURIComponent(r.id)}" data-link>View</a></div>`).join('');
  return mpShell('Preview', `/invoices/view?id=${d.id}`, acc('View Invoice', invoice) + (receipts.length ? acc('Receipts', rcpt) : ''));
}
function mobileReceipt(d, id) {
  const r = invReceipts(d).find((x) => x.id === id); const back = `/invoices/view?id=${d.id}&preview=1`;
  if (!r) return mpShell('Receipt', back, '<p class="muted">This receipt isn’t available.</p>');
  const c = byId(D.clients, d.clientId) || {}; const row = (l, v) => (v ? `<div class="mp-row"><span>${l}</span><span>${esc(v)}</span></div>` : '');
  return mpShell('Receipt', back, `<div class="mp-acc mp-receipt"><small>Amount paid</small><strong class="mp-amt">${money(r.amount)}</strong>
${row('Date', fmtDate(String(r.date).slice(0, 10)))}${row('Paid by', c.name)}${row('Method', r.label || payLabel(r.method))}${row('Reference', r.reference)}${row('For', `Invoice #${d.number}`)}${r.refunded ? row('Refunded', money(r.refunded)) : ''}
<a class="btn alt mp-pdf" href="/api/payment-detail/${encodeURIComponent(r.id)}/pdf" download title="Receipt">Download PDF</a></div>`);
}
function mobileDocPage(kind, d) {
  if (mUnsign && mUnsign !== d.id) mUnsign = '';
  const q = kind === 'quote'; const c = byId(D.clients, d.clientId) || {};
  const job = q ? quoteJob(d) : byId(D.jobs, d.jobId); const st = q ? quoteStatus(d) : d.displayStatus || d.status;
  const canJob = q && d.status === 'approved' && !job && (!(d.depositFee > 0) || d.depositPaidAt);
  const second = q ? (job && job.createdAt ? ['Converted', job.createdAt] : d.status === 'approved' && d.respondedAt ? ['Approved', d.respondedAt] : d.sentAt ? ['Sent', d.sentAt] : null) : ['Due', d.dueDate];
  const btn = (act, label, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}" data-kind="${kind}" data-id="${d.id}">${label}</button>`;
  const acts = q ? [canJob ? btn('quoteToJob', 'Create Job') : '', btn('sendDoc', docSent(d) ? 'Resend' : 'Send')]
    : [d.status !== 'paid' ? btn('collectPayment', 'Collect Payment') : '', d.status !== 'paid' ? btn('sendDoc', docSent(d) ? 'Resend' : 'Send') : `<a class="btn" href="/invoices/view?id=${d.id}&preview=1" data-link>View Receipt</a>`, d.status === 'paid' ? btn('sendReceipt', 'Send Receipt') : ''];
  const itemTap = (it, i) => (it.mx ? mxLineHtml(d.items, it, i) : mTap(kind, d, 'item', mItemInner(d.items, it, i), `md-item${it.sub ? ' sub' : ''}`, `data-i="${i}"`));
  const opts = q && qHasOpts(d); // Good / Better / Best: the items in every option, then each option's own with its total and its own +
  const items = !opts ? (d.items || []).map(itemTap).join('') : [['', 'In every option'], ...d.options.map((o) => [o.id, o.name])].map(([id, name]) => {
    const list = (d.items || []).map((it, i) => [it, i]).filter(([it]) => (it.opt || '') === id); if (!id && !list.length) return ''; const t = id && (d.optionTotals || {})[id];
    return `<div class="mqo-h"><strong>${esc(name)}</strong>${id && id === d.recommended ? '<span class="qo-rec">Recommended</span>' : ''}${id && id === d.chosenOption ? '<span class="qo-rec ch">Chosen</span>' : ''}${t ? `<span class="mqo-t">${money(t.total)}</span>` : ''}</div>${list.map(([it, i]) => itemTap(it, i)).join('') || '<p class="muted md-empty">No line items in this option yet.</p>'}${id ? `<button type="button" class="md-tap mqo-add" data-act="mEdit" data-kind="quote" data-id="${d.id}" data-sec="item" data-i="" data-opt="${esc(id)}">+ Add to ${esc(name)}</button>` : ''}`;
  }).join('');
  const optSec = q && (planHas('quoteOptions') || opts) ? mTap(kind, d, 'options', `<span class="md-sh">Options${ARROW}</span><span class="md-text${opts ? '' : ' muted'}">${opts ? d.options.map((o) => esc(o.name)).join(' · ') : 'Offer Good / Better / Best options'}</span>`, 'md-sec') : '';
  const paid = q ? depositPaid(d) : 0; const pays = q ? [] : [...(d.payments || [])].sort((a, b) => a.date.localeCompare(b.date));
  const totals = (q && qHasOpts(d) ? mRow(d.chosenOption ? 'Client chose' : 'Totals for', esc(qShown(d).name)) : '') + mRow('Subtotal', money(d.subtotal || 0), 'b')
    + mTapRow(kind, d, 'discount', d.discount ? esc(discLabel(d)) : 'Discount', d.discount ? '−' + money(d.discount) : money(0))
    + mTapRow(kind, d, 'tax', `Tax${Number(d.taxRate) ? ` (${d.taxRate}%)` : ''}`, money(d.tax || 0))
    + mRow('Total', money(d.total || 0), 'grand')
    + (q ? (qHasOpts(d) ? '' : mTapRow(kind, d, 'deposit', 'Required deposit', money(d.depositFee || 0))) // with options, each option has its own deposit
      + (d.depositPaidAt ? mRow(payLink('q-' + d.id, 'Deposit collected', d.depositPaidAt), '−' + money(paid)) + mRow('Outstanding deposit', money(Math.max(0, round2((d.depositFee || 0) - paid)))) : '')
      : (d.depositApplied ? mRow(payLink('q-' + d.depositQuoteId, 'Deposit collected', d.depositAppliedAt), '−' + money(d.depositApplied)) : '')
      + (d.referralCredits || []).filter((r) => r.amount > 0).map((r) => mRow('Referral credit', '−' + money(r.amount))).join('')
      + pays.map((p) => mRow(payLink(p.id, 'Payment collected', p.date, ` · ${esc(payLabel(p.method))}`), '−' + money(p.amount))).join('')
      + (!pays.length && d.status === 'paid' && d.paidAt ? mRow(payLink('i-' + d.id, 'Paid', d.paidAt), '') : '')
      + mRow('Balance due', money(invBalance(d)), 'b'));
  const yes = (v) => (v ? 'Yes' : 'No');
  const lateRow = !q && lateFeesOn();
  const paySec = planHas('onlinePayments') || planHas('zelle') || lateRow ? mTap(kind, d, 'payments', `<span class="md-sh">Client payments${ARROW}</span>${planHas('onlinePayments') ? `<span class="md-kv"><small>Accept card payments</small>${yes(d.allowCard !== 'off' && cardReady())}</span>` : ''}${achOn(kind) ? `<span class="md-kv"><small>Accept bank payments (ACH)</small>${yes(d.allowAch !== 'off')}</span>` : ''}${planHas('zelle') ? `<span class="md-kv"><small>Accept Zelle</small>${yes(d.allowZelle !== 'off' && !!company.zelleRecipient)}</span>` : ''}${payAppsOn().map(([k, l]) => `<span class="md-kv"><small>Accept ${l}</small>${yes(d[k] !== 'off')}</span>`).join('')}${!q && partOn() ? `<span class="md-kv"><small>Accept partial payments</small>${yes(d.allowPartial === 'on')}</span>` : ''}${!q && tipsOn() ? `<span class="md-kv"><small>Accept tips</small>${yes(d.allowTips !== 'off')}</span>` : ''}${lateRow ? `<span class="md-kv"><small>Late fees</small>${yes(d.lateFee !== 'off')}</span>` : ''}`, 'md-sec') : '';
  const on = (k) => d[k] !== 'off';
  const viewSec = q ? '' : mTap(kind, d, 'clientView', `<span class="md-sh">Client view${ARROW}</span><span class="md-text muted">${[['showQty', 'Quantities'], ['showUnit', 'Unit prices'], ['showLineTotals', 'Line totals'], ['showAccountBalance', 'Account balance'], ['showLateStamp', 'Late stamp']].filter(([k]) => on(k)).map(([, l]) => l).join(', ') || 'Totals only'}</span>`, 'md-sec');
  return `<div class="mdoc"><a href="/${kind}s" data-link class="md-back" aria-label="Back to ${kind}s">${CHEV('M15 18l-6-6 6-6')}</a>
${q ? '' : paidStamp(d)}<div class="md-st">${q ? qBadge(st) : iBadge(st)}${d.signedAt ? `<span class="vsign">✓ Signed${d.signedName ? ' by ' + esc(d.signedName) : ''}</span>` : ''}</div>
${mTap(kind, d, 'details', `<span class="md-h">${q ? 'Quote' : 'Invoice'} #${esc(d.number)} for ${esc(c.name || 'no client')} ${q && qHasOpts(d) && !d.chosenOption ? `· ${d.options.length} options from ${money(Math.min(...Object.values(d.optionTotals || {}).map((t) => t.total)))}` : `for ${money(d.total || 0)}`}</span>${(q ? d.title : d.subject) ? `<span class="md-sub">${esc(q ? d.title : d.subject)}</span>` : ''}
<span class="md-dates"><span><small>${q ? 'Created' : 'Issued'}</small>${fmtDate(((q ? d.createdAt : d.issueDate) || '').slice(0, 10))}</span>${second && second[1] ? `<span><small>${second[0]}</small>${fmtDate(String(second[1]).slice(0, 10))}</span>` : ''}</span>`, 'md-head')}
<div class="md-acts">${acts.filter(Boolean).join('')}<button type="button" class="btn alt md-more" data-act="mMore" data-kind="${kind}" data-id="${d.id}" aria-label="More actions">⋯</button></div>
<div class="md-tabs" role="tablist"><button type="button" role="tab" class="on" aria-selected="true" data-act="mTab" data-k="doc">${q ? 'Quote' : 'Invoice'}</button><button type="button" role="tab" aria-selected="false" data-act="mTab" data-k="notes">Notes</button></div>
<div class="md-pane" data-pane="doc"><section class="md-block"><h2 class="md-sh">Product / Service</h2><div class="md-lh"><strong>Line items</strong><button type="button" class="md-plus" data-act="mEdit" data-kind="${kind}" data-id="${d.id}" data-sec="item" data-i="" aria-label="Add line item">${CHEV('M12 5v14M5 12h14')}</button></div>${items || '<p class="muted md-empty">No line items yet. Tap + to add one.</p>'}</section>
${optSec}<section class="md-block md-totals">${totals}</section>${q ? psQuoteCard(d, true) : psInvoiceCard(d, true) + designInvoiceCard(d, true)}${q ? `<section class="md-block md-est">${estCard(d, true)}</section>${verCard(d)}` : ''}${paySec}${viewSec}
${mTextSec(kind, d, 'message', 'Client message', d.notes, 'Add a message for the client')}
${mTextSec(kind, d, 'terms', 'Contract / disclaimer', d.disclaimer, 'Add a contract or disclaimer')}</div>
<div class="md-pane" data-pane="notes" hidden>${mNotesPane(kind, d, d.internalNotes ? mTextSec(kind, d, 'notes', 'Internal notes', d.internalNotes, '') : '')}</div>${q ? mPlaceCard(c, d) : ''}</div>`;
}
// phones, the quote page: a card at the bottom with the client's name and the property address, and a map button for driving directions
function mPlaceCard(c, d) {
  const p = docProp(c, d); const a = p ? propAddr(p) : d.address || c.address || '';
  if (!c.name && !a) return '';
  return `<section class="md-place"><span class="md-place-txt"><strong>${esc(c.name || 'No client')}</strong>${a ? `<span>${esc(a)}</span>` : '<span class="muted">No property address</span>'}</span>${a ? `<a class="md-place-map" href="${esc(dirUrl(a))}" target="_blank" rel="noopener" aria-label="Driving directions to ${esc(a)}" title="Driving directions">${svgIcon('<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>', 24)}</a>` : ''}</section>`;
}
phoneMq.addEventListener('change', () => { if (/^\/(quotes|invoices|jobs|services|clients(\/view)?|notifications|settings\/roles)(\/|$)/.test(curPath()) && !mOpenNow()) refresh(); });
// phones: Add client, a full-screen chooser: search, Create New Client, then clients by most recent activity (person or building
// icon, last activity and street, Lead marked). Its own layer, so it can open over a phone edit sheet without closing it.
function clientSheet({ onPick, onNew, current = '' }) {
  const ico = { person: QI('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'), company: QI('<path d="M4 21V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v17M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 7h3M8 11h3M8 15h3"/>') };
  const o = document.createElement('div'); o.className = 'mcs'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Add client');
  o.innerHTML = `<div class="mn-top"><button type="button" class="mn-x" data-mcs="close" aria-label="Close">${X_ICO}</button><h1>Add client</h1><span></span></div>
<div class="mcs-search"><label class="mcs-q">${svgIcon(ICONS.search, 22)}<input type="search" placeholder="Search clients" aria-label="Search clients" autocomplete="off"></label></div>
<div class="mcs-body">${onNew && canDo('clients.edit') ? '<button type="button" class="mn-select mcs-new" data-mcs="new">Create New Client</button>' : ''}<h2 class="mcs-h"></h2><div class="mcs-list"></div></div>`;
  document.body.appendChild(o); document.body.classList.add('ms-open');
  const close = () => { o.remove(); if (!$('#msheet')) document.body.classList.remove('ms-open'); };
  const input = $('input', o); const list = $('.mcs-list', o); const info = clientInfo();
  const company = (c) => !!(c.commercial || (c.company && c.name === c.company));
  const street = (c) => { const p = clientProps(c)[0]; return p ? [p.street1, p.street2].filter(Boolean).join(' ') : splitAddr(c.address).street; };
  const draw = () => {
    const t = input.value.trim().toLowerCase();
    const hits = D.clients.filter((c) => (!c.archived || c.id === current) && (!t || [c.name, c.company, c.email, c.phone, c.address, ...clientProps(c).map(propAddr)].some((v) => String(v || '').toLowerCase().includes(t))))
      .sort((a, b) => String((info[b.id] || {}).last || '').localeCompare(String((info[a.id] || {}).last || '')) || a.name.localeCompare(b.name));
    $('.mcs-h', o).textContent = t ? 'Results' : 'Recent clients';
    list.innerHTML = hits.map((c) => { const last = (info[c.id] || {}).last; const lead = !(info[c.id] || {}).active;
      return `<button type="button" class="mcs-row${c.id === current ? ' on' : ''}" data-id="${c.id}">${company(c) ? ico.company : ico.person}<span class="mcs-main"><strong>${esc(c.name)}</strong><span class="mcs-meta">${[last ? esc(parseD(last).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })) : '', esc(street(c))].filter(Boolean).join('<i>|</i>')}</span></span>${lead ? '<span class="mcs-lead">Lead<i></i></span>' : ''}</button>`; }).join('')
      || `<p class="muted ml-empty">${D.clients.length ? 'No clients match' : 'No clients yet'}</p>`;
  };
  draw(); input.addEventListener('input', draw); setTimeout(() => input.focus(), 50);
  o.addEventListener('click', (e) => {
    const r = e.target.closest('.mcs-row'); if (r) { close(); return onPick(byId(D.clients, r.dataset.id)); }
    const b = e.target.closest('[data-mcs]'); if (!b) return; close(); if (b.dataset.mcs === 'new') onNew(input.value.trim());
  });
  o.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}
// phones: a new quote, job or invoice starts with who it's for (Service for): Select Existing Client, or a new client typed in
// right here (first and last name, property address, phone and email), saved together with it
/* phones: New job, all on one page like the job page. Overview (title, instructions), Product / Service (line items, discount and tax
   kept here until the job is saved), Schedule (Schedule later, or days picked on the calendar: one day can repeat, more days are
   separate visits at the same times), and the team. Save is pinned at the bottom. */
const TEAM_ICO = () => QI('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>');
const mnJobHtml = (preset) => { const x = preset.jobExtra || {}; const d0 = preset.date || ymd(new Date());
  return `${mField('Instructions', `<textarea name="description" rows="3" placeholder="What the team needs to know for this job">${esc(x.description || '')}</textarea>`)}${canDo('jobs.edit') ? '<div class="mn-fq"></div>' : ''}
${canDo('jobs.prices') ? '<h2 class="mn-sh">Product / Service</h2><div class="mn-items"></div>' : ''}
<h2 class="mn-sh">Schedule</h2><label class="sw-row mn-later"><span>Schedule later</span><input type="checkbox" class="sw" name="later"><i></i></label>
<div class="mn-when"><div class="jv-cal mn-cal" aria-label="Days of the visits"></div><input type="hidden" name="date" value="">
<div class="mn-times" hidden><div class="m-two">${mField('Start time', '<input type="time" name="startTime" value="09:00">')}${mField('End time', '<input type="time" name="endTime" value="11:00" data-overnight>')}</div>
<label class="m-chk"><input type="checkbox" name="anytime"> Anytime${anytimeInfo()}</label><p class="muted mn-many" hidden></p></div>
<div class="mn-rep" hidden>${repeatCard({}, d0)}</div></div>
<button type="button" class="mn-row mn-tap mn-team">${TEAM_ICO()}<div class="mn-c"><strong>Team</strong><span class="mn-tnames"></span></div>${CHEV('M9 6l6 6-6 6')}</button>`; };
// a month calendar where any number of days can be picked (picked: a Set of yyyy-mm-dd)
function dayPicker(cal, picked, onChange, month) {
  const render = () => { const today = ymd(new Date()); const first = parseD(month + '-01'); const start = addDays(first, -first.getDay()); const cells = [];
    for (let n = 0; n < 42; n++) { const d = addDays(start, n); const k = ymd(d); if (n >= 35 && k.slice(0, 7) !== month) break; const on = picked.has(k);
      cells.push(`<button type="button" data-d="${k}" class="${on ? 'on' : ''}${k === today ? ' today' : ''}${k.slice(0, 7) !== month ? ' out' : ''}" aria-pressed="${on}" aria-label="${visitDay(k)}">${d.getDate()}</button>`); }
    cal.innerHTML = `<div class="jvc-top"><strong>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong><span><button type="button" class="jvc-nav" data-m="-1" aria-label="Previous month">‹</button><button type="button" class="jvc-nav" data-m="1" aria-label="Next month">›</button></span></div>
<div class="jvc-grid">${JV_DOW.map((x) => `<span class="jvc-dow">${x}</span>`).join('')}${cells.join('')}</div>`; };
  cal.addEventListener('click', (e) => {
    const nav = e.target.closest('.jvc-nav'); if (nav) { const d = parseD(month + '-01'); d.setMonth(d.getMonth() + Number(nav.dataset.m)); month = ymd(d).slice(0, 7); return render(); }
    const b = e.target.closest('[data-d]'); if (!b) return; const k = b.dataset.d;
    if (picked.has(k)) picked.delete(k); else { if (picked.size >= 60) return toast('A job can have up to 60 visits. For more, make one job per phase.', true); picked.add(k); }
    render(); onChange();
  });
  render();
}
function mnJobWire(f, preset, propOf) {
  const x = preset.jobExtra || {};
  const picked = new Set(preset.date ? [preset.date] : []);
  let team = x.staffIds ? [...x.staffIds] : me && me.staffId && byId(D.staff, me.staffId) ? [me.staffId] : [];
  // line items until the job is saved: the phone's line item, discount and tax pages save into this (mSave sees _local)
  const draft = { items: [], discountType: 'flat', discountValue: 0, discountName: '', _local: (patch) => { if ('taxRate' in patch) draft._taxSet = true; Object.assign(draft, patch); drawItems(); } };
  const rateNow = () => { if (draft._taxSet) return Number(draft.taxRate) || 0; const p = propOf(); return Number(p && p.taxRate != null && p.taxRate !== '' ? p.taxRate : company.taxRate) || 0; };
  const sums = () => { const sub = round2(draft.items.filter((i) => !i.matrix).reduce((t, i) => t + (Number(i.qty) || 0) * (Number(i.price) || 0), 0)); const dv = Math.max(0, Number(draft.discountValue) || 0);
    const disc = Math.min(sub, round2(draft.discountType === 'percent' ? sub * dv / 100 : dv)); const rate = rateNow(); const tax = round2((sub - disc) * rate / 100); return { sub, disc, rate, tax, total: round2(sub - disc + tax) }; };
  const box = $('.mn-items', f);
  const drawItems = () => { if (!box) return; const its = draft.items; const t = sums();
    box.innerHTML = `<div class="md-lh"><strong>Line items</strong><button type="button" class="md-plus" data-mi="add" aria-label="Add line item">${CHEV('M12 5v14M5 12h14')}</button></div>
${its.map((it, i) => (it.mx ? mxLineHtml(its, it, i) : `<button type="button" class="md-tap md-item${it.sub ? ' sub' : ''}" data-mi="${i}">${mItemInner(its, it, i)}</button>`)).join('')}
<div class="md-totals">${mRow('Subtotal', money(t.sub), 'b')}<button type="button" class="md-tap md-tr" data-mi="discount"><span>${t.disc ? esc(discLabel(draft)) : 'Discount'}</span><span class="md-v">${t.disc ? '−' + money(t.disc) : money(0)}</span></button>
<button type="button" class="md-tap md-tr" data-mi="tax"><span>Tax${t.rate ? ` (${t.rate}%)` : ''}</span><span class="md-v">${money(t.tax)}</span></button>${mRow('Total', money(t.total), 'grand')}</div>`; };
  if (box) box.addEventListener('click', (e) => { const b = e.target.closest('[data-mi]'); if (!b) return; const k = b.dataset.mi;
    if (k === 'add') return M_EDIT.item('job', draft, { i: '' });
    if (k === 'discount') return M_EDIT.discount('job', draft);
    if (k === 'tax') { draft.taxRate = rateNow(); return M_EDIT.tax('job', draft); }
    M_EDIT.item('job', draft, { i: k }); });
  // the schedule: Schedule later hides it; one day shows Repeats, two or more are separate visits at the same times
  const when = $('.mn-when', f); const times = $('.mn-times', f); const repBox = $('.mn-rep', f); const many = $('.mn-many', f);
  const sync = () => { const n = picked.size; when.hidden = f.later.checked; times.hidden = !n; repBox.hidden = n !== 1;
    f.date.value = [...picked].sort()[0] || '';
    if (n !== 1 && f.rpFreq && f.rpFreq.value) { f.rpFreq.value = ''; f.rpFreq.dispatchEvent(new Event('change', { bubbles: true })); }
    many.hidden = n < 2; many.textContent = `${n} visits, each at these times. You can change a visit’s times on the job afterwards.`;
    const any = f.anytime.checked; f.startTime.disabled = f.endTime.disabled = any; };
  dayPicker($('.mn-cal', f), picked, () => { sync(); f.date.dispatchEvent(new Event('change', { bubbles: true })); }, (preset.date || ymd(new Date())).slice(0, 7));
  f.later.addEventListener('change', sync); f.anytime.addEventListener('change', sync); sync();
  const drawTeam = () => { $('.mn-tnames', f).textContent = team.map((id) => (byId(D.staff, id) || {}).name).filter(Boolean).join(', ') || 'Assign team members'; };
  $('.mn-team', f).addEventListener('click', () => {
    const list = D.staff.filter((s) => s.status !== 'deactivated');
    const g = mSheet('Assigned team', `<div class="m-team">${list.map((s) => `<label class="m-chk"><input type="checkbox" name="staff" value="${s.id}" ${team.includes(s.id) ? 'checked' : ''}>${avatarHtml(s, 32)}<span>${esc(s.name)}</span></label>`).join('') || '<p class="muted">Add team members on Manage Team first.</p>'}</div>`, { foot: list.length ? mSaveBtn('Done') : '' });
    onSubmit(g, (fd) => { team = fd.getAll('staff'); mClose(); drawTeam(); });
  });
  drawTeam(); drawItems();
  return {
    drawItems,
    fromQuote: (qt) => { Object.assign(draft, { items: quoteJobItems(qt), taxRate: qt.taxRate, discountType: qt.discountType || 'flat', discountValue: qt.discountValue || 0, discountName: qt.discountName || '' }); draft._taxSet = true; drawItems(); },
    // the line items, tax and discount (nothing when there are none: a job from a quote then gets the quote's)
    priced: () => (draft.items.length ? { items: draft.items, taxRate: rateNow(), discountType: draft.discountType, discountValue: Number(draft.discountValue) || 0, discountName: draft.discountName || '' } : {}),
    // the days and times as the server takes them, and the Repeats rule; null (with a message) when something's missing
    schedule: () => {
      const desc = f.description.value.trim(); const staffIds = [...team];
      if (f.later.checked) return { body: { date: '', startTime: '', endTime: '', anytime: false, staffIds, description: desc }, rule: null };
      const days = [...picked].sort(); if (!days.length) { toast('Pick a day on the calendar, or turn on Schedule later', true); return null; }
      const any = f.anytime.checked; const st = any ? '' : f.startTime.value; const et = any ? '' : f.endTime.value;
      if (!any && !(st && et)) { toast('Enter a start and end time, or tick Anytime', true); return null; }
      const body = { date: days[0], startTime: st, endTime: et, anytime: any, staffIds, description: desc, ...(days.length > 1 ? { days: days.map((d) => ({ date: d, startTime: st, endTime: et, anytime: any })) } : {}) };
      if (!jobScheduleOk('', body)) return null; // end before start, overlaps, time off, holidays, working hours
      return { body, rule: days.length === 1 ? readRepeat(f) : null };
    },
  };
}
function mobileNew(kind, main, preset) {
  const q = kind === 'quote'; const job = kind === 'job'; const newOk = canDo('clients.edit');
  const ic = { contact: cvIcons().contact, pin: PI.pin, mail: cvIcons().mail, search: svgIcon(ICONS.search, 22),
    phone: QI('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>') };
  let client = byId(D.clients, preset.clientId) || null; let prop = null;
  const onlyProp = () => { const ps = clientProps(client); prop = ps.find((p) => p.id === qp('property')) || (ps.length === 1 ? ps[0] : null); };
  if (client) onlyProp();
  main.innerHTML = `<div class="mdoc mnew${job ? ' mnjob' : ''}"><div class="mn-top"><a href="/${kind}s" data-link class="mn-x" aria-label="Close">${X_ICO}</a><h1>New ${kind}</h1><span></span></div>
<form class="mnew-f" novalidate><h2 class="mn-sh">Service for</h2><div class="mn-who"></div><h2 class="mn-sh">Overview</h2>
${mField(kind === 'invoice' ? 'Subject' : 'Title', `<input name="${kind === 'invoice' ? 'subject' : 'title'}" maxlength="120" placeholder="${q ? 'e.g. Backyard cleanup' : job ? 'e.g. Streamer Install' : 'e.g. Camera System Install'}" value="${esc((preset.copy || {})[kind === 'invoice' ? 'subject' : 'title'] || '')}">`)}
${job ? mnJobHtml(preset) : ''}${q ? estCard(preset.copy || {}) : ''}
<button class="btn ms-save${job ? ' mn-pin' : ''}">Save</button>${q && (planHas('snapQuote') || canDo('quotes')) ? `<button class="btn alt ms-snap" data-snap="1">${svgIcon(SNAP_CAM, 20)}<span>Snap to quote: draft from photos</span></button>` : ''}${job ? '' : '<p class="muted mn-next">You’ll add line items next.</p>'}</form></div>`;
  const f = $('form', main); const who = $('.mn-who', f); if (job) wireRepeat(f);
  const J = job ? mnJobWire(f, preset, () => prop) : null; // New job: line items, schedule and team before the first save
  let fromQ = null; const fq = $('.mn-fq', f); // New job → From quote: the job gets the quote's line items, tax and discount when saved
  const drawQ = () => { if (!fq) return; if (fromQ && client && fromQ.clientId !== client.id) fromQ = null; const l = jobFromQuotes(client && client.id, fromQ && fromQ.id);
    fq.innerHTML = l.length ? mField('From quote', `<select name="quoteId">${jobQuoteOpts(client && client.id, fromQ && fromQ.id)}</select>`) : ''; };
  if (fq) fq.addEventListener('change', (e) => { if (e.target.name !== 'quoteId') return; fromQ = byId(D.quotes, e.target.value);
    if (fromQ) { client = byId(D.clients, fromQ.clientId) || client; onlyProp(); const qp2 = clientProps(client).find((x) => x.id === fromQ.propertyId); if (qp2) prop = qp2; if (!f.title.value.trim()) f.title.value = fromQ.title || ''; if (J) J.fromQuote(fromQ); } draw(); });
  const draw = () => {
    drawQ(); if (J) J.drawItems(); // a property's own tax rate
    if (client) {
      const ps = clientProps(client);
      who.innerHTML = `<div class="mn-card"><div class="mn-row">${ic.contact}<div class="mn-c"><strong>${esc(client.name)}</strong>${client.company && client.company !== client.name ? `<span>${esc(client.company)}</span>` : ''}</div><button type="button" class="mf-clear" data-mn="clear" aria-label="Choose a different client">${X_ICO}</button></div>
<button type="button" class="mn-row mn-tap" data-mn="prop" ${ps.length > 1 ? '' : 'disabled'}>${ic.pin}<div class="mn-c">${prop ? `${prop.name ? `<strong>${esc(prop.name)}</strong>` : ''}<span>${esc(propAddr(prop))}</span>` : ps.length ? '<span class="mn-link">Select a property</span>' : '<span class="muted">No property address on file</span>'}</div>${ps.length > 1 ? CHEV('M9 6l6 6-6 6') : ''}</button>
${client.phone ? `<div class="mn-row">${ic.phone}<div class="mn-c"><span>${esc(client.phone)}</span></div></div>` : ''}${client.email ? `<div class="mn-row">${ic.mail}<div class="mn-c"><span>${esc(client.email)}</span></div></div>` : ''}</div>`;
    } else {
      who.innerHTML = `<button type="button" class="mn-select" data-mn="pick">${ic.search}Select Existing Client</button>
${newOk ? `<div class="mn-row">${ic.contact}<div class="mn-stack"><input name="firstName" placeholder="First name" autocomplete="off" aria-label="First name"><input name="lastName" placeholder="Last name" autocomplete="off" aria-label="Last name"></div></div>
<div class="mn-row">${ic.pin}<input name="address" placeholder="Property address" autocomplete="off" aria-label="Property address"></div>
<div class="mn-row">${ic.phone}<button type="button" class="mn-add" data-mn="phone">Add Phone Number</button></div>
<div class="mn-row">${ic.mail}<button type="button" class="mn-add" data-mn="email">Add Email</button></div>` : ''}`;
    }
  };
  const propSheet = () => {
    const ps = clientProps(client); const s = mSheet('Select a property', `<div class="mn-list">${ps.map((p) => `<button type="button" class="mn-opt${prop && prop.id === p.id ? ' on' : ''}" data-id="${esc(p.id)}">${ic.pin}<span><strong>${esc(p.name || p.street1)}</strong><span class="muted">${esc(propAddr(p))}</span></span></button>`).join('')}</div>`, { full: true });
    $$('.mn-opt', s).forEach((b) => b.addEventListener('click', () => { prop = ps.find((p) => p.id === b.dataset.id); mClose(); draw(); }));
  };
  const pickSheet = () => clientSheet({
    onPick: (c) => { client = c; onlyProp(); draw(); if (!prop && clientProps(client).length > 1) setTimeout(propSheet, 200); },
    onNew: (typed) => { client = null; prop = null; draw(); const w = typed.split(/\s+/).filter(Boolean); if (f.firstName) { f.firstName.value = w[0] || ''; f.lastName.value = w.slice(1).join(' '); (w.length ? f.address : f.firstName).focus(); } }, // the name fields here are the new client
  });
  who.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mn]'); if (!b) return; const k = b.dataset.mn;
    if (k === 'pick') return pickSheet();
    if (k === 'prop') return propSheet();
    if (k === 'clear') { client = null; prop = null; return draw(); }
    const i = document.createElement('input'); i.name = k; i.type = k === 'phone' ? 'tel' : 'email'; i.placeholder = k === 'phone' ? 'Phone number' : 'Email'; i.setAttribute('aria-label', i.placeholder); b.replaceWith(i); i.focus(); // Add Phone Number / Add Email
  });
  draw();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = (n) => (f[n] ? f[n].value.trim() : '');
    if (job && !v('title')) return toast('Enter the job title', true);
    const sched = J ? J.schedule() : null; if (J && !sched) return; // the days, times and team, checked before a new client is made
    if (!client && !(v('firstName') || v('lastName'))) return toast('Select an existing client, or enter the new client’s name', true);
    if (client && !prop && clientProps(client).length > 1) { toast('Choose the property this is for', true); return propSheet(); }
    if (v('email') && !f.email.checkValidity()) return toast('Check the email address', true);
    const btn = $('.ms-save', f); btn.disabled = true;
    try {
      if (!client) { // the new client, with the address as their property
        const a = v('address'); const p = a ? propFromAddr(a, rid()) : null;
        client = await api('POST', '/api/clients', { firstName: v('firstName'), lastName: v('lastName'), name: [v('firstName'), v('lastName')].filter(Boolean).join(' '), phone: v('phone'), email: v('email'), address: a, properties: p ? [p] : [] });
        D.clients.push(client); prop = p; draw(); // a retry after a failed save below uses this client
      }
      const where = { address: prop ? propAddr(prop) : client.address || '', propertyId: prop ? prop.id : '', ...(prop && prop.taxRate != null && prop.taxRate !== '' ? { taxRate: Number(prop.taxRate) } : {}) };
      const b = { clientId: client.id, [kind === 'invoice' ? 'subject' : 'title']: v(kind === 'invoice' ? 'subject' : 'title') };
      if (q) { b.estimate = !!($('input.sw[name=estimate]', f) || {}).checked; b.survey = b.estimate && !!($('input.sw[name=survey]', f) || {}).checked; b.rangePct = Number(($('[name=rangePct]', f) || {}).value) || 0; } // Estimate and Site visit: chosen before the first save
      if (q && e.submitter && e.submitter.dataset.snap) { btn.disabled = false; return A.snapQuote({ clientId: client.id, ...where }); } // Snap to quote: the draft is made from the photos
      if (job) {
        const extra = preset.jobExtra && client.id === preset.clientId ? preset.jobExtra : {}; // from a site visit: its address and notes (its team is already on the form)
        const saved = await saveJobWithRepeat({}, { ...where, ...extra, ...b, ...(fromQ ? { quoteId: fromQ.id } : {}), ...sched.body, ...J.priced(where), status: 'scheduled' }, sched.rule, f); // with its Repeats settings
        return navigate('/jobs/edit?id=' + saved.id);
      }
      const cp = preset.copy; // Create Similar Quote / Invoice: the original's line items, prices and messages (the address and tax from this client's property)
      const saved = await api('POST', `/api/${kind}s`, { items: [], disclaimer: q ? company.quoteDisclaimer ?? DEFAULT_DISCLAIMER : company.invoiceDisclaimer ?? '', ...(cp || {}), ...b, ...where, ...(q ? {} : { paymentTerms: client.paymentTerms || '0', dueDate: ymd(addDays(new Date(), Number(client.paymentTerms) || 0)), ...(preset.visitId ? { visitId: preset.visitId, ...(cp && cp.notes ? {} : { notes: invForNotes('v:' + preset.visitId) }) } : {}) }) });
      await navigate(`/${kind}s/view?id=${saved.id}`);
      if (!cp) A.mEdit({ kind, id: saved.id, sec: 'item', i: '' });
    } catch (x) { toast(x.message, true); btn.disabled = false; }
  });
}
/* ===== phones: Quotes, Jobs and Invoices as a simple list: search, status chips, then a row per record
   (client · date | amount | title · status). "+ New …" next to the title starts a new one. ===== */
const mAmt = (n) => (n >= 1000 ? moneyShort(n) : '$' + Math.round(n || 0).toLocaleString());
const mDay = (s) => {
  if (!s) return ''; const d = String(s).slice(0, 10); const off = (n) => ymd(addDays(new Date(), n));
  return d === off(0) ? 'Today' : d === off(-1) ? 'Yesterday' : d === off(1) ? 'Tomorrow' : parseD(d).toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
};
let mlState = null;
function mobileList(main, o) {
  mlState = o; const st = o.status;
  const chips = [...o.statuses].sort((a, b) => (b[0] === st) - (a[0] === st)); // the chosen one first
  const rows = [...o.list].sort((a, b) => String(o.date(b) || '').localeCompare(String(o.date(a) || '')));
  main.innerHTML = `<div class="mlist"><div class="ml-top"><h1 class="ml-h">${o.title}</h1>${o.newAct ? `<button type="button" class="ml-new ${o.newCls || ''}" data-act="${o.newAct}">${CHEV('M12 5v14M5 12h14')}New ${o.one}</button>` : ''}</div>${o.banner || ''}
<label class="ml-search">${svgIcon(ICONS.search, 22)}<input type="search" id="mlq" placeholder="Search ${o.plural}" value="${esc(o.q)}" aria-label="Search ${o.plural}"></label>
<div class="ml-chips" role="group" aria-label="Filter by status">${chips.map(([k, l]) => `<button type="button" class="ml-chip${k === st ? ' on' : ''}" data-act="mlChip" data-k="${k === st ? 'all' : k}" aria-pressed="${k === st}">${esc(l)}${k === st ? `<span class="ml-x" aria-label="Clear filter">${X_ICO}</span>` : ''}</button>`).join('')}</div>
<h2 class="ml-sub">${st !== 'all' ? `${esc((o.statuses.find(([k]) => k === st) || [, ''])[1])} ${o.plural}` : o.q ? 'Results' : `Recent ${o.plural}`}</h2>
<div class="ml-rows">${rows.map((x) => { const r = o.row(x); return swWrap(o.swipe ? srSwipeActs(o.swipe(x)) : '', `<button type="button" class="ml-row" data-act="mlOpen" data-href="${esc(r.href)}"><span class="ml-ic">${svgIcon(NAV_ICONS[o.path], 24)}</span>
<span class="ml-main"><strong>${esc(r.name)}</strong><span class="ml-meta">${[r.date, r.amount, r.title ? esc(r.title) : ''].filter(Boolean).join('<i>|</i>')}</span></span>
<span class="ml-st"><span>${esc(r.label)}</span><i class="cstatus ${r.cls}"></i></span></button>`); }).join('') || `<p class="muted ml-empty">${o.list.length || o.q || st !== 'all' ? `No ${o.plural} match` : `No ${o.plural} yet`}</p>`}</div></div>`;
  srSwipe($('.ml-rows', main)); // swipe a row left for its buttons (o.swipe says which record it is)
  let t; $('#mlq').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(async () => { o.onQ(e.target.value); await refresh(); const i = $('#mlq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
}
A.mlChip = (x) => { mlState.onStatus(x.k); refresh(); };
A.mlOpen = (x) => navigate(x.href);

/* ===== Search (the phone tab bar's Search): recently active clients, quotes, jobs and invoices, newest first, and a search across them.
   The tabs narrow it to one kind (Quotes includes estimates, Jobs includes site visits). Each kind shows only when this login can open its page. Typing also lists matching pages and settings. ===== */
let srState = { q: '', type: '' };
// the last thing that happened to a record (there's no "last changed" date): created, sent, approved, signed, paid, completed, or a visit that's been
const srAt = (x, extra = []) => { const now = new Date().toISOString(); return [x.createdAt, x.sentAt, x.approvedAt, x.signedAt, x.declinedAt, x.paidAt, x.completedAt, ...extra].filter((s) => s && String(s) <= now).map(String).sort().pop() || ''; };
const srAmt = (n) => '$' + Math.round(n || 0).toLocaleString('en-US');
const srOn = (s) => (s ? parseD(String(s).slice(0, 10)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
// each row says why it matters on its right: "sent 8 days ago", "24 days, no reply", "paid Nov 22", "5 days past due"
const srAgo = (n) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);
function srQuoteNote(q, st) {
  if (st === 'sent' || st === 'estimate') { const n = daysSince(qSentOn(q)); return n >= 14 ? [`${n} days, no reply`, 'bad'] : [(st === 'estimate' ? 'estimate sent ' : 'sent ') + srAgo(n), 'warn']; }
  if (st === 'approved') return [q.approvedAt ? 'approved ' + srOn(q.approvedAt) : 'Approved', 'ok'];
  if (st === 'declined') return ['Declined', 'bad'];
  return [Q_STATUS[st] || st, ''];
}
function srInvNote(i) {
  const st = i.displayStatus;
  if (st === 'paid') return [i.paidAt ? 'paid ' + srOn(i.paidAt) : 'Paid', 'ok'];
  if (st === 'overdue') { const n = daysSince(String(i.dueDate || '').slice(0, 10)); return [n ? `${n} day${n === 1 ? '' : 's'} past due` : 'Past due', 'bad']; }
  if (st === 'sent' || st === 'partial') return [(st === 'partial' ? 'partly paid · ' : '') + (i.dueDate ? 'due ' + srOn(i.dueDate) : 'Awaiting payment'), 'warn'];
  return [I_STATUS[st] || st, ''];
}
function srItems() {
  const can = (p) => memberCan(p) && !planLocked(p);
  const cn = (id) => { const c = byId(D.clients, id); return c ? c.name || c.company || '' : ''; };
  const words = (...a) => a.filter((x) => x != null && x !== '').join(' ').toLowerCase();
  const sub = (kind, num, title) => [`${kind} ${num || ''}`.trim(), title].filter(Boolean).join(' · ');
  const out = [];
  if (can('/clients')) D.clients.filter((c) => !c.archived).forEach((c) => out.push({ type: 'clients', col: 'clients', id: c.id, at: srAt(c), name: c.name || c.company, sub: c.address ? splitAddr(c.address).street : c.phone ? fmtUsPhone(c.phone) : '', href: '/clients/view?id=' + c.id, words: words(c.name, c.company, c.email, c.phone, c.address) }));
  // estimates live with quotes (a quote sent as an estimate first): labelled Estimate until the client approves it
  if (can('/quotes')) D.quotes.forEach((q) => { const st = quoteStatus(q); const [note, tone] = srQuoteNote(q, st); const kind = q.estimate && !q.estimateApprovedAt ? 'Estimate' : 'Quote'; out.push({ type: 'quotes', col: 'quotes', id: q.id, word: kind, archived: !!q.archived, st, at: srAt(q), waitSince: qSentOn(q), name: cn(q.clientId) || `${kind} #${q.number}`, sub: sub(kind, q.number, q.title), amt: srAmt(q.total), note: q.archived ? 'Archived' : note, tone: q.archived ? '' : tone, href: '/quotes/view?id=' + q.id, words: words(cn(q.clientId), '#' + q.number, q.number, q.title, q.address, money(q.total), kind) }); });
  if (can('/jobs')) D.jobs.forEach((j) => { const st = jobStatus(j); const amt = canDo('jobs.prices') ? jobTotal(j) : null; out.push({ type: 'jobs', col: 'jobs', id: j.id, archived: !!j.archived, st, at: srAt(j, j.date <= ymd(new Date()) ? [j.date] : []), name: cn(j.clientId) || `Job #${j.number}`, sub: sub('Job', j.number, j.title), amt: amt == null ? '' : srAmt(amt), note: [J_STATUS[st], j.date ? srOn(j.date) : ''].filter(Boolean).join(' · '), tone: st === 'late' ? 'bad' : st === 'invoice' ? 'warn' : st === 'today' ? 'ok' : '', href: '/jobs/edit?id=' + j.id, words: words(cn(j.clientId), '#' + j.number, j.number, j.title, j.address) }); });
  // site visits live with jobs (the Jobs page's Site visits switch)
  if (can('/jobs')) svList().forEach((t) => { const st = svStatus(t); const q = svQuote(t); const today = ymd(new Date()); out.push({ type: 'jobs', col: 'visits', id: t.id, done: !!t.done, st, at: srAt(t, t.date <= today ? [t.date] : []), name: svName(t), sub: ['Site visit', q ? `for Quote ${q.number}` : ''].filter(Boolean).join(' '), note: [SV_STATUS[st], t.date ? srOn(t.date) : ''].filter(Boolean).join(' · '), tone: st === 'late' || st === 'assign' ? 'bad' : st === 'quote' ? 'warn' : st === 'today' ? 'ok' : '', href: '/jobs/site-visit?id=' + t.id, words: words(svName(t), svClient(t).company, t.address, svClient(t).address, q && q.number, q && q.title, 'site visit') }); });
  if (can('/invoices')) D.invoices.forEach((i) => { const st = i.displayStatus; const [note, tone] = srInvNote(i); out.push({ type: 'invoices', col: 'invoices', id: i.id, st, at: srAt(i, [i.issueDate]), paidAt: i.paidAt || '', waitSince: String(i.sentAt || i.issueDate || '').slice(0, 10), name: cn(i.clientId) || `Invoice #${i.number}`, sub: sub('Invoice', i.number, invSubject(i)), amt: srAmt(st === 'paid' || st === 'draft' ? i.total : invBalance(i)), note, tone, href: '/invoices/view?id=' + i.id, words: words(cn(i.clientId), '#' + i.number, i.number, invSubject(i), i.address, money(i.total)) }); });
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
const SR_TYPES = [['clients', 'Clients', '/clients'], ['quotes', 'Quotes', '/quotes'], ['jobs', 'Jobs', '/jobs'], ['invoices', 'Invoices', '/invoices']];
// swipe a row left for Archive and Delete, as this login may (Search and the phone Quotes, Jobs, Site visits and Invoices lists).
// Invoices have no archive; a site visit has Cancel (Delete once it's done), which opens the same sheet as its page's Cancel Visit
const SR_CAN = { clients: ['clients.edit', 'admin'], quotes: ['quotes', 'quotes'], jobs: ['jobs.edit', 'jobs.edit'], invoices: ['', 'invoices'] };
const srSwipeActs = (x) => {
  if (x.col === 'visits') return x.id && canCal() ? `<button type="button" class="sr-del" data-act="svCancel" data-id="${esc(x.id)}" data-stay="1">${x.done ? 'Delete' : 'Cancel'}</button>` : '';
  const c = SR_CAN[x.col]; if (!c || !x.id) return '';
  const ok = (k) => k && (k === 'admin' ? isAdminMe() : canDo(k));
  const w = x.word ? ` data-word="${esc(x.word)}"` : '';
  return (ok(c[0]) ? `<button type="button" class="sr-arch" data-act="srArch" data-col="${x.col}" data-id="${esc(x.id)}"${w} data-on="${x.archived ? '0' : '1'}">${x.archived ? 'Unarchive' : 'Archive'}</button>` : '')
    + (ok(c[1]) ? `<button type="button" class="sr-del" data-act="srDel" data-col="${x.col}" data-id="${esc(x.id)}"${w}>Delete</button>` : '');
};
const swWrap = (acts, row) => (acts ? `<div class="sr-sw"><div class="sr-acts">${acts}</div>${row}</div>` : row); // the row must come last
const srRow = (x) => swWrap(srSwipeActs(x), `<button type="button" class="sr-row" data-act="mlOpen" data-href="${esc(x.href)}"><span class="sr-l"><strong>${esc(x.name || '—')}</strong>${x.sub ? `<span>${esc(x.sub)}</span>` : ''}</span>
${x.amt || x.note ? `<span class="sr-r">${x.amt ? `<strong>${esc(x.amt)}</strong>` : ''}${x.note ? `<span class="sr-n${x.tone ? ' sr-' + x.tone : ''}">${esc(x.note)}</span>` : ''}</span>` : ''}</button>`);
// the swipe: a sideways drag slides the row over its buttons (one open at a time); a tap on an open row closes it instead of opening the record
function srSwipe(box) {
  let sw = null; let x0 = 0; let y0 = 0; let base = 0; let dx = 0; let dir = ''; let eat = false;
  const W = (s) => $('.sr-acts', s).offsetWidth;
  const set = (s, x, anim) => { s.classList.toggle('drag', !anim); s.lastElementChild.style.transform = x ? `translateX(${x}px)` : ''; s.classList.toggle('open', x < 0); };
  const closeAll = (but) => $$('.sr-sw.open', box).forEach((s) => s !== but && set(s, 0, true));
  box.addEventListener('touchstart', (e) => {
    sw = null; if (e.target.closest('.sr-acts')) return;
    const s = e.target.closest('.sr-sw'); closeAll(s); if (!s) return;
    sw = s; dir = ''; dx = 0; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; base = s.classList.contains('open') ? -W(s) : 0;
  }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (!sw) return; const t = e.touches[0]; dx = t.clientX - x0; const dy = t.clientY - y0;
    if (!dir) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
    if (dir !== 'x') return; e.preventDefault();
    set(sw, Math.max(-W(sw) - 24, Math.min(0, base + dx)), false);
  }, { passive: false });
  box.addEventListener('touchend', () => {
    if (!sw) return; const s = sw; sw = null;
    if (dir === 'x') { eat = true; setTimeout(() => { eat = false; }, 400); set(s, base + dx < -W(s) / 2 ? -W(s) : 0, true); }
  });
  box.addEventListener('click', (e) => { // capture: runs before the page's data-act handler
    const s = e.target.closest('.sr-sw'); const open = s && !e.target.closest('.sr-acts') && s.classList.contains('open');
    if (eat || open) { e.stopPropagation(); e.preventDefault(); if (open && !eat) set(s, 0, true); }
    eat = false;
  }, true);
}
const srWord = (col) => ({ clients: 'Client', quotes: 'Quote', jobs: 'Job', invoices: 'Invoice' })[col];
A.srArch = async (d) => {
  const on = d.on === '1';
  try { await api('PUT', `/api/${d.col}/${d.id}`, { archived: on }); toast(`${d.word || srWord(d.col)} ${on ? 'archived' : 'unarchived'}`); refresh(); } catch (x) { toast(x.message, true); }
};
A.srDel = async (d) => {
  const word = d.word || srWord(d.col);
  if (!confirm(d.col === 'clients' ? 'Delete this client? Their quotes, jobs and invoices stay in the system.' : `Delete this ${word.toLowerCase()}? This can't be undone.`)) return;
  try { await api('DELETE', `/api/${d.col}/${d.id}`); toast(`${word} deleted`); refresh(); } catch (x) { toast(x.message, true); }
};
const srSec = (title, tone, rows) => `<section class="sr-sec"><h2 class="sr-h${tone ? ' sr-' + tone : ''}">${title}</h2>${rows}</section>`;
// nothing typed, All: what's waiting on clients (oldest first: they need a nudge), what's been paid lately, and the clients you worked with last
function srHome(items) {
  const waiting = items.filter((x) => (x.type === 'quotes' && (x.st === 'sent' || x.st === 'estimate')) || (x.type === 'invoices' && ['sent', 'partial', 'overdue'].includes(x.st)))
    .sort((a, b) => (b.tone === 'bad') - (a.tone === 'bad') || String(a.waitSince).localeCompare(String(b.waitSince))).slice(0, 12);
  const since = ymd(addDays(new Date(), -30));
  const paid = items.filter((x) => x.type === 'invoices' && x.st === 'paid' && x.paidAt.slice(0, 10) >= since).sort((a, b) => b.paidAt.localeCompare(a.paidAt)).slice(0, 5);
  const clients = items.filter((x) => x.type === 'clients').slice(0, 8);
  const next = items.filter((x) => x.type === 'jobs' && (x.st === 'today' || x.st === 'late')).slice(0, 5);
  let html = '';
  if (waiting.length) html += srSec(`Waiting on the client · ${waiting.length}`, 'warn', `<div class="sr-card">${waiting.map(srRow).join('')}</div>`);
  if (next.length) html += srSec('Today and late jobs and visits', '', `<div class="sr-card">${next.map(srRow).join('')}</div>`);
  if (paid.length) html += srSec('Paid lately', 'ok', `<div class="sr-card">${paid.map(srRow).join('')}</div>`);
  if (clients.length) html += srSec('Recent clients', '', `<div class="sr-pills">${clients.map((c) => `<button type="button" class="sr-pill" data-act="mlOpen" data-href="${esc(c.href)}">${esc(c.name || '—')}</button>`).join('')}</div>`);
  if (html && !waiting.length) html = srSec('Waiting on the client', 'warn', '<p class="muted sr-empty">Nothing waiting: every quote and invoice you sent has an answer.</p>') + html;
  return html;
}
function srRows() {
  const terms = srState.q.toLowerCase().split(/\s+/).filter(Boolean);
  const items = srItems();
  if (!terms.length && !srState.type) { const home = srHome(items); if (home) return home; }
  const list = items.filter((x) => (!srState.type || x.type === srState.type) && terms.every((t) => x.words.includes(t))).slice(0, terms.length ? 80 : 40);
  const feats = terms.length && !srState.type ? searchFeatures(srState.q) : [];
  const kind = (SR_TYPES.find(([k]) => k === srState.type) || [, ''])[1].toLowerCase();
  const empty = `<p class="muted sr-empty">${terms.length ? `Nothing matches “${esc(srState.q.trim())}”` : `No ${kind || 'activity'} yet`}</p>`;
  return srSec(terms.length ? 'Results' : 'Most recent', '', list.length ? `<div class="sr-card">${list.map(srRow).join('')}</div>` : empty)
    + (feats.length ? srSec('Pages and settings', '', `<div class="sr-card">${feats.map((f) => srRow({ href: f.p, name: f.l, sub: f.g })).join('')}</div>`) : '');
}
PAGES['/search'] = {
  title: 'Search',
  render(main) {
    const types = SR_TYPES.filter(([, , p]) => memberCan(p) && !planLocked(p));
    if (!types.some(([k]) => k === srState.type)) srState.type = '';
    const tab = (k, l) => `<button type="button" role="tab" class="sr-tab${srState.type === k ? ' on' : ''}" data-act="srType" data-k="${k}" aria-selected="${srState.type === k}">${l}</button>`;
    main.innerHTML = `<div class="mlist srch"><div class="ml-top"><h1 class="ml-h">Find anything</h1></div>
<label class="ml-search">${svgIcon(ICONS.search, 22)}<input type="search" id="srq" placeholder="Name, address, quote #, phone" value="${esc(srState.q)}" aria-label="Search clients, quotes and estimates, jobs and site visits, and invoices" autocomplete="off" spellcheck="false" enterkeyhint="search"></label>
${types.length > 1 ? `<div class="sr-tabs" role="tablist" aria-label="Show">${tab('', 'All')}${types.map(([k, l]) => tab(k, l)).join('')}</div>` : ''}
<div id="srOut">${srRows()}</div></div>`;
    srSwipe($('#srOut'));
    const input = $('#srq');
    input.addEventListener('input', () => { srState.q = input.value; $('#srOut').innerHTML = srRows(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); }); // closes the phone keyboard so the results show
  },
};
A.srType = (x) => { srState.type = x.k || ''; PAGES['/search'].render($('#main')); };

/* ===== phones: the job page, tap-to-edit like quotes and invoices. Visit, team, details, instructions,
   line items and notes each open their own page or sheet; team members without “edit jobs” only view. ===== */
// a job without its own line items shows (and starts editing from) the quote it came from
function jobDoc(j) {
  if (j.items && j.items.length) return j;
  const q = byId(D.quotes, j.quoteId);
  return q && quoteJobItems(q).length ? { ...j, items: quoteJobItems(q), taxRate: q.taxRate, discountType: q.discountType, discountValue: q.discountValue, discountName: q.discountName || '', subtotal: q.subtotal, discount: q.discount, tax: q.tax, total: q.total, _fromQuote: true } : j;
}
// taking someone off the team while they're clocked in here clocks them out (their time stays on the job)
function clockedOk(id, body) {
  const was = id && byId(D.jobs, id);
  const clocked = was ? ((D.clock && D.clock.onClock) || []).filter((x) => x.jobId === id && (was.staffIds || []).includes(x.staffId) && !(body.staffIds || []).includes(x.staffId)).map((x) => byId(D.staff, x.staffId)).filter(Boolean) : [];
  return !(clocked.length && !confirm(`${clocked.map((s) => s.name).join(', ')} ${clocked.length === 1 ? 'is' : 'are'} clocked in on this job. Taking them off the team clocks them out now. Their time so far stays on the job. Save anyway?`));
}
// the checks the job page makes before saving a visit: times, overlapping jobs, time off, working hours
function jobScheduleOk(id, body) {
  // separate visits: each visit is checked at its own date and times
  const visits = body.days && body.days.length > 1 ? body.days.map((v) => ({ ...body, ...v, anytime: !!(v.anytime || body.allDay) })) : [body];
  const badV = visits.find((v) => !v.anytime && v.endTime === v.startTime);
  if (badV) { toast(visits.length > 1 ? `The visit on ${fmtDate(badV.date)} starts and ends at the same time` : 'The start and end times are the same', true); return false; } // an end time earlier than the start time ends the next morning
  if (visits.length > 1) {
    const seen = new Set(); const twice = visits.find((v) => (seen.has(v.date) ? true : (seen.add(v.date), false)));
    if (twice) { toast(`Two visits are on ${fmtDate(twice.date)}. Make them one visit, or put them in separate jobs.`, true); return false; }
    const away = []; const offHours = []; const hols = [];
    for (const v of visits) {
      for (const sid of body.staffIds || []) { const s = byId(D.staff, sid); if (!s) continue; const r = offOn(sid, v.date, v.startTime, v.endTime); if (r && !away.some(([x]) => x === s)) away.push([s, r]); const works = v.anytime ? staffHours(s)[WEEK[parseD(v.date).getDay()][0]].on : withinHours(s, v.date, v.startTime, v.endTime); if (!works && !offHours.includes(s)) offHours.push(s); } // Anytime: only whether they work that day
      const hol = holidayOn(v.date); if (hol && (hol.closed || (!v.anytime && (v.startTime < hol.start || v.endTime > hol.end))) && !hols.includes(hol)) hols.push(hol);
    }
    const clash = jobConflicts({ id, ...body });
    if (clash.length && !confirm(`Schedule conflict: ${clash.map((c) => c.number + ' ' + c.title).join(', ')} overlaps for an assigned staff member. Save anyway?`)) return false;
    if (hols.length && !confirm(`Holiday hours: ${hols.map((h) => `${h.name} (${h.closed ? 'closed that day' : `open ${holHours(h)}`})`).join(', ')}. Save anyway?`)) return false;
    if (away.length && !confirm(`Time off: ${away.map(([s, r]) => `${s.name} (${r.when})`).join(', ')} ${away.length === 1 ? 'has' : 'have'} approved time off during a visit. Save anyway?`)) return false;
    if (offHours.length && !confirm(`Outside working hours: ${offHours.map((s) => s.name).join(', ')} ${offHours.length === 1 ? "isn't" : "aren't"} scheduled to work during every visit (see Manage team). Save anyway?`)) return false;
    return clockedOk(id, body);
  }
  const clash = jobConflicts({ id, ...body });
  if (clash.length && !confirm(`Schedule conflict: ${clash.map((c) => c.number + ' ' + c.title).join(', ')} overlaps for an assigned staff member. Save anyway?`)) return false;
  if (!clockedOk(id, body)) return false;
  const offHours = (body.staffIds || []).map((s) => byId(D.staff, s)).filter((s) => s && !withinHours(s, body.date, body.startTime, body.endTime));
  const away = (body.staffIds || []).map((s) => [byId(D.staff, s), offOn(s, body.date, body.startTime, body.endTime)]).filter(([s, r]) => s && r);
  const hol = holidayOn(body.date); // a closed holiday, or outside its shorter hours
  if (hol && (hol.closed || (!body.anytime && (body.startTime < hol.start || body.endTime > hol.end))) && !confirm(`Holiday hours: ${hol.name} (${hol.closed ? 'closed that day' : `open ${holHours(hol)}`}). Save anyway?`)) return false;
  if (away.length && !confirm(`Time off: ${away.map(([s, r]) => `${s.name} (${r.when})`).join(', ')} ${away.length === 1 ? 'has' : 'have'} approved time off then. Save anyway?`)) return false;
  if (offHours.length && !confirm(`Outside working hours: ${offHours.map((s) => s.name).join(', ')} ${offHours.length === 1 ? "isn't" : "aren't"} scheduled to work then (see Manage team). Save anyway?`)) return false;
  return true;
}
const jobTeam = (j) => D.staff.filter((s) => s.status !== 'deactivated' || (j.staffIds || []).includes(s.id));
const visitDay = (d) => parseD(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
// separate visits: one line each ("Mon, Dec 7, 2026 · 8:00 AM – 12:00 PM")
const visitsText = (j) => j.days.map((v) => `${visitDay(v.date)}${j.allDay ? ' · All day' : v.anytime ? ' · Anytime' : ` · ${fmtTime(v.startTime)} – ${fmtTime(v.endTime)}${nextDay(v)}`}`);
/* Separate visits (job form and the phone's Scheduled visit sheet): the first picked day and the times are visit 1; days tapped on the calendar add
   visits on other days, each with its own times. With more than one visit, Ends on / Skip weekends and Repeats are hidden (a job is one or the other). */
const jvRow = (v) => `<div class="jv-row"><label>Date<input type="date" data-v="date" value="${esc(v.date || '')}" required></label><label>Start<input type="time" data-v="startTime" value="${esc(v.startTime || '09:00')}"></label><label>End<input type="time" data-v="endTime" value="${esc(v.endTime || '11:00')}" data-overnight></label>
<label class="switchline jv-any"><input type="checkbox" data-v="anytime" ${v.anytime ? 'checked' : ''}> Anytime</label><button type="button" class="jv-del" aria-label="Remove this visit" title="Remove this visit">✕</button></div>`;
const visitsEditor = (j) => (j.seriesId ? '' : `<div class="jvisits"><div class="jv-head" ${hasVisits(j) ? '' : 'hidden'}><strong>Visit 1</strong> is the first day, at the start and end above. The other days:</div><div class="jv-list">${hasVisits(j) ? j.days.slice(1).map(jvRow).join('') : ''}</div>
</div>`);
// the visits calendar: tap a day to add a visit there (same times as visit 1), tap it again to take it off. Tapping visit 1's day with other
// visits picked moves visit 1 to the next one. Days come from the form, so typing a date in a row shows on the calendar too.
const JV_DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
// the calendar at the top of the schedule (it stands in for the Date field; a repeating job's series keeps the Date field)
const jvCalBox = (j) => (j.seriesId ? '' : '<div class="jv-cal" aria-label="Visit days"></div>');
function jvCal(form, box) {
  const cal = $('.jv-cal', form); const top = $('[name=date]', form); if (!cal || !top) return () => {};
  const lab = top.closest('label'); if (lab) lab.hidden = true; // the calendar picks the days
  let month = (top.value || ymd(new Date())).slice(0, 7);
  const rowsOf = () => $$('.jv-row', box);
  const render = () => {
    const picked = new Set(rowsOf().map((r) => $('[data-v=date]', r).value).filter(Boolean)); const v1 = top.value; const today = ymd(new Date());
    const first = parseD(month + '-01'); const start = addDays(first, -first.getDay()); const cells = [];
    for (let n = 0; n < 42; n++) { const d = addDays(start, n); const k = ymd(d); if (n >= 35 && k.slice(0, 7) !== month) break;
      const on = k === v1 || picked.has(k);
      cells.push(`<button type="button" data-d="${k}" class="${on ? 'on' : ''}${k === v1 ? ' v1' : ''}${k === today ? ' today' : ''}${k.slice(0, 7) !== month ? ' out' : ''}" aria-pressed="${on}" aria-label="${visitDay(k)}${k === v1 ? ', visit 1' : on ? ', visit' : ''}">${d.getDate()}</button>`); }
    cal.innerHTML = `<div class="jvc-top"><strong>${first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong><span><button type="button" class="jvc-nav" data-m="-1" aria-label="Previous month">‹</button><button type="button" class="jvc-nav" data-m="1" aria-label="Next month">›</button></span></div>
<div class="jvc-grid">${JV_DOW.map((x) => `<span class="jvc-dow">${x}</span>`).join('')}${cells.join('')}</div>`;
  };
  cal.addEventListener('click', (e) => {
    const nav = e.target.closest('.jvc-nav'); if (nav) { const d = parseD(month + '-01'); d.setMonth(d.getMonth() + Number(nav.dataset.m)); month = ymd(d).slice(0, 7); render(); return; }
    const b = e.target.closest('[data-d]'); if (!b) return; const k = b.dataset.d; const rows = rowsOf();
    const val = (name) => ($(`[name=${name}]`, form) || {}).value || '';
    if (k === top.value) { // visit 1's day: the next visit becomes visit 1
      const next = rows.filter((r) => $('[data-v=date]', r).value).sort((a, c) => $('[data-v=date]', a).value.localeCompare($('[data-v=date]', c).value))[0]; if (!next) return;
      top.value = $('[data-v=date]', next).value; ['startTime', 'endTime'].forEach((t) => { if ($(`[name=${t}]`, form)) $(`[name=${t}]`, form).value = $(`[data-v=${t}]`, next).value; });
      const any = $('[name=anytime]', form); const ad = $('[name=allDay]', form); if (any && !(ad && ad.checked)) any.checked = $('[data-v=anytime]', next).checked;
      next.remove(); top.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      const have = rows.find((r) => $('[data-v=date]', r).value === k);
      if (have) have.remove();
      else {
        const html = jvRow({ date: k, startTime: val('startTime') || '09:00', endTime: val('endTime') || '11:00', anytime: !!($('[name=anytime]', form) || {}).checked });
        const after = rows.filter((r) => ($('[data-v=date]', r).value || '') < k).pop(); // keep the rows in date order
        if (after) after.insertAdjacentHTML('afterend', html); else $('.jv-list', box).insertAdjacentHTML('afterbegin', html);
        const end = $('[name=endDate]', form); if (end) end.value = ''; // separate visits replace Ends on
      }
    }
    box.dispatchEvent(new Event('jv-redraw'));
  });
  top.addEventListener('change', () => { if (top.value) month = top.value.slice(0, 7); render(); });
  render(); return render;
}
function wireVisits(form) {
  const box = $('.jvisits', form); if (!box) return;
  const list = $('.jv-list', box); let cal = () => {};
  const draw = () => {
    cal();
    const many = !!$('.jv-row', list); $('.jv-head', box).hidden = !many;
    $$('.jdays', form).forEach((x) => { x.hidden = many; }); const rj = $('.rj', form); if (rj) rj.hidden = many; // separate visits replace Ends on and Repeats
    if (many && $('[name=rpFreq]', form)) $('[name=rpFreq]', form).value = '';
    const allDay = $('[name=allDay]', form) && $('[name=allDay]', form).checked;
    $$('.jv-row', list).forEach((r) => { const any = allDay || $('[data-v=anytime]', r).checked; $$('[data-v=startTime], [data-v=endTime]', r).forEach((t) => { t.disabled = any; }); $('.jv-any', r).hidden = !!allDay; });
  };
  list.addEventListener('click', (e) => { const b = e.target.closest('.jv-del'); if (!b) return; b.closest('.jv-row').remove(); draw(); });
  form.addEventListener('change', (e) => { if (e.target.name === 'allDay' || e.target.dataset.v === 'anytime' || e.target.dataset.v === 'date') draw(); });
  box.addEventListener('jv-redraw', draw);
  cal = jvCal(form, box); draw();
}
// the visits as the server takes them: visit 1 from the form's own fields, then the rows ([] = one day, or a run of days with Ends on)
function readVisits(form) {
  const rows = $$('.jvisits .jv-row', form); if (!rows.length) return $('.jvisits', form) ? [] : undefined;
  const fd = new FormData(form); const any0 = !!fd.get('anytime') || !!fd.get('allDay');
  return [{ date: fd.get('date'), startTime: fd.get('startTime'), endTime: fd.get('endTime'), anytime: any0 }, ...rows.map((r) => ({ date: $('[data-v=date]', r).value, startTime: $('[data-v=startTime]', r).value, endTime: $('[data-v=endTime]', r).value, anytime: $('[data-v=anytime]', r).checked }))];
}
// the job page's Visits: one row per visit (or per day of a run of days): the date, its times, and where it stands. A past day of a job
// that's still going is Past; Late only once the whole job is behind.
const visitOf = (j, d) => (hasVisits(j) ? j.days.find((v) => v.date === d) : null) || {};
const visitRowStatus = (j, d, today) => (j.status === 'cancelled' ? ['Cancelled', 'q-draft'] : j.status === 'completed' || visitOf(j, d).doneAt ? ['Completed', 'q-draft']
  : d < today ? (jobEndDay(j) < today ? ['Late', 'q-declined'] : ['Past', 'q-draft']) : d === today ? ['Today', 'q-converted'] : ['Upcoming', 'q-approved']);
const visitRows = (j, wrap = (inner) => `<div class="vrow">${inner}</div>`) => { const today = ymd(new Date());
  return jobDayList(j).map((d) => { const v = jobAt(j, d); const [l, cls] = visitRowStatus(j, d, today);
    const when = j.allDay ? 'All day' : v.anytime ? 'Anytime' : v.startTime ? `${fmtTime(v.startTime)} – ${fmtTime(v.endTime)}${nextDay(v)}` : '';
    return wrap(`<span class="vrow-d"><strong>${visitDay(d)}</strong>${when ? `<small>${when}</small>` : ''}</span><span class="cstatus ${cls}">${l}</span>`, d); }).join(''); };
/* a visit of a job with several (phones): its own page under the same job number, laid out like the job page. The visit's status,
   Visit for <client>, the job's title, address and directions, its day and times, Complete Visit and ⋯; then Instructions (its own, or
   the job's), the job's line items, Schedule (its date and times) and Team (its own, or the job's). Notes are the job's. */
const visitPut = (j, date, patch) => api('PUT', '/api/jobs/' + j.id, { days: j.days.map((d) => (d.date === date ? { ...d, ...patch } : d)) });
function mobileVisitPage(j, v) {
  const c = byId(D.clients, j.clientId) || {}; const addr = j.address || c.address || ''; const n = j.days.findIndex((d) => d.date === v.date) + 1;
  const edit = canDo('jobs.edit') && !jobLocked(j); const prices = canDo('jobs.prices'); const d = jobDoc(j);
  const [stL, stC] = visitRowStatus(j, v.date, ymd(new Date())); const team = (v.staffIds && v.staffIds.length ? v.staffIds : j.staffIds || []).map((id) => byId(D.staff, id)).filter(Boolean);
  const when = `${parseD(v.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${j.allDay ? 'All day' : v.anytime ? 'Anytime' : `${fmtTime(v.startTime)} – ${fmtTime(v.endTime)}${nextDay(v)}`}`;
  const vt = (k, inner, cls) => (edit ? `<button type="button" class="md-tap ${cls}" data-act="mVisitEdit" data-id="${j.id}" data-d="${v.date}" data-k="${k}">${inner}</button>` : `<div class="${cls}">${inner.replace(ARROW, '')}</div>`);
  const itap = (sec, inner, cls = '', extra = '') => (edit ? mTap('job', j, sec, inner, cls, extra) : `<div class="${cls}">${inner}</div>`);
  const items = (d.items || []).map((it, i) => (it.mx ? mxLineHtml(d.items, it, i) : itap('item', mItemInner(d.items, it, i), `md-item${it.sub ? ' sub' : ''}`, `data-i="${i}"`))).join('');
  const note = v.note || '';
  return `<div class="mdoc mjob mvisit"><div class="mcv-top"><a href="/jobs/edit?id=${j.id}" data-link class="md-back" aria-label="Back to the job">${CHEV('M15 18l-6-6 6-6')}</a><button type="button" class="md-back md-top-more" data-act="mVisitMore" data-id="${j.id}" data-d="${v.date}" aria-label="More actions">⋯</button></div>
<div class="md-st"><span class="cstatus ${stC}">${stL}</span><span class="muted">Visit ${n} of ${j.days.length} · Job #${esc(j.number)}</span></div>
<div class="md-head"><span class="md-h">Visit for ${esc(c.name || 'no client')}</span>${j.title ? `<span class="md-sub">${esc(j.title)}</span>` : ''}<span class="md-addr">${esc(addr)}</span></div>
${mContact(c, addr)}
<div class="mv-date">${PI.cal}<span>${esc(when)}</span></div>
${edit ? `<div class="md-acts mv-acts"><button type="button" class="btn${v.doneAt ? ' alt' : ''}" data-act="mVisitDone" data-id="${j.id}" data-d="${v.date}">${v.doneAt ? '↺ Reopen visit' : 'Complete Visit'}</button><button type="button" class="btn alt mv-more" data-act="mVisitMore" data-id="${j.id}" data-d="${v.date}" aria-label="More actions">⋯</button></div>${v.doneAt ? `<p class="muted mv-at">Completed ${esc(fmtStamp(v.doneAt))}</p>` : ''}` : ''}
<div class="md-tabs" role="tablist"><button type="button" role="tab" class="on" aria-selected="true" data-act="mTab" data-k="doc">Visit</button><button type="button" role="tab" aria-selected="false" data-act="mTab" data-k="notes">Notes</button></div>
<div class="md-pane" data-pane="doc">
${vt('note', `<span class="md-sh">Instructions${ARROW}</span>${note ? `<span class="md-text">${esc(note)}</span>` : j.description ? `<span class="md-text">${esc(j.description)}</span><span class="md-text muted mv-from">From the job</span>` : `<span class="md-text muted">${edit ? 'Add instructions for this visit' : 'None'}</span>`}`, 'md-sec')}
${prices ? `<section class="md-block"><h2 class="md-sh">Product / Service</h2><div class="md-lh"><strong>Line items</strong>${edit ? `<button type="button" class="md-plus" data-act="mEdit" data-kind="job" data-id="${j.id}" data-sec="item" data-i="" aria-label="Add line item">${CHEV('M12 5v14M5 12h14')}</button>` : ''}</div>${items || '<p class="muted md-empty">No line items yet.</p>'}</section>
<section class="md-block md-totals">${mRow('Subtotal', money(d.subtotal || 0), 'b')}</section>` : ''}
<section class="md-block mv-sched"><h2 class="md-sh">Schedule</h2>
${vt('when', `${PI.cal}<strong>${esc(when)}</strong>${edit ? ARROW : ''}`, 'mv-row')}
${vt('team', `${TEAM_ICO()}<span class="mv-team"><strong>Team</strong><span>${team.map((s) => esc(s.name)).join(', ') || (edit ? 'Assign team members' : 'Nobody assigned')}</span></span>${edit ? ARROW : ''}`, 'mv-row')}</section></div>
<div class="md-pane" data-pane="notes" hidden>${mNotesPane('job', j, j.internalNotes ? `<div class="md-sec"><span class="md-sh">Internal notes</span><span class="md-text">${esc(j.internalNotes)}</span></div>` : '')}</div></div>`;
}
PAGES['/jobs/visit'] = { title: 'Visit', render(main) {
  const j = byId(D.jobs, qp('id')); const v = j && visitOf(j, qp('d'));
  if (!j || !v || !v.date) { main.innerHTML = `<div class="card"><h1>Visit not found</h1><p><a href="${j ? '/jobs/edit?id=' + j.id : '/jobs'}" data-link>Back</a></p></div>`; return; }
  main.innerHTML = mobileVisitPage(j, v);
} };
const visitCtx = (x) => { const j = byId(D.jobs, x.id); const v = j && visitOf(j, x.d); return v && v.date ? { j, v } : null; };
A.mVisitDone = async (x, el) => {
  const k = visitCtx(x); if (!k) return; const { j, v } = k; const at = v.doneAt ? '' : new Date().toISOString(); if (el) el.disabled = true;
  try {
    await visitPut(j, v.date, { doneAt: at }); toast(at ? 'Visit completed' : 'Visit reopened');
    const left = j.days.filter((d) => d.date !== v.date && !d.doneAt).length;
    if (at && !left && j.status === 'scheduled' && confirm(`That was the last visit. Mark Job #${j.number} complete?`)) return A.completeJob({ id: j.id });
    refresh();
  } catch (e) { toast(e.message, true); if (el) el.disabled = false; }
};
A.mVisitEdit = (x) => {
  const k = visitCtx(x); if (!k) return; const { j, v } = k;
  const save = async (patch, msg, check) => { if (check && !jobScheduleOk(j.id, { ...j, days: j.days.map((d) => (d.date === v.date ? { ...d, ...patch } : d)) })) { const b = $('#msheet .ms-save'); if (b) b.disabled = false; return; }
    await visitPut(j, v.date, patch); mClose(true); toast(msg);
    if (patch.date && patch.date !== v.date) { history.replaceState(null, '', `/jobs/visit?id=${j.id}&d=${patch.date}`); } return refresh(); };
  if (x.k === 'note') { const f = mText('job', { note: v.note || '' }, 'Instructions', 'note', j.description || 'What the team needs to know for this visit'); return onSubmit(f, (fd) => save({ note: String(fd.get('note') || '').trim() }, 'Instructions saved')); }
  if (x.k === 'team') {
    const own = v.staffIds && v.staffIds.length ? v.staffIds : j.staffIds || [];
    const f = mSheet('Team for this visit', `<div class="m-team">${jobTeam(j).map((s) => `<label class="m-chk"><input type="checkbox" name="staff" value="${s.id}" ${own.includes(s.id) ? 'checked' : ''}>${avatarHtml(s, 32)}<span>${esc(s.name)}</span></label>`).join('') || '<p class="muted">Add team members on Manage Team first.</p>'}</div>`, { foot: mSaveBtn() });
    return onSubmit(f, (fd) => { const staff = fd.getAll('staff'); const J = j.staffIds || []; const same = staff.length === J.length && staff.every((id) => J.includes(id)); return save({ staffIds: same ? [] : staff }, 'Team saved', true); }); // the job's team: nothing of its own
  }
  const f = mSheet('Visit date and time', `${mField('Date', `<input type="date" name="date" value="${esc(v.date)}">`)}<div class="m-two">${mField('Start', `<input type="time" name="startTime" value="${esc(v.startTime || '09:00')}">`)}${mField('End', `<input type="time" name="endTime" value="${esc(v.endTime || '11:00')}" data-overnight>`)}</div>
<label class="m-chk"><input type="checkbox" name="anytime" ${v.anytime ? 'checked' : ''}> Anytime</label>`, { full: true, foot: mSaveBtn() });
  const sync = () => { f.startTime.disabled = f.endTime.disabled = f.anytime.checked; }; f.anytime.addEventListener('change', sync); sync();
  onSubmit(f, (fd) => { const date = fd.get('date'); if (!date) throw new Error('Choose a date'); if (date !== v.date && j.days.some((d) => d.date === date)) throw new Error(`There’s already a visit on ${fmtDate(date)}`);
    const any = !!fd.get('anytime'); return save({ date, startTime: any ? '' : fd.get('startTime'), endTime: any ? '' : fd.get('endTime'), anytime: any }, 'Visit saved', true); });
};
A.mVisitMore = (x) => {
  const k = visitCtx(x); if (!k) return; const { j, v } = k; const edit = canDo('jobs.edit') && !jobLocked(j);
  const f = mSheet('Visit', `<div class="ms-list"><a href="/jobs/edit?id=${j.id}" data-link>${PI.job}Open Job #${esc(j.number)}</a>${edit ? `<button type="button" data-k="when">${PI.cal}Change date and time</button><button type="button" data-k="rm" class="danger-text">${PI.trash}Remove this visit</button>` : ''}</div>`);
  f.addEventListener('click', async (e) => { const b = e.target.closest('[data-k]'); if (!b) { if (e.target.closest('a')) mClose(true); return; }
    if (b.dataset.k === 'when') { mClose(true); return A.mVisitEdit({ ...x, k: 'when' }); }
    if (!confirm(`Remove the visit on ${fmtDate(v.date)}? The job and its other visits stay.`)) return;
    try { await api('PUT', '/api/jobs/' + j.id, { days: j.days.filter((d) => d.date !== v.date) }); mClose(true); toast('Visit removed'); navigate('/jobs/edit?id=' + j.id); } catch (er) { toast(er.message, true); } });
};

// the job page's When: separate visits one per line
const visitText = (j) => hasVisits(j) ? `${j.days.length} visits: ${visitsText(j).join('; ')}` : `${!j.date ? 'No date' : jobEndDay(j) > j.date ? `${visitDay(j.date)} – ${visitDay(jobEndDay(j))} (${jobDayList(j).length} days${j.skipWeekends ? ', weekdays' : ''})` : visitDay(j.date)}${j.allDay ? ' · All day' : j.anytime ? ' · Anytime' : j.startTime ? ` · ${fmtTime(j.startTime)} – ${fmtTime(j.endTime)}${nextDay(j)}` : ''}`;
Object.assign(M_EDIT, {
  jobDetails(kind, j) {
    const c = byId(D.clients, j.clientId) || {};
    const f = mSheet('Job details', `${mField('Title', `<input name="title" value="${esc(j.title || '')}" maxlength="120">`)}
${mField('Client', `<select name="clientId">${clientOptions(j.clientId)}</select>`)}
${mField('Property address', `<input name="address" value="${esc(j.address || '')}" placeholder="${esc(c.address || 'Defaults to the client’s address')}">`)}
${mField('Status', `<select name="status">${[['scheduled', 'Scheduled'], ['completed', 'Completed'], ['cancelled', 'Cancelled']].map(([k, l]) => `<option value="${k}" ${(j.status || 'scheduled') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}`, { full: true, foot: mSaveBtn() });
    onSubmit(f, (fd) => {
      const b = Object.fromEntries(fd); if (!b.clientId) throw new Error('Choose a client'); if (!b.title.trim()) throw new Error('Enter the job title');
      if (!b.address.trim()) b.address = (byId(D.clients, b.clientId) || {}).address || '';
      return mSave(kind, j, b, 'Job saved');
    });
  },
  visit(kind, j) {
    const f = mSheet('Scheduled visit', `${jvCalBox(j)}${mField('Date', `<input type="date" name="date" value="${esc(j.date || ymd(new Date()))}">`)}
<div class="m-two">${mField('Start', `<input type="time" name="startTime" value="${esc(j.startTime || '09:00')}">`)}${mField('End', `<input type="time" name="endTime" value="${esc(j.endTime || '11:00')}" data-overnight>`)}</div>
<div class="jdays">${mField('Ends on (if it runs several days)', `<input type="date" name="endDate" value="${esc(hasVisits(j) ? '' : j.endDate || '')}">`)}<label class="m-chk"><input type="checkbox" name="skipWeekends" ${j.skipWeekends ? 'checked' : ''}> Skip weekends</label></div>
${visitsEditor(j)}
<div class="ad-row"><label class="m-chk"><input type="checkbox" name="anytime" ${j.anytime && !j.allDay ? 'checked' : ''}> Anytime${anytimeInfo()}</label><label class="m-chk"><input type="checkbox" name="allDay" ${j.allDay ? 'checked' : ''}> All day${allDayInfo()}</label></div>${repeatCard(j, j.date || ymd(new Date()))}`, { full: true, foot: mSaveBtn() });
    wireRepeat(f); wireVisits(f);
    onSubmit(f, async (fd) => {
      const b = { date: fd.get('date'), endDate: fd.get('endDate') || '', skipWeekends: !!fd.get('skipWeekends'), startTime: fd.get('startTime'), endTime: fd.get('endTime'), anytime: !!fd.get('anytime') || !!fd.get('allDay'), allDay: !!fd.get('allDay') };
      const days = readVisits(f); if (days) { b.days = days; if (days.length > 1) { b.endDate = ''; b.skipWeekends = false; } } // separate visits
      if (b.endDate && b.endDate <= b.date) throw new Error('The end date has to be after the start date');
      if (!b.date) throw new Error('Choose a date');
      const s = $('.ms-save', f);
      if (!jobScheduleOk(j.id, { ...j, ...b })) { if (s) s.disabled = false; return; }
      if (!(await saveJobWithRepeat(j, b, readRepeat(f), f, 'Visit saved'))) { if (s) s.disabled = false; return; } // with its Repeats settings
      mClose(); return refresh();
    });
  },
  team(kind, j) {
    const team = jobTeam(j);
    const f = mSheet('Assigned team', `<div class="m-team">${team.map((s) => `<label class="m-chk"><input type="checkbox" name="staff" value="${s.id}" ${(j.staffIds || []).includes(s.id) ? 'checked' : ''}>${avatarHtml(s, 32)}<span>${esc(s.name)}</span></label>`).join('') || '<p class="muted">Add team members on Manage Team first.</p>'}</div>`, { foot: team.length ? mSaveBtn() : '' });
    onSubmit(f, (fd) => {
      const staffIds = fd.getAll('staff');
      if (!jobScheduleOk(j.id, { ...j, staffIds })) { const s = $('.ms-save', f); if (s) s.disabled = false; return; }
      return mSave(kind, j, { staffIds }, 'Team saved');
    });
  },
  instructions(kind, j) { onSubmit(mText(kind, j, 'Instructions', 'description', 'What the team needs to know for this visit'), (fd) => mSave(kind, j, { description: fd.get('description') }, 'Instructions saved')); },
});
// ⋯ on the job page
A.mJobMore = (x) => {
  const j = byId(D.jobs, x.id); const edit = canDo('jobs.edit');
  const f = mSheet('More', `<div class="ms-list">${omwBtn(j, '')}${planHas('signatures') ? `<button type="button" data-act="collectSignature" data-id="${j.id}">${j.signature ? 'Collect another sign-off' : 'Collect sign-off (work done)'}</button>` : ''}${!flow('workOrder') && !j.wo && planHas('signatures') ? `<button type="button" data-act="woSign" data-id="${j.id}">Get work order signed</button>` : ''}${!flow('changeOrders') && canDo('changeOrders') ? `<button type="button" data-act="coNew" data-id="${j.id}">Add change order</button>` : ''}
${edit && !jobPaidInFull(j) ? `<button type="button" data-act="jobRemind" data-id="${j.id}">${canText(byId(D.clients, j.clientId)) ? 'Text' : 'Email'} reminder to client</button>` : ''}
${planHas('invoices') && canInvoiceJob(j) ? `<button type="button" class="need-invoices" data-act="jobInvoice" data-id="${j.id}">Create invoice</button>` : ''}
${planHas('timeOff') && me && me.staffId && (j.staffIds || []).includes(me.staffId) && j.date >= ymd(new Date()) ? `<button type="button" data-act="jobRequestOff" data-id="${j.id}">Request off for this job</button>` : ''}
<a href="/calendar" data-link>Open calendar</a>${edit ? `${j.seriesId && planHas('recurringJobs') ? `<button type="button" data-act="stopRepeat" data-id="${j.id}">Stop repeating</button>` : ''}${jobLocked(j) ? '' : `<a href="/jobs/edit?id=${j.id}&full=1" data-link>Edit everything at once</a>`}<button type="button" class="danger-text" data-act="delJob" data-id="${j.id}">Delete job</button>` : ''}</div>`);
  f.addEventListener('click', (e) => { if (e.target.closest('a, button[data-act]')) mClose(true); });
};
// the phone pages' round Call / Text / Email / Directions buttons under the client
const mContact = (c, addr) => (c.phone || c.email || addr) ? `<div class="md-contact">${c.phone ? `<a href="tel:${esc(c.phone)}">${CHEV('M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z')}Call</a>` : ''}${c.phone ? `<a href="sms:${esc(c.phone)}">${CHEV('M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z')}Text</a>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}">${CHEV('M4 4h16v16H4zM4 6l8 7 8-7')}Email</a>` : ''}${addr ? `<a href="${esc(dirUrl(addr))}" target="_blank" rel="noopener">${CHEV('M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z')}Directions</a>` : ''}</div>` : '';
function mobileJobPage(j) {
  if (mUnsign) mUnsign = '';
  const d = jobDoc(j); const edit = canDo('jobs.edit') && !jobLocked(j); const prices = canDo('jobs.prices');
  const c = byId(D.clients, j.clientId) || {}; const q = byId(D.quotes, j.quoteId); const st = jobStatus(j); const invs = jobInvoices(j);
  // read-only for team members who can't edit jobs: the same sections, not tappable
  const tap = (sec, inner, cls = '', extra = '') => (edit ? mTap('job', j, sec, inner, cls, extra) : `<div class="${cls}">${inner.replace(ARROW, '')}</div>`);
  const tapRow = (sec, l, v) => tap(sec, `<span>${l}</span><span class="md-v">${v}</span>`, 'md-tr');
  const textSec = (sec, title, text, empty) => tap(sec, `<span class="md-sh">${title}${ARROW}</span>${text ? `<span class="md-text">${esc(text)}</span>` : `<span class="md-text muted">${edit ? empty : 'None'}</span>`}`, 'md-sec');
  const btn = (act, label, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}" data-id="${j.id}">${label}</button>`;
  const big = bigClock(j); // the assigned crew: one big Clock In / Clock Out across the page
  const acts = [big ? '' : clockBtn(j), ...(canDo('jobs.edit') ? [j.status === 'scheduled' ? btn('completeJob', 'Mark Complete') : btn('reopenJob', 'Reopen', 'alt'), st === 'invoice' && planHas('invoices') ? btn('jobInvoice', 'Create Invoice', 'need-invoices') : ''] : [])];
  const team = (j.staffIds || []).map((id) => byId(D.staff, id)).filter(Boolean);
  const items = (d.items || []).map((it, i) => (it.mx ? mxLineHtml(d.items, it, i) : tap('item', mItemInner(d.items, it, i), `md-item${it.sub ? ' sub' : ''}`, `data-i="${i}"`))).join('');
  const paid = q ? depositPaid(q) : 0;
  const totals = (d.items || []).length ? mRow('Subtotal', money(d.subtotal || 0), 'b')
    + tapRow('discount', d.discount ? esc(discLabel(d)) : 'Discount', d.discount ? '−' + money(d.discount) : money(0))
    + tapRow('tax', `Tax${Number(d.taxRate) ? ` (${d.taxRate}%)` : ''}`, money(d.tax || 0)) + mRow('Total', money(d.total || 0), 'grand')
    + (q && q.depositFee > 0 ? mRow('Required deposit', money(q.depositFee)) + (q.depositPaidAt ? mRow(payLink('q-' + q.id, 'Deposit collected', q.depositPaidAt), '−' + money(paid)) : '') + mRow('Outstanding deposit', money(Math.max(0, round2(q.depositFee - paid)))) : '') : '';
  const sig = j.signature;
  return `<div class="mdoc mjob"><div class="mcv-top"><a href="/jobs" data-link class="md-back" aria-label="Back to jobs">${CHEV('M15 18l-6-6 6-6')}</a><button type="button" class="md-back md-top-more" data-act="mJobMore" data-id="${j.id}" aria-label="More actions">⋯</button></div>
<div class="md-st"><span class="cstatus ${J_CLASS[st]}">${J_STATUS[st]}</span>${sig ? '<span class="vsign">✓ Signed</span>' : ''}${omwBadge(j)}${clockBadge(j)}</div>
${tap('jobDetails', `<span class="md-h">Job #${esc(j.number)} for ${esc(c.name || 'no client')}${prices && jobTotal(j) !== null ? ` for ${money(jobTotal(j))}` : ''}</span>${j.title ? `<span class="md-sub">${esc(j.title)}</span>` : ''}
<span class="md-addr">${propNameHtml(c, j)}${esc(j.address || c.address || '')}</span>`, 'md-head')}
${mContact(c, j.address || c.address)}
${big}${acts.filter(Boolean).length ? `<div class="md-acts">${acts.filter(Boolean).join('')}</div>` : ''}${jobLocked(j) ? LOCK_NOTE('md-lock') : ''}
<div class="md-tabs" role="tablist"><button type="button" role="tab" class="on" aria-selected="true" data-act="mTab" data-k="doc">Job</button><button type="button" role="tab" aria-selected="false" data-act="mTab" data-k="notes">Notes</button></div>
<div class="md-pane" data-pane="doc">${tap('visit', `<span class="md-sh">Schedule${ARROW}</span>${j.date ? `<span class="md-text muted">Start date</span><span class="md-text">${esc(visitDay(j.date))}</span>` : `<span class="md-text">This job hasn’t been scheduled</span>`}${j.repeat ? `<span class="md-text muted">↻ ${repeatLine(j)}</span>` : ''}`, 'md-sec')}
<section class="md-block md-visits"><div class="md-lh"><strong>Visits</strong>${edit && !jobLocked(j) && !j.seriesId ? `<button type="button" class="md-plus" data-act="mEdit" data-kind="job" data-id="${j.id}" data-sec="visit" aria-label="Add a visit">${CHEV('M12 5v14M5 12h14')}</button>` : ''}</div>${j.date ? (hasVisits(j) ? visitRows(j, (inner, d) => `<a class="md-tap vrow" href="/jobs/visit?id=${j.id}&d=${d}" data-link>${inner}</a>`) : visitRows(j, (inner) => tap('visit', inner, 'vrow'))) : '<p class="muted md-empty">No visits yet.</p>'}</section>
${tap('team', `<span class="md-sh">Assigned team${ARROW}</span>${withClocked(team, 'job', j.id).length ? `<span class="md-team">${withClocked(team, 'job', j.id).map((s) => `<span>${avatarHtml(s, 28)}${esc(s.name)}${clockedFlag(s.id, 'job', j.id)}</span>`).join('')}</span>` : `<span class="md-text muted">${edit ? 'Assign team members' : 'No one assigned'}</span>`}`, 'md-sec')}
${textSec('instructions', 'Instructions', j.description, 'Add instructions for the team')}
${mJobForms(j)}${designJobCard(j, true)}${equipCard(byId(D.clients, j.clientId), docProp(byId(D.clients, j.clientId) || {}, j), { job: j, phone: true })}
${prices ? `<section class="md-block"><h2 class="md-sh">Product / Service</h2><div class="md-lh"><strong>Line items</strong>${edit ? `<button type="button" class="md-plus" data-act="mEdit" data-kind="job" data-id="${j.id}" data-sec="item" data-i="" aria-label="Add line item">${CHEV('M12 5v14M5 12h14')}</button>` : ''}</div>${items || '<p class="muted md-empty">No line items yet.</p>'}</section>
${totals ? `<section class="md-block md-totals">${totals}</section>` : ''}` : ''}
${woCard(j, true)}${coCard(j, true)}${subCard(j, true)}
${sig ? `<section class="md-block"><div class="md-lh"><h2 class="md-sh" style="margin:0">Client sign-off (work done)</h2>${planHas('signatures') ? `<button type="button" class="md-plus" data-act="collectSignature" data-id="${j.id}" aria-label="Collect another signature">${CHEV('M12 5v14M5 12h14')}</button>` : ''}</div><img class="sig-img" src="${esc(sig.file)}" alt="Signature of ${esc(sig.name)}"><p class="md-text">Signed by <strong>${esc(sig.name)}</strong> · ${esc(fmtStamp(sig.signedAt))}</p></section>`
    : planHas('signatures') && flow('signoff') ? `<button type="button" class="md-tap md-sec" data-act="collectSignature" data-id="${j.id}"><span class="md-sh">Client sign-off (work done)${ARROW}</span><span class="md-text muted">The client signs that the work is finished</span></button>` : ''}
${psJobCard(j, true)}${prices && planHas('invoices') ? `<section class="md-block need-invoices"><div class="md-lh"><h2 class="md-sh" style="margin:0">Billing</h2>${canDo('jobs.edit') && canInvoiceJob(j) ? `<button type="button" class="md-plus" data-act="jobInvoice" data-id="${j.id}" aria-label="Create invoice">${CHEV('M12 5v14M5 12h14')}</button>` : ''}</div>
${invs.map((i) => `<a class="md-inv" href="/invoices/view?id=${i.id}" data-link><span><strong>Invoice #${esc(i.number)}</strong><small>${esc(I_STATUS[i.displayStatus] || i.displayStatus)} · due ${fmtDate(i.dueDate)}</small></span><span>${money(i.total)}</span></a>`).join('') || '<p class="muted md-empty">No invoices yet. Create one when the work is done.</p>'}</section>` : ''}</div>
<div class="md-pane" data-pane="notes" hidden>${mNotesPane('job', j, j.internalNotes ? textSec('notes', 'Internal notes', j.internalNotes, '') : '')}</div></div>`;
}
/* ===== Snap to quote: job site photos and the tech's notes become a draft quote (lib/snap-quote.js) ===== */
const SNAP_MAX = 6;
const snapOpen = (d) => !!d && (d.status || 'draft') === 'draft' && !d.signedAt; // a draft nobody has signed
// the banner on a quote drafted by AI (until it's sent), or the Draft from photos bar on an empty draft
function snapBlock(d) {
  if (!snapOpen(d)) return '';
  if (d.aiDraft) {
    const ai = d.aiDraft; const unpriced = (d.items || []).filter((i) => i.needsPrice && !(Number(i.price) > 0)).map((i) => i.desc);
    return `<div class="snap-note" role="note"><strong>Drafted by AI</strong> from ${ai.photos ? `${ai.photos} photo${ai.photos === 1 ? '' : 's'} and ` : ''}your notes. Check every line before you send it.
${unpriced.length ? `<p class="snap-np"><strong>Set a price for:</strong> ${unpriced.map(esc).join(', ')}. These weren’t in your price list, so they’re at $0. If $0 is right, you’ll be asked to confirm when you send the quote.</p>` : ''}
${(ai.questions || []).length ? `<details open><summary>Check before sending (${ai.questions.length})</summary><ul>${ai.questions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}</div>`;
  }
  if ((d.items || []).some((i) => i.desc) || !(planHas('snapQuote') || canDo('quotes'))) return '';
  if (!planHas('snapQuote')) return snapAdHidden() ? '' : snapAd(); // not in the plan: highlighted, links to /quotes/snap-to-quote, ✕ hides it in this browser
  return `<div class="snap-bar"><span><strong>Snap to quote</strong> Take photos of the job and say what the client needs. AI drafts the line items from your price list.</span><button type="button" class="btn alt sm" data-act="snapQuote" data-quote-id="${esc(d.id || '')}">${svgIcon(SNAP_CAM, 18)}<span>Draft from photos</span></button></div>`;
}
const SNAP_AD_KEY = 'snapAd:hidden';
const snapAdHidden = () => { try { return localStorage.getItem(SNAP_AD_KEY) === '1'; } catch (e) { return false; } };
const SNAP_CAM = '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3.5"/>';
const snapAd = () => `<div class="snap-bar snap-ad"><span class="snap-ad-ic" aria-hidden="true">${svgIcon(SNAP_CAM, 20)}</span><span class="snap-ad-txt"><strong>Snap to quote <span class="beta-tag">Unlimited</span></strong> Take photos of the job and say what the client needs. AI drafts the line items from your price list.</span>
<a class="btn sm" href="/quotes/snap-to-quote" data-link>Get more details</a><button type="button" class="icon-btn snap-ad-x" data-act="snapAdHide" aria-label="Hide this">✕</button></div>`;
A.snapAdHide = () => { try { localStorage.setItem(SNAP_AD_KEY, '1'); } catch (e) { /* stays hidden until the page reloads */ } document.querySelectorAll('.snap-ad').forEach((b) => b.remove()); };
// a client's Request Changes that hasn't been answered: the quote is still open and wasn't sent again or marked handled since
const chgAnswered = (q) => [q.lastSentAt, q.changesDoneAt].filter(Boolean).sort().pop() || '';
const quoteChg = (q) => { const at = q.changesRequestedAt; if (!at || !['sent', 'draft'].includes(q.status) || quoteJob(q) || chgAnswered(q) > at) return null; return (q.changeRequests || []).slice(-1)[0] || null; };
function changesBlock(d, inForm) {
  const last = quoteChg(d); if (!last) return '';
  const c = byId(D.clients, d.clientId); const when = (r) => fmtDate(ymd(new Date(r.at)));
  const earlier = (d.changeRequests || []).filter((r) => r.at > chgAnswered(d)).slice(0, -1).reverse(); // more than one since the last answer
  return `<div class="chg-bar" role="status"><div class="chg-top"><strong>Changes requested</strong><span class="muted">${esc(c ? c.name : 'Client')} · ${when(last)}</span></div>
<p class="chg-text">${esc(last.text)}</p>${earlier.length ? `<details class="chg-old"><summary>${earlier.length} earlier request${earlier.length === 1 ? '' : 's'}</summary>${earlier.map((r) => `<p><span class="muted">${when(r)}</span> ${esc(r.text)}</p>`).join('')}</details>` : ''}
<div class="chg-acts">${inForm ? '' : `<a class="btn" href="/quotes/edit?id=${d.id}" data-link>Edit quote</a>`}<button type="button" class="btn alt" data-act="quoteChangesDone" data-id="${d.id}">Mark as handled</button><span class="muted chg-hint">Sending the quote again also clears this.</span></div></div>`;
}
A.quoteChangesDone = async (x) => { const q = await api('POST', `/api/quotes/${x.id}/changes-done`); const d = byId(D.quotes, x.id); if (d) Object.assign(d, q); document.querySelectorAll('.chg-bar').forEach((b) => b.remove()); toast('Marked as handled'); };
function placeChanges(root, d, inForm) { // above the first card (desktop) or at the top of the quote tab (phone), above Snap to quote
  const html = changesBlock(d, inForm); if (!html) return;
  const pane = $('.md-pane[data-pane="doc"]', root); if (pane) return pane.insertAdjacentHTML('afterbegin', html);
  const card = $('.qcard', root); if (card) card.insertAdjacentHTML('beforebegin', html);
}
// put it above the first card (desktop) or at the top of the quote tab (phone)
function placeSnap(root, d, inForm) {
  let html = snapBlock(d); if (!html) return; if (inForm) html = html.replace('data-act="snapQuote"', 'data-act="snapFromForm"'); // the editor: the form's client
  const pane = $('.md-pane[data-pane="doc"]', root); if (pane) return pane.insertAdjacentHTML('afterbegin', html);
  const card = $('.qcard', root); if (card) card.insertAdjacentHTML('beforebegin', html);
}
function snapUpsell() {
  const owner = role() === 'owner';
  modal('Snap to quote', `<p><strong>Draft a quote from photos in about 30 seconds.</strong> Take photos of the job, say what the client needs, and AI builds the line items from your price list, with Good / Better / Best options when the job has choices.</p>
<p class="muted">Snap to quote is on the Unlimited plan.${owner ? '' : ' Ask the account owner about moving up.'}</p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Not now</button><a class="btn${owner ? ' alt' : ''}" href="/quotes/snap-to-quote" data-link>Get more details</a>${owner ? '<a class="btn" href="/settings/billing" data-link>See plans</a>' : ''}</div>`);
}
/* /quotes/snap-to-quote: what Snap to quote does and what upgrading to Unlimited brings (the bar on an empty quote links here) */
PAGES['/quotes/snap-to-quote'] = {
  title: 'Snap to quote',
  render(main) {
    const has = planHas('snapQuote'); const billing = memberCan('/settings/billing');
    const img = (f, alt) => `<img src="/img/${f.includes('/') ? f : 'industries/' + f}.jpg" alt="${esc(alt)}" width="1200" height="900" loading="lazy">`;
    const cta = has ? '<a class="btn" href="/quotes/new" data-link>Start a quote</a>'
      : billing ? '<a class="btn" href="/settings/billing" data-link>Upgrade to Unlimited</a>' : '';
    const ask = !has && !billing ? '<p class="muted sq-ask">Snap to quote is on the Unlimited plan. Ask the account owner about moving up.</p>' : '';
    main.innerHTML = `<div class="sq">
<p class="sq-back"><a href="/quotes" data-link>← Quotes</a></p>
<section class="card sq-hero">
  <div class="sq-hero-txt">
    <span class="sq-kicker">${has ? 'In your plan' : 'Unlimited plan'} · Snap to quote</span>
    <h1>Quote the job before you leave the driveway</h1>
    <p class="sq-lead">Take a few photos, say what the client needs, and AI drafts the whole quote from <strong>your own price list</strong>, with Good / Better / Best options when the job has choices. You check it and send it. Nothing goes to the client on its own.</p>
    ${has ? '<p class="sq-have">✓ Your plan includes Snap to quote. Start a quote, choose the client and tap <strong>Draft from photos</strong>.</p>' : ''}
    <div class="sq-ctas">${cta}<a class="btn alt" href="${esc(((company.account && company.account.siteUrl) || '') + '/quote-from-photos')}" target="_blank" rel="noopener">See a sample quote</a></div>${ask}
  </div>
  <figure class="sq-hero-pic">${img('roofing', 'Two roofers working on a shingle roof')}<figcaption>3 photos + a 20-second voice note → a draft quote</figcaption></figure>
</section>

<h2 class="sq-h">How it pays for itself</h2>
<div class="sq-why">
  <div class="card"><b>Win more of the jobs you quote</b><p>Clients often go with the first good quote they get. Send yours from the job site while others are still “getting back to them.”</p></div>
  <div class="card"><b>Get your evenings back</b><p>No more writing quotes at the kitchen table at night. A draft takes about 30 seconds, and checking it takes a couple of minutes.</p></div>
  <div class="card"><b>Bigger tickets, without the hard sell</b><p>Good / Better / Best options let the client pick the upgrade themselves, side by side.</p></div>
</div>

<h2 class="sq-h">Made for the people doing the work</h2>
<div class="sq-people">
  <figure class="card">${img('snap/electrician', 'An electrician with a screwdriver working on an outdoor electrical panel')}<figcaption><b>On the ladder, not the laptop</b><span>Snap the panel, say “upgrade to 200 amp, add two circuits for the garage,” and the line items come from your price list.</span></figcaption></figure>
  <figure class="card">${img('snap/painter', 'A painter in red coveralls rolling yellow paint on a wall')}<figcaption><b>Talk, don’t type</b><span>Gloves on? Tap the mic and describe the job. Snap to quote turns what you say into the quote.</span></figcaption></figure>
  <figure class="card">${img('plumbing', 'A plumber with a toolbox working in a bathroom')}<figcaption><b>Nothing missed</b><span>It lists what to check before sending (a part size, haul-away) and flags anything not on your price list so you can price it.</span></figcaption></figure>
</div>

<h2 class="sq-h">How it works</h2>
<ol class="card sq-steps">
  <li><b>Take photos</b><span>Up to ${SNAP_MAX} of the job, right from your phone.</span></li>
  <li><b>Say what the client needs</b><span>Speak or type a quick note, the way you’d tell the office.</span></li>
  <li><b>Check and send</b><span>The draft uses your services and prices. Change anything, then send it yourself.</span></li>
</ol>

${has ? '' : `<section class="card sq-end">
  <div><h2>Ready to quote faster?</h2><p class="muted">Snap to quote comes with the Unlimited plan, with a monthly allowance of drafts that renews on the 1st.${billing ? ' You can change plans any time in Billing.' : ''}</p></div>
  ${cta || ask}
</section>`}
</div>`;
  },
};
// o: { quoteId } to fill a draft, or { clientId, address, propertyId, taxRate, title } for a new quote
A.snapQuote = async (o = {}) => {
  if (!planHas('snapQuote')) return snapUpsell();
  const draft = o.quoteId ? byId(D.quotes, o.quoteId) : null;
  if (o.quoteId && !draft) return toast('Quote not found', true);
  const photos = [];
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const body = modal('Snap to quote', `<form class="snap"><p class="muted" style="margin-top:0">Take or choose photos of the job, then say what the client needs. AI drafts the quote from your price list, and you check it before anything is sent.${draft && (draft.items || []).some((i) => i.desc) ? ' <strong>This replaces the quote’s line items.</strong>' : ''}</p>
<div class="snap-pics"></div>
<div class="snap-add"><label class="btn alt sm">Take a photo<input type="file" accept="image/*" capture="environment" hidden></label><label class="btn alt sm">Choose photos<input type="file" accept="image/*" multiple hidden></label><span class="muted snap-n">Up to ${SNAP_MAX} photos</span></div>
<label class="fl"><span>What does the client need?</span><textarea name="notes" rows="5" maxlength="4000" placeholder="e.g. 18-year-old AC unit, still on R-22, the client wants it quieter. Also asked about a smart thermostat."></textarea></label>
<div class="snap-talk">${Rec ? '<button type="button" class="btn alt sm snap-mic" aria-pressed="false">🎤 Talk</button><span class="muted">Tap, talk, then tap again to stop.</span>' : '<span class="muted">Tip: tap the microphone on your keyboard to talk instead of typing.</span>'}</div>
<p class="muted snap-left"></p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn snap-go">Draft quote</button></div></form>`);
  const f = $('form', body); const pics = $('.snap-pics', f); const go = $('.snap-go', f);
  api('GET', '/api/snap-quote').then((s) => {
    const left = Math.max(0, s.limit - s.used); $('.snap-left', f).textContent = s.ready ? `${left} of ${s.limit} drafts left this month.` : 'Snap to quote isn’t available right now. Try again later.';
    if (!s.ready || !left) go.disabled = true;
  }).catch(() => {});
  const draw = () => {
    pics.innerHTML = photos.map((src, i) => `<figure><img src="${esc(src)}" alt="Photo ${i + 1}"><button type="button" class="x" data-i="${i}" aria-label="Remove photo">×</button></figure>`).join('');
    $('.snap-n', f).textContent = photos.length ? `${photos.length} of ${SNAP_MAX} photos` : `Up to ${SNAP_MAX} photos`;
  };
  pics.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { photos.splice(+b.dataset.i, 1); draw(); } });
  $$('input[type=file]', f).forEach((inp) => inp.addEventListener('change', async () => {
    for (const file of [...inp.files]) { if (photos.length >= SNAP_MAX) { toast(`Up to ${SNAP_MAX} photos`, true); break; } try { photos.push(await resizeImage(file, 1568)); } catch (x) { toast('Couldn’t read ' + file.name, true); } }
    inp.value = ''; draw();
  }));
  // talk: the browser's speech recognition types into the box (Chrome, Edge, Safari); elsewhere the keyboard's own microphone
  const mic = $('.snap-mic', f); let rec = null;
  if (mic) mic.addEventListener('click', () => {
    if (rec) { rec.stop(); return; }
    rec = new Rec(); rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = false;
    const box = f.notes; rec.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) box.value = (box.value ? box.value.replace(/\s*$/, ' ') : '') + e.results[i][0].transcript.trim(); };
    rec.onerror = (e) => { if (e.error === 'not-allowed') toast('Allow the microphone for this app to talk, or type instead', true); };
    rec.onend = () => { rec = null; mic.textContent = '🎤 Talk'; mic.setAttribute('aria-pressed', 'false'); };
    try { rec.start(); mic.textContent = '■ Stop'; mic.setAttribute('aria-pressed', 'true'); } catch (x) { rec = null; }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (rec) rec.stop();
    const notes = f.notes.value.trim();
    if (!photos.length && notes.length < 10) return toast('Add a photo, or say what the client needs', true);
    go.disabled = true; go.textContent = 'Drafting… about 30 seconds';
    try {
      const r = await api('POST', '/api/snap-quote', { ...(draft ? { quoteId: draft.id } : { clientId: o.clientId, address: o.address || '', propertyId: o.propertyId || '', ...(o.taxRate != null && o.taxRate !== '' ? { taxRate: o.taxRate } : {}) }), photos, notes });
      const i = D.quotes.findIndex((x) => x.id === r.quote.id); if (i >= 0) D.quotes[i] = r.quote; else D.quotes.push(r.quote);
      if (o.title && !r.quote.title) r.quote.title = o.title;
      closeModal(); toast('Your draft is ready. Check every line before you send it.');
      const to = phoneMq.matches ? `/quotes/view?id=${r.quote.id}` : `/quotes/edit?id=${r.quote.id}`;
      if (location.pathname + location.search === to) refresh(); else navigate(to);
    } catch (x) { go.disabled = false; go.textContent = 'Draft quote'; toast(x.message, true); }
  });
};
// the editor's bar: a saved draft is filled in place; a new quote needs its client first
A.snapFromForm = (d, el) => {
  const form = el.closest('form'); const doc = (form && form._doc) || {};
  if (doc.id) return A.snapQuote({ quoteId: doc.id });
  if (!form.clientId.value) return toast('Choose the client first', true);
  return A.snapQuote({ clientId: form.clientId.value, address: form.address.value });
};
PAGES['/quotes/new'] = docPage('quote', true); PAGES['/quotes/edit'] = docPage('quote', false);
PAGES['/invoices/new'] = docPage('invoice', true); PAGES['/invoices/edit'] = docPage('invoice', false);
PAGES['/quotes/view'] = viewPage('quote'); PAGES['/invoices/view'] = viewPage('invoice');
A.delDoc = async (d) => { if (!confirm('Delete this ' + d.kind + '?')) return; await api('DELETE', `/api/${d.kind}s/${d.id}`); closeModal(); /\/(edit|view)$/.test(curPath()) ? navigate(`/${d.kind}s`) : refresh(); };
A.newQuoteFor = (d) => { closeModal(); navigate('/quotes/new?client=' + d.id); };



/* ===== list columns (Quotes, Jobs, Invoices): the Columns pill picks which columns show. Remembered on this device; off = hidden until picked ===== */
const colMem = {}; // used when the browser blocks storage
const listCols = (key, cols) => {
  let on = colMem[key]; if (!on) { try { on = JSON.parse(localStorage.getItem('cols:' + key) || 'null'); } catch (e) { /* storage blocked: defaults */ } }
  const shown = Array.isArray(on) ? cols.filter((c) => on.includes(c.k)) : []; return shown.length ? shown : cols.filter((c) => !c.off);
};
const COL_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h18l-7 8.5V18l-4 2v-7.5z"/></svg>'; // also on each list report (pages.js)
const colPicker = (key, cols, shown) => `<details class="menu col-pick"><summary class="pill" title="Choose columns (${shown.length} of ${cols.length} shown)" aria-label="Choose columns">${COL_ICON}</summary><div class="menu-list"><div class="col-h">Show columns</div>
${cols.map((c) => `<label class="col-opt"><input type="checkbox" data-col="${key}" value="${c.k}" ${shown.includes(c) ? 'checked' : ''}>${c.label}</label>`).join('')}<button type="button" data-act="colReset" data-key="${key}">Reset to default</button></div></details>`;
const colSave = async (key, on) => {
  colMem[key] = on; try { on ? localStorage.setItem('cols:' + key, JSON.stringify(on)) : localStorage.removeItem('cols:' + key); } catch (e) { /* this visit only */ }
  await refresh(); const d = $('.col-pick'); if (d) d.open = true; // keep the picker open while choosing
};
document.addEventListener('change', (e) => {
  const b = e.target.closest && e.target.closest('[data-col]'); if (!b) return;
  const on = $$(`[data-col="${b.dataset.col}"]`).filter((x) => x.checked).map((x) => x.value);
  if (!on.length) { b.checked = true; return toast('Keep at least one column', true); }
  colSave(b.dataset.col, on);
});
A.colReset = (d) => colSave(d.key, null);

// Converted = a job was created from the quote; Estimate = sent as an estimate first and not approved yet (stored as sent);
// otherwise the stored status (sent shows as "Awaiting response")
const Q_STATUS = { draft: 'Draft', estimate: 'Estimate sent', survey: 'Site visit', sent: 'Awaiting response', approved: 'Approved', converted: 'Converted', declined: 'Declined' };
const quoteJob = (q) => D.jobs.find((j) => j.quoteId === q.id);
const quoteStatus = (q) => (quoteJob(q) ? 'converted' : q.status === 'sent' && q.estimate && !q.estimateApprovedAt ? 'estimate' : qSvyStage(q) ? 'survey' : q.status);
const qOut = (s) => s === 'sent' || s === 'estimate'; // with the client, waiting for an answer
const qBadge = (s) => `<span class="cstatus q-${s}">${Q_STATUS[s] || esc(s)}</span>`;
const moneyShort = (n) => (n >= 1000 ? '$' + (n / 1000).toFixed(n >= 1e5 ? 0 : 1) + 'k' : money(n));
// The Quotes page opens on All. Needs action: the client asked for changes, a deposit the client says they sent, approved with no job yet,
// and quotes sent 7 or more days ago with no answer. Same layout as Invoices: status tabs, a one-line stats strip, rows grouped by why.
// Sent: when this quote, job or invoice went to the client by email or text (d.sends from the server, newest first). Up to 3 lines, then how many more
// Nothing in the message log (imported from another app, or marked Sent by hand): the date it was sent, the same one the Quotes list shows
const IMPORT_FROM = { jobber: 'Jobber', housecallpro: 'Housecall Pro', workiz: 'Workiz', servicetitan: 'ServiceTitan', quickbooks: 'QuickBooks', square: 'Square', fieldedge: 'FieldEdge' };
const sentOnly = (d) => {
  const on = D.quotes.includes(d) ? qSentOn(d) : D.invoices.includes(d) ? String(d.sentAt || (d.status !== 'draft' ? d.issueDate || '' : '')).slice(0, 10) : ''; if (!on) return '';
  const from = d.imported ? (IMPORT_FROM[d.imported.source] ? `Sent from ${IMPORT_FROM[d.imported.source]}` : 'Imported') : 'Marked as sent';
  return `<dt>Sent</dt><dd class="sent-dd">${fmtDate(on)}<div class="muted sm-l">${from}</div></dd>`; };
// Sent: the newest send first, then up to two earlier ones; latest: only the newest (quotes). Hovering lists them all
const sentMeta = (d, latest) => { const s = (d && d.sends) || []; if (!s.length) return d ? sentOnly(d) : ''; const line = (x) => { const t = new Date(x.at); return `${fmtDate(ymd(t))} at ${fmtTime(t.toTimeString().slice(0, 5))} by ${x.channel === 'sms' ? 'text' : 'email'}`; };
  return `<dt>Sent</dt><dd class="sent-dd" title="${esc(s.map(line).join('\n'))}">${s.slice(0, latest ? 1 : 3).map((x, i) => (i ? `<div class="muted sm-l">${line(x)}</div>` : line(x))).join('')}${!latest && s.length > 3 ? `<div class="muted sm-l">${s.length - 3} more before that</div>` : ''}</dd>`; };
let quoteView = { status: 'all', date: 'all', q: '', sort: 'urgent', dir: 1 }; const quoteSel = new Set(); let quoteStaleIds = [];
const qDay = (s) => (s || '').slice(0, 10);
const qSentOn = (q) => qDay(q.sentAt || (q.status !== 'draft' ? q.createdAt : ''));
const daysSince = (d) => (d ? Math.max(0, Math.round((parseD(ymd(new Date())) - parseD(d)) / 864e5)) : 0);
const agoTxt = (n) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);
const qDepClaimed = (q) => !!q.zelleSentAt && !q.depositPaidAt && quoteStatus(q) !== 'converted';
// why a quote needs action: chg = changes requested, dep = deposit to check, job = approved with no job, stale = no reply in 7+ days
const quoteWhy = (q) => { const s = quoteStatus(q); if (q.archived) return ''; // archived: out of the way, never needs action
  return quoteChg(q) ? 'chg' : qDepClaimed(q) ? 'dep' : (s === 'survey' || (s === 'draft' && q.surveyTaskId)) && qSvyDone(q) ? 'svy' : s === 'approved' ? 'job' : qOut(s) && daysSince(qSentOn(q)) >= 7 ? 'stale' : ''; };
// archived quotes (ticked rows → Archive) show only on the Archived tab
const quoteInTab = (q, s) => (s === 'archived' ? !!q.archived : !q.archived && (s === 'all' || (s === 'action' ? !!quoteWhy(q) : quoteStatus(q) === s)));
const quoteUrgency = (a, b) => {
  const rank = (q) => ({ chg: 0, dep: 1, svy: 1.5, job: 2, stale: 3 }[quoteWhy(q)] ?? { sent: 4, estimate: 4, survey: 4, draft: 5, approved: 6, converted: 7, declined: 8 }[quoteStatus(q)] ?? 9);
  const done = (q) => ['converted', 'declined'].includes(quoteStatus(q)); const at = (q) => qSentOn(q) || qDay(q.createdAt);
  return rank(a) - rank(b) || (done(a) ? String(b.createdAt || '').localeCompare(String(a.createdAt || '')) : at(a).localeCompare(at(b)));
};
PAGES['/quotes'] = {
  title: 'Quotes',
  async render(main) {
    const v = quoteView; const day = qDay;
    if (!v.picked) v.status = 'all'; // opens on All; Needs action is one click away
    const ago = (n) => ymd(addDays(new Date(), -n)); const tomorrow = ymd(addDays(new Date(), 1));
    const convOn = (q) => day((quoteJob(q) || {}).createdAt);
    const inWin = (d, from, to) => d && d >= from && d < to;
    const sentNow = D.quotes.filter((q) => inWin(qSentOn(q), ago(30), tomorrow)); const sentPrev = D.quotes.filter((q) => inWin(qSentOn(q), ago(60), ago(30)));
    const convNow = D.quotes.filter((q) => inWin(convOn(q), ago(30), tomorrow)); const convPrev = D.quotes.filter((q) => inWin(convOn(q), ago(60), ago(30)));
    const rate = (l) => (l.length ? Math.round((l.filter(quoteJob).length / l.length) * 100) : 0);
    const sum = (l) => l.reduce((s, q) => s + (q.total || 0), 0);
    const change = (now, prev, pts) => (prev ? `<span class="chg ${now >= prev ? 'up' : 'down'}">${now >= prev ? '↑' : '↓'} ${pts ? Math.abs(now - prev) + ' pts' : Math.abs(Math.round(((now - prev) / prev) * 100)) + '%'}</span>` : '');
    const since = { '30': ago(30), '90': ago(90), year: new Date().getFullYear() + '-01-01' }[v.date] || '';
    const cname = (q) => { const c = byId(D.clients, q.clientId); return c ? c.name || c.company : '—'; };
    const list = D.quotes.filter((q) => {
      if (!quoteInTab(q, v.status)) return false;
      if (since && day(q.createdAt) < since) return false;
      const c = byId(D.clients, q.clientId) || {};
      return !v.q || [q.number, q.title, c.name, c.company, c.address, money(q.total)].join(' ').toLowerCase().includes(v.q.toLowerCase());
    });
    const order = Object.keys(Q_STATUS);
    if (v.sort === 'urgent') list.sort(quoteUrgency);
    else {
      const key = { client: (q) => cname(q).toLowerCase(), number: (q) => Number(String(q.number).replace(/\D/g, '')) || 0, created: (q) => q.createdAt || '', sent: (q) => q.sentAt || '', status: (q) => order.indexOf(quoteStatus(q)), total: (q) => q.total || 0 }[v.sort];
      list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * v.dir);
    }
    [...quoteSel].forEach((id) => { if (!byId(D.quotes, id)) quoteSel.delete(id); });
    const th = (k, label, cls = '') => `<th class="${cls}"><button class="th-btn" data-act="quoteSort" data-k="${k}">${label} <span class="sort ${v.sort === k ? 'on' : ''}">${v.sort === k ? (v.dir > 0 ? '▲' : '▼') : '⇅'}</span></button></th>`;
    const addr = (q) => esc(q.address || (byId(D.clients, q.clientId) || {}).address || ''); const nowrap = (s) => `<td style="white-space:nowrap">${s}</td>`;
    const sub = (s) => (s ? `<div class="muted sm-l">${s}</div>` : '');
    const stCell = (q) => { const s = quoteStatus(q);
      return `${s === 'sent' ? `<span class="cstatus q-sent">Sent ${agoTxt(daysSince(qSentOn(q)))}</span>` : s === 'estimate' ? `<span class="cstatus q-estimate">Estimate sent ${agoTxt(daysSince(qSentOn(q)))}</span>` : s === 'survey' ? `<span class="cstatus q-survey">${qSvyTask(q) ? (qSvyDone(q) ? 'Visit done' : 'Visit booked') : 'Visit to book'}</span>${qSvyTask(q) ? sub(qSvyText(q)) : ''}` : qBadge(s)}${quoteChg(q) ? ' <span class="badge chg">Changes requested</span>' : ''}${q.zelleSentAt && !q.depositPaidAt ? ` <span class="badge zelle">${sentName(q)} sent</span>` : ''}${s === 'approved' && q.depositPaidAt ? sub('Deposit paid') : ''}${s === 'approved' && q.estimateApprovedAt && !q.signedAt ? sub('Estimate approved, waiting for signature') : ''}${s === 'draft' && qSvyTask(q) ? sub(`Site visit ${qSvyText(q)}`) : ''}`; };
    let cols = []; const has = (k) => cols.some((c) => c.k === k);
    const QCOLS = [
      { k: 'client', label: 'Client', th: th('client', 'Client'), td: (q) => `<td><strong>${esc(cname(q))}</strong>${q.title && !has('title') ? sub(esc(q.title)) : ''}</td>` },
      { k: 'number', label: 'Quote number', th: th('number', 'Quote'), td: (q) => `<td style="white-space:nowrap">${esc(q.number)}${qSentOn(q) ? (has('sent') ? '' : sub('Sent ' + esc(fmtDate(qSentOn(q))))) : has('created') ? '' : sub('Created ' + esc(fmtDate(day(q.createdAt))))}</td>` },
      { k: 'title', label: 'Title', off: true, th: '<th>Title</th>', td: (q) => `<td>${esc(q.title || '')}</td>` },
      { k: 'property', label: 'Property', off: true, th: '<th>Property</th>', td: (q) => `<td>${addr(q)}</td>` },
      { k: 'created', label: 'Created', off: true, th: th('created', 'Created'), td: (q) => nowrap(fmtDate(day(q.createdAt))) },
      { k: 'sent', label: 'Sent', off: true, th: th('sent', 'Sent'), td: (q) => nowrap(q.sentAt ? fmtDate(day(q.sentAt)) : '<span class="muted">—</span>') },
      { k: 'status', label: 'Status', th: th('status', 'Status'), td: (q) => `<td>${stCell(q)}</td>` },
      { k: 'deposit', label: 'Deposit', off: true, th: '<th class="r">Deposit</th>', td: (q) => `<td class="r">${q.depositFee ? `${money(q.depositFee)}${q.depositPaidAt ? '<div class="muted">Paid</div>' : ''}` : '<span class="muted">—</span>'}</td>` },
      { k: 'total', label: 'Total', th: th('total', 'Total', 'r'), td: (q) => `<td class="r">${qHasOpts(q) && !q.chosenOption ? `<small class="muted qo-from">${q.options.length} options from</small><strong>${money(Math.min(...Object.values(q.optionTotals || {}).map((t) => t.total)))}</strong>` : `<strong>${money(q.total)}</strong>`}</td>` },
    ];
    cols = listCols('quotes', QCOLS);
    if (phoneMq.matches) return mobileList(main, { path: '/quotes', title: 'Quotes', plural: 'quotes', one: 'quote', list, q: v.q, status: v.status, statuses: [['action', 'Needs action'], ...order.map((s) => [s, Q_STATUS[s]]), ['archived', 'Archived']], date: (x) => x.createdAt,
      row: (x) => ({ name: cname(x), date: mDay(x.createdAt), amount: mAmt(x.total), title: x.title, label: quoteChg(x) ? 'Changes requested' : Q_STATUS[quoteStatus(x)], cls: 'q-' + quoteStatus(x), href: '/quotes/view?id=' + x.id }),
      swipe: (x) => ({ col: 'quotes', id: x.id, archived: !!x.archived, word: x.estimate && !x.estimateApprovedAt ? 'Estimate' : 'Quote' }),
      onStatus: (k) => { quoteView = { ...quoteView, status: k, picked: true }; }, onQ: (t) => { quoteView.q = t; }, newAct: 'newQuote' });
    // the buttons on a row (shown on hover): what you'd do next with that quote
    const acts = (q) => { const b = (act, label, alt, cls = '') => `<button type="button" class="btn${alt ? ' alt' : ''}${cls}" data-act="${act}" data-id="${q.id}">${label}</button>`; const w = quoteWhy(q); const s = quoteStatus(q);
      if (w === 'chg') return b('editQuote', 'Revise quote');
      if (w === 'dep') return b('markDepositPaid', 'Record deposit');
      if (w === 'svy') return b('editQuote', 'Update quote', true) + b('sendQuote', 'Send quote');
      if (s === 'survey') return b('sendQuote', 'Send quote', true);
      if (s === 'approved') return b('quoteToJob', 'Convert to job', false, ' need-jobs-edit');
      if (s === 'sent') return b('sendQuote', 'Follow up', true) + b('approveQuote', 'Mark approved');
      if (s === 'estimate') return b('sendQuote', 'Follow up', true);
      if (s === 'draft') return b('sendQuote', 'Send');
      const j = s === 'converted' && quoteJob(q); return j ? `<a class="btn alt" href="/jobs/edit?id=${j.id}" data-link>Open job</a>` : ''; };
    const ncol = cols.length + 2;
    const row = (q) => `<tr class="crow" data-id="${q.id}"><td class="sel-td"><input type="checkbox" class="qsel" value="${q.id}" ${quoteSel.has(q.id) ? 'checked' : ''} aria-label="Select ${esc(q.number)}"></td>
${cols.map((c) => c.td(q)).join('')}<td class="racts"><div>${acts(q)}</div></td></tr>`;
    const grp = (dot, title, note, btn = '') => `<tr class="lgrp"><td colspan="${ncol}"><div><i class="dot ${dot}"></i><strong>${title}</strong><span class="muted">${note}</span>${btn}</div></td></tr>`;
    const stale = list.filter((q) => quoteWhy(q) === 'stale'); quoteStaleIds = stale.map((q) => q.id);
    let body;
    if (v.status === 'action' && v.sort === 'urgent') { // grouped by why it needs action
      const of = (w) => list.filter((q) => quoteWhy(q) === w); const s = (n) => (n === 1 ? '' : 's');
      const part = (l, head) => (l.length ? head + l.map(row).join('') : '');
      body = part(of('chg'), grp('i-claim', 'Changes requested', 'The client asked for a revision'))
        + part(of('dep'), grp('i-claim', 'Client says they paid the deposit', 'Check that it arrived, then record it'))
        + part(of('svy'), grp('q-survey', 'Site visit done', 'Update the quote and send it'))
        + part(of('job'), grp('q-approved', 'Approved, no job yet', 'Schedule the work'))
        + part(stale, grp('q-sent', 'No reply in 7+ days', `${stale.length} quote${s(stale.length)} · ${money(sum(stale))}`, stale.length > 1 ? `<button type="button" class="btn alt" data-act="quoteFollowAll">Follow up all ${stale.length}</button>` : ''));
    } else body = list.map(row).join('');
    const waiting = D.quotes.filter((q) => qOut(quoteStatus(q)) && !quoteWhy(q)).length;
    const tabs = [['action', 'Needs action', D.quotes.filter((q) => quoteWhy(q))], ...order.map((s) => [s, Q_STATUS[s], ['converted', 'declined'].includes(s) ? null : D.quotes.filter((q) => !q.archived && quoteStatus(q) === s)]), ['archived', 'Archived', null], ['all', 'All', null]];
    const tabM = (s, l) => (l ? (l.length ? moneyShort(sum(l)) : '') : s === 'converted' && convNow.length ? `${moneyShort(sum(convNow))} past 30 days` : '');
    main.innerHTML = `<div class="head"><h1>Quotes</h1><div class="actions"><button class="btn" data-act="newQuote">New Quote</button></div></div>
<div class="lstrip"><span class="ls-l">Past 30 days</span><span>Sent <strong>${sentNow.length} · ${moneyShort(sum(sentNow))}</strong> ${change(sentNow.length, sentPrev.length)}</span>
<span>Converted <strong>${convNow.length} · ${moneyShort(sum(convNow))}</strong> ${change(convNow.length, convPrev.length)}</span><span>Conversion rate <strong>${rate(sentNow)}%</strong> ${change(rate(sentNow), rate(sentPrev), true)}</span><a href="/reports" data-link>Full report →</a></div>
<div class="ltabs" role="tablist" aria-label="Quote status">${tabs.map(([s, label, l]) => `<button type="button" role="tab" aria-selected="${v.status === s}" class="ltab${v.status === s ? ' on' : ''}" data-act="quoteTab" data-s="${s}"><span class="lt-t">${Q_STATUS[s] ? `<i class="dot q-${s}"></i>` : ''}${label}${l ? `<span class="lt-n">${l.length}</span>` : ''}</span><span class="lt-m">${tabM(s, l)}</span></button>`).join('')}</div>
<div class="cfilters"><label class="pill">📅 Date<select data-qv="date">${[['all', 'All'], ['30', 'Past 30 days'], ['90', 'Past 90 days'], ['year', 'This year']].map(([k, l]) => `<option value="${k}" ${v.date === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
${quoteSel.size ? `<div class="bulk"><strong>${quoteSel.size} selected</strong>${v.status === 'archived' ? '' : '<button class="btn sm" data-act="quoteFollowSel">Send follow-ups</button>'}<button class="btn alt sm" data-act="archiveSelQuotes">${v.status === 'archived' ? 'Unarchive' : 'Archive'}</button><button class="btn danger sm" data-act="deleteSelQuotes">Delete</button><button class="btn alt sm" data-act="quoteClearSel">Clear selection</button></div>` : ''}
<input id="qq" class="csearch" type="search" placeholder="Search quotes…" value="${esc(v.q)}">${colPicker('quotes', QCOLS, cols)}</div>
<div class="card ctable"><div class="tablewrap"><table><tr><th class="sel-td"><input type="checkbox" id="qSelAll" aria-label="Select all" ${list.length && list.every((q) => quoteSel.has(q.id)) ? 'checked' : ''}></th>${cols.map((c) => c.th).join('')}<th aria-label="Actions"></th></tr>
${body || `<tr><td colspan="${ncol}" class="empty">${v.status === 'action' && !v.q && v.date === 'all' && D.quotes.length ? 'Nothing needs action: no changes requested, nothing waiting on a reply for a week.' : D.quotes.length ? 'No quotes match these filters' : 'No quotes yet'}</td></tr>`}</table></div>
${v.status === 'action' && waiting ? `<div class="lmore"><span>${waiting} more quote${waiting === 1 ? ' is' : 's are'} awaiting a reply, sent less than 7 days ago.</span><button type="button" class="link-btn" data-act="quoteTab" data-s="sent">Awaiting response →</button></div>` : ''}</div>`;
    $$('[data-qv]').forEach((s) => s.addEventListener('change', (e) => { quoteView[e.target.dataset.qv] = e.target.value; refresh(); }));
    let t; $('#qq').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(async () => { quoteView.q = e.target.value; await refresh(); const q = $('#qq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); });
    $('#qSelAll').addEventListener('change', (e) => { list.forEach((q) => (e.target.checked ? quoteSel.add(q.id) : quoteSel.delete(q.id))); refresh(); });
    $$('.qsel').forEach((b) => b.addEventListener('change', (e) => { e.target.checked ? quoteSel.add(e.target.value) : quoteSel.delete(e.target.value); refresh(); }));
    $$('.crow').forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('input, button, a')) navigate('/quotes/view?id=' + r.dataset.id); }));
  },
};
A.quoteTab = (d) => { quoteView = { ...quoteView, status: d.s, picked: true, sort: 'urgent', dir: 1 }; quoteSel.clear(); refresh(); };
A.quoteSort = (d) => { quoteView.dir = quoteView.sort === d.k ? -quoteView.dir : (['created', 'sent', 'total', 'number'].includes(d.k) ? -1 : 1); quoteView.sort = d.k; refresh(); };
const quoteFollowUp = (ids) => resendMany('quote', ids.map((id) => byId(D.quotes, id)).filter((q) => q && qOut(quoteStatus(q))), 'follow-up', () => quoteSel.clear());
A.quoteFollowAll = () => quoteFollowUp(quoteStaleIds);
A.quoteFollowSel = () => quoteFollowUp([...quoteSel]);
A.quoteClearSel = () => { quoteSel.clear(); refresh(); };
// ticked rows → Archive (off every tab but Archived, never in Needs action), or Unarchive on the Archived tab
const archiveSel = async (sel, col, word, on) => {
  const n = sel.size; for (const id of sel) await api('PUT', `/api/${col}/${id}`, { archived: on });
  toast(`${on ? 'Archived' : 'Unarchived'} ${n} ${word}${n === 1 ? '' : 's'}`); sel.clear(); refresh();
};
A.archiveSelQuotes = () => archiveSel(quoteSel, 'quotes', 'quote', quoteView.status !== 'archived');
A.deleteSelQuotes = async () => {
  if (!confirm(`Delete ${quoteSel.size} quote${quoteSel.size === 1 ? '' : 's'}? This can't be undone.`)) return;
  for (const id of quoteSel) await api('DELETE', '/api/quotes/' + id);
  toast(`Deleted ${quoteSel.size} quote${quoteSel.size === 1 ? '' : 's'}`); quoteSel.clear(); refresh();
};
A.exportQuotes = () => downloadCsv('quotes.csv', [['Quote', 'Title', 'Client', 'Company', 'Property', 'Created', 'Sent', 'Status', 'Subtotal', 'Tax', 'Total', 'Deposit', 'Deposit paid'],
  ...D.quotes.map((q) => { const c = byId(D.clients, q.clientId) || {}; return [q.number, q.title || '', c.name || '', c.company || '', c.address || '', (q.createdAt || '').slice(0, 10), (q.sentAt || '').slice(0, 10), Q_STATUS[quoteStatus(q)], q.subtotal, q.tax, q.total, q.depositFee || 0, q.depositPaidAt ? (q.depositPaidAmount ?? q.depositFee) : '']; })]);
A.newQuote = () => navigate('/quotes/new');
A.editQuote = (d) => navigate('/quotes/view?id=' + d.id);
A.sendQuote = (d) => sendDialog('quote', byId(D.quotes, d.id));
A.approveQuote = async (d) => {
  const q = byId(D.quotes, d.id); const go = async (option) => { try { await api('POST', `/api/quotes/${d.id}/approve`, option ? { option } : {}); toast('Quote approved'); mClose(true); refresh(); } catch (x) { toast(x.message, true); } };
  if (qHasOpts(q) && !q.chosenOption) return qPickOption(q, 'Which option did the client pick?', go); // Good / Better / Best
  return go();
};
A.setDeposit = (d) => {
  const q = byId(D.quotes, d.id);
  const mb = modal(`Set deposit for ${q.number}`, `<form><label>Deposit amount<input type="number" name="depositFee" step="0.01" min="0" required value="${q.depositFee || ''}"></label>
<div class="muted">Clients will need to pay this deposit before work begins and must electronically sign the quote.</div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Set deposit</button></div></form>`);
  $('form', mb).addEventListener('submit', async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    await api('POST', `/api/quotes/${q.id}/set-deposit`, { depositFee: Number(fd.get('depositFee')) });
    closeModal(); toast('Deposit set'); refresh();
  });
};
A.markDepositPaid = (d) => {
  const q = byId(D.quotes, d.id);
  payDialog({ title: `Record deposit · ${q.number}`, amount: q.depositFee, max: q.total, method: q.zelleSentAt ? sentVia(q) : '',
    note: q.zelleSentAt ? `The client reported sending the deposit by ${sentName(q)}. Check that it arrived before recording it.` : '',
    async save(body) {
      const r = await api('POST', `/api/quotes/${q.id}/mark-deposit-paid`, body); if (r) Object.assign(q, r); toast('Deposit recorded'); refresh();
      if (q.status === 'approved' && !quoteJob(q)) setTimeout(() => askJobAfterDeposit(q.id), 0); // after this dialog closes
    } });
};
// the deposit is in and the quote is approved: offer to schedule the job right away (Convert to Job's dialog)
function askJobAfterDeposit(id) {
  const q = byId(D.quotes, id); if (!q || quoteJob(q)) return; const c = byId(D.clients, q.clientId);
  modal('Deposit recorded', `<p>The deposit for quote ${esc(q.number)}${q.title ? ` (${esc(q.title)})` : ''}${c ? ` from ${esc(c.name)}` : ''} is paid. Do you want to create the job now?</p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Not now</button><button type="button" class="btn" data-act="quoteToJob" data-id="${q.id}">Create job</button></div>`);
}
A.quoteToJob = (d) => {
  const q = byId(D.quotes, d.id);
  const mb = modal(`Schedule job from ${q.number}`, `<form><div class="row3"><label>Date<input type="date" name="date" required value="${ymd(addDays(new Date(), 1))}"></label><label>Start<input type="time" name="startTime" value="09:00"></label><label>End<input type="time" name="endTime" value="11:00" data-overnight></label></div>
<div class="chk"><label><input type="checkbox" name="anytime"> Anytime${anytimeInfo()}</label><label><input type="checkbox" name="allDay"> All day${allDayInfo()}</label></div>
<div class="muted">Assign staff</div><div class="chk">${D.staff.filter((s) => s.status !== 'deactivated').map((s) => `<label><input type="checkbox" name="staff" value="${s.id}">${esc(s.name)}</label>`).join('')}</div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Create job</button></div></form>`);
  const f = $('form', mb); const any = f.elements.anytime;
  const noTime = () => { f.elements.startTime.disabled = f.elements.endTime.disabled = any.checked || f.elements.allDay.checked; }; any.addEventListener('change', noTime); f.elements.allDay.addEventListener('change', noTime);
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    if (!any.checked && !f.elements.allDay.checked && fd.get('endTime') === fd.get('startTime')) { toast('The start and end times are the same', true); return; }
    const job = await api('POST', `/api/quotes/${q.id}/convert-to-job`, { date: fd.get('date'), startTime: fd.get('startTime') || '', endTime: fd.get('endTime') || '', anytime: any.checked || f.elements.allDay.checked, allDay: f.elements.allDay.checked, staffIds: fd.getAll('staff') });
    closeModal(); toast('Job scheduled'); navigate('/jobs/edit?id=' + job.id);
  });
};

// displayStatus from the server: draft, sent (not yet due), overdue, paid
const I_STATUS = { overdue: 'Past due', sent: 'Awaiting payment', partial: 'Partly paid', draft: 'Draft', paid: 'Paid' };
const I_CLASS = { overdue: 'q-declined', sent: 'q-sent', partial: 'q-converted', draft: 'q-draft', paid: 'q-approved' };
const iBadge = (s) => `<span class="cstatus ${I_CLASS[s] || ''}">${I_STATUS[s] || esc(s)}</span>`;
const invBalance = (i) => (i.status === 'paid' ? 0 : i.balanceDue ?? i.total ?? 0);
const invSubject = (i) => i.subject || (byId(D.jobs, i.jobId) || {}).title || ((i.items || [])[0] || {}).desc || '';
// The Invoices page opens on All. Needs action: past due, and invoices the client says they paid (Zelle, Venmo…) that aren't recorded yet.
// Status tabs (count and amount owed) replace the old Overview card and Status dropdown; the 30-day stats are one line above them.
let invView = { status: 'all', date: 'all', q: '', sort: 'urgent', dir: 1 };
const invSel = new Set(); let invLateIds = [];
const invClaimed = (i) => !!i.zelleSentAt && i.status !== 'paid';
const invNeedsAction = (i) => i.displayStatus === 'overdue' || invClaimed(i);
const invDaysLate = (i) => Math.max(0, Math.round((parseD(ymd(new Date())) - parseD(i.dueDate)) / 864e5));
// most urgent first: past due (oldest due date first), client says they paid, awaiting payment by due date, drafts, then paid (newest first)
const invUrgency = (a, b) => {
  const rank = (i) => (i.displayStatus === 'overdue' && !invClaimed(i) ? 0 : invClaimed(i) ? 1 : { partial: 2, sent: 2, draft: 3, paid: 4 }[i.displayStatus] ?? 5);
  return rank(a) - rank(b) || (a.displayStatus === 'paid' ? String(b.paidAt || '').localeCompare(String(a.paidAt || '')) : String(a.dueDate || '').localeCompare(String(b.dueDate || '')));
};
const invInTab = (i, s) => s === 'all' || (s === 'action' ? invNeedsAction(i) : i.displayStatus === s);
PAGES['/invoices'] = {
  title: 'Invoices',
  async render(main) {
    const v = invView; const day = (s) => (s || '').slice(0, 10);
    if (!v.picked) v.status = 'all'; // opens on All; Needs action is one click away
    const ago = (n) => ymd(addDays(new Date(), -n)); const tomorrow = ymd(addDays(new Date(), 1));
    const inWin = (d, from, to) => d && d >= from && d < to;
    const issued = (from, to) => D.invoices.filter((i) => i.status !== 'draft' && inWin(day(i.issueDate), from, to));
    const issNow = issued(ago(30), tomorrow); const issPrev = issued(ago(60), ago(30));
    const sum = (l) => l.reduce((s, i) => s + (i.total || 0), 0); const avg = (l) => (l.length ? sum(l) / l.length : 0);
    const bal = (l) => l.reduce((s, i) => s + invBalance(i), 0);
    const change = (now, prev) => (prev ? `<span class="chg ${now >= prev ? 'up' : 'down'}">${now >= prev ? '↑' : '↓'} ${Math.abs(Math.round(((now - prev) / prev) * 100))}%</span>` : '');
    // average days from issue to payment, for invoices paid in the past 30 days; commercial = client has a company name
    const payDays = (commercial) => { const l = D.invoices.filter((i) => i.status === 'paid' && inWin(day(i.paidAt), ago(30), tomorrow) && !!(byId(D.clients, i.clientId) || {}).company === commercial); return l.length ? Math.round(l.reduce((s, i) => s + Math.max(0, (parseD(day(i.paidAt)) - parseD(day(i.issueDate))) / 864e5), 0) / l.length) : null; };
    const daysTxt = (n) => `<strong>${n} day${n === 1 ? '' : 's'}</strong>`;
    const paidIn = [[payDays(false), 'residential'], [payDays(true), 'commercial']].filter(([n]) => n !== null).map(([n, l]) => `${daysTxt(n)} ${l}`).join(' · ');
    const group = (s) => D.invoices.filter((i) => i.displayStatus === s);
    const since = { '30': ago(30), '90': ago(90), year: new Date().getFullYear() + '-01-01' }[v.date] || '';
    const cname = (i) => { const c = byId(D.clients, i.clientId); return c ? c.name || c.company : '—'; };
    const list = D.invoices.filter((i) => {
      if (!invInTab(i, v.status)) return false;
      if (since && day(i.issueDate) < since) return false;
      const c = byId(D.clients, i.clientId) || {};
      return !v.q || [i.number, invSubject(i), c.name, c.company, money(i.total)].join(' ').toLowerCase().includes(v.q.toLowerCase());
    });
    const order = Object.keys(I_STATUS);
    if (v.sort === 'urgent') list.sort(invUrgency);
    else {
      const key = { client: (i) => cname(i).toLowerCase(), number: (i) => Number(String(i.number).replace(/\D/g, '')) || 0, due: (i) => i.dueDate || '', issued: (i) => i.issueDate || '', paid: (i) => (i.status === 'paid' && i.paidAt) || '', status: (i) => order.indexOf(i.displayStatus), total: (i) => i.total || 0, balance: invBalance }[v.sort];
      list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * v.dir);
    }
    [...invSel].forEach((id) => { if (!byId(D.invoices, id)) invSel.delete(id); });
    const th = (k, label, cls = '') => `<th class="${cls}"><button class="th-btn" data-act="invSort" data-k="${k}">${label} <span class="sort ${v.sort === k ? 'on' : ''}">${v.sort === k ? (v.dir > 0 ? '▲' : '▼') : '⇅'}</span></button></th>`;
    const nowrap = (s) => `<td style="white-space:nowrap">${s}</td>`; const dash = '<span class="muted">—</span>';
    const dueTxt = (i) => (i.dueDate && i.dueDate <= i.issueDate ? 'Due upon receipt' : i.dueDate ? 'Due ' + fmtDate(i.dueDate) : '');
    const sub = (s) => (s ? `<div class="muted sm-l">${s}</div>` : '');
    const stCell = (i) => { const s = i.displayStatus; const n = s === 'overdue' ? invDaysLate(i) : 0;
      return `<span class="cstatus ${I_CLASS[s] || ''}">${s === 'overdue' ? (n === 1 ? '1 day late' : `${n} days late`) : esc(I_STATUS[s] || s)}</span>${invClaimed(i) ? ` <span class="badge zelle" title="Client reported a ${sentName(i)} payment on ${fmtDate(day(i.zelleSentAt))}">${sentName(i)} sent ${esc(mDay(i.zelleSentAt))}</span>` : ''}`; };
    let cols = []; const has = (k) => cols.some((c) => c.k === k);
    const ICOLS = [
      { k: 'client', label: 'Client', th: th('client', 'Client'), td: (i) => `<td><strong>${esc(cname(i))}</strong>${has('subject') ? '' : sub(esc(invSubject(i)))}</td>` },
      { k: 'number', label: 'Invoice number', th: th('number', 'Invoice'), td: (i) => `<td style="white-space:nowrap">${esc(i.number)}${i.status === 'paid' ? (has('paid') || !i.paidAt ? '' : sub('Paid ' + esc(fmtDate(day(i.paidAt))))) : has('due') ? '' : sub(esc(dueTxt(i)))}</td>` },
      { k: 'issued', label: 'Issued', off: true, th: th('issued', 'Issued'), td: (i) => nowrap(i.issueDate ? fmtDate(i.issueDate) : dash) },
      { k: 'due', label: 'Due date', off: true, th: th('due', 'Due date'), td: (i) => nowrap(i.status === 'paid' ? fmtDate(i.dueDate) : i.dueDate && i.dueDate <= i.issueDate ? 'Due upon receipt' : fmtDate(i.dueDate)) },
      { k: 'subject', label: 'Subject', off: true, th: '<th>Subject</th>', td: (i) => `<td>${esc(invSubject(i))}</td>` },
      { k: 'status', label: 'Status', th: th('status', 'Status'), td: (i) => `<td>${stCell(i)}</td>` },
      { k: 'paid', label: 'Paid on', off: true, th: th('paid', 'Paid on'), td: (i) => nowrap(i.status === 'paid' && i.paidAt ? `${fmtDate(day(i.paidAt))}${i.paymentMethod ? `<div class="muted">${esc(payLabel(i.paymentMethod))}</div>` : ''}` : dash) },
      { k: 'total', label: 'Total', off: true, th: th('total', 'Total', 'r'), td: (i) => `<td class="r"><strong>${money(i.total)}</strong></td>` },
      { k: 'balance', label: 'Balance', th: th('balance', 'Balance', 'r'), td: (i) => { const b = invBalance(i); return `<td class="r"><strong>${money(b)}</strong>${i.status !== 'paid' && b < (i.total || 0) && !has('total') ? sub('of ' + money(i.total)) : ''}</td>`; } },
    ];
    cols = listCols('invoices', ICOLS);
    if (phoneMq.matches) return mobileList(main, { path: '/invoices', title: 'Invoices', plural: 'invoices', one: 'invoice', list, q: v.q, status: v.status, statuses: [['action', 'Needs action'], ...order.map((s) => [s, I_STATUS[s]])], date: (x) => x.issueDate,
      row: (x) => ({ name: cname(x), date: mDay(x.issueDate), amount: mAmt(x.total), title: invSubject(x), label: I_STATUS[x.displayStatus], cls: I_CLASS[x.displayStatus], href: '/invoices/view?id=' + x.id }), swipe: (x) => ({ col: 'invoices', id: x.id }),
      onStatus: (k) => { invView = { ...invView, status: k, picked: true }; }, onQ: (t) => { invView.q = t; }, newAct: 'newInvoice', banner: batchBanner() });
    // the buttons on a row (shown on hover): what you'd do next with that invoice
    const acts = (i) => { const b = (act, label, alt) => `<button type="button" class="btn${alt ? ' alt' : ''}" data-act="${act}" data-id="${i.id}">${label}</button>`; const s = i.displayStatus;
      return s === 'paid' ? b('sendReceipt', 'Send receipt', true) : s === 'draft' ? b('sendInvoice', 'Send') : invClaimed(i) ? b('collectPayment', 'Record payment') : b('sendInvoice', 'Send reminder', true) + b('collectPayment', 'Record payment'); };
    const ncol = cols.length + 2;
    const row = (i) => `<tr class="crow" data-id="${i.id}"><td class="sel-td"><input type="checkbox" class="isel" value="${i.id}" ${invSel.has(i.id) ? 'checked' : ''} aria-label="Select ${esc(i.number)}"></td>
${cols.map((c) => c.td(i)).join('')}<td class="racts"><div>${acts(i)}</div></td></tr>`;
    const grp = (dot, title, note, btn = '') => `<tr class="lgrp"><td colspan="${ncol}"><div><i class="dot ${dot}"></i><strong>${title}</strong><span class="muted">${note}</span>${btn}</div></td></tr>`;
    const late = list.filter((i) => i.displayStatus === 'overdue' && !invClaimed(i)); invLateIds = late.map((i) => i.id);
    let body;
    if (v.status === 'action' && v.sort === 'urgent') { // grouped by why it needs action
      const claimed = list.filter(invClaimed); const s = (n) => (n === 1 ? '' : 's');
      body = (late.length ? grp('q-declined', 'Past due', `${late.length} invoice${s(late.length)} · ${money(bal(late))} owed`, late.length > 1 ? `<button type="button" class="btn alt" data-act="invRemindAll">Remind all ${late.length}</button>` : '') + late.map(row).join('') : '')
        + (claimed.length ? grp('i-claim', 'Client says they paid', 'Check that it arrived, then record it') + claimed.map(row).join('') : '');
    } else body = list.map(row).join('');
    const waiting = D.invoices.filter((i) => ['sent', 'partial'].includes(i.displayStatus) && !invClaimed(i)).length;
    const paid30 = D.invoices.filter((i) => i.status === 'paid' && inWin(day(i.paidAt), ago(30), tomorrow));
    const tabs = [['action', 'Needs action', D.invoices.filter(invNeedsAction)], ...['overdue', 'sent', 'partial', 'draft'].map((s) => [s, I_STATUS[s], group(s)]), ['paid', 'Paid', null], ['all', 'All', null]]
      .filter(([s, , l]) => s !== 'partial' || l.length || v.status === 'partial');
    const tabM = (s, l) => (l ? (l.length ? moneyShort(bal(l)) : '') : s === 'paid' && paid30.length ? `${moneyShort(sum(paid30))} past 30 days` : '');
    main.innerHTML = `<div class="head"><h1>Invoices</h1><div class="actions"><button class="btn" data-act="newInvoice">New Invoice</button></div></div>
${batchBanner()}<div class="lstrip"><span class="ls-l">Past 30 days</span><span>Issued <strong>${issNow.length} · ${moneyShort(sum(issNow))}</strong> ${change(issNow.length, issPrev.length)}</span>
<span>Average invoice <strong>${avg(issNow) >= 1000 ? moneyShort(avg(issNow)) : '$' + Math.round(avg(issNow))}</strong> ${change(avg(issNow), avg(issPrev))}</span>${paidIn ? `<span>Paid in ${paidIn}</span>` : ''}<a href="/reports" data-link>Full report →</a></div>
<div class="ltabs" role="tablist" aria-label="Invoice status">${tabs.map(([s, label, l]) => `<button type="button" role="tab" aria-selected="${v.status === s}" class="ltab${v.status === s ? ' on' : ''}" data-act="invTab" data-s="${s}"><span class="lt-t">${I_CLASS[s] ? `<i class="dot ${I_CLASS[s]}"></i>` : ''}${label}${l ? `<span class="lt-n">${l.length}</span>` : ''}</span><span class="lt-m">${tabM(s, l)}</span></button>`).join('')}</div>
<div class="cfilters"><label class="pill">📅 Date<select data-iv="date">${[['all', 'All'], ['30', 'Issued past 30 days'], ['90', 'Issued past 90 days'], ['year', 'Issued this year']].map(([k, l]) => `<option value="${k}" ${v.date === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
${invSel.size ? `<div class="bulk"><strong>${invSel.size} selected</strong><button class="btn sm" data-act="invRemindSel">Send reminders</button><button class="btn alt sm" data-act="invClearSel">Clear selection</button></div>` : ''}
<input id="iq" class="csearch" type="search" placeholder="Search invoices…" value="${esc(v.q)}">${colPicker('invoices', ICOLS, cols)}</div>
<div class="card ctable"><div class="tablewrap"><table><tr><th class="sel-td"><input type="checkbox" id="iSelAll" aria-label="Select all" ${list.length && list.every((i) => invSel.has(i.id)) ? 'checked' : ''}></th>${cols.map((c) => c.th).join('')}<th aria-label="Actions"></th></tr>
${body || `<tr><td colspan="${ncol}" class="empty">${v.status === 'action' && !v.q && v.date === 'all' && D.invoices.length ? 'Nothing needs action: no invoices are past due.' : D.invoices.length ? 'No invoices match these filters' : 'No invoices yet'}</td></tr>`}</table></div>
${v.status === 'action' && waiting ? `<div class="lmore"><span>${waiting} more invoice${waiting === 1 ? ' is' : 's are'} awaiting payment and not due yet.</span><button type="button" class="link-btn" data-act="invTab" data-s="sent">Awaiting payment →</button></div>` : ''}</div>`;
    $$('[data-iv]').forEach((s) => s.addEventListener('change', (e) => { invView[e.target.dataset.iv] = e.target.value; refresh(); }));
    let t; $('#iq').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(async () => { invView.q = e.target.value; await refresh(); const q = $('#iq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); });
    $('#iSelAll').addEventListener('change', (e) => { list.forEach((i) => (e.target.checked ? invSel.add(i.id) : invSel.delete(i.id))); refresh(); });
    $$('.isel').forEach((b) => b.addEventListener('change', (e) => { e.target.checked ? invSel.add(e.target.value) : invSel.delete(e.target.value); refresh(); }));
    $$('.crow').forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('input, button, a')) navigate('/invoices/view?id=' + r.dataset.id); }));
  },
};
A.invTab = (d) => { invView = { ...invView, status: d.s, picked: true, sort: 'urgent', dir: 1 }; invSel.clear(); refresh(); };
A.invSort = (d) => { invView.dir = invView.sort === d.k ? -invView.dir : (['client', 'status'].includes(d.k) ? 1 : -1); invView.sort = d.k; refresh(); };
A.invClearSel = () => { invSel.clear(); refresh(); };
// payment reminders by email, one after another: the invoice email again, with its pay-online link (texts are left out)
// email several quotes or invoices again, one after another: the same email as Send, with the client’s link (texts are left out)
async function resendMany(kind, list, what, done) {
  const ok = list.filter((d) => (byId(D.clients, d.clientId) || {}).email); const skip = list.length - ok.length; const s = (n) => (n === 1 ? '' : 's');
  if (!ok.length) return toast(list.length ? 'None of these clients has an email address' : `Choose ${kind}s that were already sent`, true);
  // the message to check or change first: the email template with its {{placeholders}} left in, so each client gets their own name, number and link
  // clients in different languages: the version in the business's main language is shown, and left unchanged each client gets their own
  const lang = (d) => (byId(D.clients, d.clientId) || {}).lang || ''; const mixed = new Set(ok.map(lang)).size > 1;
  let draft; try { draft = await api('GET', `/api/${kind}s/${((mixed && ok.find((d) => !lang(d))) || ok[0]).id}/email-draft?raw=1`); } catch (x) { return toast(x.message, true); }
  const who = ok.map((d) => `${esc(clientName(d.clientId))} <span class="muted">· ${esc(d.number)}</span>`);
  // the email on the right as one client will get it (their name, number, link and language), redrawn as you type; pick another client to see theirs
  const m = modal(`Email a ${what}`, `<form id="rmF" class="em-form rm-form" data-sticky><div class="rm-grid"><div class="em-main"><p style="margin-top:0">To ${ok.length} client${s(ok.length)}: ${who.slice(0, 6).join(', ')}${ok.length > 6 ? ` and ${ok.length - 6} more` : ''}.${skip ? ` <span class="muted">${skip} without an email address ${skip === 1 ? 'is' : 'are'} skipped.</span>` : ''}</p>
<label class="fl"><span>Subject</span><input name="subject" value="${esc(draft.subject)}" required maxlength="200"></label>
<label class="fl"><span>Message</span><textarea name="message" rows="12" required>${esc(draft.message)}</textarea></label>
<p class="muted em-note">Words in double braces, like {{client_name}}, are filled in for each client. A button to their ${kind} goes under the message.${mixed ? ' Some of these clients use another language: left as it is, each gets this email in their own language; changed, they all get your version.' : ''}</p></div>
<div class="rm-side"><div class="rm-ph"><h3>Preview</h3>${ok.length > 1 ? `<select class="rm-who" aria-label="Preview the email for">${ok.map((d, i) => `<option value="${i}">${esc(clientName(d.clientId))} · ${esc(d.number)}</option>`).join('')}</select>` : ''}</div><div class="rm-subj muted"></div><iframe class="rm-frame" title="Email preview" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe></div></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Send ${ok.length} email${s(ok.length)}</button></div></form>`, true);
  const f = $('#rmF', m); const frame = $('.rm-frame', m); const pick = $('.rm-who', m); let seq = 0; let timer = null;
  const draw = async () => {
    const n = ++seq; const d = ok[pick ? Number(pick.value) : 0]; const subject = f.subject.value.trim(); const message = f.message.value.trim();
    const own = subject === draft.subject.trim() && message === draft.message.trim();
    try { const r = await api('POST', `/api/${kind}s/${d.id}/email-preview`, own ? { own: true } : { subject, message }); if (n !== seq) return;
      $('.rm-subj', m).textContent = r.subject ? `Subject: ${r.subject}` : ''; frame.srcdoc = r.html; } catch (x) { /* keep the last preview */ }
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(draw, 350); };
  f.subject.addEventListener('input', later); f.message.addEventListener('input', later); if (pick) pick.addEventListener('change', draw); draw();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const go = $('button.btn:not(.alt)', f); go.disabled = true; const email = { subject: f.subject.value.trim(), message: f.message.value.trim() }; const own = email.subject === draft.subject.trim() && email.message === draft.message.trim(); // unchanged: each client's own template, in their language
    let sent = 0; let failed = 0;
    for (const d of ok) { go.textContent = `Sending ${sent + failed + 1} of ${ok.length}…`; try { const r = await api('POST', `/api/${kind}s/${d.id}/send`, own ? { channels: ['email'] } : { channels: ['email'], email }); (r.results || []).some((x) => x.status === 'failed') ? failed++ : sent++; } catch (x) { failed++; } }
    closeModal(); toast(failed ? `${sent} ${what}${s(sent)} sent, ${failed} failed` : `${sent} ${what}${s(sent)} sent`, !!failed); done(); refresh();
  });
}
const invRemind = (ids) => resendMany('invoice', ids.map((id) => byId(D.invoices, id)).filter((i) => i && i.status !== 'paid' && i.status !== 'draft'), 'payment reminder', () => invSel.clear());
A.invRemindAll = () => invRemind(invLateIds);
A.invRemindSel = () => invRemind([...invSel]);
A.exportInvoices = () => downloadCsv('invoices.csv', [['Invoice', 'Client', 'Company', 'Subject', 'Issued', 'Due', 'Status', 'Subtotal', 'Tax', 'Total', 'Balance', 'Paid on', 'Paid by'],
  ...D.invoices.map((i) => { const c = byId(D.clients, i.clientId) || {}; return [i.number, c.name || '', c.company || '', invSubject(i), i.issueDate, i.dueDate, I_STATUS[i.displayStatus], i.subtotal, i.tax, i.total, invBalance(i), i.paidAt || '', i.paymentMethod ? payLabel(i.paymentMethod) : '']; })]);
A.newInvoice = () => navigate('/invoices/new');
/* ===== Batch invoicing: every completed job without an invoice, invoiced in one go (one per job, or one per client), sent now or kept as drafts.
   The server (GET/POST /api/invoices/batch) picks the jobs: completed, not a service plan visit, not invoiced yet. A job with its own discount
   or a paid deposit gets its own invoice, and only jobs with the same tax rate go together (the same rule is used here to count). ===== */
const batchCount = () => (D.jobs || []).filter((j) => j.status === 'completed' && !j.membershipId && !(j.stages || []).length && !jobInvoices(j).length).length;
const batchBanner = () => { const n = batchCount(); return n ? `<div class="bi-banner"><span>${svgIcon(NAV_ICONS['/invoices'], 20)}<span><strong>${n} completed job${n === 1 ? '' : 's'}</strong> ${n === 1 ? 'isn’t' : 'aren’t'} invoiced yet</span></span><button type="button" class="btn sm" data-act="batchInvoice">Invoice ${n === 1 ? 'it' : 'them'}</button></div>` : ''; };
A.batchInvoice = async () => {
  const jobs = await api('GET', '/api/invoices/batch');
  if (!jobs.length) return toast('Every completed job already has an invoice');
  const clients = [...new Map(jobs.map((j) => [j.clientId, j.client])).entries()];
  const row = (j) => `<label class="bi-job"><input type="checkbox" name="job" value="${esc(j.id)}" data-client="${esc(j.clientId)}" ${j.total > 0 ? 'checked' : ''}><span class="grow"><strong>${esc(j.number)}</strong> ${esc(j.title)}<small class="muted">${j.date ? fmtDate(j.date) : ''}${j.own ? ' · Own invoice (discount or deposit)' : ''}${j.total > 0 ? '' : ' · Nothing to charge yet'}</small></span><span class="bi-amt">${money(j.total)}</span></label>`;
  const b = modal('Invoice completed jobs', `<form id="biForm"><p class="muted" style="margin-top:0">Completed jobs that don’t have an invoice yet. Service plan visits are left out: their plan bills for them. Due dates follow each client’s payment terms.</p>
<div class="bi-opts"><div class="mseg" role="radiogroup" aria-label="How to group"><label><input type="radio" name="combine" value="" checked><span>One invoice per job</span></label><label><input type="radio" name="combine" value="1"><span>One invoice per client</span></label></div>
<label class="m-chk"><input type="checkbox" name="send" ${jobs.some((j) => j.email) ? 'checked' : ''}> Email them to clients now <small class="muted">(clients without an email address get a draft)</small></label></div>
<label class="m-chk bi-all"><input type="checkbox" id="biAll"> <strong>Select all</strong></label>
<div class="bi-list">${clients.map(([id, name]) => { const mine = jobs.filter((j) => j.clientId === id); return `<div class="bi-client"><div class="bi-ch"><strong>${esc(name)}</strong>${mine[0].email ? '' : ' <span class="badge">No email</span>'}</div>${mine.map(row).join('')}</div>`; }).join('')}</div>
<div class="actions"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn" id="biGo">Create invoices</button></div></form>`, true);
  const f = $('#biForm', b); const boxes = $$('input[name=job]', f);
  const count = () => {
    const picked = jobs.filter((j) => boxes.find((x) => x.value === j.id).checked); const combine = !!f.combine.value;
    const n = combine ? picked.filter((j) => j.own).length + new Set(picked.filter((j) => !j.own).map((j) => j.clientId + '|' + (Number(j.taxRate) || 0))).size : picked.length;
    $('#biAll', f).checked = picked.length === boxes.length; $('#biAll', f).indeterminate = picked.length > 0 && picked.length < boxes.length;
    const go = $('#biGo', f); go.disabled = !n; go.textContent = n ? `Create ${n} invoice${n === 1 ? '' : 's'} · ${money(picked.reduce((s, j) => s + j.total, 0))}` : 'Choose jobs to invoice';
  };
  $('#biAll', f).addEventListener('change', (e) => { boxes.forEach((x) => { x.checked = e.target.checked; }); count(); });
  f.addEventListener('change', count); count();
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const go = $('#biGo', f); go.disabled = true;
    try {
      const r = await api('POST', '/api/invoices/batch', { jobIds: boxes.filter((x) => x.checked).map((x) => x.value), combine: !!f.combine.value, send: f.send.checked });
      const n = r.invoices.length; closeModal();
      toast(`${n} invoice${n === 1 ? '' : 's'} created${f.send.checked ? ` · ${r.sent} emailed${r.drafts ? `, ${r.drafts} kept as draft${r.drafts === 1 ? '' : 's'}` : ''}` : ' as drafts'}`);
      invView = { ...invView, status: 'all', picked: true, date: 'all', q: '', sort: 'issued', dir: -1 }; curPath() === '/invoices' ? refresh() : navigate('/invoices');
    } catch (err) { toast(err.message, true); go.disabled = false; }
  });
};
A.editInvoice = (d) => navigate('/invoices/view?id=' + d.id);
A.sendInvoice = (d) => sendDialog('invoice', byId(D.invoices, d.id));
// record a payment received outside the app (cash, check, Zelle…) on an invoice; part payments allowed
// a paid invoice: email the client a receipt (the invoice PDF attached)
// a paid invoice: Send receipt as… → Email or Text Message opens the same box as sending the invoice, with the receipt's wording
A.sendReceipt = (d) => { const i = byId(D.invoices, d.id); const c = byId(D.clients, i.clientId) || {}; return d.ch === 'text' ? textDialog('invoice', i, c, true) : emailDialog('invoice', i, c, true); };
A.collectPayment = (d) => {
  const inv = byId(D.invoices, d.id); const owed = invBalance(inv);
  payDialog({ title: `Collect payment · ${inv.number}`, amount: inv.dueNow > 0 ? Math.min(inv.dueNow, owed) : owed, max: owed, method: inv.zelleSentAt ? sentVia(inv) : '',
    note: inv.zelleSentAt ? `The client reported sending this by ${sentName(inv)}${inv.sentTip > 0 ? `, plus a ${money(inv.sentTip)} tip` : ''}. Check that it arrived before recording it.` : '',
    tip: inv.zelleSentAt ? inv.sentTip || 0 : 0,
    async save(body) { const r = await api('POST', `/api/invoices/${inv.id}/payments`, body); toast(r.status === 'paid' ? `${inv.number} is paid in full` : `Payment recorded. ${money(r.balanceDue)} still owed`); refresh(); } });
  // paying by card with no reader: the client scans the invoice's QR code and pays on their own phone
  const f = $('#overlay .pay-form'); if (f && owed > 0) f.insertAdjacentHTML('afterbegin', `<button type="button" class="pq-offer" data-act="payQr" data-id="${inv.id}">${QM.qr}<span><strong>Client paying by card?</strong> Show a QR code they scan to pay on their phone</span></button>`);
};
A.markPaid = A.collectPayment;
// Show Pay QR Code: the client scans the invoice's pay link with their own phone and pays there (card, bank, Zelle… whatever the invoice offers),
// so a business can take a card in person with no reader. The box checks back every few seconds and shows when the payment arrives.
A.payQr = async (d) => {
  const inv = byId(D.invoices, d.id); const c = byId(D.clients, inv.clientId) || {};
  const body = modal(`Pay by QR code · ${inv.number}`, `<div class="qr-pop pay-qr"><h2>${esc(c.name || inv.number)}</h2><p class="pq-due"><span class="muted">Amount due</span><strong id="pqDue">${money(inv.dueNow > 0 ? Math.min(inv.dueNow, invBalance(inv)) : invBalance(inv))}</strong></p>
<div class="qr-img" id="pqImg"><div class="pq-wait muted">Making the code…</div></div><p class="pq-how muted" id="pqHow">Ask your client to point their phone’s camera at the code and tap the link to pay.</p>
<div class="qr-acts"><button type="button" data-act="pqCopy">${svgIcon(ICONS.link)}<span>Copy link</span></button><button type="button" data-act="closeModal">${svgIcon('<path d="M20 6L9 17l-5-5"/>')}<span>Done</span></button></div></div>`);
  const box = body.closest('.modal'); box.classList.add('qr-modal');
  let r; try { r = await api('GET', `/api/invoices/${inv.id}/short-link`); } catch (x) { $('#pqImg').innerHTML = `<p class="muted">${esc(x.message)}</p>`; return; }
  A.pqCopy = async () => { await navigator.clipboard.writeText(r.url); toast('Link copied'); };
  $('#pqImg').innerHTML = qrSvg(r.url);
  const paid = () => { $('#pqImg').innerHTML = `<div class="pq-paid">${svgIcon('<path d="M20 6L9 17l-5-5"/>', 64)}<strong>Paid in full</strong></div>`; $('#pqDue').textContent = money(0); $('#pqHow').textContent = 'The payment came through. The invoice is marked paid.'; refresh(); };
  if (r.status === 'paid' || !(r.balanceDue > 0)) return paid();
  let last = r.balanceDue;
  const tick = async () => {
    if (!document.body.contains(box)) return; // closed: stop checking
    try {
      const s = await api('GET', `/api/invoices/${inv.id}/short-link?status=1`);
      if (s.status === 'paid' || !(s.balanceDue > 0)) return paid();
      if (s.balanceDue !== last) { last = s.balanceDue; $('#pqDue').textContent = money(last); toast(`Part payment received. ${money(last)} still owed`); refresh(); }
    } catch (x) { /* a dropped connection: try again next time */ }
    setTimeout(tick, 4000);
  };
  setTimeout(tick, 4000);
};

/* ===== jobs ===== */
// other jobs that share a team member at an overlapping time; separate visits compare each shared day at that day's times
function jobConflicts(job) {
  if (hasVisits(job) || D.jobs.some(hasVisits)) {
    return D.jobs.filter((j) => j.id !== job.id && j.status !== 'completed' && !!job.date && (j.staffIds || []).some((s) => (job.staffIds || []).includes(s))
      && jobDayList(job).some((d) => { if (!jobOn(j, d)) return false; const a = jobAt(job, d); const b = jobAt(j, d); return b.startTime < endOfDay(a) && a.startTime < endOfDay(b); })); // the same test as one-day jobs, per day
  }
  return D.jobs.filter((j) => j.id !== job.id && j.status !== 'completed' && !!job.date && j.date <= jobEndDay(job) && job.date <= jobEndDay(j) && j.staffIds.some((s) => (job.staffIds || []).includes(s)) && j.startTime < endOfDay(job) && job.startTime < endOfDay(j));
}
/* ===== job page (layout modeled on Jobber's job page) at /jobs/new and /jobs/edit?id=… ===== */
/* ===== the job page at /jobs/edit (computers): read-only like the quote and invoice pages; a section's pencil edits just that
   section (editSection builds the job form behind it). New jobs, and /jobs/edit?full=1, use the whole form. ===== */
// On my way: for the team on the job (and anyone who edits jobs), while it's still to do and has a client
const canOnMyWay = (j) => j.status === 'scheduled' && !!j.clientId && ((me && me.staffId && (j.staffIds || []).includes(me.staffId)) || canDo('jobs.edit'));
// Clock in / Clock out on a job: for the team on it while it's to do (or anyone who edits jobs), when this login has a timesheet
// Clock In only on the day it's scheduled (a multi-day job: any of its days), never ahead of time or after
const canClockJob = (j) => planHas('timesheets') && D.clock && D.clock.canClock && j.status === 'scheduled' && jobOn(j, ymd(new Date())) && ((me && me.staffId && (j.staffIds || []).includes(me.staffId)) || canDo('jobs.edit'));
const onThisJob = (j) => !!(D.clock && D.clock.open && D.clock.open.jobId === j.id);
const clockBtn = (j, cls = 'btn alt') => (onThisJob(j) ? `<button type="button" class="${cls} clock-on" data-act="clockOut">Clock Out</button>` : canClockJob(j) ? `<button type="button" class="${cls}" data-act="clockIn" data-id="${j.id}">Clock In</button>` : '');
// Clocked in: the flag next to someone in a job's or site visit's team who is on the clock for it right now (Timesheets)
const clockedFlag = (staffId, kind, id) => { const e = ((D.clock && D.clock.onClock) || []).find((x) => x.staffId === staffId && (kind === 'job' ? x.jobId : x.visitId) === id);
  return e ? `<span class="clk-flag" title="Clocked in at ${esc(fmtTime(new Date(e.start).toTimeString().slice(0, 5)))}">⏱ Clocked in</span>` : ''; };
// the team as shown on a job or site visit: whoever is assigned, plus anyone on the clock for it who isn't (a manager can clock in on any job)
const withClocked = (team, kind, id) => [...team, ...((D.clock && D.clock.onClock) || []).filter((x) => (kind === 'job' ? x.jobId : x.visitId) === id && !team.some((p) => p.id === x.staffId)).map((x) => byId(D.staff, x.staffId)).filter(Boolean)];
// phones: someone on the job's team gets a big full-width Clock In, or Clock Out with how long they've been on
const bigClock = (j) => {
  if (!me || !me.staffId || !(j.staffIds || []).includes(me.staffId)) return '';
  if (onThisJob(j)) return `<div class="md-clock"><button type="button" class="btn md-clock-btn out" data-act="clockOut"><span>Clock Out</span><small>On the clock ${clockSince(D.clock.open.start)} · since ${fmtTime(new Date(D.clock.open.start).toTimeString().slice(0, 5))}</small></button></div>`;
  return canClockJob(j) ? `<div class="md-clock"><button type="button" class="btn md-clock-btn" data-act="clockIn" data-id="${j.id}"><span>Clock In</span>${D.clock && D.clock.open ? '<small>Ends your time on your other job</small>' : ''}</button></div>` : '';
};
const clockSince = (start) => { const m = Math.max(0, Math.floor((Date.now() - new Date(start)) / 6e4)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const clockBadge = (j) => (onThisJob(j) ? `<span class="vsign clock-badge" title="You clocked in at ${esc(fmtTime(new Date(D.clock.open.start).toTimeString().slice(0, 5)))}">⏱ On the clock · ${clockSince(D.clock.open.start)}</span>` : '');
// Team location (App Settings → General, off by default): the phone's location goes with Clock In, Clock Out and On My Way, never in between.
// The browser asks the person first; if they say no (or there's no signal) the action still goes through, marked as no location.
const teamLocOn = () => !!company.teamLocation && planHas('teamLocation');
const getSpot = () => (!teamLocOn() ? Promise.resolve({}) : !navigator.geolocation ? Promise.resolve({ locErr: 'unavailable' }) : new Promise((ok) => {
  let done = false; const end = (v) => { if (!done) { done = true; ok(v); } };
  setTimeout(() => end({ locErr: 'unavailable' }), 12000);
  navigator.geolocation.getCurrentPosition((p) => end({ loc: { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy } }),
    (e) => end({ locErr: e && e.code === 1 ? 'denied' : 'unavailable' }), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
}));
const spotNote = (g) => (g.loc ? ' · location saved' : g.locErr === 'denied' ? ' · location not shared' : g.locErr ? ' · location not found' : '');
A.clockIn = async (d) => {
  $$('details.menu[open]').forEach((x) => { x.open = false; });
  const was = D.clock && D.clock.open; const j = d.id ? byId(D.jobs, d.id) : null; const v = d.visit ? byId(D.tasks || [], d.visit) : null;
  const what = j ? `${j.number} ${j.title || ''}` : v ? `the site visit for ${svName(v)}` : 'no job';
  if (was && !confirm(`You’re on the clock ${was.job ? `on ${was.job.number} ${was.job.title}` : 'without a job'}. Clock out of that and in on ${what}?`)) return;
  if (teamLocOn()) toast('Getting your location…');
  const g = await getSpot();
  try { const r = await api('POST', '/api/time/clock-in', { jobId: d.id || '', visitId: d.visit || '', ...g }); D.clock = { ...D.clock, open: r.open }; toast((j ? `Clocked in on ${j.number}` : v ? 'Clocked in on the site visit' : 'Clocked in') + spotNote(g)); refresh(); } catch (x) { toast(x.message, true); }
};
A.clockOut = async () => {
  if (teamLocOn()) toast('Getting your location…');
  const g = await getSpot();
  try { const r = await api('POST', '/api/time/clock-out', g); D.clock = { ...D.clock, open: null }; toast(`Clocked out: ${r.entry.hours.toFixed(2)} h` + spotNote(g)); refresh(); } catch (x) { toast(x.message, true); }
};
/* ===== job checklists & forms (a plan feature): the card on a job, adding one, and filling one in (a popup on computers, full screen on phones).
   Answers save as they're typed or ticked; Finish checks every required item. Templates are made on Settings → Checklists & Forms (pages.js). ===== */
const JF_ICO = '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>';
const jfFilled = (f, v) => (f.type === 'check' ? v === true : f.type === 'photo' ? Array.isArray(v) && v.length > 0 : v !== undefined && v !== null && String(v).trim() !== '');
const jfCount = (form) => { const items = form.fields.filter((f) => f.type !== 'heading'); return { done: items.filter((f) => jfFilled(f, form.answers[f.id])).length, total: items.length }; };
const jfBadge = (form) => (form.completedAt ? '<span class="cstatus active">Finished</span>' : form.requiredToComplete ? '<span class="cstatus jf-req">Required</span>' : '<span class="cstatus q-draft">To do</span>');
const jfSub = (form) => { if (form.completedAt) return `Finished${form.completedBy ? ` by ${esc(form.completedBy)}` : ''} · ${esc(fmtStamp(form.completedAt))}`; const n = jfCount(form); return `${n.done} of ${n.total} done`; };
const jfRow = (j, form) => { const n = jfCount(form); const pct = form.completedAt ? 100 : n.total ? Math.round(n.done / n.total * 100) : 0;
  return `<button type="button" class="jf-row" data-act="jfOpen" data-id="${j.id}" data-f="${form.id}"><span class="jf-ic">${svgIcon(JF_ICO, 22)}</span><span class="jf-main"><strong>${esc(form.name)}</strong><small>${jfSub(form)}</small><span class="jf-bar"><i style="width:${pct}%"></i></span></span>${jfBadge(form)}</button>`; };
// the job page's card (computers) and section (phones); people who can't edit jobs see it only when the job has forms
const jobFormsCard = (j) => {
  if (!planHas('jobForms') || (!(j.forms || []).length && !canDo('jobs.edit'))) return '';
  return `<div class="qcard jf-card"><div class="qcard-h"><h2>Checklists &amp; Forms</h2>${canDo('jobs.edit') ? `<button type="button" class="btn alt" data-act="jfAdd" data-id="${j.id}">+ Add</button>` : ''}</div>
${(j.forms || []).length ? `<div class="jf-list">${j.forms.map((f) => jfRow(j, f)).join('')}</div>` : '<p class="muted" style="margin:0">No checklists on this job yet.</p>'}</div>`;
};
const mJobForms = (j) => {
  if (!planHas('jobForms') || (!(j.forms || []).length && !canDo('jobs.edit'))) return '';
  return `<section class="md-block jf-m"><div class="md-lh"><h2 class="md-sh" style="margin:0">Checklists &amp; forms</h2>${canDo('jobs.edit') ? `<button type="button" class="md-plus" data-act="jfAdd" data-id="${j.id}" aria-label="Add a checklist">${CHEV('M12 5v14M5 12h14')}</button>` : ''}</div>
${(j.forms || []).length ? `<div class="jf-list">${j.forms.map((f) => jfRow(j, f)).join('')}</div>` : '<p class="muted md-empty">No checklists on this job yet.</p>'}</section>`;
};
const jfSetForms = (jobId, forms) => { const j = byId(D.jobs, jobId); if (j) { if (forms && forms.length) j.forms = forms; else delete j.forms; } return j; };
// + Add: pick one of the business's checklists
A.jfAdd = async (d) => {
  let T; try { T = await api('GET', '/api/form-templates'); } catch (x) { return toast(x.message, true); }
  const list = T.templates.filter((t) => !t.archived); const have = new Set(((byId(D.jobs, d.id) || {}).forms || []).map((f) => f.templateId));
  if (!list.length) { if (deskMq.matches) return toast('You haven’t set up any checklists yet. Make them on a computer in Settings → Checklists & Forms.'); if (confirm('You haven’t set up any checklists yet. Open Settings → Checklists & Forms to make one?')) { closeModal(); mClose(true); navigate('/settings/job-forms'); } return; } // phones: Checklists & Forms is for a computer
  const html = `<div class="jf-pick">${list.map((t) => `<button type="button" class="jf-row" data-act="jfAddPick" data-id="${d.id}" data-t="${t.id}"><span class="jf-ic">${svgIcon(JF_ICO, 22)}</span><span class="jf-main"><strong>${esc(t.name)}</strong><small>${t.fields.filter((f) => f.type !== 'heading').length} items${t.requiredToComplete ? ' · required before completing' : ''}${have.has(t.id) ? ' · already on this job' : ''}</small></span></button>`).join('')}</div>
<p class="muted sm jf-pick-foot">Make and change checklists in <a href="/settings/job-forms" data-link>Settings → Checklists &amp; Forms</a>.</p>`;
  if (phoneMq.matches) mSheet('Add a checklist', html); else modal('Add a checklist', html);
};
A.jfAddPick = async (d) => {
  try { const r = await api('POST', `/api/jobs/${d.id}/forms`, { templateId: d.t }); const j = jfSetForms(d.id, r.forms); closeModal(); mClose(true); const f = r.forms[r.forms.length - 1]; toast(`${f.name} added`); refresh().then(() => jfOpenForm(j.id, f.id)); }
  catch (x) { toast(x.message, true); }
};
A.jfOpen = (d) => jfOpenForm(d.id, d.f);
// one item, as an input; read-only once the form is finished
function jfField(f, v, off) {
  const dis = off ? ' disabled' : ''; const star = f.required ? '<span class="jf-star" title="Required" aria-label="required">*</span>' : '';
  const name = `jf_${f.id}`; const lab = `<span class="jf-l">${esc(f.label)}${star}</span>`;
  const seg = (opts) => `<div class="jf-seg" role="radiogroup" aria-label="${esc(f.label)}">${opts.map(([k, l]) => `<label class="jf-${f.type === 'yesno' ? k : 'opt'}"><input type="radio" name="${name}" value="${esc(k)}" ${v === k ? 'checked' : ''}${dis}><span>${esc(l)}</span></label>`).join('')}</div>`;
  switch (f.type) {
    case 'heading': return `<h3 class="jf-h">${esc(f.label)}</h3>`;
    case 'check': return `<label class="jf-item jf-check"><input type="checkbox" name="${name}" ${v === true ? 'checked' : ''}${dis}>${lab}</label>`;
    case 'yesno': return `<div class="jf-item">${lab}${seg([['pass', 'Pass'], ['fail', 'Fail'], ['na', 'N/A']])}</div>`;
    case 'choice': return `<div class="jf-item">${lab}${f.options.length <= 4 ? seg(f.options.map((o) => [o, o])) : `<select name="${name}"${dis}><option value="">Choose…</option>${f.options.map((o) => `<option ${v === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`}</div>`;
    case 'text': return `<label class="jf-item">${lab}<input name="${name}" maxlength="300" value="${esc(v ?? '')}"${dis}></label>`;
    case 'longtext': return `<label class="jf-item">${lab}<textarea name="${name}" rows="3" maxlength="5000"${dis}>${esc(v ?? '')}</textarea></label>`;
    case 'number': return `<label class="jf-item">${lab}<input name="${name}" type="number" step="any" inputmode="decimal" value="${esc(v ?? '')}"${dis}></label>`;
    case 'date': return `<label class="jf-item">${lab}<input name="${name}" type="date" value="${esc(v ?? '')}"${dis}></label>`;
    case 'photo': return `<div class="jf-item">${lab}<div class="jf-photos">${(v || []).map((p) => `<span class="jf-ph"><a href="${esc(p.url)}" target="_blank" rel="noopener"><img src="${esc(p.url)}" alt="Photo for ${esc(f.label)}"></a>${off ? '' : `<button type="button" data-jf-rm="${f.id}" data-url="${esc(p.url)}" aria-label="Remove photo">×</button>`}</span>`).join('')}
${off ? (v || []).length ? '' : '<span class="muted">No photos</span>' : `<label class="jf-addph">${svgIcon('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>', 22)}<span>Add photo</span><input type="file" accept="image/*" multiple hidden data-jf-ph="${f.id}"></label>`}</div></div>`;
    default: return '';
  }
}
// the form: its items, how far along it is, and Finish (or Edit once finished)
function jfOpenForm(jobId, formId) {
  const j = byId(D.jobs, jobId); const form = j && (j.forms || []).find((x) => x.id === formId); if (!form) return toast('That checklist isn’t on this job anymore', true);
  const phone = phoneMq.matches; const off = !!form.completedAt; const edit = canDo('jobs.edit');
  const body = `<div class="jf-fill${off ? ' jf-done' : ''}" data-sticky>${form.description ? `<p class="muted jf-desc">${esc(form.description)}</p>` : ''}<p class="jf-for muted">Job #${esc(j.number)}${j.title ? ` · ${esc(j.title)}` : ''}</p>
${off ? `<div class="jf-fin">${svgIcon('<path d="M20 6 9 17l-5-5"/>', 18)}<span>Finished${form.completedBy ? ` by ${esc(form.completedBy)}` : ''} · ${esc(fmtStamp(form.completedAt))}</span></div>` : ''}
<div class="jf-items">${form.fields.map((f) => jfField(f, form.answers[f.id], off)).join('')}</div>
${edit ? `<label class="jf-share"><input type="checkbox" data-jf-share ${form.clientVisible ? 'checked' : ''}><span>Show it in the client’s portal once finished</span></label>` : ''}
<div class="jf-foot"><span class="jf-status muted" aria-live="polite">${off ? '' : `${jfCount(form).done} of ${jfCount(form).total} done`}</span><a class="btn alt" href="/api/jobs/${esc(jobId)}/forms/${esc(form.id)}/pdf" target="_blank" rel="noopener" title="${esc(form.name)}">PDF</a>${edit ? '<button type="button" class="btn alt jf-rmform" data-jf-del>Remove</button>' : ''}${off ? '<button type="button" class="btn alt" data-jf-reopen>Edit</button>' : '<button type="button" class="btn" data-jf-finish>Finish</button>'}<button type="button" class="btn alt" data-act="jfClose">Done</button></div></div>`;
  const box = phone ? mSheet(form.name, body, { full: true }) : modal(form.name, body, true); if (box.tagName === 'FORM') box.addEventListener('submit', (e) => e.preventDefault()); // Enter in a box doesn't submit the sheet
  const root = $('.jf-fill', box.closest('#msheet, #overlay')); const shell = root.closest('#msheet, #overlay');
  const x = $('.ms-x, .mh .x', shell); if (x) x.dataset.act = 'jfClose';
  let timer = null; let saving = Promise.resolve();
  const status = (t) => { $('.jf-status', root).textContent = t; };
  const collect = () => Object.fromEntries(form.fields.filter((f) => !['heading', 'photo'].includes(f.type)).map((f) => {
    const n = `jf_${f.id}`; const el = $(`[name="${n}"]`, root);
    if (f.type === 'check') return [f.id, el.checked || null];
    if (f.type === 'yesno' || (f.type === 'choice' && el && el.type === 'radio')) { const c = $(`[name="${n}"]:checked`, root); return [f.id, c ? c.value : null]; }
    return [f.id, el.value === '' ? null : el.value];
  }));
  const apply = (r) => { const nf = (r.forms || []).find((x) => x.id === form.id); jfSetForms(jobId, r.forms); if (nf) Object.assign(form, nf); };
  const save = () => { clearTimeout(timer); timer = null; const answers = collect(); status('Saving…');
    saving = saving.then(() => api('PUT', `/api/jobs/${jobId}/forms/${form.id}`, { answers })).then((r) => { apply(r); const n = jfCount(form); status(`Saved · ${n.done} of ${n.total} done`); }, (e) => { status(''); toast(e.message, true); });
    return saving; };
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(save, ms); };
  root.addEventListener('input', (e) => { if (e.target.name && e.target.name.startsWith('jf_') && !['checkbox', 'radio'].includes(e.target.type)) { e.target.closest('.jf-item').classList.remove('jf-miss'); later(800); } });
  root.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-jf-share]')) { try { apply(await api('PUT', `/api/jobs/${jobId}/forms/${form.id}`, { clientVisible: t.checked })); toast(t.checked ? 'Clients see it in their portal once it’s finished' : 'Hidden from the client’s portal'); } catch (x2) { t.checked = !t.checked; toast(x2.message, true); } return; }
    if (t.matches('[data-jf-ph]')) {
      const files = [...t.files]; t.value = ''; if (!files.length) return; await save(); status('Adding photo…');
      try { let r; for (const f of files) r = await api('POST', `/api/jobs/${jobId}/forms/${form.id}/photo`, { fieldId: t.dataset.jfPh, dataUrl: await resizeImage(f, 1600) }); apply(r); jfOpenForm(jobId, form.id); }
      catch (x2) { status(''); toast(x2.message, true); }
      return;
    }
    if (t.name && t.name.startsWith('jf_')) { const it = t.closest('.jf-item'); if (it) it.classList.remove('jf-miss'); later(t.type === 'checkbox' || t.type === 'radio' || t.tagName === 'SELECT' ? 150 : 800); }
  });
  root.addEventListener('click', async (e) => {
    const rm = e.target.closest('[data-jf-rm]');
    if (rm) { const fid = rm.dataset.jfRm; const left = (form.answers[fid] || []).filter((p) => p.url !== rm.dataset.url); await save();
      try { apply(await api('PUT', `/api/jobs/${jobId}/forms/${form.id}`, { answers: { [fid]: left } })); jfOpenForm(jobId, form.id); } catch (x2) { toast(x2.message, true); } return; }
    if (e.target.closest('[data-jf-finish]')) {
      if (timer) save(); await saving;
      const miss = form.fields.filter((f) => f.required && !jfFilled(f, form.answers[f.id]));
      if (miss.length) { $$('.jf-miss', root).forEach((el) => el.classList.remove('jf-miss')); miss.forEach((f) => { const el = $(`[name="jf_${f.id}"], [data-jf-ph="${f.id}"]`, root); const it = el && el.closest('.jf-item'); if (it) it.classList.add('jf-miss'); });
        const first = $('.jf-miss', root); if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' }); return toast(`Fill in ${miss.length === 1 ? `“${miss[0].label}”` : `the ${miss.length} required items`} first`, true); }
      try { apply(await api('PUT', `/api/jobs/${jobId}/forms/${form.id}`, { complete: true })); toast(`${form.name} finished`); jfClose(); } catch (x2) { toast(x2.message, true); } return;
    }
    if (e.target.closest('[data-jf-reopen]')) { try { apply(await api('PUT', `/api/jobs/${jobId}/forms/${form.id}`, { complete: false })); jfOpenForm(jobId, form.id); } catch (x2) { toast(x2.message, true); } return; }
    if (e.target.closest('[data-jf-del]')) {
      if (!confirm(`Remove ${form.name} from this job?${jfCount(form).done ? ' What’s been filled in, photos too, is deleted.' : ''}`)) return;
      try { jfSetForms(jobId, (await api('DELETE', `/api/jobs/${jobId}/forms/${form.id}`)).forms); toast(`${form.name} removed`); jfClose(); } catch (x2) { toast(x2.message, true); }
    }
  });
  // closing saves what's waiting, then redraws the job page so its card shows the progress
  jfFlush = async () => { if (timer) save(); await saving; };
}
let jfFlush = async () => {};
async function jfClose() { await jfFlush(); jfFlush = async () => {}; closeModal(); mClose(); refresh(); }
A.jfClose = () => jfClose();
const omwBtn = (j, cls = 'btn alt') => (canOnMyWay(j) ? `<button type="button" class="${cls}" data-act="onMyWay" data-id="${j.id}">On My Way</button>` : '');
// the On the way badge: sent today
const omwBadge = (j) => (j.onMyWay && j.status === 'scheduled' && ymd(new Date(j.onMyWay.at)) === ymd(new Date()) ? `<span class="vsign" title="${esc(j.onMyWay.name)} sent On my way">➜ On the way · ${esc(fmtTime(new Date(j.onMyWay.at).toTimeString().slice(0, 5)))}</span>` : '');
function jobMore(j) {
  const b = (act, icon, label, cls = '') => `<button type="button" class="mi ${cls}" data-act="${act}" data-id="${j.id}">${QM[icon]}${label}</button>`;
  const sms = canText(byId(D.clients, j.clientId));
  const off = planHas('timeOff') && me && me.staffId && (j.staffIds || []).includes(me.staffId) && j.date >= ymd(new Date());
  return `<details class="menu more-menu">${MORE_SUM}<div class="menu-list">
${planHas('invoices') && canInvoiceJob(j) ? b('jobInvoice', 'invoice', 'Create Invoice', 'need-invoices') : ''}${!planHas('signatures') ? '' : b('collectSignature', 'sign', j.signature ? 'Collect Another Sign-off' : 'Collect Sign-off (Work Done)')}${!flow('workOrder') && !j.wo && planHas('signatures') ? b('woSign', 'sign', 'Get Work Order Signed') : ''}${!flow('changeOrders') && canDo('changeOrders') ? b('coNew', 'job', 'Add Change Order') : ''}
${jobPaidInFull(j) ? '' : `<div class="need-jobs-edit"><hr class="mi-sep"><div class="mi-h">Send as…</div>${b('jobRemind', sms ? 'text' : 'email', `${sms ? 'Text' : 'Email'} Reminder`)}</div>`}
<hr class="mi-sep">${j.seriesId && planHas('recurringJobs') ? b('stopRepeat', 'calendar', 'Stop Repeating', 'need-jobs-edit') : ''}${off ? b('jobRequestOff', 'calendar', 'Request Off for This Job') : ''}<a class="mi" href="/calendar" data-link>${QM.calendar}Open Calendar</a>
${b('delJob', 'trash', 'Delete', 'need-jobs-edit')}</div></details>`;
}
// Directions: Google Maps with driving directions to the property (opens the Maps app on phones)
const dirUrl = (a) => 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(a);
const dirLink = (a) => (a ? `<a class="vdir" href="${esc(dirUrl(a))}" target="_blank" rel="noopener"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>Directions</a>` : '');
function jobViewPage(j) {
  const d = jobDoc(j); const c = byId(D.clients, j.clientId) || {}; const q = byId(D.quotes, j.quoteId); const st = jobStatus(j);
  const team = (j.staffIds || []).map((id) => byId(D.staff, id)).filter(Boolean); const paid = q ? depositPaid(q) : 0;
  const none = (t) => `<span class="muted">${t}</span>`;
  return `<div class="qview jview"><div class="qpage"><div class="qmain"><div class="qtop"><div class="qtop-l"><a href="/jobs" data-link class="back">← Jobs</a><span class="cstatus ${J_CLASS[st]}">${J_STATUS[st]}</span>${j.signature ? '<span class="vsign">✓ Signed</span>' : ''}${omwBadge(j)}${clockBadge(j)}</div>
<div class="actions">${jobMore(j)}${clockBtn(j)}${omwBtn(j)}${j.status === 'scheduled' ? `<button type="button" class="btn need-jobs-edit" data-act="completeJob" data-id="${j.id}">Mark Complete</button>` : `<button type="button" class="btn alt need-jobs-edit" data-act="reopenJob" data-id="${j.id}">↺ Reopen Job</button>`}</div></div>
${jobLocked(j) ? LOCK_NOTE('v-lock') : ''}<div class="vhead"><div class="vtitle-row"><h1 class="vtitle">${esc(j.title || 'Untitled job')}</h1>${editBtn('job', j, 'top')}</div>
<div class="qhead"><div class="qclient"><div class="vclient"><span>${esc(c.name || 'No client')}</span>${c.id ? clientMenu(c) : ''}</div><div class="muted qlabel">Property address</div><div class="qaddr">${propNameHtml(c, j)}${esc(j.address || c.address || '') || none('No address on file')}</div>${dirLink(j.address || c.address || '')}
${c.phone || c.email ? `<div class="vclient-c">${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(fmtUsPhone(c.phone))}</a>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}</div>` : ''}</div>
<dl class="qmeta"><dt>Job #</dt><dd>${esc(j.number)}</dd><dt>Created</dt><dd>${fmtDate((j.createdAt || '').slice(0, 10))}</dd><dt>From quote</dt><dd>${q ? `<a href="/quotes/view?id=${q.id}" data-link>${esc(q.number)}</a>` : none('—')}</dd>${sentMeta(j)}</dl></div></div>
${canDo('jobs.prices') ? `<div class="qcard"><div class="qcard-h"><h2>Product / Service</h2>${editBtn('job', j, 'items')}</div>${(d.items || []).length ? viewItems(d) + `<div class="vtotals">${viewTotals(d)}${q && q.depositFee > 0 ? vt('Required deposit', money(q.depositFee))
    + (q.depositPaidAt ? vt(payLink('q-' + q.id, 'Deposit collected', q.depositPaidAt), '−' + money(paid)) : '') + vt('Outstanding deposit', money(Math.max(0, round2(q.depositFee - paid)))) : ''}</div>` : '<p class="muted" style="margin:0">No line items</p>'}</div>` : ''}
<div class="qcard"><div class="qcard-h"><h2>Scheduled Visit</h2>${editBtn('job', j, 'visit')}</div><dl class="qmeta vvisit"><dt>${jobDayList(j).length > 1 ? 'Visits' : 'When'}</dt><dd>${j.date ? `<div class="vrows">${visitRows(j)}</div>` : none('Not scheduled')}</dd>
${j.repeat ? `<dt>Repeats</dt><dd><span>${repeatLine(j)}</span></dd>` : ''}
<dt>Team</dt><dd>${withClocked(team, 'job', j.id).length ? `<span class="vteam">${withClocked(team, 'job', j.id).map((t) => `<span>${avatarHtml(t, 24)}${esc(t.name)}${clockedFlag(t.id, 'job', j.id)}</span>`).join('')}</span>` : none('Nobody assigned yet')}</dd>
<dt>Instructions</dt><dd>${j.description ? `<p class="vtext">${esc(j.description)}</p>` : none('None')}</dd></dl></div>
${woCard(j)}${coCard(j)}${subCard(j)}${jobFormsCard(j)}${designJobCard(j)}${equipCard(c, docProp(c, j), { job: j })}${j.signature ? sigCard(j) : ''}${psJobCard(j)}${jobBilling(j, jobInvoices(j))}</div>
<aside class="qside">${textCard('job', j, 'notes', 'Internal Notes', j.internalNotes, 'No internal notes. Clients never see these.')}${noteFilesCard('job', j)}</aside></div></div>`;
}
// the Billing card (job form and job page): the job's invoices, and Create invoice
const jobBilling = (j, invs) => `<div class="qcard need-jobs-prices"><div class="qcard-h"><h2>Billing</h2>${j.id && canInvoiceJob(j) ? `<button type="button" class="btn alt" data-act="jobInvoice" data-id="${j.id}">+ Create invoice</button>` : ''}</div>
${!j.id ? '<p class="muted">Save the job first, then create invoices from it.</p>' : invs.length ? `<div class="tablewrap"><table class="mini m-jinv"><tr><th>Invoice</th><th>Due date</th><th>Status</th><th>Subject</th><th class="r">Total</th><th class="r">Balance</th></tr>
${invs.map((i) => `<tr><td><a href="/invoices/view?id=${i.id}" data-link>${esc(i.number)}</a></td><td>${fmtDate(i.dueDate)}</td><td>${iBadge(i.displayStatus)}</td><td>${esc(invSubject(i))}</td><td class="r">${money(i.total)}</td><td class="r">${money(invBalance(i))}</td></tr>`).join('')}</table></div>`
    : '<p class="muted">No invoices yet. Create one when the work is done.</p>'}</div>`;
/* ===== recurring jobs (a plan feature): the Repeats settings on the job form, and how a repeat reads ===== */
const WDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const nthOf = (date) => { const n = Math.ceil(parseD(date).getDate() / 7); return n >= 5 ? -1 : n; }; // which weekday of its month a date is; the 5th one repeats as "the last" (-1)
const isLastWeekday = (date) => { const d = parseD(date); return d.getDate() + 7 > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
const nthWeekday = (date, nth = nthOf(date)) => `${nth === -1 ? 'last' : ordinal(nth)} ${WDAY[parseD(date).getDay()]}`;
function repeatText(r, start) {
  if (!r) return ''; const unit = { day: 'day', week: 'week', month: 'month' }[r.freq];
  let t = r.every > 1 ? `Every ${r.every} ${unit}s` : `Every ${unit}`;
  if (r.freq === 'week') { const ds = r.days || []; t += ' on ' + (ds.join() === '1,2,3,4,5' ? 'weekdays' : ds.map((d) => WDAY[d].slice(0, 3)).join(', ')); }
  if (r.freq === 'month' && start) t += r.monthBy === 'weekday' ? ` on the ${nthWeekday(start, r.nth || nthOf(start))}` : ` on the ${ordinal(parseD(start).getDate())}`;
  return t + (r.end === 'count' ? `, ${r.count} visits` : r.end === 'until' ? `, until ${fmtDate(r.until)}` : '');
}
// the rule as the form shows it on this visit: "after N visits" counts from this one
const repeatFromHere = (j) => { const R = j.repeat; if (!R) return null; const r = { ...R.rule }; if (r.end === 'count') r.count = Math.max(2, r.count - R.index + 1); return r; };
const repeatCard = (j, date) => {
  if (!planHas('recurringJobs') || j.status === 'cancelled') return '';
  const r = repeatFromHere(j) || { freq: '', every: 1, end: 'never' }; const dow = parseD(date).getDay();
  return `<div class="rj"><label class="rj-f">Repeats<select name="rpFreq">${[['', 'Doesn’t repeat'], ['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']].map(([k, l]) => `<option value="${k}" ${r.freq === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
<div class="rj-more" ${r.freq ? '' : 'hidden'}><div class="rj-row"><label class="rj-every">Every<input type="number" name="rpEvery" min="1" max="365" value="${esc(r.every || 1)}"><span class="rj-unit"></span></label>
<label class="rj-end">Ends<select name="rpEnd">${[['never', 'Never'], ['count', 'After'], ['until', 'On']].map(([k, l]) => `<option value="${k}" ${r.end === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
<input type="number" name="rpCount" min="2" max="500" value="${esc(r.count || 10)}" aria-label="Number of visits"><span class="rj-cl">visits</span><input type="date" name="rpUntil" value="${esc(r.until || ymd(addDays(parseD(date), 90)))}" aria-label="Last day"></label></div>
<div class="rj-days" role="group" aria-label="Days of the week">${WDAY.map((w, i) => `<label title="${w}"><input type="checkbox" name="rpDay" value="${i}" ${(r.days || [dow]).includes(i) ? 'checked' : ''}><span>${w[0]}</span></label>`).join('')}</div>
<div class="rj-month"><label><input type="radio" name="rpBy" value="date" ${r.monthBy !== 'weekday' ? 'checked' : ''}><span class="rj-bydate"></span></label><label><input type="radio" name="rpBy" value="weekday" ${r.monthBy === 'weekday' && r.nth !== -1 ? 'checked' : ''}><span class="rj-byday"></span></label><label class="rj-bylast"><input type="radio" name="rpBy" value="last" ${r.monthBy === 'weekday' && r.nth === -1 ? 'checked' : ''}><span></span></label></div>
<p class="muted rj-sum"></p></div></div>`;
};
// the form's Repeats settings as a rule (null: doesn't repeat)
function readRepeat(form) {
  const f = $('[name=rpFreq]', form); if (!f || !f.value) return null; const v = (n) => $(`[name=${n}]`, form).value;
  const r = { freq: f.value, every: Math.max(1, Math.floor(Number(v('rpEvery')) || 1)), end: v('rpEnd') };
  if (r.freq === 'week') { r.days = $$('[name=rpDay]:checked', form).map((x) => Number(x.value)); if (!r.days.length) r.days = [parseD($('[name=date]', form).value).getDay()]; }
  if (r.freq === 'month') { const by = ($('[name=rpBy]:checked', form) || {}).value; r.monthBy = by === 'weekday' || by === 'last' ? 'weekday' : 'date'; if (r.monthBy === 'weekday') r.nth = by === 'last' ? -1 : nthOf($('[name=date]', form).value || ymd(new Date())); }
  if (r.end === 'count') r.count = Math.floor(Number(v('rpCount')) || 0); if (r.end === 'until') r.until = v('rpUntil');
  return r;
}
function wireRepeat(form) {
  const box = $('.rj', form); if (!box) return;
  let lastDow = parseD($('[name=date]', form).value || ymd(new Date())).getDay();
  const draw = () => {
    const date = $('[name=date]', form).value || ymd(new Date()); const r = readRepeat(form); const freq = r ? r.freq : '';
    $('.rj-more', box).hidden = !freq; if (!freq) return;
    $('.rj-unit', box).textContent = { day: 'days', week: 'weeks', month: 'months' }[freq].slice(0, r.every === 1 ? -1 : undefined);
    $('.rj-days', box).hidden = freq !== 'week'; $('.rj-month', box).hidden = freq !== 'month';
    $('.rj-bydate', box).textContent = `On the ${ordinal(parseD(date).getDate())}`; const n = nthOf(date); $('.rj-byday', box).textContent = `On the ${nthWeekday(date, n)}`;
    const last = $('.rj-bylast', box); last.hidden = !(n !== -1 && isLastWeekday(date)); $('span', last).textContent = `On the ${nthWeekday(date, -1)}`; // the 4th that's also the last: either
    if (last.hidden && $('input', last).checked) $('[name=rpBy][value=weekday]', box).checked = true;
    $('[name=rpCount]', box).hidden = $('.rj-cl', box).hidden = r.end !== 'count'; $('[name=rpUntil]', box).hidden = r.end !== 'until';
    $('.rj-sum', box).textContent = `${repeatText(r, date)}, starting ${fmtDate(date)}.`;
  };
  form.addEventListener('input', (e) => { if (e.target.name === 'date') { // a weekly repeat on the old weekday moves to the new one
    const dow = parseD(e.target.value || ymd(new Date())).getDay(); const on = $$('[name=rpDay]:checked', form).map((x) => Number(x.value));
    if (on.length === 1 && on[0] === lastDow) $$('[name=rpDay]', form).forEach((x) => { x.checked = Number(x.value) === dow; }); lastDow = dow; }
  if (/^(rp|date$)/.test(e.target.name)) draw(); });
  form.addEventListener('change', (e) => { if (/^rp/.test(e.target.name)) draw(); });
  draw();
}
// a repeating job's visit was edited: save for this visit only, or this and the following ones (null: cancelled)
const askVisitScope = () => new Promise((done) => {
  const mb = modal('Save a repeating job', `<p style="margin-top:0">This job repeats. Which visits should these changes apply to?</p>
<div class="foot"><button type="button" class="btn alt" data-s="">Cancel</button><button type="button" class="btn alt" data-s="one">This visit only</button><button type="button" class="btn" data-s="following">This and following visits</button></div>`);
  mb.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; closeModal(); done(b.dataset.s || null); });
});
// which of the fields a repeat copies to later visits this save changes
const SERIES_KEYS = ['title', 'clientId', 'address', 'startTime', 'endTime', 'anytime', 'allDay', 'staffIds', 'description', 'items', 'taxRate', 'discountType', 'discountValue', 'discountName'];
const seriesNorm = (k, v) => JSON.stringify(k === 'items' ? (v || []).map((i) => [i.desc || '', Number(i.qty) || 0, Number(i.price) || 0, i.details || '', !!i.sub, i.matrix ? JSON.stringify(i.matrix) : '']) : k === 'staffIds' ? [...(v || [])].sort() : k === 'anytime' || k === 'allDay' ? !!v : ['taxRate', 'discountValue'].includes(k) ? Number(v) || 0 : String(v ?? ''));
const seriesChanges = (j, body) => SERIES_KEYS.filter((k) => k in body && (k !== 'items' || canDo('jobs.prices')) && seriesNorm(k, j[k]) !== seriesNorm(k, body[k]));
const ruleKey = (r) => (r ? JSON.stringify(Object.keys(r).filter((k) => r[k] !== undefined && !(k === 'count' && r.end !== 'count') && !(k === 'until' && r.end !== 'until')).sort().map((k) => [k, r[k]])) : 'null');
const sameRule = (a, b) => ruleKey(a) === ruleKey(b);
// save a job and its Repeats settings (form: where the Repeats settings are; none: this save doesn't change the repeat)
async function saveJobWithRepeat(j, body, rule, form = document, msg = 'Job saved') {
  if (!j.id) { const saved = await api('POST', '/api/jobs', body); let note = '';
    if (rule) { try { const r = await api('POST', `/api/jobs/${saved.id}/repeat`, { rule }); note = r.created ? ` · ${r.created} more visit${r.created === 1 ? '' : 's'} scheduled` : ''; } catch (e) { toast(`Job saved, but it doesn’t repeat yet: ${e.message}`, true); return saved; } }
    toast(msg + note); return saved; }
  const was = repeatFromHere(j); const ruleChanged = !!(planHas('recurringJobs') && form && $('[name=rpFreq]', form) && !sameRule(was, rule));
  const changed = j.seriesId ? seriesChanges(j, body) : []; let scope = 'one';
  if (j.seriesId && changed.length && !ruleChanged) { scope = await askVisitScope(); if (!scope) return null; }
  if (ruleChanged && !rule && !confirm('Stop repeating? This job becomes a one-time job. Later visits nobody has worked on yet are removed; visits with invoices, hours, photos or notes stay. Earlier visits aren’t changed.')) return null;
  const moved = j.seriesId && scope === 'following' && body.date && body.date !== j.date; // moving the series: the following visits follow the new date
  const saved = await api('PUT', `/api/jobs/${j.id}${scope === 'following' && changed.length ? '?following=' + changed.join(',') : ''}`, body); let note = scope === 'following' && saved.following ? ` · ${saved.following} later visit${saved.following === 1 ? '' : 's'} updated` : '';
  if (ruleChanged && !rule) { const r = await api('DELETE', `/api/jobs/${j.id}/repeat`); note = ` · stopped repeating${r.removed ? `, ${r.removed} later visit${r.removed === 1 ? '' : 's'} removed` : ''}`; }
  else if (rule && (ruleChanged || moved)) { const r = await api('POST', `/api/jobs/${j.id}/repeat`, { rule }); note = ` · ${r.created} later visit${r.created === 1 ? '' : 's'} scheduled${r.kept ? ` (${r.kept} with work on them kept as they were)` : ''}`; }
  toast(msg + note); return saved;
}
A.stopRepeat = async (d) => {
  if (!confirm('Stop repeating? This job becomes a one-time job. Later visits nobody has worked on yet are removed; visits with invoices, hours, photos or notes stay. Earlier visits aren’t changed.')) return;
  const r = await api('DELETE', `/api/jobs/${d.id}/repeat`); toast(`Stopped repeating${r.removed ? ` · ${r.removed} later visit${r.removed === 1 ? '' : 's'} removed` : ''}${r.kept ? ` · ${r.kept} kept` : ''}`); refresh();
};
// how a repeating visit reads on the job page
const repeatLine = (j) => { const R = j.repeat; if (!R) return ''; return `${esc(repeatText(R.rule, R.start))} · Visit ${R.index}${R.rule.end === 'count' ? ` of ${R.rule.count}` : ''}${R.next ? ` · Next: <a href="/jobs/edit?id=${esc(R.next.id)}" data-link>${fmtDate(R.next.date)}</a>` : R.ended ? ' · Last visit' : ''}`; };
const RP_ICON = '<span class="rj-ico" title="Repeats" aria-label="Repeats">↻</span>';
function jobPage(main, job, preset) {
  const j = job || {}; const p = preset || {};
  const q = byId(D.quotes, j.quoteId); const st = j.id ? jobStatus(j) : 'upcoming';
  const items = j.items && j.items.length ? j.items : q && quoteJobItems(q).length ? quoteJobItems(q) : [{}];
  const invs = j.id ? jobInvoices(j) : [];
  const team = D.staff.filter((s) => s.status !== 'deactivated' || (j.staffIds || []).includes(s.id));
  main.innerHTML = `<form class="qform jform"><div class="qpage"><div class="qmain">
<div class="qtop"><div class="qtop-l"><a href="/jobs" data-link class="back">← Jobs</a><span class="cstatus ${J_CLASS[st]}">${J_STATUS[st]}</span></div>
<div class="actions">${j.id ? `<details class="menu">${MORE_SUM}<div class="menu-list">
${!planHas('signatures') ? '' : `<button type="button" data-act="collectSignature" data-id="${j.id}">${j.signature ? 'Collect another sign-off' : 'Collect sign-off (work done)'}</button>`}${planHas('timeOff') && me && me.staffId && (j.staffIds || []).includes(me.staffId) && j.date >= ymd(new Date()) ? `<button type="button" data-act="jobRequestOff" data-id="${j.id}">Request off for this job</button>` : ''}
${jobPaidInFull(j) ? '' : `<button type="button" class="need-jobs-edit" data-act="jobRemind" data-id="${j.id}">${canText(byId(D.clients, j.clientId)) ? 'Text' : 'Email'} reminder to client</button>`}${planHas('invoices') && canInvoiceJob(j) ? `<button type="button" class="need-invoices" data-act="jobInvoice" data-id="${j.id}">Create invoice</button>` : ''}
<a href="/calendar" data-link>Open calendar</a><button type="button" class="danger-text need-jobs-edit" data-act="delJob" data-id="${j.id}">Delete job</button></div></details>
${j.status === 'scheduled' ? `<button type="button" class="btn alt need-jobs-edit" data-act="completeJob" data-id="${j.id}">Mark complete</button>` : `<button type="button" class="btn alt need-jobs-edit" data-act="reopenJob" data-id="${j.id}">↺ Reopen job</button>`}
` : ''}</div></div>
<input name="title" class="qtitle" required value="${esc(j.title || '')}" placeholder="Job title (e.g. Streamer Install)" aria-label="Job title">
<div class="qhead"><div class="qclient"><div class="qclient-pick"><select name="clientId" required aria-label="Client">${clientOptions(j.clientId || p.clientId)}</select>${clientMenu()}</div>
<label class="fl"><span>Property address</span><input name="address" value="${esc(j.address || '')}" placeholder="Defaults to the client's address"></label><div class="jcontact"></div></div>
<dl class="qmeta"><dt>Job #</dt><dd>${j.number ? esc(j.number) : '<span class="muted">Assigned when saved</span>'}</dd>
<dt>Status</dt><dd><select name="status" aria-label="Status">${[['scheduled', 'Scheduled'], ['completed', 'Completed'], ['cancelled', 'Cancelled']].map(([k, l]) => `<option value="${k}" ${(j.status || 'scheduled') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></dd>
<dt>Created</dt><dd>${fmtDate((j.createdAt || ymd(new Date())).slice(0, 10))}</dd>
<dt>From quote</dt><dd>${!j.id && canDo('jobs.edit') ? `<select name="quoteId" class="jquote" aria-label="From quote">${jobQuoteOpts(j.clientId || p.clientId, j.quoteId)}</select>` : q ? `<a href="/quotes/view?id=${q.id}" data-link>${esc(q.number)}</a>` : '<span class="muted">—</span>'}</dd>${sentMeta(j)}</dl></div>
${!canDo('jobs.prices') ? '' : itemsCard(items, '<div class="jdeposit"></div>', j.taxRate !== undefined ? j : q || j)}
<div class="qcard"><h2>Scheduled visit</h2>${jvCalBox(j)}<div class="row3 jv-times"><label>Date<input type="date" name="date" required value="${esc(j.date || p.date || ymd(new Date()))}"></label>
<label>Start<input type="time" name="startTime" value="${esc(j.startTime || '09:00')}"></label><label>End<input type="time" name="endTime" value="${esc(j.endTime || '11:00')}" data-overnight></label></div>
<div class="row3 jdays"><label>Ends on <span class="muted">(if it runs several days)</span><input type="date" name="endDate" value="${esc(hasVisits(j) ? '' : j.endDate || '')}"></label><label class="switchline jskip"><input type="checkbox" name="skipWeekends" ${j.skipWeekends ? 'checked' : ''}> Skip weekends</label></div>
${visitsEditor(j)}
<div class="ad-row"><label class="switchline"><input type="checkbox" name="anytime" ${j.anytime && !j.allDay ? 'checked' : ''}> Anytime${anytimeInfo()}</label><label class="switchline"><input type="checkbox" name="allDay" ${j.allDay ? 'checked' : ''}> All day${allDayInfo()}</label></div>
${repeatCard(j, j.date || p.date || ymd(new Date()))}
<div class="muted qlabel">Assigned team</div><div class="team-pick">${team.map((s) => `<label><input type="checkbox" name="staff" value="${s.id}" ${(j.staffIds || []).includes(s.id) ? 'checked' : ''}>${avatarHtml(s, 24)}${esc(s.name)}</label>`).join('') || '<span class="muted">Add team members on Manage Team first</span>'}</div>
<label>Instructions<textarea name="description" rows="3" placeholder="What the team needs to know for this visit">${esc(j.description || '')}</textarea></label></div>
${j.id && j.signature ? sigCard(j) : ''}
${jobBilling(j, invs)}</div>
<aside class="qside"><div class="qcard"><h3>Notes</h3><textarea name="internalNotes" rows="8" placeholder="Leave an internal note for yourself or a team member. Clients never see this.">${esc(j.internalNotes || '')}</textarea></div></aside></div>
<div class="qsave noprint${j.id ? ' need-jobs-edit' : ''}">${j.id ? '<button class="btn">Save</button>' : '<a class="btn alt" href="/jobs" data-link>Cancel</a><button class="btn">Save job</button>'}</div></form>`;
  const form = $('form', main);
  const contact = () => {
    const c = byId(D.clients, $('[name=clientId]', form).value) || {};
    const addr = $('[name=address]', form); addr.placeholder = c.address || "Defaults to the client's address";
    $('.jcontact', form).innerHTML = propNameHtml(c, formProp(form)) + [c.phone ? `<a class="qphone" href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : '', c.email ? `<a class="qphone" href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''].join('');
  };
  // deposit from the quote this job came from: required, collected, outstanding
  form._afterRecalc = () => {
    if (!q || !(q.depositFee > 0)) { $('.jdeposit', form).innerHTML = ''; return; }
    const paid = q.depositPaidAt ? Number(q.depositPaidAmount ?? q.depositFee) || 0 : 0;
    $('.jdeposit', form).innerHTML = `<div class="crow-line"><span>Required deposit${q.depositBasis === 'products' ? ` (products + ${q.depositPct}% of labor)` : q.depositPct ? ` (${q.depositPct}%)` : ''}</span><span>${money(q.depositFee)}</span></div>
${paid ? `<div class="crow-line"><span>Deposit collected <span class="muted">· ${fmtDate(q.depositPaidAt)}</span></span><span>−${money(paid)}</span></div>` : ''}
<div class="crow-line"><strong>Outstanding deposit</strong><strong>${money(Math.max(0, q.depositFee - paid))}</strong></div>`;
  };
  wireItems(form); contact(); wireRepeat(form); wireVisits(form);
  if (!canDo('jobs.edit')) $$('input, select, textarea', form).forEach((el) => { el.disabled = true; }); // view only without “Create, edit and delete jobs”
  form.addEventListener('change', (e) => { if (e.target.name === 'clientId' || e.target.name === 'address') contact(); }); // a property picked: its name
  // New job → From quote: picking a quote fills in its client, title, address, line items, tax and discount (the date, time, team and notes stay);
  // None, or another client, unlinks it and keeps what's on the page
  const redraw = (qt, cid) => { const fd = new FormData(form); const v = (k) => fd.get(k) || '';
    const d = { ...j, clientId: cid, title: v('title') || (qt && qt.title) || '', address: qt ? qt.address || '' : v('address'), propertyId: qt ? qt.propertyId || '' : v('propertyId'), status: v('status') || 'scheduled', date: v('date'), endDate: v('endDate'), skipWeekends: !!fd.get('skipWeekends'), days: readVisits(form) || [], startTime: v('startTime'), endTime: v('endTime'), anytime: !!fd.get('anytime') || !!fd.get('allDay'), allDay: !!fd.get('allDay'), staffIds: fd.getAll('staff'), description: v('description'), internalNotes: v('internalNotes'), quoteId: qt ? qt.id : '',
      ...(qt ? { items: quoteJobItems(qt), taxRate: qt.taxRate, discountType: qt.discountType, discountValue: qt.discountValue, discountName: qt.discountName || '' } : $('[name=taxRate]', form) ? { items: readItems(form), taxRate: v('taxRate'), discountType: v('discountType'), discountValue: v('discountValue'), discountName: v('discountName') } : {}) };
    jobPage(main, d, p); };
  if (form.quoteId) {
    form.quoteId.addEventListener('change', () => { const qt = byId(D.quotes, form.quoteId.value); redraw(qt, qt ? qt.clientId : form.clientId.value); if (qt) toast(`Filled in from quote ${qt.number}`); });
    form.clientId.addEventListener('change', () => { const cur = byId(D.quotes, form.quoteId.value); if (cur && cur.clientId !== form.clientId.value) return redraw(null, form.clientId.value); form.quoteId.innerHTML = jobQuoteOpts(form.clientId.value, form.quoteId.value); });
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const fd = new FormData(form);
    const body = { ...(!j.id && fd.get('quoteId') ? { quoteId: fd.get('quoteId') } : {}), ...(!j.id && j.siteVisitId ? { siteVisitId: j.siteVisitId } : {}), title: fd.get('title'), clientId: fd.get('clientId'), status: fd.get('status'), address: fd.get('address') || (byId(D.clients, fd.get('clientId')) || {}).address || '', propertyId: fd.get('propertyId') || '', date: fd.get('date'), endDate: fd.get('endDate') || '', skipWeekends: !!fd.get('skipWeekends'), startTime: fd.get('startTime'), endTime: fd.get('endTime'), anytime: !!fd.get('anytime') || !!fd.get('allDay'), allDay: !!fd.get('allDay'), description: fd.get('description'), staffIds: fd.getAll('staff'), internalNotes: fd.get('internalNotes'), taxRate: fd.get('taxRate'), discountType: fd.get('discountType'), discountValue: fd.get('discountValue'), discountName: fd.get('discountName') || '', items: readItems(form).filter((i) => i.desc) };
    const days = readVisits(form); if (days) { body.days = days; if (days.length > 1) { body.endDate = ''; body.skipWeekends = false; } } // separate visits
    if (body.endDate && body.endDate <= body.date) return toast('The end date has to be after the start date', true);
    if (!jobScheduleOk(j.id, body)) return;
    const btn = e.submitter; if (btn) btn.disabled = true;
    try { const saved = await saveJobWithRepeat(j, body, readRepeat(form)); if (!saved) return; if (j.id) await refresh(); else await navigate('/jobs/edit?id=' + saved.id); offerCatalog(body.items); } catch (x) { toast(x.message, true); } finally { if (btn) btn.disabled = false; }
  });
}
/* ===== client signature on a job: any team member can collect it (job page ⋯ More → Collect signature); managers / admins can remove it ===== */
const SIG_STATEMENT = 'I confirm the work described above, including any approved change orders, was completed to my satisfaction.';
const fmtStamp = (isoStr) => { const d = new Date(isoStr); return isNaN(d) ? '' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); };
const sigCard = (j) => { const s = j.signature; return `<div class="qcard sig-card"><div class="qcard-h"><h2>Client sign-off (work done)</h2>${s ? '<span class="cstatus q-approved">Signed</span>' : ''}</div>
${s ? `<div class="sig-show"><img class="sig-img" src="${esc(s.file)}" alt="Signature of ${esc(s.name)}"></div>
<p class="sig-meta">Signed by <strong>${esc(s.name)}</strong> on ${esc(fmtStamp(s.signedAt))}${s.collectedBy ? ` <span class="muted">· collected by ${esc(s.collectedBy)}</span>` : ''}</p>
${s.statement ? `<p class="muted sig-stmt">“${esc(s.statement)}”</p>` : ''}<button type="button" class="btn danger sm need-jobs-edit" data-act="rmSignature" data-id="${j.id}">Remove signature</button>`
    : ''}</div>`; };
// phones: a full-screen pad for signing sideways. Upright on the screen it reads turned a quarter; once the phone rotates its screen it's laid out normally.
// The ink is kept across a rotation, and the saved picture is always upright with dark ink
// Confirm asks who signed (the client's name to start; someone else may sign for them), then save(dataUrl, name)
function mSignPad({ icon, label, amount, name = '', save }) {
  const page = mPage('Collect signature', `<div class="sg"><div class="sg-acts"><button type="button" class="sg-skip" data-sg="skip"><span>Skip</span></button><span class="sg-right"><button type="button" class="sg-clear" data-sg="clear"><span>Clear</span></button><button type="button" class="btn sg-ok" data-sg="ok"><span>Confirm</span></button></span></div>
<div class="sg-pad"><canvas aria-label="Signature pad. Turn the phone sideways and sign with your finger"></canvas><div class="sg-label"><span class="sg-doc">${icon}${esc(label)}</span>${amount ? `<strong>${esc(amount)}</strong>` : ''}</div><span class="sg-hint">Sign here</span></div></div>
<form class="sg-who" hidden novalidate><h2>Who signed?</h2>${mField('Name of person signing*', `<input name="name" maxlength="100" value="${esc(name)}" autocomplete="off" autocapitalize="words" enterkeyhint="done">`)}<p class="muted sm">Change it if someone other than the client signed.</p>
<div class="sg-who-acts"><button type="button" class="btn alt" data-sg="back">Back</button><button class="btn" data-sg="save">Save signature</button></div></form>`, '', true);
  page.classList.add('sg-page'); const pad = $('.sg-pad', page); const cv = $('canvas', page); const ctx = cv.getContext('2d');
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1)); const ink = getComputedStyle(pad).color;
  let inked = false; let last = null; let sideways = false;
  // what's been signed, the right way up
  const uprightCopy = () => { if (!sideways) { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; o.getContext('2d').drawImage(cv, 0, 0); return o; } const o = document.createElement('canvas'); o.width = cv.height; o.height = cv.width; const x = o.getContext('2d'); x.translate(0, o.height); x.rotate(-Math.PI / 2); x.drawImage(cv, 0, 0); return o; };
  const fit = () => {
    const r = pad.getBoundingClientRect(); if (!r.width || !r.height) return; const w = Math.round(r.width * dpr); const h = Math.round(r.height * dpr); if (cv.width === w && cv.height === h) return;
    const old = inked ? uprightCopy() : null; cv.width = w; cv.height = h; sideways = r.height > r.width;
    if (old) { const W = sideways ? h : w; const H = sideways ? w : h; const k = Math.min(W / old.width, H / old.height); ctx.save(); if (sideways) { ctx.translate(w, 0); ctx.rotate(Math.PI / 2); } ctx.drawImage(old, (W - old.width * k) / 2, (H - old.height * k) / 2, old.width * k, old.height * k); ctx.restore(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle = ink;
  };
  fit(); const watch = new ResizeObserver(() => { if (page.isConnected) fit(); else watch.disconnect(); }); watch.observe(pad);
  // phones are kept upright everywhere else (index.html); while signing the phone may turn sideways, and it's held upright again once the pad closes
  const so = window.screen && screen.orientation; try { if (so && so.unlock) so.unlock(); } catch (e) { /* not supported: rotation was never locked */ }
  const gone = new MutationObserver(() => { if (page.isConnected) return; gone.disconnect(); if ($('.sg-page')) return; try { if (so && so.lock && Math.min(screen.width, screen.height) < 500 && matchMedia('(display-mode: standalone)').matches) so.lock('portrait').catch(() => {}); } catch (e) { /* not supported */ } });
  gone.observe(document.body, { childList: true });
  const at = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); last = at(e); ctx.beginPath(); ctx.arc(last.x, last.y, 1.3, 0, Math.PI * 2); ctx.fill(); inked = true; pad.classList.add('inked'); });
  cv.addEventListener('pointermove', (e) => { if (!last) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const ev of (evs.length ? evs : [e])) { const p = at(ev); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; } });
  const end = () => { last = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const upright = () => { const o = uprightCopy(); const x = o.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#111827'; x.fillRect(0, 0, o.width, o.height);
    // trimmed to the ink, so the signature fills the line it's shown on
    const px = x.getImageData(0, 0, o.width, o.height).data; let l = o.width; let r = 0; let t = o.height; let b = 0; for (let yy = 0; yy < o.height; yy++) for (let xx = 0; xx < o.width; xx++) if (px[(yy * o.width + xx) * 4 + 3] > 16) { if (xx < l) l = xx; if (xx > r) r = xx; if (yy < t) t = yy; if (yy > b) b = yy; }
    if (r < l) return o.toDataURL('image/png'); const pad = Math.round(6 * dpr); l = Math.max(0, l - pad); t = Math.max(0, t - pad); r = Math.min(o.width - 1, r + pad); b = Math.min(o.height - 1, b + pad);
    const c = document.createElement('canvas'); c.width = r - l + 1; c.height = b - t + 1; c.getContext('2d').drawImage(o, -l, -t); return c.toDataURL('image/png'); };
  const who = $('.sg-who', page); const nameIn = $('input[name=name]', who);
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sg]'); if (!b) return;
    if (b.dataset.sg === 'skip') return A.mPageBack({}, b);
    if (b.dataset.sg === 'clear') { ctx.clearRect(0, 0, cv.width, cv.height); inked = false; pad.classList.remove('inked'); return; }
    if (b.dataset.sg === 'back') { who.hidden = true; return; }
    if (b.dataset.sg !== 'ok') return;
    if (!inked) return toast('Please sign in the box first', true);
    who.hidden = false; nameIn.focus(); nameIn.select();
  });
  who.addEventListener('submit', async (e) => {
    e.preventDefault(); const n = nameIn.value.trim(); if (!n) { nameIn.focus(); return toast('Type the name of the person signing', true); }
    const btn = $('[data-sg=save]', who); btn.disabled = true;
    try { await save(upright(), n); mPagesClose(); toast('Signature saved'); refresh(); } catch (x) { toast(x.message, true); btn.disabled = false; }
  });
}
A.mSignQuote = (d) => {
  const q = byId(D.quotes, d.id); const c = byId(D.clients, q.clientId) || {};
  const pad = (option) => { const o = option && q.options.find((x) => x.id === option); mSignPad({ icon: PI.quote, label: `Quote #${q.number}${o ? ` · ${o.name}` : ''}`, amount: money(o ? q.optionTotals[o.id].total : q.total || 0), name: c.name || '', save: (dataUrl, name) => api('POST', `/api/quotes/${q.id}/signature`, { name, dataUrl, ...(option ? { option } : {}) }) }); };
  if (qHasOpts(q) && !q.chosenOption) return qPickOption(q, 'Which option is the client signing for?', pad); // Good / Better / Best
  return pad();
};
A.mSignInvoice = (d) => { const i = byId(D.invoices, d.id); const c = byId(D.clients, i.clientId) || {}; mSignPad({ icon: QM.invoice, label: `Invoice #${i.number}`, amount: money(i.total || 0), name: c.name || '', save: (dataUrl, name) => api('POST', `/api/invoices/${i.id}/signature`, { name, dataUrl }) }); };
A.collectSignature = (d) => {
  const j = byId(D.jobs, d.id); const c = byId(D.clients, j.clientId) || {};
  if (phoneMq.matches) return mSignPad({ icon: PI.job, label: `Job #${j.number}`, name: c.name || '', save: (dataUrl, name) => api('POST', `/api/jobs/${j.id}/signature`, { name, statement: SIG_STATEMENT, dataUrl }) });
  sigModal({ head: `<strong>${esc(j.title)}</strong> <span class="muted">#${esc(j.number)}</span><div class="muted">${esc(c.name || '')}${j.date ? ' · ' + fmtDate(j.date) : ''}</div>`, statement: SIG_STATEMENT, name: c.name || '', save: (b) => api('POST', `/api/jobs/${j.id}/signature`, b) });
};
// the signature pad in a popup (computers and tablets): head says what's being signed; statement (optional) is an editable line above the pad.
// save gets { name, statement, dataUrl }
function sigModal({ head, statement, name, save, title = 'Collect signature' }) {
  const mb = modal(title, `<form class="sig-form" data-sticky><div class="sig-job">${head}</div>
${statement != null ? `<label class="fl"><span>Statement</span><textarea name="statement" rows="2" maxlength="300">${esc(statement)}</textarea></label>` : ''}
<div class="sig-pad"><canvas aria-label="Signature pad. Sign with your finger, stylus or mouse"></canvas><span class="sig-line"></span><span class="sig-hint">Sign here</span>
<button type="button" class="link-btn sig-clear">Clear</button></div>
<label class="fl"><span>Name of person signing*</span><input name="name" required maxlength="100" value="${esc(name || '')}" autocomplete="off"></label>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save signature</button></div></form>`, true);
  const form = $('form', mb); const cv = $('canvas', mb); const pad = $('.sig-pad', mb); const ctx = cv.getContext('2d');
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1)); let inked = false; let last = null;
  const size = () => { const r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111827'; };
  size();
  const at = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); last = at(e); ctx.beginPath(); ctx.arc(last.x, last.y, 1.2, 0, Math.PI * 2); ctx.fillStyle = '#111827'; ctx.fill(); inked = true; pad.classList.add('inked'); });
  cv.addEventListener('pointermove', (e) => {
    if (!last) return; e.preventDefault();
    for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) { const p = at(ev); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; }
  });
  const end = () => { last = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  $('.sig-clear', mb).addEventListener('click', () => { ctx.clearRect(0, 0, cv.width, cv.height); inked = false; pad.classList.remove('inked'); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!inked) return toast('Please sign in the box first', true);
    const b = Object.fromEntries(new FormData(form)); const btn = $('.foot .btn:not(.alt)', form); btn.disabled = true; btn.textContent = 'Saving…';
    try { await save({ ...b, dataUrl: cv.toDataURL('image/png') }); closeModal(); toast('Signature saved'); refresh(); }
    catch (err) { toast(err.message, true); btn.disabled = false; btn.textContent = 'Save signature'; }
  });
}
A.rmSignature = async (d) => {
  if (!confirm('Remove this signature? Unsaved changes on this page will be lost. You can collect a new one afterwards.')) return;
  await api('DELETE', `/api/jobs/${d.id}/signature`); toast('Signature removed'); refresh();
};
/* ===== Settings → How You Work: a preset (Simple, Standard, Full protection) or your own mix of steps. Steps that are off are hidden in the app;
   a single job can still use them from its More menu. Saved in company.workflow (server: cleanWorkflow). ===== */
const FLOW_STEPS = [
  ['estimate', 'Estimate first', 'Send a ballpark estimate before the real quote. The client approves it and you keep a copy, so the price you started from is on record.'],
  ['siteVisit', 'Site visit', 'After approving the estimate, the client books a visit so you can check the job before the final quote. Needs Estimate first.'],
  ['workOrder', 'Work order before work starts', 'The client signs the job, its price and dates before you begin. They get a PDF copy.'],
  ['changeOrders', 'Change orders', 'More (or less) work on a job, signed by the client before you do it, and added to the invoice.'],
  ['signoff', 'Sign-off when done', 'The client signs that the work is finished, including any change orders. They get a PDF copy.'],
];
const FLOW_PRESETS = {
  simple: ['Simple', 'Quote → job → invoice. Best when you work on your own and jobs are quick.', []],
  standard: ['Standard', 'Adds change orders and a sign-off when the work is done.', ['changeOrders', 'signoff']],
  full: ['Full protection', 'Every step: estimate, site visit, work order, change orders and sign-off. Best for bigger jobs and teams.', FLOW_STEPS.map((s) => s[0])],
};
const flowPresetOf = (steps) => Object.keys(FLOW_PRESETS).find((k) => FLOW_STEPS.every(([s]) => !!steps[s] === FLOW_PRESETS[k][2].includes(s))) || 'custom';
const saveFlow = async (w) => { company = await api('PUT', '/api/company', { workflow: w }); return company; };
PAGES['/settings/workflow'] = {
  title: 'How You Work',
  render(main) {
    const w = company.workflow; let steps = w ? { ...w.steps } : Object.fromEntries(FLOW_STEPS.map(([k]) => [k, true]));
    const draw = () => {
      const p = flowPresetOf(steps);
      main.innerHTML = `<div class="card flow-pg"><h1>How You Work</h1><p class="muted" style="margin-top:0">Pick the steps your business uses. Steps you turn off are hidden in the app, so it stays simple. You can still use one on a single job from its ⋯ More menu.</p>
${company.workflow ? '' : '<p class="flow-unset">Everything is on until you choose.</p>'}
<div class="flow-presets" role="radiogroup" aria-label="Preset">${Object.entries(FLOW_PRESETS).map(([k, [name, desc]]) => `<button type="button" class="flow-pre${p === k ? ' on' : ''}" role="radio" aria-checked="${p === k}" data-pre="${k}"><strong>${name}</strong><span class="muted sm">${desc}</span></button>`).join('')}</div>
<h2 class="flow-h">Steps${p === 'custom' ? ' <span class="cstatus q-draft">Your own mix</span>' : ''}</h2>
<div class="flow-steps">${FLOW_STEPS.map(([k, name, desc]) => `<label class="sw-row flow-step${k === 'siteVisit' && !steps.estimate ? ' off' : ''}"><span>${name}<small class="muted">${desc}</small></span><input type="checkbox" class="sw" data-step="${k}" ${steps[k] ? 'checked' : ''} ${k === 'siteVisit' && !steps.estimate ? 'disabled' : ''}><i></i></label>`).join('')}</div>
<p class="muted sm">Changes save automatically. Deposits and other defaults for new quotes are in <a href="/settings" data-link>App Settings</a>.</p></div>`;
    };
    // every change saves right away (no Save button); a failed save puts the page back to what's saved
    const persist = async () => { try { await saveFlow({ preset: flowPresetOf(steps), steps, team: (company.workflow || {}).team || '' }); toast('Saved'); } catch (x) { toast(x.message, true); refresh(); } };
    main.onclick = (e) => { const pre = e.target.closest('[data-pre]'); if (!pre) return; const on = FLOW_PRESETS[pre.dataset.pre][2]; steps = Object.fromEntries(FLOW_STEPS.map(([k]) => [k, on.includes(k)])); draw(); persist(); };
    main.onchange = (e) => { const t = e.target.closest('[data-step]'); if (!t) return; steps[t.dataset.step] = t.checked; if (!steps.estimate) steps.siteVisit = false; draw(); persist(); };
    draw();
  },
};
// asked once, of the owner, until they pick: alone or with a team (Simple or Standard; Full protection from the settings page)
function askWorkflow() {
  try { if (sessionStorage.getItem('flowAsked')) return; sessionStorage.setItem('flowAsked', '1'); } catch (e) { /* asks again next time */ }
  const mb = modal('How do you work?', `<p style="margin-top:0">We’ll show the steps that fit. You can change this any time in Settings → How You Work.</p>
<div class="flow-presets"><button type="button" class="flow-pre" data-q="solo"><strong>On my own</strong><span class="muted sm">Simple: quote → job → invoice.</span></button>
<button type="button" class="flow-pre" data-q="team"><strong>With a team</strong><span class="muted sm">Standard: adds change orders and a sign-off when the work is done.</span></button>
<button type="button" class="flow-pre" data-q="full"><strong>Bigger jobs</strong><span class="muted sm">Full protection: estimate, site visit, work order, change orders and sign-off.</span></button></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Decide later</button></div>`);
  mb.addEventListener('click', async (e) => { const b = e.target.closest('[data-q]'); if (!b) return; const preset = { solo: 'simple', team: 'standard', full: 'full' }[b.dataset.q];
    try { await saveFlow({ preset, team: b.dataset.q === 'solo' ? 'solo' : 'team' }); closeModal(); toast(`Set to ${FLOW_PRESETS[preset][0]}. Change it any time in Settings → How You Work.`); refresh(); } catch (x) { toast(x.message, true); } });
}
/* ===== work order: the client signs the job (the work, its price and dates) before work starts, on this device or online from an emailed link.
   A PDF goes in the job's notes and the client is emailed a copy. Anything that changes after that is a change order. ===== */
function woCard(j, phone) {
  if (!j.id || !planHas('signatures') || (!flow('workOrder') && !j.wo)) return ''; const w = j.wo; const edit = canDo('jobs.edit'); // off in How You Work: still in the job's More menu
  const b = (act, label, cls = 'alt') => `<button type="button" class="btn ${cls} sm" data-act="${act}" data-id="${j.id}">${label}</button>`;
  const inner = w ? `<div class="wo-done"><span class="cstatus q-approved">Signed</span> <span class="sm">Signed by <strong>${esc(w.name)}</strong> · ${esc(fmtStamp(w.signedAt))}${w.via === 'online' ? ' · online' : w.collectedBy ? ` · collected by ${esc(w.collectedBy)}` : ''}</span>${w.pdf ? ` <a class="sm" href="${esc(w.pdf)}" target="_blank" rel="noopener">Signed copy (PDF)</a>` : ''}</div>`
    : `<p class="muted sm" style="margin:0 0 10px">Have the client approve the work and price before you start${j.woSentAt ? `. Emailed ${esc(fmtStamp(j.woSentAt))}, not signed yet` : ''}.</p><div class="co-acts" style="margin:0">${b('woSign', 'Get signature now', '')}${edit ? b('woSend', j.woSentAt ? 'Email again' : 'Email to client') : ''}</div>`;
  return phone ? `<section class="md-block wo-card"><h2 class="md-sh">Work order (before work starts)</h2>${inner}</section>` : `<div class="qcard wo-card"><div class="qcard-h"><h2>Work order (before work starts)</h2></div>${inner}</div>`;
}
A.woSign = (d) => {
  const j = byId(D.jobs, d.id); const c = byId(D.clients, j.clientId) || {}; const amt = canDo('jobs.prices') && jobTotal(j) !== null ? money(jobTotal(j)) : ''; mClose(true);
  const save = (b) => api('POST', `/api/jobs/${j.id}/work-order/signature`, { name: b.name || c.name || 'Client', dataUrl: b.dataUrl });
  if (phoneMq.matches) return mSignPad({ icon: PI.job, label: `Work order · Job #${j.number}`, amount: amt, name: c.name || '', save: (dataUrl, name) => save({ dataUrl, name }) });
  sigModal({ title: 'Client approves the work', head: `<strong>${esc(j.title || 'Job')}</strong> <span class="muted">#${esc(j.number)}</span><div class="muted">${esc(c.name || '')}${j.date ? ' · ' + jobDates(j) : ''}${amt ? ` · ${amt}` : ''}</div><p class="muted sm" style="margin:8px 0 0">I authorize ${esc(company.name || 'the business')} to do this work at the price shown. Any change to this work needs a signed change order.</p>`, name: c.name || '', save });
};
A.woSend = async (d) => { const j = byId(D.jobs, d.id); const c = byId(D.clients, j.clientId) || {}; if (!c.email) return toast('This client has no email address. Add one on their profile, or get the signature now.', true); try { await api('POST', `/api/jobs/${j.id}/work-order/send`, {}); toast(`Work order emailed to ${c.email}`); refresh(); } catch (x) { toast(x.message, true); } };
/* ===== change orders: work added to (or taken off) a job, approved by the client before it's done. Each is its own record (CO-1, CO-2… per job)
   with its own line items at the job's tax rate. The client signs on the team's phone, or online from an emailed link; a manager can mark it
   approved or declined when the client answers some other way. Approved ones are locked and billed with the job (Create invoice adds them). ===== */
const jobCOs = (j) => (D.changeOrders || []).filter((c) => c.jobId === j.id).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
const coAdded = (j) => round2(jobCOs(j).filter((c) => c.status === 'approved').reduce((s, c) => s + (Number(c.total) || 0), 0));
const CO_ST = { draft: ['Draft', 'q-draft'], sent: ['Waiting for client', 'q-sent'], approved: ['Approved', 'q-approved'], declined: ['Declined', 'q-declined'] };
const coMoney = (n) => (Number(n) < 0 ? '−' + money(-n) : money(n)); // a change that takes work off is negative
const coBadge = (c) => `<span class="cstatus ${CO_ST[c.status][1]}">${CO_ST[c.status][0]}</span>`;
const coSigned = (c) => (c.status !== 'approved' ? (c.status === 'sent' ? `Emailed ${fmtStamp(c.sentAt)}${c.viewedAt ? ' · viewed' : ''}` : c.status === 'declined' ? `Declined ${fmtStamp(c.declinedAt)}` : `Written by ${c.createdBy || 'the team'}`)
  : c.signature ? `Signed by ${c.signature.name} · ${fmtStamp(c.signature.signedAt)}${c.signature.via === 'online' ? ' · online' : ''}` : `Marked approved by ${c.approvedBy || 'the business'} · ${fmtStamp(c.approvedAt)}`);
/* ===== Subcontractor hours on a job: each entry is a Subcontractor expense on the job (hours × hourly rate), so it shows in Expenses and the job's profit ===== */
const subsOn = () => company.subcontractors !== false; // App Settings → General → Subcontractors (on unless turned off)
const canSubs = () => subsOn() && memberCan('/expenses') && !planLocked('/expenses');
const subHrs = (h) => `${Math.round(h * 100) / 100} h`;
const subLine = (e) => `${subHrs(e.hours)} × ${money(e.rate)}/h`;
const subRec = (name) => (D.subs || []).find((x) => x.name.toLowerCase() === String(name || '').trim().toLowerCase()); // their email, and when they were asked for a W-9
const jobSubs = (j) => (D.expenses || []).filter((e) => e.jobId === j.id && e.hours).sort((a, b) => String(a.date).localeCompare(String(b.date)));
// the subcontractors logged before, each with the rate used last
const subNames = () => { const m = new Map(); [...(D.expenses || [])].filter((e) => e.category === 'Subcontractor' && e.vendor).sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((e) => { const k = e.vendor.trim(); const was = m.get(k.toLowerCase()); m.set(k.toLowerCase(), { name: k, rate: e.hours ? e.rate : was ? was.rate : null }); }); return [...m.values()]; };
function subCard(j, phone) {
  if (!j.id || !canSubs()) return '';
  const L = jobSubs(j); const add = phone ? `<button type="button" class="md-plus" data-act="subNew" data-id="${j.id}" aria-label="Log subcontractor hours">${CHEV('M12 5v14M5 12h14')}</button>` : `<button type="button" class="btn alt" data-act="subNew" data-id="${j.id}">+ Log hours</button>`;
  const rows = L.map((e) => `<button type="button" class="co-row" data-act="subEdit" data-id="${e.id}"><span class="co-l"><strong>${esc(e.vendor)}</strong><small class="muted">${esc(fmtDate(e.date))} · ${esc(subLine(e))}${e.description ? ` · ${esc(e.description)}` : ''}</small></span><span class="co-r"><span>${money(e.amount)}</span></span></button>`).join('');
  const hrs = L.reduce((t, e) => t + e.hours, 0); const cost = L.reduce((t, e) => t + (Number(e.amount) || 0), 0);
  const sum = L.length ? `<div class="co-sum co-grand"><span>${subHrs(hrs)} in all</span><span>${money(cost)}</span></div>` : '';
  const who = [...new Map(L.map((e) => [e.vendor.trim().toLowerCase(), e.vendor.trim()])).values()];
  const tax = who.length ? `<div class="sub-tax"><h3>1099 tax forms</h3>${who.map((n) => { const r = subRec(n); const sent = r && r.taxEmailAt;
    return `<div class="sub-tr"><span><strong>${esc(n)}</strong><small class="muted">${sent ? `W-9 requested ${esc(fmtDate(sent.slice(0, 10)))} · ${esc(r.taxEmailTo)}` : 'Not asked for a W-9 yet'}</small></span><button type="button" class="btn alt sm" data-act="subTax" data-name="${esc(n)}">${sent ? 'Resend' : 'Email for W-9'}</button></div>`; }).join('')}</div>` : '';
  const empty = '<p class="muted co-empty">No subcontractor hours yet. Log them here and they’re added to the job’s expenses.</p>';
  return phone ? `<section class="md-block co-card sub-card"><div class="md-lh"><h2 class="md-sh" style="margin:0">Subcontractor hours</h2>${add}</div>${rows || empty}${sum}${tax}</section>`
    : `<div class="qcard co-card sub-card"><div class="qcard-h"><h2>Subcontractor hours</h2>${add}</div>${rows || empty}${sum}${tax}</div>`;
}
function subForm(j, x) {
  x = x || {}; const names = subNames(); const last = names.length === 1 ? names[0] : null;
  const mb = modal(x.id ? 'Edit subcontractor hours' : 'Log subcontractor hours', `<form><p class="muted" style="margin-top:0">Job #${esc(j.number || '')}${j.title ? ` · ${esc(j.title)}` : ''}. Saved as a Subcontractor expense on the job.</p>
<label>Subcontractor<input name="vendor" list="subNameList" required autocomplete="off" placeholder="Name or company" value="${esc(x.vendor || (last ? last.name : ''))}"></label><datalist id="subNameList">${names.map((n) => `<option value="${esc(n.name)}">`).join('')}</datalist>
<div class="row3"><label>Date<input type="date" name="date" required value="${esc(x.date || ymd(new Date()))}"></label><label>Hours<input type="number" name="hours" step="0.25" min="0.25" max="1000" required inputmode="decimal" value="${x.hours ?? ''}"></label><label>Hourly rate ($)<input type="number" name="rate" step="0.01" min="0" required inputmode="decimal" value="${x.rate ?? (last && last.rate != null ? last.rate : '')}"></label></div>
<p class="sub-total"><span>Expense</span><strong>${money(x.amount || 0)}</strong></p>
<div class="sub-new" hidden><label>Their email <span class="muted">(for 1099 paperwork)</span><input type="email" name="email" autocomplete="off" placeholder="name@example.com"></label>
<label class="m-chk"><input type="checkbox" name="taxEmail"> Email them for a W-9 so you can file their 1099</label></div>
<label>Note <span class="muted">(optional)</span><input name="description" maxlength="300" placeholder="e.g. Electrical rough-in" value="${esc(x.description || '')}"></label>
<div class="foot">${x.id ? `<button type="button" class="btn danger" data-act="delExpense" data-id="${x.id}">Delete</button>` : ''}<button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
  const f = $('form', mb); const total = () => { const h = Number(f.hours.value) || 0; const r = Number(f.rate.value) || 0; $('.sub-total strong', f).textContent = money(Math.round(h * r * 100) / 100); };
  f.addEventListener('input', total); total();
  // someone not asked for a W-9 yet: their email, and the 1099 email ticked when they're new
  const box = $('.sub-new', f); let wasNew = null;
  const newSub = () => { const n = f.vendor.value.trim(); const r = subRec(n); const asked = !!(r && r.taxEmailAt); box.hidden = !n || asked;
    const isNew = !!n && !names.some((y) => y.name.toLowerCase() === n.toLowerCase()); if (isNew !== wasNew) { f.taxEmail.checked = isNew; wasNew = isNew; } if (r && r.email && !f.email.value) f.email.value = r.email; };
  f.vendor.addEventListener('input', newSub); newSub();
  f.email.addEventListener('input', () => { if (f.email.value.trim()) f.taxEmail.checked = true; });
  f.vendor.addEventListener('change', () => { const n = names.find((y) => y.name.toLowerCase() === f.vendor.value.trim().toLowerCase()); if (n && n.rate != null && !f.rate.value) { f.rate.value = n.rate; total(); } }); // their usual rate
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = Object.fromEntries(new FormData(f)); const btn = $('.foot .btn:not(.alt):not(.danger)', f); btn.disabled = true;
    const mail = !box.hidden && f.taxEmail.checked; const to = String(b.email || '').trim(); delete b.email; delete b.taxEmail;
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { btn.disabled = false; return toast('Enter their email address, or untick the W-9 email', true); }
    const body = { ...b, vendor: b.vendor.trim(), hours: Number(b.hours), rate: Number(b.rate), category: 'Subcontractor', jobId: j.id, quoteId: null };
    try { const saved = x.id ? await api('PUT', '/api/expenses/' + x.id, body) : await api('POST', '/api/expenses', body); closeModal();
      let sent = ''; if (mail) { try { await api('POST', '/api/expenses/subcontractors/tax-email', { name: body.vendor, email: to }); sent = ` · W-9 request emailed to ${to}`; } catch (err) { toast(`Hours saved, but the W-9 email didn’t go out: ${err.message}`, true); refresh(); return; } }
      toast(`${subHrs(saved.hours)} logged · ${money(saved.amount)} ${x.id ? 'in' : 'added to'} the job’s expenses${sent}`); refresh(); }
    catch (err) { btn.disabled = false; toast(err.message, true); }
  });
}
A.subTax = (d) => { const name = d.name; const r = subRec(name);
  const mb = modal('Email for a W-9', `<form><p style="margin-top:0">This emails <strong>${esc(name)}</strong> asking for a completed Form W-9 (with a link to it on irs.gov), so you can file their 1099. Replies come to your business email.</p>
${r && r.taxEmailAt ? `<p class="muted">Last sent ${esc(fmtDate(r.taxEmailAt.slice(0, 10)))} to ${esc(r.taxEmailTo)}.</p>` : ''}<label>Their email<input type="email" name="email" required value="${esc((r && r.email) || '')}" placeholder="name@example.com"></label>
<p class="muted sm">Change the wording under Settings → Email Templates (1099 tax form request).</p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Send email</button></div></form>`);
  const f = $('form', mb); f.addEventListener('submit', async (e) => { e.preventDefault(); const btn = $('.foot .btn:not(.alt)', f); btn.disabled = true;
    try { await api('POST', '/api/expenses/subcontractors/tax-email', { name, email: f.email.value.trim() }); closeModal(); toast(`W-9 request emailed to ${f.email.value.trim()}`); refresh(); } catch (err) { btn.disabled = false; toast(err.message, true); } }); };
// Expenses → Subcontractors: everyone paid as a Subcontractor expense (with or without hours), what they were paid this year and last
// (1099s are filed in January for the year before), and the W-9 email for each, or for everyone not asked yet
let subTyped = {}; // emails typed in the list but not sent yet, so a re-draw keeps them
function subPeople() {
  const y = new Date().getFullYear(); const m = new Map(); const key = (n) => n.trim().toLowerCase();
  for (const e of D.expenses || []) { if (e.category !== 'Subcontractor' || !String(e.vendor || '').trim()) continue; const k = key(e.vendor);
    const p = m.get(k) || { name: e.vendor.trim(), thisYear: 0, lastYear: 0, last: '' }; const yr = Number(String(e.date).slice(0, 4)); const a = Number(e.amount) || 0;
    if (yr === y) p.thisYear += a; else if (yr === y - 1) p.lastYear += a; if (String(e.date) > p.last) { p.last = String(e.date); p.name = e.vendor.trim(); } m.set(k, p); }
  for (const r of D.subs || []) if (!m.has(key(r.name))) m.set(key(r.name), { name: r.name, thisYear: 0, lastYear: 0, last: '' });
  return [...m.values()].map((p) => ({ ...p, rec: subRec(p.name) })).sort((a, b) => !!(a.rec && a.rec.taxEmailAt) - !!(b.rec && b.rec.taxEmailAt) || b.thisYear - a.thisYear || a.name.localeCompare(b.name));
}
A.subList = () => {
  const y = new Date().getFullYear(); const P = subPeople(); const unnamed = (D.expenses || []).filter((e) => e.category === 'Subcontractor' && !String(e.vendor || '').trim()).length;
  const em = (p) => subTyped[p.name.toLowerCase()] ?? ((p.rec && p.rec.email) || '');
  const waiting = P.filter((p) => !(p.rec && p.rec.taxEmailAt));
  const rows = P.map((p, i) => { const sent = p.rec && p.rec.taxEmailAt;
    return `<tr><td><strong>${esc(p.name)}</strong>${p.last ? `<div class="muted sm">Last paid ${esc(fmtDate(p.last))}</div>` : ''}</td><td class="r">${money(p.thisYear)}</td><td class="r">${money(p.lastYear)}</td>
<td>${sent ? `<span class="cstatus q-approved">W-9 requested</span><div class="muted sm">${esc(fmtDate(sent.slice(0, 10)))}</div>` : '<span class="cstatus q-draft">Not asked yet</span>'}</td>
<td><input type="email" class="sl-email" data-i="${i}" value="${esc(em(p))}" placeholder="name@example.com" aria-label="${esc(p.name)}’s email"></td><td><button type="button" class="btn alt sm" data-sl-send="${i}">${sent ? 'Resend' : 'Email for W-9'}</button></td></tr>`; }).join('');
  const mb = modal('Subcontractors', `<p style="margin-top:0">Everyone you’ve paid as a Subcontractor expense. Email each one for a completed Form W-9 so you can file their 1099. Change the wording under Settings → Email Templates (1099 tax form request).</p>
${P.length ? `<div class="tablewrap"><table class="sl-t"><tr><th>Subcontractor</th><th class="r">Paid ${y}</th><th class="r">Paid ${y - 1}</th><th>W-9</th><th>Email</th><th></th></tr>${rows}</table></div>` : '<p class="muted">No subcontractors yet. Log a Subcontractor expense, or subcontractor hours on a job.</p>'}
${unnamed ? `<p class="muted sm">${unnamed} Subcontractor expense${unnamed === 1 ? ' has' : 's have'} no vendor name, so ${unnamed === 1 ? 'it isn’t' : 'they aren’t'} listed. Add the name on the expense to include ${unnamed === 1 ? 'it' : 'them'}.</p>` : ''}
<div class="foot">${waiting.length ? `<button type="button" class="btn alt" data-sl-all>Email everyone not asked yet</button>` : ''}<button type="button" class="btn" data-act="closeModal">Done</button></div>`, true);
  $$('.sl-email', mb).forEach((x) => x.addEventListener('input', () => { subTyped[P[x.dataset.i].name.toLowerCase()] = x.value.trim(); }));
  const send = async (p) => { const to = (subTyped[p.name.toLowerCase()] ?? ((p.rec && p.rec.email) || '')).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error(`Enter ${p.name}’s email address`);
    const r = await api('POST', '/api/expenses/subcontractors/tax-email', { name: p.name, email: to }); D.subs = [...(D.subs || []).filter((x) => x.id !== r.id), r]; delete subTyped[p.name.toLowerCase()]; return to; };
  $$('[data-sl-send]', mb).forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { const to = await send(P[b.dataset.slSend]); toast(`W-9 request emailed to ${to}`); A.subList(); } catch (e) { b.disabled = false; toast(e.message, true); } }));
  const all = $('[data-sl-all]', mb); if (all) all.addEventListener('click', async () => {
    const ready = waiting.filter((p) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em(p).trim())); const missing = waiting.length - ready.length;
    if (!ready.length) return toast('Enter an email address for the subcontractors you want to ask', true);
    if (!confirm(`Email ${ready.length} subcontractor${ready.length === 1 ? '' : 's'} for a W-9?${missing ? ` ${missing} without an email address will be skipped.` : ''}`)) return;
    all.disabled = true; let ok = 0; const bad = [];
    for (const p of ready) { try { await send(p); ok++; } catch (e) { bad.push(`${p.name} (${e.message})`); } }
    toast(`W-9 request emailed to ${ok} subcontractor${ok === 1 ? '' : 's'}${bad.length ? `. Not sent: ${bad.join(', ')}` : ''}`, !!bad.length); A.subList(); });
};
A.subNew = (d) => { const j = byId(D.jobs, d.id); if (j) subForm(j); };
A.subEdit = (d) => { const x = byId(D.expenses, d.id); const j = x && byId(D.jobs, x.jobId); if (j) subForm(j, x); };
// the Change orders card on the job page (phone: a section like Billing)
function coCard(j, phone) {
  if (!j.id || !canDo('changeOrders') || (!flow('changeOrders') && !jobCOs(j).length)) return ''; // off in How You Work: still in the job's More menu
  const L = jobCOs(j); const add = phone ? `<button type="button" class="md-plus" data-act="coNew" data-id="${j.id}" aria-label="Add change order">${CHEV('M12 5v14M5 12h14')}</button>` : `<button type="button" class="btn alt" data-act="coNew" data-id="${j.id}">+ Change order</button>`;
  const rows = L.map((c) => `<button type="button" class="co-row" data-act="coOpen" data-id="${c.id}"><span class="co-l"><strong>${esc(c.number)}${c.title ? ` · ${esc(c.title)}` : ''}</strong><small class="muted">${esc(coSigned(c))}</small></span><span class="co-r">${coBadge(c)}<span>${coMoney(c.total)}</span></span></button>`).join('');
  const added = coAdded(j); const base = (jobDoc(j).total || 0);
  const sum = added ? `<div class="co-sum"><span>Approved changes</span><span>${added < 0 ? '−' : '+'}${money(Math.abs(added))}</span></div>${canDo('jobs.prices') ? `<div class="co-sum co-grand"><span>Job total with changes</span><span>${money(base + added)}</span></div>` : ''}` : '';
  const empty = '<p class="muted co-empty">No change orders. Add one when the client asks for more (or less) work, and get it signed before you do it.</p>';
  return phone ? `<section class="md-block co-card"><div class="md-lh"><h2 class="md-sh" style="margin:0">Change orders</h2>${add}</div>${rows || empty}${sum}</section>`
    : `<div class="qcard co-card"><div class="qcard-h"><h2>Change orders</h2>${add}</div>${rows || empty}${sum}</div>`;
}
// write or edit one: what changed and why, and its line items (a negative price takes work off)
function coEditor(j, c) {
  const items = c && c.items.length ? c.items : [{ desc: '', qty: 1, price: '' }]; const rate = Number(jobDoc(j).taxRate) || 0;
  const row = (i) => `<div class="co-it"><input name="desc" list="coSvc" placeholder="Item or service" value="${esc(i.desc || '')}" aria-label="Item"><input name="qty" type="number" step="any" min="0" value="${esc(i.qty ?? 1)}" aria-label="Quantity"><input name="price" type="number" step="0.01" placeholder="0.00" value="${esc(i.price ?? '')}" aria-label="Unit price"><button type="button" class="icon-btn co-x" aria-label="Remove line">✕</button></div>`;
  const mb = modal(c ? `Edit change order ${c.number}` : `New change order · Job #${j.number}`, `<form class="co-form" data-sticky>
<label class="fl"><span>Title*</span><input name="title" required maxlength="120" placeholder="e.g. Add 2 outlets in the garage" value="${esc((c && c.title) || '')}"></label>
<label class="fl"><span>What changed and why</span><textarea name="reason" rows="3" maxlength="2000" placeholder="The client sees this. e.g. Found water damage under the old tile; the subfloor needs replacing before the new tile goes down.">${esc((c && c.reason) || '')}</textarea></label>
<div class="co-its"><div class="co-ith"><span>Item</span><span>Qty</span><span>Unit price</span><span></span></div>${items.map(row).join('')}</div>
<button type="button" class="link-btn co-addl">+ Add line</button><p class="muted sm">To take work off the job, use a negative price.</p>
<datalist id="coSvc">${(D.services || []).map((s) => `<option value="${esc(s.name)}"></option>`).join('')}</datalist>
<div class="co-tot"></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">${c ? 'Save' : 'Save change order'}</button></div></form>`, true);
  const form = $('form', mb); const box = $('.co-its', form);
  const read = () => $$('.co-it', box).map((r) => ({ desc: $('[name=desc]', r).value.trim(), qty: Number($('[name=qty]', r).value) || 0, price: Number($('[name=price]', r).value) || 0 })).filter((i) => i.desc);
  const total = () => { const sub = read().reduce((s, i) => s + i.qty * i.price, 0); const tax = round2(sub * rate / 100); $('.co-tot', form).innerHTML = `${vt('Subtotal', coMoney(sub))}${vt(`Tax (${rate}%)`, coMoney(tax))}${vt('<strong>Change order total</strong>', `<strong>${coMoney(sub + tax)}</strong>`)}`; };
  form.addEventListener('input', (e) => { if (e.target.name === 'desc') { const s = (D.services || []).find((x) => x.name === e.target.value); const p = $('[name=price]', e.target.closest('.co-it')); if (s && !p.value) p.value = s.price; } total(); });
  form.addEventListener('click', (e) => { if (e.target.closest('.co-x')) { const r = e.target.closest('.co-it'); if ($$('.co-it', box).length > 1) r.remove(); else $$('input', r).forEach((x) => { x.value = x.name === 'qty' ? 1 : ''; }); total(); }
    if (e.target.closest('.co-addl')) { box.insertAdjacentHTML('beforeend', row({ qty: 1 })); $('.co-it:last-child [name=desc]', box).focus(); } });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const body = { title: $('[name=title]', form).value, reason: $('[name=reason]', form).value, items: read() }; if (!body.items.length) return toast('Add at least one line item', true);
    const btn = $('.foot .btn:not(.alt)', form); btn.disabled = true;
    try { const saved = c ? await api('PUT', `/api/change-orders/${c.id}`, body) : await api('POST', `/api/jobs/${j.id}/change-orders`, body); closeModal(); toast(c ? 'Change order saved' : `Change order ${saved.number} saved. Next, get the client’s approval.`); await refresh(); A.coOpen({ id: saved.id }); }
    catch (x) { toast(x.message, true); btn.disabled = false; }
  });
  total();
}
A.coNew = (d) => { mClose(true); coEditor(byId(D.jobs, d.id)); };
A.coEdit = (d) => { const c = byId(D.changeOrders, d.id); coEditor(byId(D.jobs, c.jobId), c); };
// one change order: what the client sees, and how to get it approved
A.coOpen = (d) => {
  const c = byId(D.changeOrders, d.id); if (!c) return; const j = byId(D.jobs, c.jobId) || {}; const open = c.status !== 'approved'; const boss = canDo('jobs.edit'); const s = c.signature;
  const b = (act, label, cls = 'alt') => `<button type="button" class="btn ${cls}" data-act="${act}" data-id="${c.id}">${label}</button>`;
  modal(`Change order ${c.number}`, `<div class="co-view"><div class="co-vh">${coBadge(c)}<span class="muted">Job #${esc(j.number || '')}${j.title ? ` · ${esc(j.title)}` : ''}</span></div>
${c.title ? `<h3 class="co-vt">${esc(c.title)}</h3>` : ''}${c.reason ? `<p class="vtext">${esc(c.reason)}</p>` : ''}
<table class="vitems"><thead><tr><th>Line Item</th><th class="r">Qty</th><th class="r">Unit Price</th><th class="r">Total</th></tr></thead><tbody>${c.items.map((i) => `<tr><td>${esc(i.desc)}</td><td class="r">${esc(i.qty)}</td><td class="r">${coMoney(i.price)}</td><td class="r">${coMoney(i.qty * i.price)}</td></tr>`).join('')}</tbody></table>
<div class="vtotals">${vt('Subtotal', coMoney(c.subtotal))}${vt(`Tax (${c.taxRate}%)`, coMoney(c.tax))}${vt('<strong>Total</strong>', `<strong>${coMoney(c.total)}</strong>`)}</div>
${s ? `<div class="sig-show"><img class="sig-img" src="${esc(s.file)}" alt="Signature of ${esc(s.name)}"></div>` : ''}<p class="muted sm">${esc(coSigned(c))}${s && s.collectedBy ? ` · collected by ${esc(s.collectedBy)}` : ''}</p>${c.signedCopy ? `<p class="sm"><a href="${esc(c.signedCopy)}" target="_blank" rel="noopener">${c.signature ? 'Signed' : 'Approved'} copy (PDF)</a> · also in the job’s notes</p>` : ''}
${open ? `<div class="co-acts">${b('coSign', 'Get signature now', '')}${b('coSend', c.status === 'sent' ? 'Email again' : 'Email to client')}${b('coLink', 'Copy client link')}${b('coEdit', 'Edit')}</div>
${boss ? `<div class="co-acts co-more"><span class="muted sm">Client answered another way?</span>${b('coApprove', 'Mark approved', 'alt sm')}${c.status !== 'declined' ? b('coDecline', 'Mark declined', 'alt sm') : ''}${b('coDel', 'Delete', 'danger sm')}</div>` : `<div class="co-acts co-more">${b('coDel', 'Delete', 'danger sm')}</div>`}`
    : '<p class="muted sm">Approved change orders are locked and billed with the job. To undo one, add another change order with a negative price.</p>'}</div>`, true);
};
const coGo = async (msg, call) => { try { await call(); closeModal(); toast(msg); refresh(); } catch (x) { toast(x.message, true); } };
A.coSign = (d) => {
  const c = byId(D.changeOrders, d.id); const cl = byId(D.clients, c.clientId) || {}; closeModal();
  if (phoneMq.matches) return mSignPad({ icon: PI.job, label: `Change order ${c.number}`, amount: coMoney(c.total), name: cl.name || '', save: (dataUrl, name) => api('POST', `/api/change-orders/${c.id}/signature`, { name, dataUrl }) });
  sigModal({ title: 'Client approves the change', head: `<strong>Change order ${esc(c.number)}${c.title ? ` · ${esc(c.title)}` : ''}</strong><div class="muted">${esc(cl.name || '')} · ${coMoney(c.total)}. Signing approves this change and its price.</div>`, name: cl.name || '', save: (b) => api('POST', `/api/change-orders/${c.id}/signature`, { name: b.name, dataUrl: b.dataUrl }) });
};
A.coSend = (d) => { const c = byId(D.changeOrders, d.id); const cl = byId(D.clients, c.clientId) || {}; if (!cl.email) return toast('This client has no email address. Add one on their profile, or get the signature now.', true); coGo(`Emailed to ${cl.email}`, () => api('POST', `/api/change-orders/${c.id}/send`, {})); };
A.coLink = async (d) => { const c = byId(D.changeOrders, d.id); const url = `${location.origin}/p/co/${c.token}`; try { await navigator.clipboard.writeText(url); toast('Link copied. The client can open it to sign.'); } catch (e) { prompt('Copy this link for the client:', url); } };
A.coApprove = (d) => { if (confirm('Mark this change order approved without a signature? Do this only if the client agreed in writing or on a call. It’s billed with the job.')) coGo('Change order approved', () => api('POST', `/api/change-orders/${d.id}/approve`, {})); };
A.coDecline = (d) => coGo('Change order marked declined', () => api('POST', `/api/change-orders/${d.id}/decline`, {}));
A.coDel = (d) => { if (confirm('Delete this change order?')) coGo('Change order deleted', () => api('DELETE', `/api/change-orders/${d.id}`)); };
PAGES['/jobs/new'] = { title: 'New job', render: (main) => { const draft = typeof jobDraft !== 'undefined' && jobDraft; if (draft) jobDraft = null;
  const sv = qp('visit') && (D.tasks || []).find((t) => t.id === qp('visit') && t.survey); // Site visit → Create job
  if (sv && !draft) { const from = { ...svJobPreset(sv), clientId: sv.clientId }; return phoneMq.matches ? mobileNew('job', main, { clientId: sv.clientId, jobExtra: from }) : jobPage(main, from, { clientId: sv.clientId }); } if (!draft && phoneMq.matches) return mobileNew('job', main, { clientId: qp('client'), date: qp('date') }); jobPage(main, draft || null, { clientId: qp('client'), date: qp('date') }); } }; // a draft: Schedules → More Options
PAGES['/jobs/edit'] = {
  title: 'Job',
  render(main) {
    const j = byId(D.jobs, qp('id'));
    if (!j) { main.innerHTML = '<div class="card"><h1>Job not found</h1><p><a href="/jobs" data-link>Back to Jobs</a></p></div>'; return; }
    if (phoneMq.matches && qp('full') !== '1') { main.innerHTML = mobileJobPage(j); placeProfit(main, 'job', j.id); return; } // phones: tap-to-edit (⋯ → Edit everything at once opens this form)
    if (jobLocked(j) && qp('full') === '1') { toast('This job is completed. Reopen it to make changes.'); history.replaceState(null, '', '/jobs/edit?id=' + j.id); }
    else if (qp('full') === '1') return jobPage(main, j);
    if (phoneMq.matches) { main.innerHTML = mobileJobPage(j); placeProfit(main, 'job', j.id); return; }
    main.innerHTML = jobViewPage(j); placeProfit(main, 'job', j.id);
  },
};
A.newJob = () => { closeModal(); navigate('/jobs/new'); };
A.newJobFor = (d) => { closeModal(); navigate('/jobs/new?client=' + d.id); };
A.newJobOn = (d) => !canDo('jobs.edit') || navigate('/jobs/new?date=' + d.date);
A.editJob = (d) => { closeModal(); navigate('/jobs/edit?id=' + d.id); };
A.delJob = async (d) => { if (!confirm('Delete this job?')) return; await api('DELETE', '/api/jobs/' + d.id); closeModal(); toast('Job deleted'); curPath() === '/jobs/edit' ? navigate('/jobs') : refresh(); };
A.reopenJob = async (d) => { await api('PUT', '/api/jobs/' + d.id, { status: 'scheduled' }); toast('Job reopened'); refresh(); };
A.jobInvoice = async (d) => { const J = byId(D.jobs, d.id); if (J && (J.stagePlan || []).length && psPick(J)) return; const inv = await api('POST', `/api/jobs/${d.id}/create-invoice`, {}); closeModal(); toast(inv.status === 'paid' ? 'Invoice created, paid in full by the deposit' : /^Remaining balance/.test((inv.items || [])[0]?.desc || '') ? 'Draft invoice created for the rest of the job' : 'Draft invoice created'); navigate('/invoices/view?id=' + inv.id); };
// Email reminder: a box to edit the email (To, Subject, Message) on the left and the email as the client will see it on the right,
// redrawn as you type (server.js remind-draft / remind-preview). A client who agreed to texts (with texting on the plan) gets the text straight away, as before.
function remindDialog(j) {
  const c = byId(D.clients, j.clientId) || {}; let typed = false; let seq = 0; let timer = null;
  const mb = modal(`Email reminder to ${c.name || 'the client'}`, `<form class="em-form rm-form" data-sticky novalidate><div class="rm-grid"><div class="em-main">
<label class="fl"><span>To</span><input name="to" value="${esc(c.email || '')}" placeholder="Email address (separate several with commas)" autocomplete="off"></label>
<label class="fl"><span>Subject</span><input name="subject" maxlength="200" placeholder="Loading…"></label>
<label class="fl"><span>Message</span><textarea name="message" rows="12" placeholder="Loading…"></textarea></label>
<p class="muted em-note rm-note">Starts from your Appointment reminder template (Settings → Message Templates). Changes here are for this email only.</p></div>
<div class="rm-side"><h3>Preview</h3><div class="rm-subj muted"></div><iframe class="rm-frame" title="Email preview" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe></div></div>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Send Email</button></div></form>`, true);
  const f = $('form', mb); const frame = $('.rm-frame', mb);
  const draw = async () => {
    const n = ++seq;
    try { const r = await api('POST', `/api/jobs/${j.id}/remind-preview`, { subject: f.subject.value, message: f.message.value }); if (n !== seq) return;
      $('.rm-subj', mb).textContent = r.subject ? `Subject: ${r.subject}` : ''; frame.srcdoc = r.html; } catch (x) { /* keep the last preview */ }
  };
  const later = () => { typed = true; clearTimeout(timer); timer = setTimeout(draw, 350); };
  f.subject.addEventListener('input', later); f.message.addEventListener('input', later);
  api('GET', `/api/jobs/${j.id}/remind-draft`).then((r) => {
    if (!typed) { f.subject.value = r.subject; f.message.value = r.message; } f.subject.placeholder = ''; f.message.placeholder = ''; if (!f.to.value) f.to.value = r.to || '';
    const L = r.lang && r.lang !== 'en' && ((company.account && company.account.languages) || []).find((l) => l.code === r.lang); // the client's language
    if (L) $('.rm-note', mb).insertAdjacentHTML('beforeend', ` <strong>Sends in ${esc(L.native)}:</strong> this client’s language is ${esc(L.name)}.`);
    draw();
  }).catch((x) => toast(x.message, true));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = e.submitter || $('.foot .btn:not(.alt)', mb);
    if (!f.message.value.trim()) return toast('Write a message first', true);
    let r; try { btn.disabled = true; r = await api('POST', `/api/jobs/${j.id}/remind`, { email: { to: f.to.value, subject: f.subject.value, message: f.message.value } }); }
    catch (x) { btn.disabled = false; return toast(x.message, true); }
    closeModal(); const bad = r.results.find((x) => x.status === 'failed');
    toast(bad ? bad.detail || 'Reminder failed' : r.results.some((x) => x.status === 'simulated') ? 'Reminder logged (no message provider connected)' : `Reminder emailed to ${r.results.map((x) => x.to).filter(Boolean).join(', ') || c.name || 'the client'}`, !!bad);
  });
}
A.jobRemind = async (d) => {
  const j = byId(D.jobs, d.id); const c = j && byId(D.clients, j.clientId);
  if (j && !canText(c)) return remindDialog(j); // Email reminder: the preview box
  // Text reminder: the text page with the reminder's wording, to change before it goes
  const p = await api('POST', `/api/jobs/${d.id}/remind`, { preview: true }).catch((x) => { toast(x.message, true); return null; }); if (!p) return;
  textPage({ title: 'Text reminder', c, start: p.text, send: async (text, phones) => (await api('POST', `/api/jobs/${d.id}/remind`, { channels: ['sms'], text, phones })).results });
};
// Job status as shown on the Jobs page, derived from the stored status (scheduled/completed/cancelled), the date and invoices
const J_STATUS = { late: 'Late', today: 'Today', upcoming: 'Upcoming', unscheduled: 'Unscheduled', invoice: 'Requires invoicing', archived: 'Archived', cancelled: 'Cancelled' };
const J_CLASS = { late: 'q-declined', today: 'q-converted', upcoming: 'q-approved', unscheduled: 'q-draft', invoice: 'q-sent', archived: 'q-draft', cancelled: 'q-draft' };
const jobInvoices = (j) => D.invoices.filter((i) => i.jobId === j.id || (i.jobIds || []).includes(j.id)); // a batch invoice can cover several jobs
// Create invoice shows until the job is invoiced in full (the server sends unbilled, what's left, on a job with invoices); a job paid in full
// gets no reminder to the client
const canInvoiceJob = (j) => !!j && ((!jobInvoices(j).length && !(j.stagePlan || []).length) || (j.unbilled ?? 1) > 0.004);
const jobPaidInFull = (j) => !!(j && j.paidInFull);
// a completed job is read-only (the server refuses changes too): Reopen it to edit. Create invoice, signatures, checklists and notes still work
const jobLocked = (j) => !!j && j.status === 'completed';
const LOCK_NOTE = (cls) => `<p class="${cls} job-lock need-jobs-edit">This job is completed, so it can’t be edited. Reopen it to make changes.</p>`;
function jobStatus(j) {
  const today = ymd(new Date());
  if (j.status === 'cancelled') return 'cancelled';
  if (j.archived) return 'archived'; // archived from the Jobs list (ticked rows → Archive)
  if (j.status === 'completed' && (j.stagePlan || []).length && canInvoiceJob(j)) return 'invoice'; // a payment schedule: until every stage is invoiced
  if (j.status === 'completed') return jobInvoices(j).length || j.membershipId ? 'archived' : 'invoice'; // a service plan's visits are billed by the plan
  if (!j.date) return 'unscheduled'; // Schedule later
  return jobEndDay(j) < today ? 'late' : j.date <= today ? 'today' : 'upcoming'; // a multi-day job is Today from its first day to its last
}
// value of a job: its invoices, or the quote it came from when not invoiced yet
const jobTotal = (j) => { const inv = jobInvoices(j); if (inv.length) return inv.reduce((s, i) => s + (i.total || 0), (j.stagePlan || []).length ? j.unbilled || 0 : 0); const add = coAdded(j); if (j.items && j.items.length) return (j.total || 0) + add; const q = byId(D.quotes, j.quoteId); return q ? (q.total || 0) + add : add || null; }; // approved change orders count
// The Jobs page opens on All. Needs action: late visits and completed jobs that need an invoice. Same layout as Invoices and Quotes.
let jobView = { status: 'all', staff: '', q: '', sort: 'urgent', dir: 1 }; const jobSel = new Set();
const jobNeedsAction = (j) => ['late', 'invoice', 'unscheduled'].includes(jobStatus(j));
const jobInTab = (j, s) => s === 'all' || (s === 'action' ? jobNeedsAction(j) : jobStatus(j) === s);
// most urgent first: late (oldest first), requires invoicing, today, upcoming (soonest first), then archived and cancelled (newest first)
const jobUrgency = (a, b) => {
  const rank = { late: 0, invoice: 1, unscheduled: 2, today: 3, upcoming: 4, archived: 5, cancelled: 6 }; const ra = rank[jobStatus(a)] ?? 7; const rb = rank[jobStatus(b)] ?? 7;
  const when = (j) => (j.date || '') + (j.startTime || '');
  return ra - rb || (ra >= 5 ? when(b).localeCompare(when(a)) : when(a).localeCompare(when(b)));
};
// Site visits on the Jobs page (Jobs | Site visits switch): the same list as jobs, without money. A site visit is a calendar task with a
// survey (booked by the client after approving an estimate, or added on the calendar). Like a job it's marked complete: a past visit that
// isn't is Late; a completed one waits on its final quote ("Quote to send") until that's sent; then, or with no quote, it's Done.
const SV_STATUS = { assign: 'Assign team', late: 'Late', quote: 'Quote to send', today: 'Today', upcoming: 'Upcoming', done: 'Done' };
const SV_CLASS = { assign: 'q-estimate', late: 'q-declined', quote: 'q-sent', today: 'q-converted', upcoming: 'q-approved', done: 'q-draft' };
const svList = () => (D.tasks || []).filter((t) => t.survey);
const svQuote = (t) => (t && t.survey && t.survey.quoteId && byId(D.quotes, t.survey.quoteId)) || null;
const svPast = (t) => `${t.date} ${t.startTime || '00:00'}` < `${ymd(new Date())} ${new Date().toTimeString().slice(0, 5)}`;
const svQuoteUnsent = (q) => !!q && (q.status === 'draft' || qSvyStage(q)); // the final quote isn't out yet (a draft, or still the approved estimate)
function svStatus(t) {
  if (t.done) return svQuoteUnsent(svQuote(t)) ? 'quote' : 'done';
  if (!(t.staffIds || []).length) return 'assign'; // booked by the client: nobody on it until an owner, admin or manager assigns someone
  return t.date < ymd(new Date()) || (t.date === ymd(new Date()) && svPast(t) && t.endTime && `${t.date} ${t.endTime}` < `${ymd(new Date())} ${new Date().toTimeString().slice(0, 5)}`) ? 'late' : t.date === ymd(new Date()) ? 'today' : 'upcoming';
}
const svNeedsAction = (t) => ['assign', 'late', 'quote'].includes(svStatus(t));
let svView = { status: 'action', staff: '', q: '', sort: 'urgent', dir: 1 };
const svInTab = (t, s) => s === 'all' || (s === 'action' ? svNeedsAction(t) : svStatus(t) === s);
const svUrgency = (a, b) => { const rank = { assign: 0, late: 1, quote: 2, today: 3, upcoming: 4, done: 5 }; const ra = rank[svStatus(a)]; const rb = rank[svStatus(b)]; const w = (t) => t.date + (t.startTime || '');
  return ra - rb || (ra === 5 ? w(b).localeCompare(w(a)) : w(a).localeCompare(w(b))); };
const svWho = (t) => (t.staffIds || []).map((id) => byId(D.staff, id)).filter(Boolean);
const svClient = (t) => byId(D.clients, t.clientId) || {};
const svName = (t) => svClient(t).name || svClient(t).company || t.address || '—';
// the Jobs | Site visits switch under the page title (shown once there's a site visit, or to those who can add one); Site visits counts the open ones
const jvSwitch = (on) => (canSurvey() || svList().length ? `<div class="jv-switch" role="tablist" aria-label="Show">${[['jobs', 'Jobs', 0], ['visits', 'Site visits', svList().filter((t) => svStatus(t) !== 'done').length]].map(([k, l, n]) => `<button type="button" role="tab" aria-selected="${on === k}" class="${on === k ? 'on' : ''}" data-act="jobKind" data-k="${k}">${l}${n ? `<span class="lt-n">${n}</span>` : ''}</button>`).join('')}</div>` : '');
A.jobKind = (d) => { jobView = { ...jobView, kind: d.k }; jobSel.clear(); if (curPath() === '/jobs') refresh(); else navigate('/jobs'); };
A.svTab = (d) => { svView = { ...svView, status: d.s, picked: true, sort: 'urgent', dir: 1 }; refresh(); };
A.svSort = (d) => { svView.dir = svView.sort === d.k ? -svView.dir : (['client', 'status'].includes(d.k) ? 1 : -1); svView.sort = d.k; refresh(); };
// Edit the scheduled visit (the pencil on its page, or Reschedule): the day, times, who goes and the instructions. Owners, admins and managers
// only, like the rest of the calendar. On computers the Scheduled Visit box turns into the form right on the page, as on the job page; phones get
// a sheet. A new day or time emails the client (the server does that).
let svEditId = null; // the site visit whose Scheduled Visit box is open for editing
A.svOpen = (d) => {
  const t = byId(D.tasks, d.id); if (!t) return; if (!canCal()) return toast('Only owners, admins and managers can change site visits', true);
  if (phoneMq.matches) return svEditModal(t);
  svEditId = t.id; if (curPath() === '/jobs/site-visit' && qp('id') === t.id) refresh(); else navigate('/jobs/site-visit?id=' + t.id);
};
A.svEditCancel = () => { svEditId = null; refresh(); };
// who can be assigned: the whole active team, like a job (who clients can book is separate: App Settings → Site visits), plus anyone already on it
const svPeople = (t) => { const base = D.staff.filter(staffActive);
  return [...base, ...(t.staffIds || []).map((id) => byId(D.staff, id)).filter((s) => s && !base.includes(s))]; };
const svTeamPick = (t) => `<div class="muted qlabel">Assigned team</div><div class="team-pick">${svPeople(t).map((s) => `<label><input type="checkbox" name="staff" value="${s.id}" ${(t.staffIds || []).includes(s.id) ? 'checked' : ''}>${avatarHtml(s, 24)}${esc(s.name)}</label>`).join('') || '<span class="muted">Add team members on Manage Team first</span>'}</div>`;
const svMovedNote = (t) => (svClient(t).email ? 'If you change the day or time, the client gets an email with the new time.' : 'This client has no email address, so they won’t be told about a new time.');
// the Scheduled Visit box in edit mode, laid out like the job page's
const svVisitForm = (t) => `<form class="qcard sv-vf" id="svVf" data-id="${t.id}"><h2>Scheduled visit</h2><div class="row3"><label>Date<input type="date" name="date" required value="${esc(t.date)}"></label>
<label>Start<input type="time" name="startTime" required value="${esc(t.startTime || '09:00')}"></label><label>End<input type="time" name="endTime" required value="${esc(t.endTime || '10:00')}"></label></div>
${svTeamPick(t)}
<label>Instructions<textarea name="description" rows="3" maxlength="2000" placeholder="What the team needs to know for this visit">${esc(t.description || '')}</textarea></label>
<p class="muted" style="font-size:13px;margin:6px 0 0">${svMovedNote(t)}</p>
<div class="foot sec-foot"><button type="button" class="btn alt" data-act="svEditCancel">Cancel</button><button class="btn">Save</button></div></form>`;
async function svSaveVisit(t, b, btn) {
  if (!b.staffIds.length) return toast('Pick who goes', true);
  if (b.endTime <= b.startTime) return toast('The end time must be after the start time', true);
  btn.disabled = true;
  try { await api('PUT', '/api/tasks/' + t.id, b); svEditId = null; closeModal(); toast(b.date !== t.date || b.startTime !== t.startTime ? 'Site visit moved' + (svClient(t).email ? ': the client was emailed the new time' : '') : 'Site visit saved'); refresh(); }
  catch (x) { btn.disabled = false; toast(x.message, true); }
}
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'svVf') return; e.preventDefault(); const fm = e.target; const t = byId(D.tasks, fm.dataset.id); if (!t) return;
  svSaveVisit(t, { date: fm.date.value, startTime: fm.startTime.value, endTime: fm.endTime.value, staffIds: $$('[name=staff]:checked', fm).map((x) => x.value), description: fm.description.value.trim() }, $('.foot .btn:not(.alt)', fm));
});
// phones: the same fields in a sheet
function svEditModal(t) {
  const m = modal('Scheduled visit', `<form id="svEd"><div class="row"><label>Date<input type="date" name="date" required value="${esc(t.date)}"></label></div>
<div class="row"><label>Start<input type="time" name="startTime" required value="${esc(t.startTime || '09:00')}"></label><label>End<input type="time" name="endTime" required value="${esc(t.endTime || '10:00')}"></label></div>
${svTeamPick(t)}
<label>Instructions<textarea name="description" rows="3" maxlength="2000" placeholder="For whoever goes: gate code, what to look at…">${esc(t.description || '')}</textarea></label>
<p class="muted" style="font-size:13px;margin:4px 0 0">${svMovedNote(t)}</p>
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
  const fm = $('#svEd', m);
  fm.addEventListener('submit', (e) => { e.preventDefault(); svSaveVisit(t, { date: fm.date.value, startTime: fm.startTime.value, endTime: fm.endTime.value, staffIds: $$('[name=staff]:checked', fm).map((x) => x.value), description: fm.description.value.trim() }, $('.foot .btn:not(.alt)', fm)); });
}
A.svQuoteOpen = (d) => navigate('/quotes/view?id=' + d.id);
// phones: a site visit with no quote can go straight to a new invoice for its client
// Create job: straight from the site visit, no quote in between. The new job starts with the visit's client, address and property, who went, and
// the visit notes in its internal notes; once saved, the visit and the job are linked and the visit shows the job (POST /api/jobs siteVisitId)
const svNotesText = (t) => (t.visitNotes || []).map((n) => `${fmtDate(n.at.slice(0, 10))}, ${n.by || ''}: ${n.text}`).join('\n\n');
const svJob = (t) => (t && t.survey && t.survey.jobId && byId(D.jobs, t.survey.jobId)) || null;
const svJobPreset = (t) => { const notes = svNotesText(t); return { address: t.address || svClient(t).address || '', propertyId: t.propertyId || '', staffIds: [...(t.staffIds || [])], siteVisitId: t.id, ...(notes ? { internalNotes: 'From the site visit:\n\n' + notes } : {}) }; };
A.svJob = (d) => { const t = byId(D.tasks, d.id); if (!t) return; const j = svJob(t); if (j) return navigate('/jobs/edit?id=' + j.id); navigate(`/jobs/new?client=${encodeURIComponent(t.clientId || '')}&visit=${encodeURIComponent(t.id)}`); };
A.svInvoice = (d) => { const t = byId(D.tasks, d.id); navigate('/invoices/new' + (t && t.clientId ? '?client=' + encodeURIComponent(t.clientId) + '&visit=' + encodeURIComponent(t.id) : '')); };
A.svPage = (d) => navigate('/jobs/site-visit?id=' + d.id);
// New Site Visit: the calendar's quick pop-up, on its Site visit tab
A.newSiteVisit = (d, el) => { const r = el.getBoundingClientRect(); scQuick({ date: ymd(new Date()), startTime: '09:00', endTime: '10:00' }, phoneMq.matches ? 8 : r.left - 340, phoneMq.matches ? 60 : r.bottom + 40); const b = $('.qc-tabs [data-k=survey]'); if (b) b.click(); }; // phones: the pop-up near the top, full width
// who can complete or reopen a visit: whoever can edit jobs, or the person it's with (the server checks too). Quotes only with the Quotes permission.
// completing or reopening a site visit: owners, admins and managers only (the crew clocks in and out, but doesn't close the visit)
const svCanDo = () => ['owner', 'admin', 'manager'].includes(role());
// phones: one big full-width Clock In / Clock Out across the site visit page, like the phone job page
const bigSvClock = (t) => {
  if (onThisVisit(t)) return `<div class="md-clock"><button type="button" class="btn md-clock-btn out" data-act="clockOut"><span>Clock Out</span><small>On the clock ${clockSince(D.clock.open.start)} · since ${fmtTime(new Date(D.clock.open.start).toTimeString().slice(0, 5))}</small></button></div>`;
  return canClockVisit(t) ? `<div class="md-clock"><button type="button" class="btn md-clock-btn" data-act="clockIn" data-visit="${t.id}"><span>Clock In</span>${D.clock && D.clock.open ? '<small>Ends your time on your other job</small>' : ''}</button></div>` : '';
};
const svQuotes = () => canDo('quotes');
const onThisVisit = (t) => !!(D.clock && D.clock.open && D.clock.open.visitId === t.id);
const canClockVisit = (t) => planHas('timesheets') && D.clock && D.clock.canClock && !t.done && t.date === ymd(new Date()) && ((me && me.staffId && (t.staffIds || []).includes(me.staffId)) || canDo('jobs.edit'));
const svClockBtn = (t, cls = 'btn alt') => (onThisVisit(t) ? `<button type="button" class="${cls} clock-on" data-act="clockOut">Clock Out</button>` : canClockVisit(t) ? `<button type="button" class="${cls}" data-act="clockIn" data-visit="${t.id}">Clock In</button>` : '');
const svClockBadge = (t) => (onThisVisit(t) ? `<span class="vsign clock-badge">⏱ On the clock · ${clockSince(D.clock.open.start)}</span>` : '');
// completing it also clocks out everyone still on the clock for it (the server does that and says how many)
A.svComplete = async (d) => { const r = await api('POST', `/api/site-visits/${d.id}/complete`, {}); const n = r.clockedOut || 0; const out = n ? ` ${n === 1 ? (onThisVisit(byId(D.tasks, d.id)) ? 'You were' : '1 person was') : `${n} people were`} clocked out.` : '';
  toast((!svQuotes() ? 'Site visit completed. Add your notes from the visit.' : svQuote(byId(D.tasks, d.id)) ? 'Site visit completed. Add your notes, then update the final quote.' : 'Site visit completed. Add your notes, then create the final quote.') + out); refresh(); };
// Cancel Visit (owners, admins and managers): a sheet to confirm, with Email the client for a visit that hasn't happened yet; the visit comes off
// the calendar and the page goes back to the list (or to the quote it was for)
A.svCancel = (d) => {
  const t = byId(D.tasks, d.id); if (!t) return; const c = svClient(t); const q = svQuote(t); const mail = !t.done && !!c.email;
  const m = modal(t.done ? 'Delete site visit' : 'Cancel site visit', `<form id="svCx"><p style="margin-top:0">${t.done ? 'This visit is marked complete. Deleting it removes it and its visit notes.' : `The visit on <strong>${esc(fmtDate(t.date))}, ${esc(fmtTime(t.startTime))}</strong> comes off the calendar.`}${q && qSvyStage(q) ? ` Quote ${esc(q.number)} stays as it is: the client can book another time from the estimate.` : ''}</p>
${mail ? `<div class="chk"><label><input type="checkbox" name="email" checked> Email ${esc(c.name || 'the client')} that it’s cancelled</label></div>` : !t.done ? '<p class="muted" style="font-size:13px">This client has no email address, so they won’t be told.</p>' : ''}
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Keep it</button><button class="btn danger">${t.done ? 'Delete' : 'Cancel Visit'}</button></div></form>`);
  const fm = $('#svCx', m);
  fm.addEventListener('submit', async (e) => { e.preventDefault(); const btn = $('.foot .btn:not(.alt)', fm); btn.disabled = true;
    try { const r = await api('POST', `/api/site-visits/${t.id}/cancel`, { email: !!(fm.email && fm.email.checked) }); closeModal(); svEditId = null;
      const n = r.clockedOut || 0; toast((t.done ? 'Site visit deleted' : 'Site visit cancelled') + (r.emailed ? ': the client was emailed' : '') + (n ? `. ${n === 1 ? '1 person was' : n + ' people were'} clocked out.` : ''));
      if (d.stay) refresh(); else { jobView = { ...jobView, kind: 'visits' }; navigate('/jobs'); } } // swiped from a list: stay on it
    catch (x) { btn.disabled = false; toast(x.message, true); } });
};
A.svReopen = async (d) => { await api('POST', `/api/site-visits/${d.id}/reopen`, {}); toast('Site visit reopened'); refresh(); };
// Create final quote: the visit's own quote opens to edit and send; with none, a new draft for the client (visit notes in its internal
// notes) is made and linked to the visit
A.svFinalQuote = async (d, el) => {
  const t = byId(D.tasks, d.id); if (!t) return; const q = svQuote(t);
  if (q) return navigate((svQuoteUnsent(q) ? '/quotes/edit?id=' : '/quotes/view?id=') + q.id);
  el.disabled = true; const c = svClient(t);
  try {
    const notes = (t.visitNotes || []).map((n) => `${fmtDate(n.at.slice(0, 10))}, ${n.by || ''}: ${n.text}`).join('\n\n');
    const nq = await api('POST', '/api/quotes', { clientId: t.clientId, address: t.address || c.address || '', items: [], disclaimer: company.quoteDisclaimer ?? DEFAULT_DISCLAIMER, estimate: false, ...(notes ? { internalNotes: 'From the site visit:\n\n' + notes } : {}) });
    await api('PUT', '/api/tasks/' + t.id, { survey: { ...t.survey, quoteId: nq.id } });
    toast('Final quote created: add the prices, then send it'); navigate('/quotes/edit?id=' + nq.id);
  } catch (x) { el.disabled = false; toast(x.message, true); }
};
// Visit notes: what was seen on site, added after (or during) the visit. Clients never see them.
A.svAddNote = async (d, el) => {
  const t = byId(D.tasks, d.id); const box = $('#svNote'); const text = (box.value || '').trim(); if (!t || !text) return toast('Write a note first', true);
  el.disabled = true;
  try { await api('POST', `/api/site-visits/${t.id}/notes`, { text }); toast('Note added'); refresh(); }
  catch (x) { el.disabled = false; toast(x.message, true); }
};
A.svDelNote = async (d) => {
  const t = byId(D.tasks, d.id); if (!t || !confirm('Delete this note?')) return;
  await api('DELETE', `/api/site-visits/${t.id}/notes/${d.n}`); toast('Note deleted'); refresh();
};
function renderSiteVisits(main) {
  svEditId = null; // back on the list: no visit stays open for editing
  const v = svView; const all = svList();
  if (!v.picked) v.status = all.some(svNeedsAction) ? 'action' : 'all';
  const ago = (n) => ymd(addDays(new Date(), -n)); const ahead = (n) => ymd(addDays(new Date(), n));
  const pastN = all.filter((t) => t.date >= ago(30) && svPast(t)).length; const prevN = all.filter((t) => t.date >= ago(60) && t.date < ago(30)).length;
  const nextN = all.filter((t) => !svPast(t) && t.date <= ahead(30)).length;
  const change = (now, prev) => (prev ? `<span class="chg ${now >= prev ? 'up' : 'down'}">${now >= prev ? '↑' : '↓'} ${Math.abs(Math.round(((now - prev) / prev) * 100))}%</span>` : '');
  const who = (t) => svWho(t).map((s) => s.name).join(', ');
  const list = all.filter((t) => { if (!svInTab(t, v.status)) return false; if (v.staff && !(t.staffIds || []).includes(v.staff)) return false;
    const q = svQuote(t) || {}; return !v.q || [svName(t), svClient(t).company, t.address, svClient(t).address, q.number, q.title, who(t)].join(' ').toLowerCase().includes(v.q.toLowerCase()); });
  const order = Object.keys(SV_STATUS);
  if (v.sort === 'urgent') list.sort(svUrgency);
  else { const key = { client: (t) => svName(t).toLowerCase(), schedule: (t) => t.date + (t.startTime || ''), status: (t) => order.indexOf(svStatus(t)) }[v.sort];
    list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * v.dir); }
  if (phoneMq.matches) return mobileList(main, { path: '/jobs', title: 'Site visits', plural: 'site visits', one: 'site visit', list, q: v.q, status: v.status, statuses: [['action', 'Needs action'], ...order.map((s) => [s, SV_STATUS[s]])], date: (t) => t.date + (t.startTime || ''),
    banner: jvSwitch('visits'), row: (t) => { const q = svQuote(t); return { name: svName(t), date: mDay(t.date) + ' ' + fmtTime(t.startTime), amount: '', title: q ? 'Quote ' + q.number : '', label: SV_STATUS[svStatus(t)], cls: SV_CLASS[svStatus(t)], href: '/jobs/site-visit?id=' + t.id }; }, swipe: (t) => ({ col: 'visits', id: t.id, done: !!t.done }),
    onStatus: (k) => { svView = { ...svView, status: k, picked: true }; }, onQ: (x) => { svView.q = x; }, ...(canCal() ? { newAct: 'newSiteVisit' } : {}) });
  const th = (k, label) => `<th><button class="th-btn" data-act="svSort" data-k="${k}">${label} <span class="sort ${v.sort === k ? 'on' : ''}">${v.sort === k ? (v.dir > 0 ? '▲' : '▼') : '⇅'}</span></button></th>`;
  const sub = (s) => (s ? `<div class="muted sm-l">${s}</div>` : ''); const dash = '<span class="muted">—</span>';
  // the buttons on a row (shown on hover): what you'd do next with that visit
  const acts = (t) => { const q = svQuote(t); const st = svStatus(t); const b = (act, label, alt, id) => `<button type="button" class="btn${alt ? ' alt' : ''}" data-act="${act}" data-id="${id}">${label}</button>`;
    if (st === 'assign') return canCal() ? b('svOpen', 'Assign team', false, t.id) : '';
    if (st === 'late') return (canCal() ? b('svOpen', 'Reschedule', true, t.id) : '') + (svCanDo(t) ? b('svComplete', 'Complete', false, t.id) : '');
    if (st === 'today') return svCanDo(t) ? b('svComplete', 'Complete', false, t.id) : '';
    if (!svQuotes()) return '';
    if (st === 'upcoming') return canCal() ? b('svOpen', 'Reschedule', true, t.id) : '';
    if (st === 'quote') return b('svFinalQuote', 'Update final quote', false, t.id);
    return q ? b('svQuoteOpen', 'Open quote', true, q.id) : b('svFinalQuote', 'Create final quote', true, t.id); };
  const row = (t) => { const st = svStatus(t); const q = svQuote(t); const n = st === 'late' ? daysSince(t.date) : 0;
    return `<tr class="crow" data-id="${t.id}"><td><strong>${esc(svName(t))}</strong>${sub(esc(t.address || svClient(t).address || ''))}</td>`
      + `<td style="white-space:nowrap">${esc(fmtDate(t.date))}<div class="muted">${esc(fmtTime(t.startTime))} – ${esc(fmtTime(t.endTime))}</div>${sub(esc(who(t)))}</td>`
      + (svQuotes() ? `<td>${q ? `${esc(q.number)}${sub(esc(q.title || ''))}` : dash}</td>` : '') + `<td><span class="cstatus ${SV_CLASS[st]}">${st === 'late' && n ? (n === 1 ? '1 day late' : `${n} days late`) : SV_STATUS[st]}</span></td><td class="racts"><div>${acts(t)}</div></td></tr>`; };
  const todayN = all.filter((t) => svStatus(t) === 'today').length;
  const tabs = [['action', 'Needs action', all.filter(svNeedsAction)], ...order.map((s) => [s, SV_STATUS[s], s === 'done' ? null : all.filter((t) => svStatus(t) === s)]), ['all', 'All', null]];
  const grp = (dot, title, note) => `<tr class="lgrp"><td colspan="${svQuotes() ? 5 : 4}"><div><i class="dot ${dot}"></i><strong>${title}</strong><span class="muted">${note}</span></div></td></tr>`;
  let body;
  if (v.status === 'action' && v.sort === 'urgent') { const late = list.filter((t) => svStatus(t) === 'late'); const qs = list.filter((t) => svStatus(t) === 'quote'); const asg = list.filter((t) => svStatus(t) === 'assign');
    body = (asg.length ? grp('q-estimate', 'Assign a team member', 'Booked by the client: choose who goes') + asg.map(row).join('') : '') + (late.length ? grp('q-declined', 'Late', 'In the past, not marked complete') + late.map(row).join('') : '') + (qs.length ? grp('q-sent', 'Quote to send', 'The visit is done: update the final quote and send it') + qs.map(row).join('') : '');
  } else body = list.map(row).join('');
  main.innerHTML = `<div class="head"><h1>Site visits</h1><div class="actions">${canSurvey() ? '<button class="btn" data-act="newSiteVisit">New Site Visit</button>' : ''}</div></div>${jvSwitch('visits')}
<div class="lstrip ls-all"><span class="ls-l">Site visits</span><span>Past 30 days <strong>${pastN}</strong> ${change(pastN, prevN)}</span><span>Next 30 days <strong>${nextN} scheduled</strong></span></div>
<div class="ltabs" role="tablist" aria-label="Site visit status">${tabs.map(([s, label, l]) => `<button type="button" role="tab" aria-selected="${v.status === s}" class="ltab${v.status === s ? ' on' : ''}" data-act="svTab" data-s="${s}"><span class="lt-t">${SV_CLASS[s] ? `<i class="dot ${SV_CLASS[s]}"></i>` : ''}${label}${l ? `<span class="lt-n">${l.length}</span>` : ''}</span></button>`).join('')}</div>
<div class="cfilters"><label class="pill">Team member<select data-sv="staff"><option value="">All</option>${D.staff.map((s) => `<option value="${s.id}" ${v.staff === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
<input id="svq" class="csearch" type="search" placeholder="Search site visits…" value="${esc(v.q)}"></div>
<div class="card ctable"><div class="tablewrap"><table><tr>${th('client', 'Client')}${th('schedule', 'Visit')}${svQuotes() ? '<th>Quote</th>' : ''}${th('status', 'Status')}<th aria-label="Actions"></th></tr>
${body || `<tr><td colspan="${svQuotes() ? 5 : 4}" class="empty">${v.status === 'action' && !v.q && !v.staff && all.length ? 'Nothing needs action: no late visits, and every completed visit has its quote sent.' : all.length ? 'No site visits match these filters' : `No site visits yet.${canSurvey() ? ' Add one with New Site Visit, or turn on Estimate and Site visit on a quote so the client books one.' : ''}`}</td></tr>`}</table></div>
${v.status === 'action' && todayN ? `<div class="lmore"><span>${todayN} site visit${todayN === 1 ? ' is' : 's are'} on today’s schedule.</span><button type="button" class="link-btn" data-act="svTab" data-s="today">Today →</button></div>` : ''}</div>`;
  $$('[data-sv]').forEach((s) => s.addEventListener('change', (e) => { svView[e.target.dataset.sv] = e.target.value; refresh(); }));
  let tm; $('#svq').addEventListener('input', (e) => { clearTimeout(tm); tm = setTimeout(async () => { svView.q = e.target.value; await refresh(); const q = $('#svq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); });
  $$('.crow').forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('input, button, a')) navigate('/jobs/site-visit?id=' + r.dataset.id); }));
}
// a site visit on phones, laid out like the phone job page: back arrow, status, client, Call / Text / Email / Directions, big buttons,
// then the visit, who, instructions, visit notes and the final quote as full-width sections
function mobileSiteVisit(t, c, q, st, team, notes, qCard) {
  const addr = t.address || c.address || ''; const sec = (title, inner) => `<section class="md-block"><h2 class="md-sh">${title}</h2>${inner}</section>`;
  const visit = `<span class="md-sh">Scheduled visit${canCal() ? ARROW : ''}</span><span class="md-text">${esc(fmtDate(t.date))}, ${esc(fmtTime(t.startTime))} – ${esc(fmtTime(t.endTime))}</span>`;
  return `<div class="mdoc mjob msv"><a href="/jobs" data-link class="md-back" aria-label="Back to site visits">${CHEV('M15 18l-6-6 6-6')}</a>
<div class="md-st"><span class="cstatus ${SV_CLASS[st]}">${SV_STATUS[st]}</span>${svClockBadge(t)}</div>
<div class="md-head"><span class="md-h">Site visit for ${esc(c.name || c.company || 'no client')}</span>${q ? `<span class="md-sub">For quote ${esc(q.number)}${q.title ? ' · ' + esc(q.title) : ''}</span>` : ''}<span class="md-addr">${esc(addr)}</span></div>
${mContact(c, addr)}
${bigSvClock(t)}${!svCanDo(t) ? '' : `<div class="md-acts">${ t.done ? `<button type="button" class="btn alt" data-act="svReopen" data-id="${t.id}">Reopen</button>` : `<button type="button" class="btn" data-act="svComplete" data-id="${t.id}">Mark Complete</button>`}</div>`}
${canCal() ? `<button type="button" class="md-tap md-sec" data-act="svOpen" data-id="${t.id}">${visit}</button>` : `<div class="md-sec">${visit}</div>`}
${sec('Who', withClocked(team, 'visit', t.id).length ? `<span class="md-team">${withClocked(team, 'visit', t.id).map((s) => `<span>${avatarHtml(s, 28)}${esc(s.name)}${clockedFlag(s.id, 'visit', t.id)}</span>`).join('')}</span>` : `<span class="md-text muted">Nobody yet${canCal() ? ': tap Scheduled visit to assign who goes' : ''}</span>`)}
${sec('Instructions', t.description ? `<span class="md-text">${esc(t.description)}</span>` : '<span class="md-text muted">None</span>')}
${sec('Visit notes', `<p class="muted" style="margin:-4px 0 10px">What you saw on site. Clients never see these.</p><textarea id="svNote" rows="3" maxlength="5000" placeholder="Add a note from the visit"></textarea><div class="md-acts" style="padding:10px 0 0"><button type="button" class="btn" data-act="svAddNote" data-id="${t.id}">Add note</button></div>
${notes.length ? `<ul class="sv-notes">${notes.map((n) => `<li><div class="sv-n-h"><strong>${esc(n.by || 'Someone')}</strong><span class="muted">${esc(fmtDate(n.at.slice(0, 10)))} ${esc(fmtTime(new Date(n.at).toTimeString().slice(0, 5)))}</span>${canDo('jobs.edit') || (me && n.byId === me.id) ? `<button type="button" class="link-btn" data-act="svDelNote" data-id="${t.id}" data-n="${esc(n.id)}" aria-label="Delete note">Delete</button>` : ''}</div><p class="md-text">${esc(n.text)}</p></li>`).join('')}</ul>` : ''}`)}
${svQuotes() || canDo('jobs.edit') ? sec(q ? 'Final quote' : svJob(t) ? 'Job' : 'Next step', qCard) : ''}${canCal() ? `<div class="md-acts"><button type="button" class="btn alt" data-act="svCancel" data-id="${t.id}">${t.done ? 'Delete Site Visit' : 'Cancel Visit'}</button></div>` : ''}</div>`;
}
// A site visit's own page, laid out like a job's: the client, when and who, instructions, visit notes, and the final quote
PAGES['/jobs/site-visit'] = {
  title: 'Site visit',
  render(main) {
    const t = byId(D.tasks || [], qp('id'));
    if (!t || !t.survey) { main.innerHTML = '<div class="card"><h1>Site visit not found</h1><p>It may have been cancelled. <a href="/jobs" data-act="jobKind" data-k="visits">Back to Site visits</a></p></div>'; return; }
    jobView = { ...jobView, kind: 'visits' }; // ← Site visits goes back to the list
    const c = svClient(t); const q = svQuote(t); const st = svStatus(t); const team = svWho(t); const none = (x) => `<span class="muted">${x}</span>`;
    const notes = [...(t.visitNotes || [])].reverse();
    const sj = svJob(t); const canJob = canDo('jobs.edit');
    const jobBtn = (main) => (canJob ? `<button type="button" class="btn${main ? '' : ' alt'}" data-act="svJob" data-id="${t.id}">Create job</button>` : '');
    const qCard = !q && sj ? `<div class="svq"><a href="/jobs/edit?id=${sj.id}" data-link class="svq-n">Job ${esc(sj.number)}</a>${sj.title ? `<span class="svq-t">${esc(sj.title)}</span>` : ''}</div>
<div class="svq-st"><span class="cstatus ${J_CLASS[jobStatus(sj)]}">${J_STATUS[jobStatus(sj)]}</span><span class="muted">${esc(jobDates(sj))}</span></div><button type="button" class="btn alt svq-btn" data-act="svJob" data-id="${t.id}">Open job</button>`
      : !q && phoneMq.matches ? `<p class="muted" style="margin-top:0">No quote yet. ${t.done ? 'Create the quote from what you saw on site (your visit notes go into its internal notes), go straight to a job, or invoice the client.' : 'Once the visit is done, create the quote, job or invoice from here.'}</p><div class="sv-new">${svQuotes() ? `<button type="button" class="btn${t.done ? '' : ' alt'}" data-act="svFinalQuote" data-id="${t.id}">Create quote</button>` : ''}${jobBtn(false)}${planHas('invoices') && canDo('invoices') ? `<button type="button" class="btn alt" data-act="svInvoice" data-id="${t.id}">Create invoice</button>` : ''}</div>`
      : !q ? `<p class="muted" style="margin-top:0">No quote yet. ${t.done ? 'Create the final quote from what you saw on site, or skip the quote and create the job. Your visit notes go into its internal notes.' : 'Once the visit is done, create the final quote, or the job, from here.'}</p><div class="sv-new">${svQuotes() ? `<button type="button" class="btn${t.done ? '' : ' alt'}" data-act="svFinalQuote" data-id="${t.id}">Create final quote</button>` : ''}${jobBtn(false)}</div>`
      : `<div class="svq"><a href="/quotes/view?id=${q.id}" data-link class="svq-n">${esc(q.number)}</a>${q.title ? `<span class="svq-t">${esc(q.title)}</span>` : ''}</div>
<div class="svq-st"><span class="cstatus ${svQuoteUnsent(q) ? 'q-sent' : q.status === 'sent' ? 'q-approved' : 'q-converted'}">${svQuoteUnsent(q) ? 'Not sent yet' : q.status === 'sent' ? 'Sent, awaiting response' : esc(q.status[0].toUpperCase() + q.status.slice(1))}</span>${svQuoteUnsent(q) && qSvyStage(q) ? '<span class="muted">The client approved the estimate</span>' : ''}</div>
${svQuoteUnsent(q) ? `<p class="muted svq-tip">${t.done ? 'Update the prices from what you saw on site, then send it.' : 'After the visit, update it and send it.'}</p><button type="button" class="btn${t.done ? '' : ' alt'} svq-btn" data-act="svFinalQuote" data-id="${t.id}">Update final quote</button>` : `<button type="button" class="btn alt svq-btn" data-act="svQuoteOpen" data-id="${q.id}">Open quote</button>`}`;
    if (phoneMq.matches) { main.innerHTML = mobileSiteVisit(t, c, q, st, team, notes, qCard); return; } // phones: laid out like the phone job page
    main.innerHTML = `<div class="qview jview svview"><div class="qpage"><div class="qmain"><div class="qtop"><div class="qtop-l"><a href="/jobs" data-link class="back">← Site visits</a><span class="cstatus ${SV_CLASS[st]}">${SV_STATUS[st]}</span>${svClockBadge(t)}</div>
<div class="actions">${svClockBtn(t)}${canCal() ? `<button type="button" class="btn alt" data-act="svOpen" data-id="${t.id}">${t.done ? 'Edit' : 'Reschedule'}</button>` : ''}${canCal() ? `<button type="button" class="btn alt" data-act="svCancel" data-id="${t.id}">${t.done ? 'Delete' : 'Cancel Visit'}</button>` : ''}${!svCanDo(t) ? '' : t.done ? `<button type="button" class="btn alt" data-act="svReopen" data-id="${t.id}">↺ Reopen</button>` : `<button type="button" class="btn" data-act="svComplete" data-id="${t.id}">Mark Complete</button>`}</div></div>
<div class="vhead"><div class="vtitle-row"><h1 class="vtitle">Site visit</h1></div>
<div class="qhead"><div class="qclient"><div class="vclient"><span>${esc(c.name || c.company || 'No client')}</span>${c.id ? clientMenu(c) : ''}</div><div class="muted qlabel">Property address</div><div class="qaddr">${esc(t.address || c.address || '') || none('No address on file')}</div>${dirLink(t.address || c.address || '')}
${c.phone || c.email ? `<div class="vclient-c">${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(fmtUsPhone(c.phone))}</a>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}</div>` : ''}</div>
<dl class="qmeta"><dt>Booked</dt><dd>${t.survey.bookedAt ? fmtDate(t.survey.bookedAt.slice(0, 10)) : t.createdAt ? fmtDate(t.createdAt.slice(0, 10)) : '—'}</dd><dt>For quote</dt><dd>${q ? `<a href="/quotes/view?id=${q.id}" data-link>${esc(q.number)}</a>` : none('—')}</dd>${t.done && t.completedAt ? `<dt>Completed</dt><dd>${fmtDate(t.completedAt.slice(0, 10))}</dd>` : ''}</dl></div></div>
${svEditId === t.id && canCal() ? svVisitForm(t) : `<div class="qcard"><div class="qcard-h"><h2>Scheduled Visit</h2>${canCal() ? `<button type="button" class="icon-btn sec-edit" data-act="svOpen" data-id="${t.id}" title="Edit scheduled visit" aria-label="Edit scheduled visit">${PENCIL}</button>` : ''}</div><dl class="qmeta vvisit"><dt>When</dt><dd>${esc(fmtDate(t.date))}, ${esc(fmtTime(t.startTime))} – ${esc(fmtTime(t.endTime))}</dd>
<dt>Who</dt><dd>${withClocked(team, 'visit', t.id).length ? `<span class="vteam">${withClocked(team, 'visit', t.id).map((s) => `<span>${avatarHtml(s, 24)}${esc(s.name)}${clockedFlag(s.id, 'visit', t.id)}</span>`).join('')}</span>` : none(`Nobody yet${canCal() ? ': use the pencil to assign who goes' : ''}`)}</dd>
<dt>Instructions</dt><dd>${t.description ? `<p class="vtext">${esc(t.description)}</p>` : none('None')}</dd></dl></div>`}
<div class="qcard"><div class="qcard-h"><h2>Visit notes</h2></div><p class="muted" style="margin-top:0">What you saw on site: measurements, problems, what the quote needs. Clients never see these.</p>
<textarea id="svNote" rows="3" maxlength="5000" placeholder="${t.done ? 'Add a note from the visit' : 'Add a note (you can add more after the visit)'}"></textarea><div style="display:flex;justify-content:flex-end;margin-top:8px"><button type="button" class="btn" data-act="svAddNote" data-id="${t.id}">Add note</button></div>
${notes.length ? `<ul class="sv-notes">${notes.map((n) => `<li><div class="sv-n-h"><strong>${esc(n.by || 'Someone')}</strong><span class="muted">${esc(fmtDate(n.at.slice(0, 10)))} ${esc(fmtTime(new Date(n.at).toTimeString().slice(0, 5)))}</span>${canDo('jobs.edit') || (me && n.byId === me.id) ? `<button type="button" class="link-btn" data-act="svDelNote" data-id="${t.id}" data-n="${esc(n.id)}" aria-label="Delete note">Delete</button>` : ''}</div><p class="vtext">${esc(n.text)}</p></li>`).join('')}</ul>` : ''}</div></div>
<aside class="qside">${svQuotes() || canJob ? `<div class="qcard"><div class="qcard-h"><h2>${q ? 'Final quote' : sj ? 'Job' : 'Next step'}</h2></div>${qCard}</div>` : ''}</aside></div></div>`;
  },
};
PAGES['/jobs'] = {
  title: 'Jobs',
  async render(main) {
    if (jobView.kind === 'visits') { if (canSurvey() || svList().length) return renderSiteVisits(main); jobView.kind = 'jobs'; }
    const v = jobView; const today = ymd(new Date());
    if (!v.picked) v.status = 'all'; // opens on All; Needs action is one click away
    const ago = (n) => ymd(addDays(new Date(), -n)); const ahead = (n) => ymd(addDays(new Date(), n));
    const live = D.jobs.filter((j) => j.status !== 'cancelled');
    const recent = (from, to) => live.filter((j) => j.date >= from && j.date < to);
    const recNow = recent(ago(30), ahead(1)); const recPrev = recent(ago(60), ago(30));
    const upcoming = D.jobs.filter((j) => j.status === 'scheduled' && j.date >= today && j.date <= ahead(30));
    const sum = (l) => l.reduce((s, j) => s + (jobTotal(j) || 0), 0);
    const change = (now, prev) => (prev ? `<span class="chg ${now >= prev ? 'up' : 'down'}">${now >= prev ? '↑' : '↓'} ${Math.abs(Math.round(((now - prev) / prev) * 100))}%</span>` : '');
    const cname = (j) => { const c = byId(D.clients, j.clientId); return c ? c.name || c.company : '—'; };
    const list = D.jobs.filter((j) => {
      if (!jobInTab(j, v.status)) return false;
      if (v.staff && !(j.staffIds || []).includes(v.staff)) return false;
      const c = byId(D.clients, j.clientId) || {};
      return !v.q || [j.number, j.title, j.address, c.name, c.company].join(' ').toLowerCase().includes(v.q.toLowerCase());
    });
    const order = Object.keys(J_STATUS);
    if (v.sort === 'urgent') list.sort(jobUrgency);
    else {
      const key = { client: (j) => cname(j).toLowerCase(), number: (j) => Number(String(j.number).replace(/\D/g, '')) || 0, schedule: (j) => (j.date || '') + (j.startTime || ''), status: (j) => order.indexOf(jobStatus(j)), total: (j) => jobTotal(j) ?? -1 }[v.sort];
      list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * v.dir);
    }
    const th = (k, label, cls = '') => `<th class="${cls}"><button class="th-btn" data-act="jobSort" data-k="${k}">${label} <span class="sort ${v.sort === k ? 'on' : ''}">${v.sort === k ? (v.dir > 0 ? '▲' : '▼') : '⇅'}</span></button></th>`;
    const team = (j) => (j.staffIds || []).map((id) => byId(D.staff, id)).filter(Boolean).map((s) => s.name).join(', ');
    const dash = '<span class="muted">—</span>'; const sub = (s) => (s ? `<div class="muted sm-l">${s}</div>` : '');
    const when = (j) => (j.status === 'completed' ? 'Completed ' + fmtDate(jobEndDay(j)) : hasVisits(j) ? jobDates(j) : jobDates(j) + (j.allDay ? ' · All day' : j.anytime || !j.startTime ? ' · Anytime' : ` · ${fmtTime(j.startTime)} – ${fmtTime(j.endTime)}${nextDay(j)}`));
    const stCell = (j) => { const st = jobStatus(j); const n = st === 'late' ? daysSince(jobEndDay(j)) : 0;
      return `<span class="cstatus ${J_CLASS[st]}">${st === 'late' ? (n === 1 ? '1 day late' : `${n} days late`) : J_STATUS[st]}</span>`; };
    let cols = []; const has = (k) => cols.some((c) => c.k === k);
    const JCOLS = [
      { k: 'client', label: 'Client', th: th('client', 'Client'), td: (j) => `<td><strong>${esc(cname(j))}</strong>${j.title && !has('title') ? sub(esc(j.title)) : ''}</td>` },
      { k: 'number', label: 'Job number', th: th('number', 'Job'), td: (j) => `<td style="white-space:nowrap">${esc(j.number)}${j.seriesId ? ' ' + RP_ICON : ''}${has('schedule') ? '' : sub(esc(when(j))) + (team(j) && !has('team') ? sub(esc(team(j))) : '')}</td>` },
      { k: 'title', label: 'Title', off: true, th: '<th>Title</th>', td: (j) => `<td>${esc(j.title || '')}</td>` },
      { k: 'property', label: 'Property', off: true, th: '<th>Property</th>', td: (j) => `<td>${esc(j.address || (byId(D.clients, j.clientId) || {}).address || '')}</td>` },
      { k: 'schedule', label: 'Schedule', off: true, th: th('schedule', 'Schedule'), td: (j) => `<td>${j.status === 'completed' ? '<div class="sched-done">Completed</div>' : ''}${jobDates(j)}${j.status !== 'completed' ? `<div class="muted">${esc(fmtTime(j.startTime))} – ${esc(fmtTime(j.endTime) + nextDay(j))}</div>` : ''}${team(j) && !has('team') ? `<div class="muted">${esc(team(j))}</div>` : ''}</td>` },
      { k: 'team', label: 'Team', off: true, th: '<th>Team</th>', td: (j) => `<td>${team(j) ? esc(team(j)) : dash}</td>` },
      { k: 'status', label: 'Status', th: th('status', 'Status'), td: (j) => `<td>${stCell(j)}</td>` },
      { k: 'invoiced', label: 'Invoiced', off: true, th: '<th>Invoiced</th>', td: (j) => { const inv = jobInvoices(j); return `<td>${inv.length ? inv.map((i) => esc(i.number)).join(', ') : dash}</td>`; } },
      { k: 'total', label: 'Total', cls: 'money', th: th('total', 'Total', 'r money'), td: (j) => { const t = jobTotal(j); return `<td class="r money"><strong>${t === null ? dash : money(t)}</strong></td>`; } },
    ];
    const jobCols = JCOLS.filter((c) => c.k !== 'total' || canDo('jobs.prices')); cols = listCols('jobs', jobCols);
    if (phoneMq.matches) return mobileList(main, { path: '/jobs', title: 'Jobs', plural: 'jobs', one: 'job', list, q: v.q, status: v.status, statuses: [['action', 'Needs action'], ...order.map((s) => [s, J_STATUS[s]])], date: (x) => (x.date || '') + (x.startTime || ''),
      row: (x) => ({ name: cname(x), date: mDay(x.date) + (x.anytime || !x.startTime ? '' : ' ' + fmtTime(x.startTime)), amount: canDo('jobs.prices') && jobTotal(x) !== null ? mAmt(jobTotal(x)) : '', title: x.title, label: J_STATUS[jobStatus(x)], cls: J_CLASS[jobStatus(x)], href: '/jobs/edit?id=' + x.id }), swipe: (x) => ({ col: 'jobs', id: x.id, archived: !!x.archived }),
      banner: jvSwitch('jobs'), onStatus: (k) => { jobView = { ...jobView, status: k, picked: true }; }, onQ: (t) => { jobView.q = t; }, newAct: 'newJob', newCls: 'need-jobs-edit' });
    // the buttons on a row (shown on hover): what you'd do next with that job
    const acts = (j) => { const b = (act, label, alt, cls = '') => `<button type="button" class="btn${alt ? ' alt' : ''}${cls}" data-act="${act}" data-id="${j.id}">${label}</button>`; const st = jobStatus(j);
      if (st === 'late') return b('editJob', 'Reschedule', true, ' need-jobs-edit') + b('completeJob', 'Complete', false, ' need-jobs-edit');
      if (st === 'today') return b('onMyWay', 'On my way', true) + b('completeJob', 'Complete', false, ' need-jobs-edit');
      if (st === 'invoice') return b('jobInvoice', 'Create invoice', false, ' need-invoices');
      return ''; };
    const ncol = cols.length + 2;
    [...jobSel].forEach((id) => { if (!byId(D.jobs, id)) jobSel.delete(id); });
    const row = (j) => `<tr class="crow" data-id="${j.id}"><td class="sel-td need-jobs-edit"><input type="checkbox" class="jsel" value="${j.id}" ${jobSel.has(j.id) ? 'checked' : ''} aria-label="Select job ${esc(j.number)}"></td>${cols.map((c) => c.td(j)).join('')}<td class="racts"><div>${acts(j)}</div></td></tr>`;
    // Unarchive only for jobs archived from this list (a completed, invoiced job is archived by its status, not by a tick)
    const selArchived = [...jobSel].some((id) => (byId(D.jobs, id) || {}).archived);
    const grp = (dot, title, note, btn = '') => `<tr class="lgrp"><td colspan="${ncol}"><div><i class="dot ${dot}"></i><strong>${title}</strong><span class="muted">${note}</span>${btn}</div></td></tr>`;
    let body;
    if (v.status === 'action' && v.sort === 'urgent') { // grouped by why it needs action
      const late = list.filter((j) => jobStatus(j) === 'late'); const inv = list.filter((j) => jobStatus(j) === 'invoice'); const s = (n) => (n === 1 ? '' : 's');
      body = (late.length ? grp('q-declined', 'Late', 'Scheduled in the past, not completed') + late.map(row).join('') : '')
        + (inv.length ? grp('q-sent', 'Requires invoicing', `${inv.length} completed job${s(inv.length)}<span class="money"> · ${money(sum(inv))}</span>`, inv.length > 1 ? `<button type="button" class="btn alt need-invoices" data-act="batchInvoice">Invoice all ${inv.length}</button>` : '') + inv.map(row).join('') : '');
    } else body = list.map(row).join('');
    const todayN = D.jobs.filter((j) => jobStatus(j) === 'today').length;
    const tabs = [['action', 'Needs action', D.jobs.filter(jobNeedsAction)], ...order.map((s) => [s, J_STATUS[s], ['archived', 'cancelled'].includes(s) ? null : D.jobs.filter((j) => jobStatus(j) === s)]), ['all', 'All', null]];
    main.innerHTML = `<div class="head"><h1>Jobs</h1><div class="actions"><button class="btn need-jobs-edit" data-act="newJob">New Job</button></div></div>${jvSwitch('jobs')}
<div class="lstrip"><span class="ls-l">Visits</span><span>Past 30 days <strong>${recNow.length}<span class="money"> · ${moneyShort(sum(recNow))}</span></strong> ${change(recNow.length, recPrev.length)}</span>
<span>Next 30 days <strong>${upcoming.length} scheduled<span class="money"> · ${moneyShort(sum(upcoming))}</span></strong></span><a href="/reports" data-link>Full report →</a></div>
<div class="ltabs" role="tablist" aria-label="Job status">${tabs.map(([s, label, l]) => `<button type="button" role="tab" aria-selected="${v.status === s}" class="ltab${v.status === s ? ' on' : ''}" data-act="jobTab" data-s="${s}"><span class="lt-t">${J_CLASS[s] ? `<i class="dot ${J_CLASS[s]}"></i>` : ''}${label}${l ? `<span class="lt-n">${l.length}</span>` : ''}</span><span class="lt-m money">${l && l.length ? moneyShort(sum(l)) : ''}</span></button>`).join('')}</div>
<div class="cfilters"><label class="pill">Team member<select data-jv="staff"><option value="">All</option>${D.staff.map((s) => `<option value="${s.id}" ${v.staff === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
${jobSel.size ? `<div class="bulk need-jobs-edit"><strong>${jobSel.size} selected</strong><button class="btn alt sm" data-act="archiveSelJobs" data-on="${selArchived ? '0' : '1'}">${selArchived ? 'Unarchive' : 'Archive'}</button><button class="btn danger sm" data-act="deleteSelJobs">Delete</button><button class="btn alt sm" data-act="jobClearSel">Clear selection</button></div>` : ''}
<input id="jq" class="csearch" type="search" placeholder="Search jobs…" value="${esc(v.q)}">${colPicker('jobs', jobCols, cols)}</div>
<div class="card ctable"><div class="tablewrap"><table><tr><th class="sel-td need-jobs-edit"><input type="checkbox" id="jSelAll" aria-label="Select all" ${list.length && list.every((j) => jobSel.has(j.id)) ? 'checked' : ''}></th>${cols.map((c) => c.th).join('')}<th aria-label="Actions"></th></tr>
${body || `<tr><td colspan="${ncol}" class="empty">${v.status === 'action' && !v.q && !v.staff && D.jobs.length ? 'Nothing needs action: no late visits, and every completed job is invoiced.' : D.jobs.length ? 'No jobs match these filters' : 'No jobs yet'}</td></tr>`}</table></div>
${v.status === 'action' && todayN ? `<div class="lmore"><span>${todayN} visit${todayN === 1 ? ' is' : 's are'} on today’s schedule.</span><button type="button" class="link-btn" data-act="jobTab" data-s="today">Today →</button></div>` : ''}</div>`;
    $$('[data-jv]').forEach((s) => s.addEventListener('change', (e) => { jobView[e.target.dataset.jv] = e.target.value; refresh(); }));
    let tm; $('#jq').addEventListener('input', (e) => { clearTimeout(tm); tm = setTimeout(async () => { jobView.q = e.target.value; await refresh(); const q = $('#jq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); });
    $('#jSelAll').addEventListener('change', (e) => { list.forEach((j) => (e.target.checked ? jobSel.add(j.id) : jobSel.delete(j.id))); refresh(); });
    $$('.jsel').forEach((b) => b.addEventListener('change', (e) => { e.target.checked ? jobSel.add(e.target.value) : jobSel.delete(e.target.value); refresh(); }));
    $$('.crow').forEach((r) => r.addEventListener('click', (e) => { if (!e.target.closest('input, button, a')) navigate('/jobs/edit?id=' + r.dataset.id); }));
  },
};
A.jobTab = (d) => { jobView = { ...jobView, status: d.s, picked: true, sort: 'urgent', dir: 1 }; jobSel.clear(); refresh(); };
A.jobClearSel = () => { jobSel.clear(); refresh(); };
A.archiveSelJobs = (d) => archiveSel(jobSel, 'jobs', 'job', d.on === '1');
A.deleteSelJobs = async () => {
  if (!confirm(`Delete ${jobSel.size} job${jobSel.size === 1 ? '' : 's'}? This can't be undone.`)) return;
  for (const id of jobSel) await api('DELETE', '/api/jobs/' + id);
  toast(`Deleted ${jobSel.size} job${jobSel.size === 1 ? '' : 's'}`); jobSel.clear(); refresh();
};
A.jobSort = (d) => { jobView.dir = jobView.sort === d.k ? -jobView.dir : (['client', 'status'].includes(d.k) ? 1 : -1); jobView.sort = d.k; refresh(); };
A.exportJobs = () => downloadCsv('jobs.csv', [['Job', 'Title', 'Client', 'Company', 'Property', 'Date', 'Start', 'End', 'Team', 'Status', 'Total'],
  ...D.jobs.map((j) => { const c = byId(D.clients, j.clientId) || {}; return [j.number, j.title, c.name || '', c.company || '', j.address || '', j.date, j.startTime, j.endTime, (j.staffIds || []).map((id) => (byId(D.staff, id) || {}).name).filter(Boolean).join('; '), J_STATUS[jobStatus(j)], jobTotal(j) ?? '']; })]);
A.completeJob = async (d) => {
  let r; try { r = await api('PUT', '/api/jobs/' + d.id, { status: 'completed' }); } catch (x) { // e.g. a checklist that has to be finished first: open it
    toast(x.message, true); const j = byId(D.jobs, d.id); const f = j && (j.forms || []).find((y) => y.requiredToComplete && !y.completedAt); if (f) { closeModal(); jfOpenForm(j.id, f.id); } return;
  }
  closeModal(); toast(`Job completed.${r && r.clockedOut ? ` ${r.clockedOut === 1 ? '1 person was' : r.clockedOut + ' people were'} clocked out.` : ''} Create an invoice from the job when ready.`); refresh(); };
// On my way: pick about how long until you arrive; the server texts the client (if they agreed to texts) or emails them
A.onMyWay = (d) => {
  $$('details.menu[open]').forEach((x) => { x.open = false; });
  const j = byId(D.jobs, d.id); const c = byId(D.clients, j.clientId) || {}; const sms = canText(c);
  const opts = [5, 10, 15, 20, 30, 45, 60, 90, 120].map((n) => `<option value="${n}" ${n === 20 ? 'selected' : ''}>${n < 60 ? n + ' minutes' : n === 60 ? '1 hour' : n === 90 ? '1½ hours' : '2 hours'}</option>`).join('');
  const at = (x) => fmtTime(new Date(x).toTimeString().slice(0, 5));
  const m = modal('On my way', `<form id="omwf"><p style="margin-top:0">Let <strong>${esc(c.name || 'the client')}</strong> know you’re heading to ${esc(j.title || 'the job')}.</p>
<label>Arriving in about<select name="eta">${opts}</select></label>
<p class="muted">${sms ? (phoneTexts() ? 'Opens a text to ' + esc(fmtUsPhone(c.phone)) + ' in your messaging app' : 'Sends a text to ' + esc(fmtUsPhone(c.phone))) : c.email ? 'Sends an email to ' + esc(c.email) + (planHas('sms') && c.phone && !c.smsConsent ? ' (they haven’t agreed to texts)' : '') : 'This client has no email address, and no phone number that takes texts.'}</p>
${j.onMyWay ? `<p class="notice">${esc(j.onMyWay.name)} already sent this ${ymd(new Date(j.onMyWay.at)) === ymd(new Date()) ? 'today' : 'on ' + esc(fmtDate(ymd(new Date(j.onMyWay.at))))} at ${esc(at(j.onMyWay.at))}.</p>` : ''}
<div class="foot"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn" ${sms || c.email ? '' : 'disabled'}>Send</button></div></form>`);
  const f = $('#omwf', m);
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('button.btn:not(.alt)', f); b.disabled = true;
    try {
      const eta = Number(f.eta.value); const p = await api('POST', '/api/jobs/' + j.id + '/on-my-way', { eta, preview: true });
      if (p.channel === 'sms') { // a text: show it first, to change the wording before it goes
        closeModal();
        return textPage({ title: 'On my way', c, start: p.text, send: async (text, phones) => { const r = await api('POST', '/api/jobs/' + j.id + '/on-my-way', { eta, text, phones, ...(await getSpot()) }); Object.assign(j, r.job); return r.results || r.result; } });
      }
      const r = await api('POST', '/api/jobs/' + j.id + '/on-my-way', { eta: Number(f.eta.value), ...(await getSpot()) }); const x = r.result;
      if (x.status === 'failed') { b.disabled = false; return toast(x.detail || 'Couldn’t send it', true); }
      Object.assign(j, r.job); closeModal(); if (openText(x)) return refresh(); toast(x.status === 'simulated' ? 'Logged (no message provider connected)' : `${x.channel === 'sms' ? 'Text' : 'Email'} sent: the client knows you’re on the way`); refresh();
    } catch (err) { b.disabled = false; toast(err.message, true); }
  });
};
// the side menu scrolls on its own: when it's too short to scroll, the wheel over it doesn't scroll the page behind it either
// (CSS overscroll-behavior covers a menu that scrolls; search results open inside the menu scroll themselves)
document.addEventListener('wheel', (e) => {
  const side = e.target.closest && e.target.closest('#side'); if (!side || e.ctrlKey) return;
  if (e.target.closest('.tb-results')) return;
  if (side.scrollHeight <= side.clientHeight + 1) e.preventDefault();
}, { passive: false });

// Anytime or All day, never both: ticking one unticks the other
document.addEventListener('change', (e) => { const t = e.target; const f = t.form; if (!f || !t.checked || !f.elements.allDay || !f.elements.anytime || (t.name !== 'allDay' && t.name !== 'anytime')) return;
  const o = f.elements[t.name === 'allDay' ? 'anytime' : 'allDay']; if (o.checked) { o.checked = false; o.dispatchEvent(new Event('change', { bubbles: true })); } });
// an "i" beside Anytime and beside All day, each with what that option does. A button inside the label, so a click on it doesn't tick the box
const timeInfo = (name, text) => `<span class="ad-i"><button type="button" class="est-i" aria-expanded="false" aria-label="What is ${name}?" title="What is ${name}?" onclick="event.preventDefault();var p=this.nextElementSibling;var o=p.hidden;document.querySelectorAll('.ad-pop').forEach(function(x){x.hidden=true;x.previousElementSibling.setAttribute('aria-expanded','false')});p.hidden=!o;this.setAttribute('aria-expanded',o)">i</button><span class="ad-pop" hidden onclick="event.preventDefault()">${text}</span></span>`;
const anytimeInfo = () => timeInfo('Anytime', 'No set time that day. Other jobs, tasks and events can still be booked that day.');
const allDayInfo = () => timeInfo('All day', 'Holds the whole day. Nothing else can be booked that day, and it can’t go on a day that already has something booked.');
document.addEventListener('click', (e) => { document.querySelectorAll('.ad-pop:not([hidden])').forEach((p) => { if (!p.parentNode.contains(e.target)) { p.hidden = true; p.previousElementSibling.setAttribute('aria-expanded', 'false'); } }); });
