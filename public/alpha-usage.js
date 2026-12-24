// Alpha → Usage (lib/usage.js): which parts of the app businesses use, who uses them, and when.
// Loaded after platform.js and uses its helpers (A, api, esc, $).
const usF = { days: '30', a: '', u: '', f: '' }; let US = null; let usAsk = 0; let usAll = false;
const usTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
const usNum = (n) => Number(n || 0).toLocaleString('en-US');
const usS = (n, one, many = one + 's') => `${usNum(n)} ${n === 1 ? one : many}`;
const usWhen = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const usHour = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const usDay = (d) => (/^\d{1,2}$/.test(d) ? usHour(Number(d)) : d.length === 7 ? new Date(d + '-15T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));

function usageView(main) {
  main.innerHTML = `<h1 style="margin-bottom:14px">Usage</h1><div id="usBox">${US ? '' : '<p class="muted">Loading…</p>'}</div>`;
  if (US) usDraw(); usLoad();
}
async function usLoad() {
  const n = ++usAsk;
  try { const r = await api('GET', '/api/platform/usage?' + new URLSearchParams({ ...usF, tz: usTz })); if (n !== usAsk) return; US = r; usDraw(); }
  catch (x) { if (n === usAsk && $('#usBox')) $('#usBox').innerHTML = `<p class="muted">${esc(x.message)}</p>`; }
}
const usSet = (o) => { Object.assign(usF, o); usAll = false; usLoad(); };
function usDraw() {
  const box = $('#usBox'); if (!box || !US) return;
  const T = US.totals; const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
  const accts = [...D.accounts].sort((x, y) => x.name.localeCompare(y.name));
  const person = usF.u && US.people.find((p) => p.u === usF.u);
  const feats = US.features; const fName = usF.f && (feats.find((f) => f.k === usF.f) || {}).name;
  const top = Math.max(1, ...feats.map((f) => f.views + f.actions)); const topDay = Math.max(1, ...US.chart.map((c) => c.views + c.actions)); const topHr = Math.max(1, ...US.heat.flat());
  const act = US.recent.slice(0, usAll ? 200 : 25); const none = !T.views && !T.actions && !T.logins;
  box.innerHTML = `<div class="us-f">
<select data-us="days" aria-label="Period">${[['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months']].map(([v, l]) => opt(v, l, usF.days)).join('')}</select>
<select data-us="a" aria-label="Business">${opt('', 'All businesses', usF.a)}${accts.map((a) => opt(a.id, a.name, usF.a)).join('')}</select>
<select data-us="f" aria-label="Feature">${opt('', 'All features', usF.f)}${[...feats].sort((x, y) => x.name.localeCompare(y.name)).map((f) => opt(f.k, f.name, usF.f)).join('')}${usF.f && !fName ? opt(usF.f, 'Selected feature', usF.f) : ''}</select>
${usF.u ? `<span class="pf-chip">${esc(person ? person.name : 'One person')} <button type="button" class="linkish" data-act="usPerson" data-u="" data-a="${esc(usF.a)}">Show everyone</button></span>` : ''}
<button type="button" class="btn alt sm" data-act="usRefresh">Refresh</button></div>
<div class="stats us-stats">${[['People active', T.people], ['Businesses active', T.businesses], ['Pages opened', T.views], ['Things done', T.actions], ['Logins', T.logins], ['On a phone', T.phone + '%']].map(([l, v]) => `<div class="card"><div class="l">${l}</div><div class="v">${typeof v === 'number' ? usNum(v) : v}</div></div>`).join('')}</div>
${none ? '<div class="card"><p class="muted" style="margin:0">Nothing recorded for this choice yet. Statistics start from the day this was turned on.</p></div>' : ''}
<div class="card"><h2>Most used features</h2><p class="muted" style="font-size:13px;margin-top:0">Pages opened and things done (added, saved, sent…), added together. Choose a feature to see who uses it and when.</p>
${feats.length ? `<div class="tablewrap"><table class="acc"><thead><tr><th>Feature</th><th>Uses</th><th>Opened</th><th>Things done</th><th>People</th><th>Businesses</th><th>Last used</th></tr></thead><tbody>${feats.map((f) => `<tr><td><button type="button" class="hc-link" data-act="usFeature" data-f="${esc(f.k)}">${esc(f.name)}</button></td><td><div class="us-n"><span>${usNum(f.views + f.actions)}</span><b style="width:${Math.max(2, ((f.views + f.actions) / top) * 100)}%"></b></div></td><td>${usNum(f.views)}</td><td>${usNum(f.actions)}</td><td>${usNum(f.people)}</td><td>${usNum(f.businesses)}</td><td class="sm">${usWhen(f.last)}</td></tr>`).join('')}</tbody></table></div>` : ''}
${US.unused.length ? `<h3 class="hc-h3" style="margin-top:16px">Not used in this period</h3><div class="chips">${US.unused.map((n) => `<span class="pf-chip">${esc(n)}</span>`).join('')}</div>` : ''}</div>
<div class="card"><h2>${esc(fName ? `${fName}: when it’s used` : 'When people use it')}</h2>
<h3 class="hc-h3">${US.days === 1 ? 'By the hour, today' : US.days > 92 ? 'By month' : 'By day'}</h3>
<div class="us-bars" role="img" aria-label="Uses over time; the most in one ${US.days === 1 ? 'hour' : US.days > 92 ? 'month' : 'day'} was ${topDay}">${US.chart.map((c) => { const n = c.views + c.actions; return `<i data-tip="${esc(usDay(c.d))}: ${usS(c.views, 'page')} opened, ${usS(c.actions, 'thing')} done"><b style="height:${n ? Math.max(2, (n / topDay) * 100) : 0}%"></b></i>`; }).join('')}</div>
<div class="us-x"><span>${esc(usDay(US.chart[0].d))}</span><span>Most: ${usNum(topDay)}</span><span>${esc(usDay(US.chart[US.chart.length - 1].d))}</span></div>
<h3 class="hc-h3" style="margin-top:20px">Busiest times of the week</h3>
<div class="us-heat"><span></span>${[0, 6, 12, 18].map((h) => `<span class="h">${usHour(h)}</span>`).join('')}${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<span>${d}</span>${US.heat[i].map((n, h) => `<i data-tip="${d} ${usHour(h)}: ${usS(n, 'use')}"${n ? ` style="background:color-mix(in srgb,var(--brand) ${Math.round(15 + (n / topHr) * 85)}%,var(--surface-2))"` : ''}></i>`).join('')}`).join('')}</div>
<p class="muted" style="font-size:13px;margin-bottom:0">Stronger color means busier. Times are in your time zone (${esc(US.tz.replace(/_/g, ' '))}).</p></div>
${US.actions.length ? `<div class="card"><h2>What they do most</h2><div class="tablewrap"><table class="acc"><thead><tr><th>Action</th><th>Feature</th><th>Times</th><th>People</th><th>Last</th></tr></thead><tbody>${US.actions.map((x) => `<tr><td class="nm">${esc(x.label)}</td><td>${esc(x.feature)}</td><td>${usNum(x.n)}</td><td>${usNum(x.people)}</td><td class="sm">${usWhen(x.last)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
${US.people.length ? `<div class="card"><h2>People</h2><div class="tablewrap"><table class="acc"><thead><tr><th>Person</th><th>Business</th><th>Uses</th><th>Days active</th><th>Uses most</th><th>Last active</th></tr></thead><tbody>${US.people.map((p) => `<tr><td><button type="button" class="hc-link" data-act="usPerson" data-u="${esc(p.u)}" data-a="${esc(p.a)}">${esc(p.name)}</button></td><td>${esc(p.business)}</td><td>${usNum(p.uses)}</td><td>${p.days}</td><td class="sm">${esc(p.top.join(', '))}</td><td class="sm">${usWhen(p.last)}</td></tr>`).join('')}</tbody></table></div></div>
<div class="card"><h2>Latest activity</h2><div class="tablewrap"><table class="acc"><thead><tr><th>When</th><th>Person</th><th>What</th><th>Feature</th><th>On</th></tr></thead><tbody>${act.map((e) => `<tr><td class="sm" style="white-space:nowrap">${usWhen(e.t)}</td><td>${esc(e.name)}<div class="sm">${esc(e.business)}</div></td><td>${esc(e.what)}</td><td class="sm">${esc(e.feature)}</td><td class="sm">${e.phone ? 'Phone' : 'Computer'}</td></tr>`).join('')}</tbody></table></div>
${!usAll && US.recent.length > act.length ? '<p style="margin-bottom:0"><button type="button" class="btn alt sm" data-act="usMore">Show more</button></p>' : ''}</div>` : ''}
<div class="us-tip" hidden></div>`;
  box.querySelectorAll('[data-us]').forEach((s) => s.addEventListener('change', () => usSet({ [s.dataset.us]: s.value, ...(s.dataset.us === 'a' ? { u: '' } : {}) })));
  box.querySelectorAll('.acc').forEach((t) => { const h = [...t.querySelectorAll('th')].map((x) => x.textContent); t.querySelectorAll('tbody tr').forEach((r) => [...r.cells].forEach((c, i) => { c.dataset.l = h[i]; })); }); // phones: each value beside its heading
  const tip = $('.us-tip', box);
  box.onpointerover = box.onpointermove = (e) => { const t = e.target.closest('[data-tip]'); tip.hidden = !t; if (!t) return; tip.textContent = t.dataset.tip; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 12)) + 'px'; tip.style.top = Math.max(8, e.clientY - 42) + 'px'; };
  box.onpointerleave = () => { tip.hidden = true; };
}
A.usRefresh = () => usLoad();
A.usMore = () => { usAll = true; usDraw(); };
A.usFeature = (d) => { usSet({ f: d.f }); window.scrollTo({ top: 0 }); };
A.usPerson = (d) => { usSet({ u: d.u, a: d.a }); window.scrollTo({ top: 0 }); };
