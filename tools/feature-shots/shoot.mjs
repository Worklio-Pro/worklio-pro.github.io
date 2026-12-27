// Takes the Features page screenshots (public/img/features/*.webp) from a local demo app filled by seed.mjs.
//   node tools/feature-shots/shoot.mjs [name ...]      (no names: all of them)
// The demo app must already be running at FS_URL (default http://localhost:3013). See README.md.
// Uses puppeteer-core from tools/help-video (npm install there once) and your Google Chrome.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const here = path.dirname(new URL(import.meta.url).pathname);
const require = createRequire(path.join(here, '../help-video/package.json'));
const puppeteer = require('puppeteer-core');
const BASE = process.env.FS_URL || 'http://localhost:3013';
const OUT = path.resolve(here, '../../public/img/features');
const LOGIN = JSON.parse(fs.readFileSync(path.join(here, 'demo-login.json'), 'utf8'));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const api = async (p) => (await fetch(BASE + p, { headers: { cookie } })).json();
let cookie = '';
{ const r = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: LOGIN.email, password: LOGIN.password }) });
  cookie = (r.headers.getSetCookie() || []).map((c) => c.split(';')[0]).join('; '); if (!r.ok) throw new Error('login failed: ' + r.status); }
await fetch(BASE + '/api/auth/tour', { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ done: true }) }); // no welcome tour
const quotes = await api('/api/quotes'); const invoices = await api('/api/invoices'); const clients = await api('/api/clients');
const byNum = (list, n) => list.find((x) => x.number === n);

// name → [path, width, height, options]; client pages (signed out) are narrower, the crew app is a phone
const SHOTS = {
  overview: ['/', 1440, 900],
  quotes: [() => '/quotes/view?id=' + byNum(quotes, 'Q-1001').id, 1440, 900],
  approval: [() => '/p/quote/' + byNum(quotes, 'Q-1001').token, 820, 700, { client: true }],
  calendar: ['/calendar', 1440, 900, { before: (page) => page.click('[aria-label="Next"], [title="Next"]').catch(() => clickText(page, '›')) }], // next week has more booked
  jobs: ['/jobs', 1440, 900],
  mobile: [() => '/jobs/edit?id=' + 'j2010', 390, 844, { phone: true }],
  invoices: [() => '/invoices/view?id=' + byNum(invoices, 'INV-3004').id, 1440, 900],
  payments: [() => '/pay/' + byNum(invoices, 'INV-3005').token, 820, 760, { client: true }],
  portal: [() => '/client-portal?c=' + clients.find((c) => c.name === 'Hannah Brooks').portalToken, 1280, 800, { client: true, before: (page) => clickText(page, 'Invoices') }],
  booking: ['/book', 820, 890, { client: true }],
  clients: ['/clients', 1440, 900, { before: (page) => clickText(page, 'All') }],
  gallery: ['/project-gallery', 1440, 900],
  team: ['/team', 1440, 900],
  services: ['/services', 1440, 900],
  expenses: ['/expenses', 1440, 900],
  reports: ['/reports', 1440, 900],
  messages: ['/messages', 1440, 900, { before: (page) => clickText(page, 'Samir Patel') }],
  campaigns: ['/marketing/email/view?id=cmp1', 1440, 900],
  design: ['/design-center/edit?id=design01', 1440, 900, { before: (page) => page.evaluate(() => dispatchEvent(new Event('resize'))) }] /* fills the space the hidden Beta bar leaves */,
  'design-rack': ['/design-center/edit?id=design01', 1440, 900, { before: (page) => page.click('[data-view="rack"]') }],
  'design-price': ['/design-center/edit?id=design01', 1440, 900, { before: (page) => page.click('.dc-vt [data-view="price"]') }],
  'design-client': [() => '/p/design/demodesignshare000000000', 390, 844, { client: true, phone: true }],
};
// click the smallest visible element with these words
const clickText = (page, text) => page.evaluate((t) => { const m = [...document.querySelectorAll('a, button, li, [role=button], [data-id], div')].filter((e) => e.offsetParent && e.textContent.includes(t)); const e = m.find((x) => !m.some((o) => o !== x && x.contains(o))); (e.closest('a, button, li, [role=button], [data-id]') || e).click(); }, text);
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, timeout: 90000, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--lang=en-US'] });
const settle = async (page) => { await page.waitForNetworkIdle({ idleTime: 400, timeout: 10000 }).catch(() => {}); await new Promise((r) => setTimeout(r, 700)); };
for (const name of want) {
  const [p, w, h, o = {}] = SHOTS[name];
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
  if (o.phone) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: !!o.phone, hasTouch: !!o.phone });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (!o.client) await page.setCookie(...cookie.split('; ').map((c) => { const i = c.indexOf('='); return { name: c.slice(0, i), value: c.slice(i + 1), url: BASE }; }));
  await page.goto(BASE + (typeof p === 'function' ? p() : p), { waitUntil: 'load', timeout: 60000 }); await settle(page);
  // no first-run pop-ups, banners or the help chat bubble in the picture
  await page.addStyleTag({ content: '.toast,.banner-verify,#chat-bubble,.chat-launch,[data-chat],.howto-tile,#hmSetup,.ec-note,#installBar,.mx-promo,.beta-bar,.dc-lg{display:none!important}' }).catch(() => {});
  if (o.before) await o.before(page);
  await settle(page);
  await page.screenshot({ path: path.join(OUT, name + '.webp'), type: 'webp', quality: 82 });
  console.log('✓', name); await ctx.close();
}
await browser.close();
