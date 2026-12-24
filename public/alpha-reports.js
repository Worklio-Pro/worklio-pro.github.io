// Alpha → Reports: Worklio Pro's own analytics. In the app (lib/usage.js): the most popular pages and features, who uses them, for how long, and when.
// On the public website (lib/visits.js): visitors, pages, where they came from, and sign-ups.
// Loaded after platform.js and uses its helpers (A, api, esc, $, sideNav, sideLayout).
const RP_TABS = [['overview', 'Overview'], ['now', 'Right now'], ['pages', 'Pages'], ['features', 'Features'], ['actions', 'Actions'], ['people', 'People'], ['times', 'Busiest times'], ['activity', 'Activity log'],
  ['web', 'Overview'], ['webpages', 'Pages'], ['websources', 'Where they come from'], ['webwho', 'Countries & devices']];
const rpWeb = () => rpTab.startsWith('web'); let RW = null; const rwF = { p: '', s: '' }; // the website's reports and what they're narrowed to
const rpF = { days: '30', a: '', u: '', f: '', p: '' }; let RP = null; let rpTab = 'overview'; let rpAsk = 0; let rpAll = false; let rpTimer = null;
const rpTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
const rpNum = (n) => Number(n || 0).toLocaleString('en-US');
const rpS = (n, one, many = one + 's') => `${rpNum(n)} ${n === 1 ? one : many}`;
const rpWhen = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const rpLen = (s) => (s == null ? '—' : s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`);
const rpHour = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const rpDay = (d) => (/^\d{1,2}$/.test(d) ? rpHour(Number(d)) : d.length === 7 ? new Date(d + '-15T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));

function reportsView(main) {
  main.innerHTML = `<div class="head"><div><h1>Reports</h1><p class="sub" style="margin:4px 0 0">${rpWeb() ? 'Visits to your public website.' : `What businesses and their teams do in ${esc(D.settings.productName)}.`}</p></div></div>
${sideNav('Reports', 'rpTab', RP_TABS.map(([k, l]) => [k, l, undefined, rpTab === k]))}<div id="rpBox">${(rpWeb() ? RW : RP) ? '' : '<p class="muted">Loading…</p>'}</div>`;
  sideLayout(main);
  // the two groups in the list: the app, and the website
  const first = $('.set-nav [data-k="web"]', main); first.insertAdjacentHTML('beforebegin', '<div class="set-nav-g">Public website</div>'); $('.set-nav', main).insertAdjacentHTML('afterbegin', '<div class="set-nav-g">In the app</div>');
  const sel = $('.set-pick select', main); const os = [...sel.options]; for (const [l, web] of [['In the app', false], ['Public website', true]]) { const g = document.createElement('optgroup'); g.label = l; g.append(...os.filter((o) => o.value.startsWith('web') === web)); sel.append(g); } sel.value = rpTab;
  if (rpWeb() ? RW : RP) rpDraw(); rpLoad();
}
A.rpTab = (d) => { rpTab = d.k; rpAll = false; reportsView($('#main')); window.scrollTo({ top: 0 }); };
async function rpLoad() {
  clearTimeout(rpTimer); const n = ++rpAsk;
  if (rpWeb()) {
    try { const r = await api('GET', '/api/platform/visits?' + new URLSearchParams({ days: rpF.days, ...rwF, tz: rpTz })); if (n !== rpAsk) return; RW = r; rpDraw(); }
    catch (x) { if (n === rpAsk && $('#rpBox')) $('#rpBox').innerHTML = `<p class="muted">${esc(x.message)}</p>`; }
    return;
  }
  // Right now is about this minute: every feature and page, and it keeps itself up to date while it's open
  const q = rpTab === 'now' ? { days: '1', a: rpF.a } : rpF;
  try { const r = await api('GET', '/api/platform/usage?' + new URLSearchParams({ ...q, tz: rpTz })); if (n !== rpAsk) return; RP = r; rpDraw(); }
  catch (x) { if (n === rpAsk && $('#rpBox')) $('#rpBox').innerHTML = `<p class="muted">${esc(x.message)}</p>`; }
  if (n === rpAsk && rpTab === 'now' && $('#rpBox')) rpTimer = setTimeout(() => { if (rpTab === 'now' && $('#rpBox')) rpLoad(); }, 30e3);
}
const rpSet = (o) => { Object.assign(rpF, o); rpAll = false; if ('days' in o) { if (rpWeb()) RP = null; else RW = null; } rpLoad(); };

// a table: heads, rows of cells ({ h: html, v: value for the CSV } or plain text), and its Download button
let rpTables = {};
function rpTable(id, heads, rows, limit) {
  rpTables[id] = [heads, rows]; const shown = limit ? rows.slice(0, limit) : rows;
  const cell = (c) => (c && c.h !== undefined ? c.h : esc(c));
  return rows.length ? `<div class="tablewrap"><table class="acc"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${shown.map((r) => `<tr>${r.map((c, i) => `<td data-l="${heads[i]}">${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin-bottom:0">Nothing recorded for this choice yet.</p>';
}
const rpCsvBtn = (id) => (rpTables[id][1].length ? `<button type="button" class="btn alt sm" data-act="rpCsv" data-id="${id}">Download CSV</button>` : '');
const rpHead = (title, id) => `<div class="lc-head"><h2>${esc(title)}</h2><div class="acts">${rpCsvBtn(id)}</div></div>`;
A.rpCsv = (d) => {
  const [heads, rows] = rpTables[d.id];
  // names come from sign-ups: a leading = + - @ is quoted so a spreadsheet never runs it as a formula
  const cell = (c) => { const v = c && c.h !== undefined ? c.v : c; const t = typeof v === 'number' ? String(v) : String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&"); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const url = URL.createObjectURL(new Blob([[heads, ...rows].map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = `reports-${d.id}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const rpBar = (n, top) => ({ h: `<div class="us-n"><span>${rpNum(n)}</span><b style="width:${Math.max(2, (n / Math.max(1, top)) * 100)}%"></b></div>`, v: n });
const rpAt = (t) => ({ h: `<span class="sm" style="white-space:nowrap">${rpWhen(t)}</span>`, v: new Date(t).toISOString() });
const rpTime = (s) => ({ h: rpLen(s), v: s });
const rpLink = (act, data, name, sub) => ({ h: `<div><button type="button" class="hc-link" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(name)}</button>${sub ? `<div class="us-path">${esc(sub)}</div>` : ''}</div>`, v: name });

const rpPagesTable = (limit) => { const top = RP.pages.length ? RP.pages[0].views : 1;
  return limit ? rpTable('top-pages', ['Page', 'Views', 'People'], RP.pages.map((p) => [rpLink('rpPage', { p: p.p }, p.name), rpBar(p.views, top), p.people]), limit)
    : rpTable('pages', ['Page', 'Views', 'People', 'Businesses', 'Average time', 'Visits started here', 'Last opened'], RP.pages.map((p) => [rpLink('rpPage', { p: p.p }, p.name, p.p), rpBar(p.views, top), p.people, p.businesses, rpTime(p.time), p.starts, rpAt(p.last)])); };
const rpFeatTable = (limit) => { const top = RP.features.length ? RP.features[0].views + RP.features[0].actions : 1;
  return limit ? rpTable('top-features', ['Feature', 'Uses', 'People'], RP.features.map((f) => [rpLink('rpFeature', { f: f.k }, f.name), rpBar(f.views + f.actions, top), f.people]), limit)
    : rpTable('features', ['Feature', 'Uses', 'Opened', 'Things done', 'People', 'Businesses', 'Last used'], RP.features.map((f) => [rpLink('rpFeature', { f: f.k }, f.name), rpBar(f.views + f.actions, top), f.views, f.actions, f.people, f.businesses, rpAt(f.last)])); };
const rpLog = (id, rows, limit) => rpTable(id, ['When', 'Person', 'Business', 'What', 'Feature', 'On'], rows.map((e) => [rpAt(e.t), rpLink('rpPerson', { u: e.u, a: e.a }, e.name), e.business, e.what, e.feature, e.phone ? 'Phone' : 'Computer']), limit);

function rpStats() {
  const T = RP.totals; const B = RP.before;
  const vs = (k) => { if (!B) return ''; const a = T[k]; const b = B[k]; if (!b) return a ? 'None the period before' : 'Same as before'; const p = Math.round(((a - b) / b) * 100); return p ? `${p > 0 ? '▲' : '▼'} ${rpNum(Math.abs(p))}% vs. before` : 'Same as before'; };
  return `<div class="stats us-stats">${[['People active', 'people'], ['Businesses active', 'businesses'], ['Visits', 'visits'], ['Page views', 'views'], ['Things done', 'actions'], [rpF.p || rpF.f ? 'Time per visit' : 'Average visit', 'visitTime', rpLen]].filter(([, k]) => !(rpF.p && k === 'actions')).map(([l, k, f]) => `<div class="card"><div class="l">${l}</div><div class="v">${(f || rpNum)(T[k])}</div>${B ? `<div class="d">${vs(k)}</div>` : ''}</div>`).join('')}</div>
<p class="muted" style="font-size:13px;margin:-6px 0 16px">${rpS(T.logins, 'login')} · ${T.phone}% on a phone. A visit ends after 30 minutes without doing anything.${B ? ` “Before” is the ${RP.days === 1 ? 'same time yesterday' : `${RP.days} days before these`}.` : ''}</p>`;
}
function rpChart() {
  const top = Math.max(1, ...RP.chart.map((c) => c.views + c.actions)); const per = RP.days === 1 ? 'hour' : RP.days > 92 ? 'month' : 'day';
  return `<div class="card"><h2>Activity by ${per}</h2><div class="us-bars" role="img" aria-label="Activity over time; the most in one ${per} was ${top}">${RP.chart.map((c) => { const n = c.views + c.actions; return `<i data-tip="${esc(rpDay(c.d))}: ${rpS(c.views, 'page view')}, ${rpS(c.actions, 'thing')} done, ${rpS(c.people, 'person', 'people')}"><b style="height:${n ? Math.max(2, (n / top) * 100) : 0}%"></b></i>`; }).join('')}</div>
<div class="us-x"><span>${esc(rpDay(RP.chart[0].d))}</span><span>Most: ${rpNum(top)}</span><span>${esc(rpDay(RP.chart[RP.chart.length - 1].d))}</span></div></div>`;
}
function rpHeat(R = RP, unit = 'use') {
  const top = Math.max(1, ...R.heat.flat());
  return `<div class="card"><h2>Busiest times of the week</h2><div class="us-heat"><span></span>${[0, 6, 12, 18].map((h) => `<span class="h">${rpHour(h)}</span>`).join('')}${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<span>${d}</span>${R.heat[i].map((n, h) => `<i data-tip="${d} ${rpHour(h)}: ${rpS(n, unit)}"${n ? ` style="background:color-mix(in srgb,var(--brand) ${Math.round(15 + (n / top) * 85)}%,var(--surface-2))"` : ''}></i>`).join('')}`).join('')}</div>
<p class="muted" style="font-size:13px;margin-bottom:0">Stronger color means busier. Times are in your time zone (${esc(R.tz.replace(/_/g, ' '))}).</p></div>`;
}
const RP_VIEWS = {
  overview: () => {
    if (rpF.p || rpF.f) { // one page or feature: who uses it, and what they do there
      const top = RP.people.length ? RP.people[0].uses : 1; const w = rpTable('who', ['Person', 'Business', 'Uses', 'Last'], RP.people.map((p) => [rpLink('rpPerson', { u: p.u, a: p.a }, p.name), p.business, rpBar(p.uses, top), rpAt(p.last)]), 50);
      const n = RP.actions.length ? RP.actions[0].n : 1; const d = rpF.p ? '' : rpTable('what', ['Action', 'Times', 'People'], RP.actions.map((x) => [x.label, rpBar(x.n, n), x.people]));
      return `${rpStats()}${rpChart()}<div class="card"><h2>Who uses it</h2>${w}</div>${rpF.p ? '' : `<div class="card"><h2>What they do</h2>${d}</div>`}${rpHeat()}`;
    }
    const p = rpPagesTable(8); const f = rpFeatTable(8);
    return `${rpStats()}${rpChart()}<div class="us-two"><div class="card"><h2>Most popular pages</h2>${p}<p style="margin-bottom:0"><button type="button" class="btn alt sm" data-act="rpTab" data-k="pages">See all pages</button></p></div>
<div class="card"><h2>Most used features</h2>${f}<p style="margin-bottom:0"><button type="button" class="btn alt sm" data-act="rpTab" data-k="features">See all features</button></p></div></div>`; },
  now: () => { const five = RP.active.filter((e) => Date.now() - e.t < 5 * 60e3).length; const t = rpLog('right-now', RP.active);
    return `<div class="card"><h2>Right now</h2><div class="us-live">${rpNum(five)}</div><p class="muted" style="margin-top:4px">${five === 1 ? 'person' : 'people'} active in the last 5 minutes · ${rpNum(RP.active.length)} in the last 30</p></div>
<div class="card"><h2>The last thing each person did</h2>${t}<p class="muted" style="font-size:13px;margin-bottom:0">Updates by itself every 30 seconds.</p></div>`; },
  pages: () => { const t = rpPagesTable();
    return `<div class="card">${rpHead('Most popular pages', 'pages')}<p class="muted" style="font-size:13px;margin-top:0">Choose a page to see who opens it and when. Average time is how long people stay before doing the next thing.</p>${t}</div>`; },
  features: () => { const t = rpFeatTable();
    return `<div class="card">${rpHead('Most used features', 'features')}<p class="muted" style="font-size:13px;margin-top:0">Pages opened and things done (added, saved, sent…), added together. Choose a feature to see who uses it and when.</p>${t}
${RP.unused.length ? `<h3 class="hc-h3" style="margin-top:16px">Not used in this period</h3><div class="chips">${RP.unused.map((n) => `<span class="pf-chip">${esc(n)}</span>`).join('')}</div>` : ''}</div>`; },
  actions: () => { const top = RP.actions.length ? RP.actions[0].n : 1; const t = rpTable('actions', ['Action', 'Times', 'Feature', 'People', 'Last'], RP.actions.map((x) => [x.label, rpBar(x.n, top), x.feature, x.people, rpAt(x.last)]));
    return `<div class="card">${rpHead('What people do most', 'actions')}${t}</div>`; },
  people: () => { const top = RP.people.length ? RP.people[0].uses : 1; const t = rpTable('people', ['Person', 'Business', 'Uses', 'Visits', 'Days active', 'Uses most', 'Last active'], RP.people.map((p) => [rpLink('rpPerson', { u: p.u, a: p.a }, p.name), p.business, rpBar(p.uses, top), p.visits, p.days, p.top.join(', '), rpAt(p.last)]));
    return `<div class="card">${rpHead('Most active people', 'people')}${t}</div>`; },
  times: () => rpHeat() + rpChart(),
  activity: () => { const t = rpLog('activity', RP.recent, rpAll ? 0 : 50);
    return `<div class="card">${rpHead('Activity log', 'activity')}<p class="muted" style="font-size:13px;margin-top:0">The latest ${rpNum(RP.recent.length)}. Choose a person, page or feature to narrow it down.</p>${t}${!rpAll && RP.recent.length > 50 ? '<p style="margin-bottom:0"><button type="button" class="btn alt sm" data-act="rpMore">Show more</button></p>' : ''}</div>`; },
};
function rpDraw() {
  if (rpWeb()) return rwDraw();
  const box = $('#rpBox'); if (!box || !RP) return; rpTables = {};
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
  const accts = [...D.accounts].sort((x, y) => x.name.localeCompare(y.name)); const one = rpF.u && RP.people.find((p) => p.u === rpF.u);
  const chip = (label, clear) => `<span class="pf-chip">${esc(label)} <button type="button" class="linkish" data-act="rpClear" data-k="${clear}">Clear</button></span>`;
  const nowTab = rpTab === 'now'; const lists = rpTab === 'pages' || rpTab === 'features'; // these always list every page or feature
  box.innerHTML = `<div class="us-f">${nowTab ? '' : `<select data-rp="days" aria-label="Period">${[['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months']].map(([v, l]) => opt(v, l, rpF.days)).join('')}</select>`}
<select data-rp="a" aria-label="Business">${opt('', 'All businesses', rpF.a)}${accts.map((a) => opt(a.id, a.name, rpF.a)).join('')}</select>
${nowTab ? '' : `${rpF.u ? chip(one ? one.name : 'One person', 'u') : ''}${rpF.p && !lists ? chip(`Page: ${(RP.pages.find((p) => p.p === rpF.p) || { name: rpF.p }).name}`, 'p') : ''}${rpF.f && !lists ? chip(`Feature: ${(RP.features.find((f) => f.k === rpF.f) || { name: rpF.f }).name}`, 'f') : ''}`}
<button type="button" class="btn alt sm" data-act="rpRefresh">Refresh</button></div>
${RP_VIEWS[rpTab]()}
${RP.since ? `<p class="muted" style="font-size:13px">Recording started ${esc(new Date(RP.since).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }))}. Any internet connection you’ve opened Alpha from in the last 30 days isn’t counted.</p>` : ''}<div class="us-tip" hidden></div>`;
  box.querySelectorAll('[data-rp]').forEach((s) => s.addEventListener('change', () => rpSet({ [s.dataset.rp]: s.value, ...(s.dataset.rp === 'a' ? { u: '' } : {}) })));
  rpTips(box);
}
function rpTips(box) {
  const tip = $('.us-tip', box);
  box.onpointerover = box.onpointermove = (e) => { const t = e.target.closest('[data-tip]'); tip.hidden = !t; if (!t) return; tip.textContent = t.dataset.tip; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 12)) + 'px'; tip.style.top = Math.max(8, e.clientY - 42) + 'px'; };
  box.onpointerleave = () => { tip.hidden = true; };
}
A.rpRefresh = () => rpLoad();
A.rpMore = () => { rpAll = true; rpDraw(); };
// choosing a page, feature or person narrows every report to it, and opens the Overview (a person: their activity)
const rpGo = (o, k) => { Object.assign(rpF, o); rpTab = k; rpAll = false; RP = null; reportsView($('#main')); window.scrollTo({ top: 0 }); };
A.rpPage = (d) => rpGo({ p: d.p, f: '' }, 'overview');
A.rpFeature = (d) => rpGo({ f: d.f, p: '' }, 'overview');
A.rpPerson = (d) => rpGo({ u: d.u, a: d.a }, 'activity');
A.rpClear = (d) => rpSet({ [d.k]: '', ...(d.k === 'u' ? { a: '' } : {}) });

/* ===== the public website ===== */
function rwStats() {
  const T = RW.totals; const B = RW.before; const diff = (a, b) => { if (!b) return a ? 'None the period before' : 'Same as before'; const p = Math.round(((a - b) / b) * 100); return p ? `${p > 0 ? '▲' : '▼'} ${rpNum(Math.abs(p))}% vs. before` : 'Same as before'; };
  return `<div class="stats us-stats">${[['Visitors', 'visitors'], ['Visits', 'visits'], ['Page views', 'views'], ['Sign-ups', 'signups'], ['Left after one page', 'bounce', (x) => x + '%'], ['Average time on site', 'visitTime', rpLen]].map(([l, k, f]) => `<div class="card"><div class="l">${rwF.p && k === 'visitTime' ? 'Time on this page' : l}</div><div class="v">${(f || rpNum)(T[k])}</div>${B ? `<div class="d">${diff(T[k], B[k])}</div>` : ''}</div>`).join('')}</div>
<p class="muted" style="font-size:13px;margin:-6px 0 16px"><strong>${rpNum(RW.live.five)}</strong> on the site in the last 5 minutes · ${rpNum(RW.live.thirty)} in the last 30. Someone who comes back another day counts as a new visitor. Bots, and any internet connection you’ve opened Alpha from in the last 30 days, aren’t counted.${B ? ` “Before” is the ${RW.days === 1 ? 'same time yesterday' : `${RW.days} days before these`}.` : ''}</p>`;
}
function rwChart() {
  const top = Math.max(1, ...RW.chart.map((c) => c.visitors)); const per = RW.days === 1 ? 'hour' : RW.days > 92 ? 'month' : 'day';
  return `<div class="card"><h2>Visitors by ${per}</h2><div class="us-bars" role="img" aria-label="Visitors over time; the most in one ${per} was ${top}">${RW.chart.map((c) => `<i data-tip="${esc(rpDay(c.d))}: ${rpS(c.visitors, 'visitor')}, ${rpS(c.views, 'page view')}, ${rpS(c.signups, 'sign-up')}"><b style="height:${c.visitors ? Math.max(2, (c.visitors / top) * 100) : 0}%"></b></i>`).join('')}</div>
<div class="us-x"><span>${esc(rpDay(RW.chart[0].d))}</span><span>Most: ${rpNum(top)}</span><span>${esc(rpDay(RW.chart[RW.chart.length - 1].d))}</span></div></div>`;
}
const rwCountry = (c) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c) || c; } catch (e) { return c; } };
// sources, campaigns, countries and devices all have the same columns
function rwGroup(id, head, rows, name, limit) {
  const top = rows.length ? rows[0].visits : 1;
  return limit ? rpTable(id, [head, 'Visits', 'Sign-ups'], rows.map((r) => [name(r), rpBar(r.visits, top), r.signups]), limit)
    : rpTable(id, [head, 'Visits', 'Visitors', 'Page views', 'Left after one page', 'Sign-ups'], rows.map((r) => [name(r), rpBar(r.visits, top), r.visitors, r.views, { h: r.bounce + '%', v: r.bounce }, r.signups]));
}
const rwSource = (r) => rpLink('rwSource', { s: r.k }, r.k);
function rwPagesTable(limit) {
  const top = RW.pages.length ? RW.pages[0].views : 1;
  return limit ? rpTable('top-website-pages', ['Page', 'Views', 'Visitors'], RW.pages.map((p) => [rpLink('rwPage', { p: p.p }, p.name), rpBar(p.views, top), p.visitors]), limit)
    : rpTable('website-pages', ['Page', 'Views', 'Visitors', 'Average time', 'Visits started here', 'Visits ended here'], RW.pages.map((p) => [rpLink('rwPage', { p: p.p }, p.name, p.p), rpBar(p.views, top), p.visitors, rpTime(p.time), p.starts, p.ends]));
}
const RW_VIEWS = {
  web: () => { const p = rwPagesTable(8); const s = rwGroup('top-sources', 'Source', RW.sources, rwSource, 8);
    return `${rwStats()}${rwChart()}<div class="us-two">${rwF.p ? '' : `<div class="card"><h2>Most popular pages</h2>${p}<p style="margin-bottom:0"><button type="button" class="btn alt sm" data-act="rpTab" data-k="webpages">See all pages</button></p></div>`}
<div class="card"><h2>Where they come from</h2>${s}<p style="margin-bottom:0"><button type="button" class="btn alt sm" data-act="rpTab" data-k="websources">See all sources</button></p></div></div>${rpHeat(RW, 'visit')}`; },
  webpages: () => { const t = rwPagesTable(); return `<div class="card">${rpHead('Most popular pages', 'website-pages')}<p class="muted" style="font-size:13px;margin-top:0">Choose a page to see where its visitors come from. Average time is how long the page was on screen.</p>${t}</div>`; },
  websources: () => { const s = rwGroup('website-sources', 'Source', RW.sources, rwSource); const c = rwGroup('website-campaigns', 'Campaign', RW.campaigns, (r) => r.k);
    return `<div class="card">${rpHead('Where they come from', 'website-sources')}<p class="muted" style="font-size:13px;margin-top:0">The site, search engine or app with the link they followed. Direct: they typed the address, used a bookmark, or the app they came from doesn’t say.</p>${s}</div>
<div class="card">${rpHead('Campaigns', 'website-campaigns')}<p class="muted" style="font-size:13px;margin-top:0">To follow a post, flyer or ad, add a tag to the link you share, like <code>?utm_source=facebook&amp;utm_campaign=spring-sale</code>.</p>${c}</div>`; },
  webwho: () => { const c = rwGroup('website-countries', 'Country', RW.countries, (r) => rwCountry(r.k)); const d = rwGroup('website-devices', 'Device', RW.devices, (r) => (r.k === 'm' ? 'Phone or tablet' : 'Computer'));
    return `<div class="card">${rpHead('Countries', 'website-countries')}${c}</div><div class="card">${rpHead('Devices', 'website-devices')}${d}</div>`; },
};
function rwDraw() {
  const box = $('#rpBox'); if (!box || !RW) return; rpTables = {};
  const chip = (label, k) => `<span class="pf-chip">${esc(label)} <button type="button" class="linkish" data-act="rwClear" data-k="${k}">Clear</button></span>`;
  const list = rpTab === 'webpages'; // always lists every page
  box.innerHTML = `<div class="us-f"><select data-rp="days" aria-label="Period">${[['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months']].map(([v, l]) => `<option value="${v}" ${v === rpF.days ? 'selected' : ''}>${l}</option>`).join('')}</select>
${rwF.p && !list ? chip(`Page: ${(RW.pages.find((p) => p.p === rwF.p) || { name: rwF.p }).name}`, 'p') : ''}${rwF.s ? chip(`From: ${rwF.s}`, 's') : ''}<button type="button" class="btn alt sm" data-act="rpRefresh">Refresh</button></div>
${RW_VIEWS[rpTab]()}<p class="muted" style="font-size:13px">${RW.since ? `Recording started ${esc(new Date(RW.since).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }))}.` : 'No visits recorded yet. They show up here as people open your website.'}</p><div class="us-tip" hidden></div>`;
  $('[data-rp]', box).addEventListener('change', (e) => rpSet({ days: e.target.value })); rpTips(box);
}
const rwGo = (o) => { Object.assign(rwF, o); rpTab = 'web'; RW = null; reportsView($('#main')); window.scrollTo({ top: 0 }); };
A.rwPage = (d) => rwGo({ p: d.p });
A.rwSource = (d) => rwGo({ s: d.s });
A.rwClear = (d) => { rwF[d.k] = ''; rpLoad(); };
