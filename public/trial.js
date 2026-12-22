'use strict';
// spam protection (lib/human-check.js): the server's stamp of when the page opened, and whether a real tap or keypress happened; sent with the form
window.HC = window.HC || (() => { const o = { hc: '', hi: 0 }; fetch('/api/hc').then((r) => r.json()).then((j) => { o.hc = j.t; }).catch(() => {}); ['pointerdown', 'keydown', 'input'].forEach((n) => addEventListener(n, (e) => { if (e.isTrusted) o.hi = 1; }, true)); return o; })();
// "Start 30-day trial" on the home page: a two-step sign-up pop-up. Step 1 is the business and how to reach them,
// step 2 the plan, web address and password. The account opens right away on the chosen plan, free for 30 days with no card
// (lib/platform.js, SITE_TRIAL). Used on the home, pricing, features and industry pages; without self sign-up their buttons stay links to the pricing page.
// a plan drawn in the free design tool (public/design-free.js keeps it in this browser): offered in step 2, and sent with the sign-up when they want it
const wpDesign = () => new Promise((ok) => {
  try {
    if (!localStorage.getItem('wpDesign')) return ok(null); const r = indexedDB.open('wp-design', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('plan'); r.onerror = () => ok(null);
    r.onsuccess = () => { const q = r.result.transaction('plan').objectStore('plan').get('now'); q.onerror = () => ok(null); q.onsuccess = () => { const v = q.result; ok(v && v.floors && v.floors[0] ? v : null); }; };
  } catch (e) { ok(null); }
});
async function wpDesignPack(v) {
  const { bg, ...floor } = v.floors[0]; const o = { name: v.name, floor }; if (!bg || !v.pic) return o;
  const i = await createImageBitmap(v.pic); let side = Math.min(3200, Math.max(i.width, i.height)); // made smaller until it fits in the sign-up
  do { const k = side / Math.max(i.width, i.height); const c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); o.picture = c.toDataURL('image/jpeg', 0.84); side *= 0.8; } while (o.picture.length > 2.6e6);
  return o;
}
(async () => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32).replace(/-+$/, '');
  const amount = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const S = await fetch('/api/site').then((r) => r.json()).catch(() => null);
  const paid = S && S.allowSignups ? S.plans.filter((p) => p.monthly || p.yearly) : [];
  const plans = paid.some((p) => p.id === S.trialPlan) ? paid.filter((p) => p.id === S.trialPlan) : paid; // the trial is for Unlimited (lib/platform.js, SITE_TRIAL)
  if (!plans.length) return;
  const per = (p) => (p.monthly ? { v: p.monthly, per: 'month' } : { v: p.yearly, per: 'year' }); // monthly when the plan has it
  const start = plans.find((p) => p.id === S.signupPlan) || plans[0];
  const root = S.rootDomain;
  const pageIndustry = (location.pathname.match(/^\/industries\/([^/]+)/) || [])[1] || ''; // opened from an industry's page: that industry is chosen
  // the phone's country code: US and Canada numbers are written (123) 456-7890, others are kept as typed
  const COUNTRIES = [['US', '1', 'United States'], ['CA', '1', 'Canada'], ['MX', '52', 'Mexico'], ['PR', '1', 'Puerto Rico'], ['GB', '44', 'United Kingdom'], ['IE', '353', 'Ireland'],
    ['AU', '61', 'Australia'], ['NZ', '64', 'New Zealand'], ['DE', '49', 'Germany'], ['FR', '33', 'France'], ['ES', '34', 'Spain'], ['IT', '39', 'Italy'], ['NL', '31', 'Netherlands'],
    ['BR', '55', 'Brazil'], ['CO', '57', 'Colombia'], ['PH', '63', 'Philippines'], ['IN', '91', 'India'], ['ZA', '27', 'South Africa']];
  const flag = (cc) => String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0)));
  const usPhone = (d) => (d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d.length ? `(${d}` : '');

  // oa: back from Continue with Google / Apple ({ provider, email, name } or { error }), with step 1's answers kept in the address
  function open(oa = {}) {
    const opener = document.activeElement; const old = $('#overlay'); if (old) old.remove();
    const o = document.createElement('div'); o.className = 'overlay'; o.id = 'overlay';
    o.innerHTML = `<div class="modal tr-modal" role="dialog" aria-modal="true" aria-labelledby="trTitle">
<button type="button" class="x tr-x" data-close aria-label="Close">×</button>
<h2 id="trTitle">Start your 30-day free trial</h2>
<div class="tr-box"><ol class="tr-steps"><li class="on" data-step="1"><b>Step 1</b>Tell us about your business</li><li data-step="2"><b>Step 2</b>Trial details</li></ol>
<form id="tr1" novalidate><div class="tr-err"></div><div class="tr-oa"></div>
<input name="company" required maxlength="100" autocomplete="organization" placeholder="Business name" aria-label="Business name">
<input name="name" required maxlength="100" autocomplete="name" placeholder="Full name" aria-label="Full name">
<input name="email" type="email" required maxlength="200" autocomplete="email" placeholder="Email address" aria-label="Email address">
<div class="tr-phone"><select name="country" aria-label="Country code">${COUNTRIES.map(([cc, code, n]) => `<option value="${cc}" data-code="${code}" title="${n}">${flag(cc)} +${code}</option>`).join('')}</select><input name="phone" type="tel" required maxlength="20" autocomplete="tel-national" placeholder="(123) 456-7890" aria-label="Phone number"></div>
<button class="btn tr-go">Go to step 2</button><p class="tr-note">No credit card needed.</p></form>
<form id="tr2" novalidate hidden><div class="tr-err"></div><button type="button" class="tr-back">← Back to step 1</button>
<fieldset class="tr-plans"><legend class="tr-head"><span>Plan</span><span>Price</span></legend>
${plans.map((p) => { const c = per(p); return `<label><input type="radio" name="plan" value="${esc(p.id)}" ${p === start ? 'checked' : ''}><span>${esc(p.name)}</span><span class="tr-price">30 days free, then ${amount(c.v)}/${c.per}</span></label>`; }).join('')}</fieldset>
<label>What kind of work do you do?<select name="industry" required><option value="">Choose your industry</option>${(S.industries || []).map((i) => `<option value="${esc(i.slug)}" ${i.slug === pageIndustry ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>
<label class="tr-other" hidden>Your industry<input name="industryOther" maxlength="80" placeholder="e.g. Septic pumping"></label>
<label>Your web address<div class="slug"><input name="slug" required maxlength="32" autocomplete="off" spellcheck="false"><span>.${esc(root)}</span></div><div class="hint"></div></label>
<label class="tr-pw">Password (8+ characters)<input name="password" type="password" required minlength="8" autocomplete="new-password"></label>
<p class="tr-sum"></p>
<label class="tr-agree tr-design" hidden><input type="checkbox" name="bringDesign" checked> <span></span></label>
<label class="tr-agree"><input type="checkbox" name="agree"> <span>I agree to the <a href="/terms" target="_blank" rel="noopener">Terms of Service</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</span></label>
<button class="btn tr-go" disabled>Start my 30-day free trial</button><p class="tr-note">No credit card needed. Add one in Account and billing before your trial ends to keep your account.</p></form></div></div>`;
    document.body.appendChild(o);
    const close = () => { o.remove(); document.removeEventListener('keydown', onKey); if (opener && opener.focus) opener.focus(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', onKey);
    o.addEventListener('mousedown', (e) => { if (e.target === o) close(); });
    o.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
    const f1 = $('#tr1', o); const f2 = $('#tr2', o);
    const err = (f, m) => { $('.tr-err', f).innerHTML = m ? `<div class="msg err" role="alert">${m}</div>` : ''; };
    const step = (n) => { f1.hidden = n !== 1; f2.hidden = n !== 2; o.querySelectorAll('[data-step]').forEach((li) => li.classList.toggle('on', li.dataset.step === String(n)));
      const first = [...(n === 1 ? f1 : f2).querySelectorAll('input:not([type=radio]):not([type=checkbox]),select')].find((x) => !x.value); if (first) first.focus(); };
    $('[name=company]', f1).focus();
    const phone = $('[name=phone]', f1); const country = $('[name=country]', f1);
    const oaBox = $('.tr-oa', f1);
    if (oa.email) { // signed in with Google or Apple: their confirmed email, and no password to choose
      oaBox.innerHTML = oauthWho(oa.provider, oa.email); const em = $('[name=email]', f1); em.value = oa.email; em.readOnly = true;
      if (oa.name) $('[name=name]', f1).value = oa.name;
      const pw = $('.tr-pw', f2); pw.hidden = true; $('input', pw).disabled = true; f2.insertAdjacentHTML('afterbegin', '<input type="hidden" name="oauth" value="1">');
    } else if (window.oauthButtons) oaBox.innerHTML = oauthButtons(S.providers, (p) => `/sign-in/${p}`, 'or enter your details');
    if (oa.prefill && !oa.email) $('[name=email]', f1).value = oa.prefill; // typed into a "Start free trial" email box on the page
    if (oa.company) $('[name=company]', f1).value = oa.company; if (oa.phone) phone.value = oa.phone;
    if (oa.country && [...country.options].some((x) => x.value === oa.country)) country.value = oa.country;
    if (oa.error) err(f1, esc(oa.error));
    const firstEmpty = [...f1.querySelectorAll('input')].find((x) => !x.value); if (firstEmpty) firstEmpty.focus();
    oaBox.addEventListener('click', (e) => { const a = e.target.closest('.oa-btn'); if (!a) return; // step 1's answers ride along, so they're still filled in after
      const q = new URLSearchParams(oauthClean().split('?')[1] || ''); for (const k of ['company', 'phone', 'country']) { const v = $(`[name=${k}]`, f1).value.trim(); if (v) q.set('f_' + k, v); }
      a.href = `/sign-in/${a.classList.contains('apple') ? 'apple' : 'google'}?${new URLSearchParams({ intent: 'signup', back: `${location.pathname}${q.toString() ? '?' + q : ''}#trial` })}`; });
    const dial = () => country.selectedOptions[0].dataset.code;
    const fmt = () => { const d = phone.value.replace(/\D/g, ''); phone.value = dial() === '1' ? usPhone(d.replace(/^1(?=\d{10})/, '').slice(0, 10)) : d.slice(0, 14); };
    phone.addEventListener('input', (e) => { if (e.inputType !== 'deleteContentBackward') fmt(); }); // formatted as it's typed; backspace isn't fought
    country.addEventListener('change', () => { phone.placeholder = dial() === '1' ? '(123) 456-7890' : 'Phone number'; fmt(); phone.focus(); });
    f1.addEventListener('submit', (e) => {
      e.preventDefault(); const b = Object.fromEntries(new FormData(f1));
      if (!b.company.trim()) return err(f1, 'Enter your business name.');
      if (!b.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())) return err(f1, 'Enter your name and a valid email address.');
      const n = b.phone.replace(/\D/g, ''); if (dial() === '1' ? n.length !== 10 : n.length < 6) return err(f1, 'Enter a phone number we can reach you at.');
      fmt();
      err(f1, ''); if (!slug.dataset.touched) { slug.value = slugify(b.company); check(); } step(2);
    });
    $('.tr-back', f2).addEventListener('click', () => step(1));
    // the web address: made from the business name until it's edited, and checked as it's typed
    const slug = $('[name=slug]', f2); const hint = $('.hint', f2); let t;
    const check = () => { clearTimeout(t); const v = slug.value.trim().toLowerCase(); if (!v) { hint.textContent = ''; return; }
      t = setTimeout(async () => { const r = await (await fetch('/api/site/slug-check?slug=' + encodeURIComponent(v))).json(); hint.className = 'hint ' + (r.ok ? 'good' : 'bad'); hint.textContent = r.ok ? `${v}.${root} is available` : r.error; }, 250); };
    slug.addEventListener('input', () => { slug.dataset.touched = '1'; check(); });
    $('[name=industry]', f2).addEventListener('change', (e) => { $('.tr-other', f2).hidden = e.target.value !== 'other'; if (e.target.value === 'other') $('[name=industryOther]', f2).focus(); });
    const sum = () => { const p = plans.find((x) => x.id === $('[name=plan]:checked', f2).value); const c = per(p);
      const end = new Date(Date.now() + 29 * 864e5).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
      $('.tr-sum', f2).innerHTML = `${S.trialCode ? `Code <b>${esc(S.trialCode)}</b> applied: ` : ''}<b>${esc(p.name)}</b> free until ${end}, then ${amount(c.v)}/${c.per} if you keep it.`; };
    f2.addEventListener('change', (e) => { if (e.target.name === 'plan') sum(); }); sum();
    let plan = null; wpDesign().then((v) => { if (!v) return; plan = v; $('.tr-design span', f2).textContent = `Bring the plan I drew (${v.name}) into my account`; $('.tr-design', f2).hidden = false; });
    const agree = $('[name=agree]', f2); agree.addEventListener('change', () => { $('.tr-go', f2).disabled = !agree.checked; }); // ticking Terms and Privacy turns the button on
    f2.addEventListener('submit', async (e) => {
      e.preventDefault(); const b = { ...Object.fromEntries(new FormData(f1)), ...Object.fromEntries(new FormData(f2)) };
      if (!b.industry) return err(f2, 'Choose the kind of work you do.');
      if (!b.slug.trim()) return err(f2, 'Choose your web address.');
      if (!b.oauth && String(b.password || '').length < 8) return err(f2, 'Use a password with at least 8 characters.');
      if (!b.agree) return err(f2, 'Agree to the Terms of Service and Privacy Policy to start your trial.');
      const p = plans.find((x) => x.id === b.plan); b.interval = per(p).per; b.slug = b.slug.trim().toLowerCase(); b.trial = true; delete b.agree; const bring = plan && b.bringDesign; delete b.bringDesign;
      const n = b.phone.replace(/\D/g, ''); b.phone = dial() === '1' ? usPhone(n) : `+${dial()} ${n}`; delete b.country; // +1 numbers are saved as (123) 456-7890
      const btn = $('.tr-go', f2); btn.disabled = true; btn.textContent = 'Starting your trial…'; err(f2, '');
      if (bring) try { b.design = await wpDesignPack(plan); } catch (x) { /* the trial matters more: it starts without the plan, which stays in the browser */ }
      const r = await fetch('/api/site/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...b, ...window.HC }) }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      if (r && r.ok) { if (j.design) try { localStorage.removeItem('wpDesign'); } catch (x) { /* offered again next time */ } location.href = j.url; return; }
      err(f2, `${esc(j.error || 'Something went wrong. Check your connection and try again.')}${j.signIn ? ' <a href="/sign-in">Log in</a>' : ''}`); // the email already has a login
      btn.disabled = !agree.checked; btn.textContent = 'Start my 30-day free trial';
    });
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-trial]')) { e.preventDefault(); open(); } });
  // the email box and "Start free trial" button in the heroes and closing bands (home.css, .tq): opens the pop-up with the email filled in.
  // Without this script (or with sign-ups off) the form goes to the pricing page instead
  document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-trial-email]'); if (!f) return; e.preventDefault(); open({ prefill: f.email.value.trim() }); }); // also the pricing page's button, which site.js turns on
  if (location.hash === '#trial') {
    const qs = new URLSearchParams(location.search); const oa = {};
    if (qs.get('oauth_error')) oa.error = qs.get('oauth_error');
    else if (qs.get('oauth')) {
      const r = await fetch('/api/site/oauth-signup').catch(() => null); const j = r ? await r.json().catch(() => ({})) : {};
      if (r && r.ok) Object.assign(oa, j); else oa.error = j.error || 'Your sign-in expired. Try again.';
    }
    for (const k of ['company', 'phone', 'country']) oa[k] = qs.get('f_' + k) || '';
    if (qs.has('oauth') || qs.has('oauth_error')) { ['f_company', 'f_phone', 'f_country'].forEach((k) => qs.delete(k)); ['oauth', 'oauth_error'].forEach((k) => qs.delete(k)); history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + '#trial'); }
    open(oa);
  }
})();
