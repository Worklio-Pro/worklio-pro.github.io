// The application's own logo (platform console → Settings → Logo): shown on the home, pricing, checkout and help center pages,
// the platform console, account login pages and sidebars (when a business has no logo of its own) and in the platform's emails.
// The app icon (Settings → Your product → App icon) is the browser-tab and home-screen icon of the public pages, the Help Center
// and Alpha, and of every business's app.
// Files live in <DATA_DIR>/brand and are served at /brand/<file> on every address.
const fs = require('fs');
const path = require('path');
const tenancy = require('./tenancy');

const DIR = path.join(tenancy.DATA_DIR, 'brand');
const FILE_RE = /^\/brand\/((?:logo(?:-dark)?|icon|media)-\d+\.(png|jpg|gif|webp|svg))$/; // media-…: other images (referral program pictures)
const TYPES = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
const KEYS = { light: 'logo', dark: 'logoDark', icon: 'icon' };
const PREFIX = { logo: 'logo', logoDark: 'logo-dark', icon: 'icon' };
const MAX = 700 * 1024;

// Alpha → Settings → Website style → Colors, on every page of the site, Help Center, Alpha and the business app. Saved in settings.siteColors, only where changed:
// the named colors below by CSS variable ("--text", "--text:dark" for dark mode's), and any other color in the stylesheets by its value ("#ea7a1f")
const SITE_COLORS = [
  ['Buttons and highlights', [['--brand', 'Buttons and highlights', '#2563eb', '', 'Also selected items and focused fields'], ['--btn-text', 'Button text', '#ffffff']]],
  ['Text', [['--text', 'Main text', '#0f172a', '#e2e8f0'], ['--muted', 'Secondary text', '#64748b', '#94a3b8'], ['--link', 'Links', '#2563eb', '#9db9f6']]],
  ['Icons', [['--icon', 'Icons', '#64748b', '#94a3b8', 'Icons in lists, rows and menus'], ['--tool-icon', 'Toolbar and action icons', '#64748b', '#94a3b8', 'Top bar, delete and search buttons'], ['--nav-icon', 'Navigation menu icons', '#cbd5e1'], ['--bnav-text', 'Phone menu icons and text', '#64748b', '#94a3b8'], ['--bnav-on', 'Phone menu selected', '#2563eb', '#2563eb']]],
  ['Navigation menu', [['--side', 'Background', '#0f1f3d', '#070d1a', 'Also Alpha’s top bar and the home page’s dark band'], ['--nav-text', 'Text', '#cbd5e1'], ['--nav-hover', 'Hovered item', '#1e3a6e'], ['--nav-on', 'Selected item', '#2563eb', '', 'Follows Buttons and highlights until changed'], ['--nav-on-text', 'Selected item text', '#ffffff']]],
  ['Website and Help Center header', [['--header-bg', 'Background', '#ffffff', '#121b2f', 'The Help Center’s header starts out navy'], ['--header-text', 'Text', '#0f172a', '#e2e8f0'], ['--hero', 'Help Center banner', '#0f1f3d', '#070d1a'], ['--hero-2', 'Help Center banner, second shade', '#173062', '#13254b'], ['--hero-text', 'Help Center banner text', '#ffffff', '#ffffff']]],
  ['Backgrounds', [['--bg', 'Page', '#f1f5fb', '#0b1220'], ['--card', 'Cards and menus', '#ffffff', '#121b2f'], ['--surface-2', 'Hovered rows and panels', '#f8fafc', '#0f172a'], ['--tint', 'Tinted areas', '#eef3fb', '#172440'], ['--tint-strong', 'Strong tint', '#e0e7ff', '#1e2f57'], ['--tint-border', 'Tint border', '#c7d2fe', '#30457a'], ['--tint-fg', 'Text on tint', '#1e3a8a', '#c7d7fe'], ['--soft', 'Help Center soft tint', '#eef3fb', '#172440']]],
  ['Lines and fields', [['--input-border', 'Input border', '#d1d5db', '#2f3e5e'], ['--border', 'Other borders', '#d1d5db', '#2f3e5e', 'Secondary buttons and outlines'], ['--line', 'Dividers', '#dbe4f0', '#22304d'], ['--switch-off', 'Switch turned off', '#cbd5e1', '#3a4a68']]],
  ['Status', [['--danger', 'Danger', '#dc2626', '#ef4444'], ['--ok', 'Success', '#16a34a', '#22c55e'], ['--warn', 'Warning', '#d97706', '#f59e0b'], ['--ok-bg', 'Green badge', '#dcfce7', '#0f2f1f'], ['--ok-fg', 'Green badge text', '#166534', '#86efac'], ['--info-bg', 'Blue badge', '#dbeafe', '#172554'], ['--info-fg', 'Blue badge text', '#1e40af', '#93c5fd'], ['--bad-bg', 'Red badge', '#fee2e2', '#3b1219'], ['--bad-fg', 'Red badge text', '#991b1b', '#fca5a5'], ['--warn-bg', 'Amber badge', '#fef3c7', '#352708'], ['--warn-fg', 'Amber badge text', '#92400e', '#fcd34d'], ['--warn-border', 'Amber badge border', '#fde68a', '#5c4310'], ['--violet-bg', 'Violet badge', '#ede9fe', '#2b1d57'], ['--violet-fg', 'Violet badge text', '#5b21b6', '#c4b5fd'], ['--neutral-bg', 'Gray badge', '#f1f5f9', '#1e293b'], ['--neutral-fg', 'Gray badge text', '#475569', '#cbd5e1']]],
];
const NAMED = SITE_COLORS.flatMap(([, rows]) => rows);
const saved = () => tenancy.platform().settings.siteColors || {};
const siteColor = (k) => saved()[k] || '';
// Alpha → Settings → Website style → Fonts (settings.siteFont): a font for text and one for headings, and a text size.
// Fonts other than the device's own come from Google Fonts. The size scales every font size in px in the stylesheets as they're sent.
const SYSTEM_STACK = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const FONTS = [['', 'Device font (default)', ''], ['Inter', 'Inter', 'sans-serif'], ['Roboto', 'Roboto', 'sans-serif'], ['Open Sans', 'Open Sans', 'sans-serif'], ['Lato', 'Lato', 'sans-serif'],
  ['Poppins', 'Poppins', 'sans-serif'], ['Montserrat', 'Montserrat', 'sans-serif'], ['Nunito', 'Nunito', 'sans-serif'], ['Source Sans 3', 'Source Sans 3', 'sans-serif'], ['Work Sans', 'Work Sans', 'sans-serif'],
  ['DM Sans', 'DM Sans', 'sans-serif'], ['Manrope', 'Manrope', 'sans-serif'], ['Plus Jakarta Sans', 'Plus Jakarta Sans', 'sans-serif'], ['Raleway', 'Raleway', 'sans-serif'],
  ['Merriweather', 'Merriweather', 'serif'], ['Playfair Display', 'Playfair Display', 'serif'], ['Lora', 'Lora', 'serif']];
const FONT_SIZE = { min: 85, max: 125 };
const HEAD_SIZE = { min: 80, max: 150 }; // headings (h1–h4), on top of the text size
const MENU_SPACE = { min: 0, max: 12 }; // extra px above and below each item of the app's side menu on computers (the phone menu's items are already tall)
const siteFont = () => ({ text: '', headings: '', size: 100, headSize: 100, menu: 0, ...(tenancy.platform().settings.siteFont || {}) });
function cleanSiteFont(b) {
  const ok = (f) => FONTS.some(([k]) => k === f);
  const text = String(b.text || ''); const headings = String(b.headings || ''); const size = Math.round(Number(b.size) || 100);
  if (!ok(text) || !ok(headings)) throw Object.assign(new Error('Choose a font from the list'), { status: 400 });
  if (size < FONT_SIZE.min || size > FONT_SIZE.max) throw Object.assign(new Error(`Choose a text size from ${FONT_SIZE.min}% to ${FONT_SIZE.max}%`), { status: 400 });
  const menu = Math.round(Number(b.menu) || 0);
  if (menu < MENU_SPACE.min || menu > MENU_SPACE.max) throw Object.assign(new Error(`Choose a menu spacing from ${MENU_SPACE.min} to ${MENU_SPACE.max}`), { status: 400 });
  const headSize = Math.round(Number(b.headSize) || 100);
  if (headSize < HEAD_SIZE.min || headSize > HEAD_SIZE.max) throw Object.assign(new Error(`Choose a headings size from ${HEAD_SIZE.min}% to ${HEAD_SIZE.max}%`), { status: 400 });
  return { text, headings, size, headSize, menu };
}
const stack = (f) => { const x = FONTS.find(([k]) => k === f); return x && x[0] ? `"${x[0]}",${x[2] === 'serif' ? 'Georgia,serif' : SYSTEM_STACK}` : SYSTEM_STACK; };
function fontCss() {
  const { text, headings, menu } = siteFont(); const fams = [...new Set([text, headings].filter(Boolean))];
  const imp = fams.length ? `@import url("https://fonts.googleapis.com/css2?${fams.map((f) => 'family=' + f.replace(/ /g, '+') + ':wght@400;500;600;700;800').join('&')}&display=swap");\n` : '';
  return imp + (text ? `body:not(#_){font-family:${stack(text)}}:where(button,input,select,textarea){font-family:inherit}\n` : '')
    + (headings ? `:is(h1,h2,h3,h4):not(#_){font-family:${stack(headings)}}\n` : '')
    + (menu ? `@media (min-width:761px){#side:not(.mini):not(#_) :is(a.nav-link,.side-set-btn,.side-settings a){padding-top:${7 + menu}px;padding-bottom:${7 + menu}px}}\n` : '');
}
const fontsView = () => ({ fonts: FONTS.map(([key, label, kind]) => ({ key, label, kind })), size: FONT_SIZE, headSize: HEAD_SIZE, menu: MENU_SPACE });
const validColorKey = (k) => /^#[0-9a-f]{6}$/.test(k) || NAMED.some(([v, , , dark]) => k === v || (dark && k === v + ':dark'));
// :not(#_) outranks the dark mode tokens. The accent color of a business's portal also leads its links, so those skip a chosen link color
function themeCss() {
  const css = (list) => list.filter(([, c]) => c).map(([v, c]) => `${v}:${c}`).join(';');
  const mode = (sel, list, link) => { const a = css(list); const l = css(link); return (a ? `${sel}{${a}}` : '') + (l ? `${sel}:not([data-accent]){${l}}` : ''); };
  const both = css(NAMED.filter(([, , , dark]) => !dark).map(([v]) => [v, saved()[v]]));
  const pairs = NAMED.filter(([v, , , dark]) => dark && v !== '--link');
  const light = pairs.map(([v]) => [v, saved()[v]]); const dark = pairs.map(([v]) => [v, saved()[v + ':dark']]);
  const lightLink = [['--link', saved()['--link']]]; const darkLink = [['--link', saved()['--link:dark']]];
  return [fontCss() + (both ? `:root:not(#_){${both}}` : ''),
    mode(':root[data-theme=light]:not(#_)', light, lightLink), `@media (prefers-color-scheme:light){${mode(':root:not(#_):not([data-theme=dark])', light, lightLink)}}`,
    mode(':root[data-theme=dark]:not(#_)', dark, darkLink), `@media (prefers-color-scheme:dark){${mode(':root:not(#_):not([data-theme=light])', dark, darkLink)}}`].join('\n');
}
// every other color: a changed one is swapped in the stylesheets and pages' <style> blocks as they're sent. Only in declarations, so "#add" as a selector is safe; the variables above have their own controls
const six = (h) => { const x = h.slice(1).toLowerCase(); return x.length === 3 ? '#' + [...x].map((c) => c + c).join('') : x.length === 6 ? '#' + x : ''; };
const eachDecl = (css, fn) => css.replace(/([\w-]+)(\s*:)([^;{}]*)(?=[;}])/g, (m, prop, colon, val) => (prop.startsWith('--') ? m : prop + colon + val.replace(/#[0-9a-f]{3,8}\b/gi, fn)));
// the text size (Website style → Fonts): font sizes in px, in font-size and the font shorthand, times the chosen size
const scaleFonts = (css, k) => css.replace(/(^|[;{\s])(font-size|font)(\s*:)([^;{}]*)(?=[;}])/g, (m, pre, prop, colon, val) => pre + prop + colon + val.replace(/(^|[\s(,])(\d*\.?\d+)px/g, (x, a, n) => a + +(n * k).toFixed(2) + 'px'));
// the headings size: rules whose selector names h1–h4 get it on top of the text size
const HEAD_SEL = /(^|[\s,>+~(])h[1-4](?![\w-])/;
const scaleHeads = (css, k) => css.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => (HEAD_SEL.test(sel.trim()) && !sel.trim().startsWith('@') ? sel + '{' + scaleFonts(body + ';', k).slice(0, -1) + '}' : m));
function recolor(buf, ext) {
  const map = Object.entries(saved()).filter(([k]) => k[0] === '#'); const k = (siteFont().size || 100) / 100; const kh = (siteFont().headSize || 100) / 100;
  if (!map.length && k === 1 && kh === 1) return buf;
  const m = Object.fromEntries(map); const swap = (css) => { let c = map.length ? eachDecl(css, (h) => m[six(h)] || h) : css; if (kh !== 1) c = scaleHeads(c, kh); return k === 1 ? c : scaleFonts(c, k); };
  const s = buf.toString('utf8');
  return Buffer.from(ext === '.css' ? swap(s) : s.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (x, a, css, z) => a + swap(css) + z));
}
require('./mini-express').recolor = recolor;
// what recolor depends on: the static file server keeps each prepared file until this (or the file) changes, so the rewrite runs once, not on every request
require('./mini-express').recolorKey = () => JSON.stringify([saved(), siteFont().size || 100, siteFont().headSize || 100]);
let others = null;
function otherColors() { // what's in the files, most used first, each with where it's first used
  if (others) return others;
  const seen = {};
  for (const f of ['styles.css', 'home.css', 'help.css', 'platform.html', 'login.html', 'site.html', 'checkout.html', 'features.html', 'home.html', 'help.html', 'index.html']) {
    let s = fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
    if (f.endsWith('.html')) s = (s.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || []).join('\n').replace(/<\/?style[^>]*>/gi, '');
    s.replace(/([^{}]*)\{([^{}]*)\}/g, (x, sel, body) => { eachDecl(body + ';', (h) => { const c = six(h); if (c) { const e = seen[c] = seen[c] || { color: c, n: 0, where: sel.trim().split(',')[0].slice(0, 60) }; e.n++; } return h; }); return x; });
  }
  others = Object.values(seen).sort((a, b) => b.n - a.n); return others;
}
const siteColorsView = () => ({ groups: SITE_COLORS.map(([name, rows]) => ({ name, rows: rows.map(([key, label, light, dark, note]) => ({ key, label, light, dark, note })) })), others: otherColors() });
// GET /theme.css on any address; true when it answered
function serveTheme(req, res) {
  if (req.url.split('?')[0] !== '/theme.css') return false;
  res.setHeader('Content-Type', 'text/css; charset=utf-8'); res.setHeader('Cache-Control', 'no-cache'); // browsers recheck, so new colors show on the next page load
  res.end(themeCss()); return true;
}

// what pages need to draw the logo: { name, logo, logoDark, logoHasName }
const brand = () => { const s = tenancy.platform().settings; return { name: s.productName, logo: s.logo || '', logoDark: s.logoDark || '', logoHasName: !!(s.logo && s.logoHasName) }; };

// the panel beside the login form (Alpha → Settings → Login page): an ad, an update or a notice. Unset fields use these defaults.
const LOGIN_PANEL = { show: true, tag: '', headline: 'Everything for your service business, in one place', title: 'What you can do here', body: '',
  bullets: ['Send quotes and collect deposits', 'Schedule jobs and assign your team', 'Invoice and get paid by card or Zelle', 'Text and email clients automatically'], buttonLabel: '', buttonUrl: '' };
const loginPanel = () => ({ ...LOGIN_PANEL, ...(tenancy.platform().settings.loginPanel || {}) });
// checks what Alpha sends; throws a 400 with the problem
function cleanLoginPanel(b) {
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  const bullets = (Array.isArray(b.bullets) ? b.bullets : String(b.bullets || '').split('\n')).map((x) => str(x, 120)).filter(Boolean).slice(0, 8);
  const out = { show: b.show !== false, tag: str(b.tag, 24), headline: str(b.headline, 120), title: str(b.title, 80), body: str(b.body, 600), bullets, buttonLabel: str(b.buttonLabel, 40), buttonUrl: str(b.buttonUrl, 500) };
  if (out.buttonUrl && !/^(https?:\/\/\S+|\/(?!\/)\S*)$/i.test(out.buttonUrl)) throw Object.assign(new Error('Use a button link that starts with https:// or /'), { status: 400 });
  if (out.buttonLabel && !out.buttonUrl) throw Object.assign(new Error('Add a link for the button'), { status: 400 });
  return out;
}

// the notice at the top of every business's Home page (Alpha → Settings → Home page notice): a new feature, a tip or a notice.
// Off until Alpha turns it on. `stamp` changes with each save, so a notice someone closed shows again once it's edited.
const HOME_NOTICE = { show: false, tag: 'New', title: '', body: '', buttonLabel: '', buttonUrl: '', stamp: '' };
const homeNotice = () => ({ ...HOME_NOTICE, ...(tenancy.platform().settings.homeNotice || {}) });
function cleanHomeNotice(b) {
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  const out = { show: !!b.show, tag: str(b.tag, 24), title: str(b.title, 120), body: str(b.body, 600), buttonLabel: str(b.buttonLabel, 40), buttonUrl: str(b.buttonUrl, 500), stamp: Date.now().toString(36) };
  if (out.buttonUrl && !/^(https?:\/\/\S+|\/(?!\/)\S*)$/i.test(out.buttonUrl)) throw Object.assign(new Error('Use a button link that starts with https:// or /'), { status: 400 });
  if (out.buttonLabel && !out.buttonUrl) throw Object.assign(new Error('Add a link for the button'), { status: 400 });
  if (out.show && !out.title && !out.body) throw Object.assign(new Error('Add a title or a message to show the notice'), { status: 400 });
  return out;
}

function save(kind, dataUrl) {
  const key = KEYS[kind]; if (!key) throw Object.assign(new Error('Unknown logo'), { status: 400 });
  const m = /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,(.+)$/.exec(dataUrl || '');
  if (!m) throw Object.assign(new Error('Upload a PNG, JPG, GIF, WebP or SVG image'), { status: 400 });
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > MAX) throw Object.assign(new Error('Use an image under 700 KB'), { status: 400 });
  const ext = m[1] === 'svg+xml' ? 'svg' : m[1] === 'jpeg' ? 'jpg' : m[1];
  fs.mkdirSync(DIR, { recursive: true });
  if (key === 'icon' && m[1] === 'gif') throw Object.assign(new Error('Upload a PNG, JPG, WebP or SVG image for the app icon'), { status: 400 });
  const file = `${PREFIX[key]}-${Date.now()}.${ext}`; // a new name each time, so browsers and email clients never show an old copy
  fs.writeFileSync(path.join(DIR, file), buf);
  remove(kind, { keepSetting: true }); tenancy.platform().settings[key] = `/brand/${file}`; tenancy.savePlatform();
}
function remove(kind, { keepSetting = false } = {}) {
  const s = tenancy.platform().settings; const key = KEYS[kind]; const old = FILE_RE.exec(s[key] || '');
  if (old) fs.rm(path.join(DIR, old[1]), () => {});
  if (!keepSetting) { s[key] = ''; tenancy.savePlatform(); }
}
// any other image for the platform's pages (no SVG): returns its address
function saveMedia(dataUrl) {
  const m = /^data:image\/(png|jpeg|jpg|gif|webp);base64,(.+)$/.exec(dataUrl || '');
  if (!m) throw Object.assign(new Error('Upload a PNG, JPG, GIF or WebP image'), { status: 400 });
  const buf = Buffer.from(m[2], 'base64'); if (buf.length > 2 * 1024 * 1024) throw Object.assign(new Error('Use an image under 2 MB'), { status: 400 });
  fs.mkdirSync(DIR, { recursive: true }); const file = `media-${Date.now()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`; fs.writeFileSync(path.join(DIR, file), buf); return `/brand/${file}`;
}
// GET /brand/<file> on any address; true when it answered
function serve(req, res) {
  const m = FILE_RE.exec(req.url.split('?')[0]); if (!m) return false;
  fs.readFile(path.join(DIR, m[1]), (err, buf) => {
    if (err) { res.statusCode = 404; return res.end('Not found'); }
    res.setHeader('Content-Type', TYPES[m[2]]); res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'"); res.setHeader('X-Content-Type-Options', 'nosniff'); // an SVG can't run scripts
    res.end(buf);
  });
  return true;
}

// the app icon at /favicon.ico (and /apple-touch-icon.png for phones' home screens, which need PNG or JPG). True when it answered.
function serveIcon(req, res) {
  const p = req.url.split('?')[0]; if (p !== '/favicon.ico' && p !== '/apple-touch-icon.png') return false;
  const m = FILE_RE.exec(tenancy.platform().settings.icon || ''); if (!m || (p === '/apple-touch-icon.png' && !['png', 'jpg'].includes(m[2]))) return false;
  fs.readFile(path.join(DIR, m[1]), (err, buf) => {
    if (err) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', TYPES[m[2]]); res.setHeader('Cache-Control', 'no-cache'); // browsers recheck, so a new icon shows on the next page load
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'"); res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(buf);
  });
  return true;
}

module.exports = { siteFont, cleanSiteFont, fontsView, brand, loginPanel, cleanLoginPanel, LOGIN_PANEL, homeNotice, cleanHomeNotice, save, remove, serve, serveIcon, saveMedia, serveTheme, siteColor, validColorKey, siteColorsView };
