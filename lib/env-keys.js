// Keys that used to live only in .env, now also set in Alpha → Settings → Integrations (AI, Text messages, Google login, Stock photos, Google Places, Email campaigns).
// A key saved in Alpha is kept in platform.json and put into process.env when the server starts and when it's saved, so every place
// that reads process.env picks it up with no restart. Removing it brings back the .env value, if there was one.
const tenancy = require('./tenancy');

// the keys each card sets; secret: never shown back, only its last 4 characters
const GROUPS = {
  ai: [{ name: 'ANTHROPIC_API_KEY', secret: true, test: /^sk-ant-[\w-]{20,}$/, hint: 'Paste the API key from the Claude Console (it starts with sk-ant-)' }],
  sms: [
    { name: 'TWILIO_ACCOUNT_SID', test: /^AC[0-9a-f]{32}$/i, hint: 'Paste the Account SID from your Twilio console (AC followed by 32 letters and numbers)' },
    { name: 'TWILIO_AUTH_TOKEN', secret: true, test: /^[0-9a-f]{32}$/i, hint: 'Paste the Auth Token from your Twilio console (32 letters and numbers)' },
    { name: 'TWILIO_FROM', test: /^(\+[1-9]\d{6,14}|MG[0-9a-f]{32})$/i, hint: 'Enter your Twilio number with its country code (e.g. +15125550100), or a Messaging Service SID starting with MG' },
  ],
  // Marketing → Plan: stock photos of each post's subject (lib/stock-photos.js)
  photos: [{ name: 'PIXABAY_API_KEY', secret: true, test: /^[\w-]{20,80}$/, hint: 'Paste the API key from pixabay.com/api/docs (sign in, and it shows under Parameters → key)' }],
  // the free Google review link tool's Find my business search (lib/review-qr.js)
  places: [{ name: 'GOOGLE_PLACES_API_KEY', secret: true, test: /^AIza[\w-]{30,}$/, hint: 'Paste the API key from Google Cloud (it starts with AIza)' }],
  // Email campaigns (lib/ses.js): Amazon SES, apart from the mail server that sends quotes and invoices. The configuration set is optional:
  // it sends bounces and complaints back (through Amazon SNS), so campaigns skip those addresses and pause when too many come back
  ses: [
    { name: 'AWS_SES_ACCESS_KEY_ID', test: /^A[KS]IA[0-9A-Z]{16}$/, hint: 'Paste the access key ID of the IAM user that sends (it starts with AKIA)' },
    { name: 'AWS_SES_SECRET_ACCESS_KEY', secret: true, test: /^[A-Za-z0-9/+=]{40}$/, hint: 'Paste the secret access key of that IAM user (40 letters, numbers and symbols)' },
    { name: 'AWS_SES_REGION', test: /^[a-z]{2}(-gov)?-[a-z]+-\d$/, hint: 'Enter the SES region your domain is verified in, e.g. us-east-1' },
    { name: 'SES_FROM', test: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, hint: 'Enter the address campaigns come from, at the domain verified in SES (e.g. hello@news.workliopro.com)' },
    { name: 'SES_CONFIG_SET', optional: true, test: /^[\w-]{1,64}$/, hint: 'The configuration set name can only have letters, numbers, _ and -' },
  ],
  googleLogin: [
    { name: 'LOGIN_GOOGLE_CLIENT_ID', test: /^[\w.-]+\.apps\.googleusercontent\.com$/, hint: 'Paste the Client ID from Google Cloud (it ends in .apps.googleusercontent.com)' },
    { name: 'LOGIN_GOOGLE_CLIENT_SECRET', secret: true, test: /^[\w-]{10,}$/, hint: 'Paste the Client secret from Google Cloud' },
  ],
};
const orig = {}; // what .env had, before any saved key
const saved = () => tenancy.platform().envKeys || {};
const fail = (message) => Object.assign(new Error(message), { status: 400 });

function apply(name) { const v = saved()[name]; if (v) process.env[name] = v; else if (orig[name]) process.env[name] = orig[name]; else delete process.env[name]; }
function init() {
  for (const list of Object.values(GROUPS)) for (const k of list) { orig[k.name] = process.env[k.name] || ''; apply(k.name); }
}
// b: { NAME: value }. A blank secret keeps the saved one; the card saves all its keys together, so they come from one place
function save(group, b) {
  const list = GROUPS[group]; if (!list) throw Object.assign(new Error('Unknown setting'), { status: 404 });
  const next = {};
  for (const k of list) {
    const v = String((b || {})[k.name] || '').trim() || (k.secret ? saved()[k.name] || '' : '');
    if (!v && k.optional) { next[k.name] = ''; continue; }
    if (!v) throw fail(k.hint); if (!k.test.test(v)) throw fail(k.hint);
    next[k.name] = v;
  }
  tenancy.platform().envKeys = { ...saved(), ...next }; tenancy.savePlatform(); list.forEach((k) => apply(k.name));
}
function remove(group) {
  const list = GROUPS[group]; if (!list) throw Object.assign(new Error('Unknown setting'), { status: 404 });
  const s = { ...saved() }; list.forEach((k) => delete s[k.name]); tenancy.platform().envKeys = s; tenancy.savePlatform(); list.forEach((k) => apply(k.name));
}
// for Alpha: never a secret itself
const view = () => Object.fromEntries(Object.entries(GROUPS).map(([g, list]) => [g, {
  saved: list.some((k) => saved()[k.name]), fromEnv: !list.some((k) => saved()[k.name]) && list.every((k) => k.optional || orig[k.name]),
  keys: Object.fromEntries(list.map((k) => { const v = process.env[k.name] || ''; return [k.name, k.secret ? (v ? `…${v.slice(-4)}` : '') : v]; })),
}]));

module.exports = { GROUPS, init, save, remove, view };
