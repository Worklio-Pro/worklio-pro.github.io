// Amazon SES (Simple Email Service): sends Email campaigns (lib/email-campaigns.js), apart from the mail server that sends quotes and
// invoices, so a campaign that gets marked as spam can't hurt the delivery of everyone's invoices. No npm packages: SES's v2 HTTP API,
// signed with AWS Signature Version 4, and a raw MIME message (so List-Unsubscribe and Reply-To headers go through as written).
// Keys: Alpha → Settings → Integrations → Email campaigns (lib/env-keys.js group 'ses'), or the same names in .env.
// Bounces and complaints come back through Amazon SNS to /api/site/ses-events (verified with SNS's signing certificate).
const crypto = require('crypto');

const cfg = () => {
  const e = process.env;
  return e.AWS_SES_ACCESS_KEY_ID && e.AWS_SES_SECRET_ACCESS_KEY && e.AWS_SES_REGION && e.SES_FROM
    ? { key: e.AWS_SES_ACCESS_KEY_ID, secret: e.AWS_SES_SECRET_ACCESS_KEY, region: e.AWS_SES_REGION, from: e.SES_FROM, configSet: e.SES_CONFIG_SET || '' } : null;
};
const ready = () => !!cfg();

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
// AWS Signature Version 4: the Authorization header for one request (headers: lowercase names, host and x-amz-date included)
function sign({ method, path, headers, payload, key, secret, region, service, amz }) {
  const day = amz.slice(0, 8); const names = Object.keys(headers).sort();
  const canonical = [method, path, '', ...names.map((n) => `${n}:${headers[n]}`), '', names.join(';'), sha256(payload)].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amz, scope, sha256(canonical)].join('\n');
  const kSign = hmac(hmac(hmac(hmac('AWS4' + secret, day), region), service), 'aws4_request');
  const sig = crypto.createHmac('sha256', kSign).update(toSign).digest('hex');
  return `AWS4-HMAC-SHA256 Credential=${key}/${scope}, SignedHeaders=${names.join(';')}, Signature=${sig}`;
}
// one signed request to SES's v2 API
async function call(method, path, body) {
  const c = cfg(); if (!c) throw new Error('Amazon SES isn’t set up');
  const host = `email.${c.region}.amazonaws.com`; const payload = body ? JSON.stringify(body) : '';
  const amz = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const headers = { host, 'x-amz-date': amz, 'content-type': 'application/json' };
  const auth = sign({ method, path, headers, payload, key: c.key, secret: c.secret, region: c.region, service: 'ses', amz });
  const r = await fetch(`https://${host}${path}`, { method, headers: { 'x-amz-date': amz, 'content-type': 'application/json', Authorization: auth }, body: payload || undefined }); // fetch sets Host itself (the same value that was signed)
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.message || j.Message || `Amazon SES error ${r.status}`), { status: r.status, code: String(r.headers.get('x-amzn-errortype') || j.__type || j.code || '').split(':')[0] });
  return j;
}

// the raw message: From "Business name" <SES_FROM>, Reply-To the business, the one-click unsubscribe headers, text and HTML
function mime({ fromName, from, to, replyTo, subject, text, html, unsubscribe }) {
  const clean = (s) => String(s || '').replace(/[\r\n]+/g, ' ').trim();
  const word = (s) => (/[^\x20-\x7e]/.test(s) ? `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=` : s);
  const b64 = (s) => Buffer.from(String(s)).toString('base64').replace(/.{76}/g, '$&\r\n');
  const part = (type, s) => [`Content-Type: ${type}; charset=UTF-8`, 'Content-Transfer-Encoding: base64', '', b64(s)];
  const edge = 'b' + crypto.randomBytes(12).toString('hex'); const name = clean(fromName);
  return [
    `From: ${/[^\x20-\x7e]/.test(name) ? word(name) : `"${name.replace(/["\\]/g, '')}"`} <${clean(from)}>`,
    `To: <${clean(to)}>`, ...(replyTo ? [`Reply-To: <${clean(replyTo)}>`] : []),
    ...(unsubscribe ? [`List-Unsubscribe: <${clean(unsubscribe)}>`, 'List-Unsubscribe-Post: List-Unsubscribe=One-Click'] : []),
    `Subject: ${word(clean(subject))}`, `Date: ${now()}`, 'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${edge}"`, '', `--${edge}`, ...part('text/plain', text), `--${edge}`, ...part('text/html', html), `--${edge}--`,
  ].join('\r\n');
}
const now = () => new Date().toUTCString();

// tags (letters, numbers, _ and - only) come back on bounce and complaint events, to find the campaign and the client
async function send(m, tags = {}) {
  const c = cfg();
  const r = await call('POST', '/v2/email/outbound-emails', {
    FromEmailAddress: c.from, Destination: { ToAddresses: [m.to] },
    Content: { Raw: { Data: Buffer.from(mime({ ...m, from: c.from })).toString('base64') } },
    ...(c.configSet ? { ConfigurationSetName: c.configSet } : {}),
    EmailTags: Object.entries(tags).map(([Name, Value]) => ({ Name, Value: String(Value).replace(/[^\w-]/g, '').slice(0, 256) || 'none' })),
  });
  return r.MessageId || '';
}
// Alpha's check: the account's sending limits, and whether it's still in the sandbox
async function account() {
  const a = await call('GET', '/v2/email/account');
  return { production: !!a.ProductionAccessEnabled, sending: a.SendingEnabled !== false, perDay: (a.SendQuota || {}).Max24HourSend || 0, perSecond: (a.SendQuota || {}).MaxSendRate || 0, sentToday: (a.SendQuota || {}).SentLast24Hours || 0, status: a.EnforcementStatus || '' };
}
const perSecond = { at: 0, n: 1 }; // the account's send rate, read once an hour
async function rate() {
  if (Date.now() - perSecond.at > 3600e3) { perSecond.at = Date.now(); try { perSecond.n = Math.max(1, Math.floor((await account()).perSecond) || 1); } catch (e) { /* keep the last one */ } }
  return perSecond.n;
}

// ---------- Amazon SNS: bounce and complaint reports ----------
const certs = new Map();
const CERT_URL = /^https:\/\/sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?\/[^?#]+\.pem$/;
async function verifySns(m) {
  if (!m || !CERT_URL.test(m.SigningCertURL || m.SigningCertUrl || '')) return false;
  const url = m.SigningCertURL || m.SigningCertUrl;
  let pem = certs.get(url);
  if (!pem) { const r = await fetch(url); if (!r.ok) return false; pem = await r.text(); if (!/BEGIN CERTIFICATE/.test(pem)) return false; certs.set(url, pem); }
  const keys = m.Type === 'Notification' ? ['Message', 'MessageId', 'Subject', 'Timestamp', 'TopicArn', 'Type'] : ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'];
  const str = keys.filter((k) => m[k] !== undefined).map((k) => `${k}\n${m[k]}\n`).join('');
  try { return crypto.verify(m.SignatureVersion === '2' ? 'sha256' : 'sha1', Buffer.from(str, 'utf8'), pem, Buffer.from(m.Signature || '', 'base64')); } catch (e) { return false; }
}
// one SNS post: confirms a new subscription, or answers with the SES events in it ({ type: 'bounce' | 'complaint', emails, tags, messageId })
async function snsEvent(raw) {
  let m; try { m = JSON.parse(raw); } catch (e) { return { ok: false, why: 'not JSON' }; }
  if (!(await verifySns(m))) return { ok: false, why: 'signature' };
  if (m.Type === 'SubscriptionConfirmation') {
    if (!/^https:\/\/sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?\//.test(m.SubscribeURL || '')) return { ok: false, why: 'subscribe url' };
    await fetch(m.SubscribeURL).catch(() => {}); return { ok: true, confirmed: true };
  }
  if (m.Type !== 'Notification') return { ok: true };
  let e; try { e = JSON.parse(m.Message); } catch (x) { return { ok: true }; }
  const kind = String(e.eventType || e.notificationType || '').toLowerCase(); const mail = e.mail || {};
  const tags = Object.fromEntries(Object.entries(mail.tags || {}).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  if (kind === 'bounce') {
    const b = e.bounce || {}; if (b.bounceType !== 'Permanent') return { ok: true }; // a full mailbox or a busy server: try again next time
    return { ok: true, event: { type: 'bounce', emails: (b.bouncedRecipients || []).map((r) => String(r.emailAddress || '').toLowerCase()), tags, messageId: mail.messageId || '' } };
  }
  if (kind === 'complaint') return { ok: true, event: { type: 'complaint', emails: ((e.complaint || {}).complainedRecipients || []).map((r) => String(r.emailAddress || '').toLowerCase()), tags, messageId: mail.messageId || '' } };
  return { ok: true };
}

module.exports = { ready, cfg, send, account, rate, snsEvent, sign };
