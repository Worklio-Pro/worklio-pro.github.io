// Makes one narrated help video from a script in scripts/<id>.mjs:  node record.mjs <id> [--keep]
// Needs the demo app running (see README.md). Writes public/video/help/<id>.mp4, .jpg (poster) and .vtt (captions).
//
// A script exports { title, start, scenes }. Each scene:
//   say:    the narration (one or two sentences)
//   before: async (h) => { ... }  run first: go to a page, type, open things (h is the helper below)
//   point:  what to ring and point at in this shot: a CSS selector, { text: 'Save' } (a button or link by its words),
//           or { sel, text } (an element matching sel that contains text). Leave out for a plain shot.
//   click:  true → click `point` after the shot (the next scene shows what happened)
//   after:  async (h) => { ... }  run after the shot
//   scroll: a selector to scroll into view (centred) before the shot
// Script-wide options:
//   phone: true   film the app as an iPhone (390 × 844) and show each shot as a phone on the 1920 × 1080 frame
//   ai: { … }     a stand-in AI answer (ai-stub.mjs) for features that ask Claude, like Snap to quote: the demo has no AI key,
//                 so the app's own code gets this fixed answer and builds the result from it, as it would from a real one
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import ffmpegPath from 'ffmpeg-static';
import { speak } from './tts.mjs';
import { BASE, DEMO } from './seed.mjs';
import { startApp, stopApp, freshRun } from './app.mjs';
import { startAiStub } from './ai-stub.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const OUT_DIR = path.resolve(here, '../../public/video/help');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const W = 1600, H = 900, SCALE = 1.2; // shots are 1920 × 1080 (1600 wide so line item fields show their numbers)
const LEAD = 0.45, TAIL = 0.75; // seconds of quiet before and after each line (captions follow the voice)

const id = process.argv[2]; if (!id) { console.error('usage: node record.mjs <id>'); process.exit(1); }
const script = (await import(path.join(here, 'scripts', id + '.mjs'))).default;
const work = path.join(here, 'out', id); fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });

const CARDS_ONLY = process.argv.includes('--cards'); // node record.mjs <id> --cards: just the title and end cards, in out/<id>/
const stub = script.ai && !CARDS_ONLY ? await startAiStub(script.ai) : null;
const app = CARDS_ONLY ? null : await startApp(freshRun(), stub ? stub.env : {}); // a fresh copy of the demo business for this take
process.on('exit', () => { try { stub && stub.close(); } catch { /* gone */ } });
process.on('exit', () => { try { app && app.kill(); } catch { /* gone */ } });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: W, height: H, deviceScaleFactor: SCALE }, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--lang=en-US'] });
const page = await browser.newPage();
page.on('dialog', async (d) => { console.log(`\n[dialog] ${d.message()}`); await d.accept(); }); // a "Save anyway?" would freeze the take: log it and go on
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// staged answers for things the demo can't do for real (like a business's Stripe setup): h.mock('/api/integrations', { stripe: {...} })
// merges that into the app's own answer for any request whose address contains the text. Kept in sessionStorage, so it lasts across pages.
await page.evaluateOnNewDocument(() => {
  const merge = (a, b) => { if (!b || typeof b !== 'object' || Array.isArray(b) || !a || typeof a !== 'object') return b; const o = { ...a }; for (const k of Object.keys(b)) o[k] = merge(a[k], b[k]); return o; };
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const r = await real(input, init); const url = typeof input === 'string' ? input : input.url;
    let mocks = []; try { mocks = JSON.parse(sessionStorage.getItem('hvMocks') || '[]'); } catch { /* none */ }
    const m = (!init || !init.method || init.method === 'GET') && mocks.find((x) => url.includes(x.match)); if (!m || !r.ok) return r;
    const body = merge(await r.clone().json(), m.patch);
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
});

// ---- helpers the scripts use ----
const find = async (t) => {
  if (!t) return null;
  if (typeof t === 'string') return page.waitForSelector(t, { visible: true, timeout: 8000 });
  const sel = t.sel || 'button, a, [role=button], [role=tab], label, summary, .mi';
  // the smallest visible element that matches (not a container that happens to include the words)
  const h = await page.waitForFunction((sel, text) => { const m = [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null && e.textContent.replace(/\s+/g, ' ').trim().includes(text)); return m.find((e) => !m.some((o) => o !== e && e.contains(o))) || null; }, { timeout: 8000 }, sel, t.text);
  return h.asElement();
};
const h = {
  page, wait,
  // a page as the client sees it (signed out), then back to the business: h.asClient('/pay/…') … h.asOwner()
  asClient: async (p) => { h._cookies = await page.cookies(); if (h._cookies.length) await page.deleteCookie(...h._cookies); await h.go(p); },
  asOwner: async () => { if (h._cookies && h._cookies.length) await page.setCookie(...h._cookies); h._cookies = null; },
  go: async (p) => { await page.goto(BASE + p, { waitUntil: 'load', timeout: 90000 }); await settle(); },
  click: async (t) => { const e = await find(t); await e.click(); await settle(); },
  type: async (t, text, { clear = true, blur = false } = {}) => { const e = await find(t); await e.click({ clickCount: clear ? 3 : 1 }); await page.keyboard.type(text, { delay: 8 }); if (blur) await e.evaluate((el) => { el.dispatchEvent(new Event('change', { bubbles: true })); el.blur(); }); await wait(250); },
  press: async (k) => { await page.keyboard.press(k); await settle(); },
  pick: async (t, text) => { const e = await find(t); await e.click({ clickCount: 3 }); await page.keyboard.type(text, { delay: 8 }); await wait(500); await page.keyboard.press('ArrowDown').catch(() => {}); await page.keyboard.press('Enter'); await settle(); },
  select: async (sel, value) => { await page.select(sel, value); await settle(); },
  eval: (fn, ...a) => page.evaluate(fn, ...a),
  mock: (match, patch) => page.evaluate((m, p) => { const l = JSON.parse(sessionStorage.getItem('hvMocks') || '[]').filter((x) => x.match !== m); if (p) l.push({ match: m, patch: p }); sessionStorage.setItem('hvMocks', JSON.stringify(l)); }, match, patch),
  // the app's own API, signed in as the demo owner (for setup the video doesn't show, like marking a quote sent)
  api: (method, p, body) => page.evaluate(async (m, p, b) => { const r = await fetch(p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); if (!r.ok) throw new Error(m + ' ' + p + ' → ' + r.status); return r.json(); }, method, p, body),
  // choose files in a file box (paths relative to tools/help-video, e.g. '../../public/img/industries/lawn-care.jpg')
  upload: async (sel, ...files) => { const e = await page.waitForSelector(sel, { timeout: 8000 }); await e.uploadFile(...files.map((f) => path.resolve(here, f))); await settle(); await wait(600); },
  scroll: async (t) => { const e = await find(t); await e.evaluate((el) => el.scrollIntoView({ block: 'center' })); await wait(300); },
  top: async () => { await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll('main, #main, .modal-body').forEach((m) => { m.scrollTop = 0; }); }); await wait(200); },
};
async function settle() { await page.waitForNetworkIdle({ idleTime: 300, timeout: 8000 }).catch(() => {}); await wait(350); }

// the ring and pointer drawn into a shot (removed again after it)
async function mark(t) {
  const e = await find(t); if (!e) return;
  await e.evaluate((el) => { const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 110) el.scrollIntoView({ block: 'center' }); }); await wait(250); // clear of the top bar and the Save bar
  const r = await e.boundingBox(); if (!r) return;
  await page.evaluate(({ x, y, width, height }) => {
    const pad = 6; const d = document.createElement('div'); d.id = '__hv';
    d.innerHTML = `<div style="position:fixed;left:${x - pad}px;top:${y - pad}px;width:${width + pad * 2}px;height:${height + pad * 2}px;border:3px solid #ff7a1a;border-radius:10px;box-shadow:0 0 0 6px rgba(255,122,26,.22);z-index:2147483646;pointer-events:none"></div>
<svg width="30" height="30" viewBox="0 0 24 24" style="position:fixed;left:${x + width / 2 - 4}px;top:${y + height / 2 - 2}px;z-index:2147483647;pointer-events:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))"><path d="M4 2l16 9-7 1.6L9.8 20z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    document.body.appendChild(d);
  }, r);
}
const unmark = () => page.evaluate(() => document.getElementById('__hv')?.remove());

// a title or end card, drawn as a page in the style of the Good / Better / Best video: light background, the W logo and
// "Worklio Pro" top left, a blue HOW-TO label, a big navy title, a grey summary, and up to three cards on the right
// (side: [{ label, value, on: true (blue ring), tag: 'Recommended' }])
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(here, 'assets/w.png')).toString('base64');
const escH = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
// phone mode: the app filmed as an iPhone; desktop size again for the cards and the phone frame
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const PW = 390, PH = 844;
const desktopView = () => page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
const phoneView = async () => {
  // an iPhone never offers the browser's own install prompt (Chrome does, even headless): without it the app shows the iPhone's steps
  await page.evaluateOnNewDocument(() => window.addEventListener('beforeinstallprompt', (e) => { e.stopImmediatePropagation(); e.preventDefault(); }, true));
  await page.setUserAgent(IPHONE_UA); await page.setViewport({ width: PW, height: PH, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); };
// a phone shot on the video frame: the screen in a dark phone body, centred on the cards' light background
async function phoneFrame(shot, file) {
  const p2 = await browser.newPage(); await p2.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
  const img = 'data:image/png;base64,' + fs.readFileSync(shot).toString('base64'); const sh = 800, sw = Math.round(sh * PW / PH);
  await p2.setContent(`<html><body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(160deg,#f6f8fc 0%,#eef3fb 55%,#e3ecfb 100%);font-family:'Helvetica Neue',Helvetica,Arial,sans-serif">
<div style="position:absolute;left:37px;top:44px;display:flex;align-items:center;gap:16px;color:#0b2a55"><img src="${LOGO}" style="height:40px"><span style="font-size:36px;font-weight:700;letter-spacing:-.3px">Worklio Pro</span></div>
<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:14px;background:#111827;border-radius:58px;box-shadow:0 30px 70px rgba(15,42,84,.28),0 0 0 2px #2b3445 inset">
<img src="${img}" style="display:block;width:${sw}px;height:${sh}px;border-radius:44px"></div></body></html>`);
  await wait(150); await p2.screenshot({ path: file }); await p2.close();
}
async function card(file, { eyebrow = 'HOW-TO', title, summary = '', side = [] }) {
  const rows = side.map((r) => `<div style="display:flex;align-items:center;gap:14px;padding:${r.on ? '30px 34px' : '28px 32px'};margin:${r.on ? '0 -10px' : '0'};background:#fff;border-radius:18px;
border:${r.on ? '3px solid #1d8cff' : '1px solid rgba(15,42,84,.06)'};box-shadow:0 10px 30px rgba(30,60,120,.10)">
<b style="font-size:36px;color:#0b2a55;font-weight:750">${escH(r.label)}</b>${r.tag ? `<span style="background:#1d8cff;color:#fff;font-size:19px;font-weight:700;padding:6px 14px;border-radius:999px">${escH(r.tag)}</span>` : ''}
<span style="margin-left:auto;font-size:36px;font-weight:750;color:#1b3a63">${escH(r.value)}</span></div>`).join('<div style="height:24px"></div>');
  await page.setContent(`<html><body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(160deg,#f6f8fc 0%,#eef3fb 55%,#e3ecfb 100%);
font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:#0b2a55;position:relative">
<div style="position:absolute;left:37px;top:44px;display:flex;align-items:center;gap:16px"><img src="${LOGO}" style="height:40px"><span style="font-size:36px;font-weight:700;letter-spacing:-.3px">Worklio Pro</span></div>
<div style="position:absolute;left:37px;top:212px;width:${side.length ? 930 : 1400}px">
<div style="color:#1d8cff;font-size:25px;font-weight:700;letter-spacing:2px">${escH(eyebrow)}</div>
<h1 style="margin:22px 0 0;font-size:${title.length > 34 ? 82 : 96}px;line-height:1.02;font-weight:800;letter-spacing:-2px">${escH(title)}</h1>
${summary ? `<p style="margin:34px 0 0;font-size:31px;line-height:1.45;color:#4a5f7d">${escH(summary)}</p>` : ''}</div>
${side.length ? `<div style="position:absolute;left:1058px;top:195px;width:490px">${rows}</div>` : ''}</body></html>`);
  if (script.phone) await desktopView();
  await wait(150); await page.screenshot({ path: file });
}

if (CARDS_ONLY) {
  await card(path.join(work, 'title.png'), { title: script.title, summary: script.summary, side: script.side || [] });
  await card(path.join(work, 'end.png'), { eyebrow: 'MORE HOW-TO VIDEOS', title: 'Find more help in the Help Center', summary: 'Step-by-step articles and videos at workliopro.com/help' });
  await browser.close(); console.log('cards in out/' + id); process.exit(0);
}
// ---- log in to the demo app ----
await page.goto(BASE + '/login', { waitUntil: 'load', timeout: 90000 });
await page.evaluate(async (d) => { await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: d.email, password: d.password }) }); }, DEMO);

// ---- shots and voice ----
const shots = []; // { img, wav, secs, say }
const DRY = process.argv.includes('--dry'); // node record.mjs <id> --dry: walk through the screens only (no voice, no video), to check a script fast
const voice = async (n, say) => { if (DRY) return { wav: null, secs: 1 }; const wav = path.join(work, `v${n}.wav`); const secs = await speak(say, wav); return { wav, secs }; };
await card(path.join(work, 's0.png'), { title: script.title, summary: script.summary, side: script.side || [] });
shots.push({ img: path.join(work, 's0.png'), ...(await voice(0, script.intro || script.title + '.')), say: script.intro || script.title + '.' });
if (script.phone) await phoneView();
if (script.start) await h.go(script.start);
let n = 1;
for (const s of script.scenes) {
  try {
    if (s.before) await s.before(h);
    if (s.scroll) await h.scroll(s.scroll);
    if (s.point) await mark(s.point);
    const img = path.join(work, `s${n}.png`);
    if (script.phone) { const raw = path.join(work, `p${n}.png`); await page.screenshot({ path: raw }); await phoneFrame(raw, img); } else await page.screenshot({ path: img });
    if (s.point) await unmark();
    shots.push({ img, ...(await voice(n, s.say)), say: s.say });
    if (s.click && s.point) await h.click(s.point);
    if (s.after) await s.after(h);
  } catch (e) { console.error(`scene ${n} ("${s.say.slice(0, 50)}…"): ${e.message}`); await page.screenshot({ path: path.join(work, `fail${n}.png`) }); await browser.close(); await stopApp(app); process.exit(1); }
  process.stdout.write(`scene ${n}/${script.scenes.length}\r`); n++;
}
const endSay = script.outro || 'Find more how-to videos and articles in Worklio Pro’s Help Center.';
await card(path.join(work, `s${n}.png`), { eyebrow: 'MORE HOW-TO VIDEOS', title: 'Find more help in the Help Center', summary: 'Step-by-step articles and videos at workliopro.com/help' });
shots.push({ img: path.join(work, `s${n}.png`), ...(await voice(n, endSay)), say: endSay });
await browser.close(); await stopApp(app); if (stub) stub.close();
if (DRY) { console.log(`\n${id}: all ${script.scenes.length} scenes ran (shots in out/${id}/)`); process.exit(0); }

// ---- the video: each shot held for its line, with a short fade between shots ----
const FADE = 0.35;
const durs = shots.map((s) => LEAD + s.secs + TAIL);
const args = ['-y', '-hide_banner', '-loglevel', 'error'];
shots.forEach((s, i) => args.push('-loop', '1', '-framerate', '15', '-t', String(durs[i] + FADE), '-i', s.img));
shots.forEach((s) => args.push('-i', s.wav));
const k = shots.length; let f = ''; let last = '[0:v]'; let off = 0;
shots.forEach((s, i) => { f += `[${i}:v]scale=1920:1080,format=yuv420p,setsar=1[v${i}];`; });
last = '[v0]';
for (let i = 1; i < k; i++) { off += durs[i - 1]; f += `${last}[v${i}]xfade=transition=fade:duration=${FADE}:offset=${off.toFixed(3)}[x${i}];`; last = `[x${i}]`; }
shots.forEach((s, i) => { f += `[${k + i}:a]aresample=48000,adelay=${Math.round(LEAD * 1000)}:all=1,apad=whole_dur=${(durs[i]).toFixed(3)}[a${i}];`; });
f += shots.map((s, i) => `[a${i}]`).join('') + `concat=n=${k}:v=0:a=1[aout]`;
const mp4 = path.join(OUT_DIR, id + '.mp4');
args.push('-filter_complex', f, '-map', last, '-map', '[aout]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-r', '15', '-tune', 'stillimage', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-t', String(durs.reduce((a, b) => a + b, 0)), mp4);
execFileSync(ffmpegPath, args, { stdio: 'inherit' });
// poster: the first app shot; captions: each line while it's spoken
execFileSync(ffmpegPath, ['-y', '-hide_banner', '-loglevel', 'error', '-i', shots[Math.min(1, k - 1)].img, '-vf', 'scale=1280:720', '-q:v', '4', path.join(OUT_DIR, id + '.jpg')]);
const ts = (t) => { const ms = Math.round(t * 1000); const p = (v, n = 2) => String(v).padStart(n, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`; };
let t0 = 0; let vtt = 'WEBVTT\n\n';
shots.forEach((s, i) => { vtt += `${i + 1}\n${ts(t0 + LEAD)} --> ${ts(t0 + LEAD + s.secs)}\n${s.say}\n\n`; t0 += durs[i]; });
fs.writeFileSync(path.join(OUT_DIR, id + '.vtt'), vtt);
if (!process.argv.includes('--keep') && !DRY) fs.rmSync(work, { recursive: true, force: true });
const mb = (fs.statSync(mp4).size / 1048576).toFixed(1);
console.log(`\n${id}.mp4: ${t0.toFixed(0)} s, ${mb} MB`);
