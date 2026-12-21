'use strict';
// The website's newsletter pop-up (lib/newsletter.js; Alpha → Messages → Newsletter): asks visitors for their email to get updates
// and specials. Its words depend on the page (lib/newsletter.js: industry pages name the trade, the pricing page a sale), often with a
// free gift that's emailed once they confirm. It opens once: halfway down the page, when the mouse heads for the tabs on a computer,
// or after a set time, whichever Alpha turned on and comes first.
// On phones it's a card at the bottom that leaves the page usable (Google frowns on pop-ups that cover a phone's screen).
// Closed: it stays away for 30 days. Signed up: it doesn't come back. ?news=preview opens it right away (Alpha's Preview button).
(async () => {
  const KEY = 'wpNews'; const preview = new URLSearchParams(location.search).get('news') === 'preview';
  const seen = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } })();
  if (!preview && seen && (seen.s === 'done' || Date.now() - seen.t < 30 * 864e5)) return;
  const remember = (s) => { try { localStorage.setItem(KEY, JSON.stringify({ s, t: Date.now() })); } catch (e) { /* private mode */ } };
  const S = await fetch(`/api/site/news?page=${encodeURIComponent(location.pathname)}${preview ? '&preview=1' : ''}`).then((r) => r.json()).catch(() => null);
  if (!S || !S.on) return;
  // spam protection (lib/human-check.js), the same as trial.js: the page's stamp and a real tap or keypress
  window.HC = window.HC || (() => { const o = { hc: '', hi: 0 }; fetch('/api/hc').then((r) => r.json()).then((j) => { o.hc = j.t; }).catch(() => {}); ['pointerdown', 'keydown', 'input'].forEach((n) => addEventListener(n, (e) => { if (e.isTrusted) o.hi = 1; }, true)); return o; })();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const css = document.createElement('style');
  css.textContent = `
.np-back{position:fixed;inset:0;z-index:60;background:rgba(15,31,61,.45);display:flex;align-items:center;justify-content:center;padding:16px;animation:np-fade .2s ease-out}
.np{position:relative;width:100%;max-width:430px;background:var(--card,#fff);color:var(--text,#0f172a);border-radius:14px;box-shadow:0 18px 50px rgba(15,31,61,.28);padding:26px 24px 20px;border-top:5px solid var(--brand,#2563eb);animation:np-up .25s ease-out}
.np-x{position:absolute;top:8px;right:10px;width:34px;height:34px;border:0;background:none;font-size:24px;line-height:1;color:var(--muted,#64748b);cursor:pointer;border-radius:8px}.np-x:hover{background:var(--tint,#eef3fb);color:var(--text,#0f172a)}
.np-tag{display:inline-block;transform:rotate(-2deg);background:#fde68a;color:#78350f;font-size:12px;font-weight:700;padding:3px 9px;border-radius:4px;margin-bottom:10px;letter-spacing:.02em}
.np h2{margin:0 30px 8px 0;font-size:22px;line-height:1.25;letter-spacing:-.01em}
.np p{margin:0 0 14px;font-size:15px;line-height:1.5;color:var(--muted,#64748b)}
.np form{display:flex;gap:8px;flex-wrap:wrap}
.np input[type=email]{flex:1 1 200px;min-width:0;height:46px;padding:0 12px;font:inherit;font-size:15px;color:inherit;background:var(--card,#fff);border:1px solid var(--border,#d1d5db);border-radius:8px}
.np input[type=email]:focus{outline:0;border-color:var(--brand,#2563eb);box-shadow:0 0 0 3px var(--tint,#eef3fb)}
.np button.np-go{flex:0 0 auto;height:46px;padding:0 18px;border:0;border-radius:8px;background:var(--brand,#2563eb);color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer}.np button.np-go:disabled{opacity:.6;cursor:default}
.np .np-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.np-gift{display:flex;align-items:center;gap:8px;margin:-4px 0 14px;padding:9px 12px;border:1px dashed var(--tint-border,#c7d2fe);border-radius:8px;background:var(--tint,#eef3fb);color:var(--tint-fg,#1e3a8a);font-size:14px;font-weight:600}
.np-gift svg{flex:0 0 auto}
.np small{display:block;margin-top:10px;font-size:12.5px;color:var(--muted,#64748b)}
.np .np-err{flex-basis:100%;margin:0;color:var(--danger,#dc2626);font-size:14px}
.np-done h2{margin-right:0}
@keyframes np-fade{from{opacity:0}}@keyframes np-up{from{opacity:0;transform:translateY(14px)}}
@media (max-width:640px){
  .np-back{background:none;pointer-events:none;align-items:flex-end;padding:10px}
  .np{pointer-events:auto;max-width:none;padding:20px 16px 16px;box-shadow:0 -6px 30px rgba(15,31,61,.25)}
  .np h2{font-size:19px}.np p{font-size:14px;margin-bottom:12px}
}
@media (prefers-reduced-motion:reduce){.np-back,.np{animation:none}}`;
  document.head.appendChild(css);

  let shown = false; let opener = null;
  // not over the trial sign-up or another pop-up, and not while the visitor is chatting (chat.js, in its own shadow root)
  const chatOpen = () => { const r = document.getElementById('chat-root'); const p = r && r.shadowRoot && r.shadowRoot.querySelector('.panel'); return !!p && !p.hidden; };
  const busy = () => !!document.querySelector('#overlay, .overlay') || chatOpen();
  function close(how = 'closed') {
    const b = document.getElementById('npBack'); if (!b) return;
    b.remove(); document.removeEventListener('keydown', onKey, true); if (!preview) remember(how);
    if (opener && opener.focus) opener.focus();
  }
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function open() {
    if (shown) return; if (!preview && busy()) { setTimeout(open, 5000); return; }
    shown = true; opener = document.activeElement;
    const b = document.createElement('div'); b.className = 'np-back'; b.id = 'npBack';
    b.innerHTML = `<div class="np" role="dialog" aria-modal="${matchMedia('(max-width:640px)').matches ? 'false' : 'true'}" aria-labelledby="npTitle">
<button type="button" class="np-x" aria-label="Close">×</button><span class="np-tag">No spam, promise</span>
<h2 id="npTitle">${esc(S.title)}</h2><p>${esc(S.text)}</p>${S.gift ? `<div class="np-gift"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5h4zm0 0s1.5-5 4-5a2.5 2.5 0 0 1 0 5h-4z"/></svg><span>Free: ${esc(S.gift.charAt(0).toUpperCase() + S.gift.slice(1).replace(/^free /i, ''))}</span></div>` : ''}
<form novalidate><input type="email" name="email" required maxlength="200" autocomplete="email" placeholder="Your email address" aria-label="Your email address">
<input class="np-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="np-go">${esc(S.button)}</button><p class="np-err" role="alert" hidden></p></form>
<small>We’ll email you once to confirm. Unsubscribe anytime. See our <a href="/privacy">privacy policy</a>.</small></div>`;
    document.body.appendChild(b);
    b.addEventListener('mousedown', (e) => { if (e.target === b) close(); });
    b.querySelector('.np-x').addEventListener('click', () => close());
    document.addEventListener('keydown', onKey, true);
    const f = b.querySelector('form'); const err = b.querySelector('.np-err');
    if (!matchMedia('(max-width:640px)').matches) f.email.focus({ preventScroll: true });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); err.hidden = true; const email = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = 'Enter your email address, like name@example.com.'; err.hidden = false; f.email.focus(); return; }
      const go = f.querySelector('.np-go'); go.disabled = true; go.textContent = 'Sending…';
      try {
        const r = await fetch('/api/site/news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, website: f.website.value, page: location.pathname, hc: window.HC.hc, hi: window.HC.hi }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.');
        if (!preview) remember('done');
        b.querySelector('.np').innerHTML = `<button type="button" class="np-x" aria-label="Close">×</button><div class="np-done"><span class="np-tag">Almost done</span><h2 id="npTitle">${j.already ? 'You’re already on the list' : 'Check your inbox'}</h2>
<p>${j.already ? 'That address already gets our updates. Thanks for reading them!' : `We sent a link to <strong>${esc(email)}</strong>. Click it to confirm${S.gift ? ` and we’ll email you the ${esc(S.gift)}` : ' and you’re on the list'}. Don’t see it? Look in your spam or promotions folder.`}</p></div>`;
        b.querySelector('.np-x').addEventListener('click', () => close('done')); b.querySelector('.np-x').focus();
      } catch (x) { err.textContent = x.message; err.hidden = false; go.disabled = false; go.textContent = S.button; }
    });
  }
  if (preview) return open();
  // whichever comes first of what Alpha turned on: halfway down the page (after a few seconds, so a quick flick doesn't count),
  // the mouse leaving through the top on a computer (heading for the tabs or the close button), or a set time on the page
  // (counted only while the tab is in front). Pages too short to scroll halfway rely on the other two.
  const startedAt = Date.now(); const settled = () => Date.now() - startedAt > 6000;
  const go = () => { stop(); open(); };
  let tick = 0;
  const onScroll = () => { const d = document.documentElement; const max = d.scrollHeight - innerHeight; if (max > 200 && scrollY / max >= 0.5 && settled()) go(); };
  const onOut = (e) => { if (!e.relatedTarget && e.clientY <= 0 && settled()) go(); };
  function stop() { clearInterval(tick); removeEventListener('scroll', onScroll); document.removeEventListener('mouseout', onOut); }
  if (S.scroll) addEventListener('scroll', onScroll, { passive: true });
  if (S.exit && matchMedia('(pointer:fine)').matches) document.addEventListener('mouseout', onOut);
  if (Number(S.delay) > 0) { let left = Number(S.delay) * 1000; let last = Date.now(); tick = setInterval(() => { const t = Date.now(); if (!document.hidden) left -= t - last; last = t; if (left <= 0) go(); }, 1000); }
})();
