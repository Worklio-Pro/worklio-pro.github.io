// The Alpha owner's own internet connections, left out of Alpha → Reports (lib/usage.js: the app; lib/visits.js: the public website).
// Opening Alpha as the owner marks the connection it came from; anything else from there, in any browser or app, isn't recorded. A connection Alpha hasn't been
// opened from in 30 days counts again (addresses move on to other people). The address itself is never saved: data/usage/own.json has a scramble of it and the key.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const KEEP = 30 * 864e5; const HOUR = 3600e3;
let file = null; let own = { key: '', seen: {} }; // seen: scramble -> when Alpha was last opened from there
function init(dataDir) {
  file = path.join(dataDir, 'usage', 'own.json'); fs.mkdirSync(path.dirname(file), { recursive: true });
  try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); if (d.key) own = { key: d.key, seen: d.seen || {} }; } catch (e) { /* the first time */ }
  if (!own.key) own = { key: crypto.randomBytes(32).toString('hex'), seen: {} };
}
// IPv6: a home has a whole block (the first four groups), and each device changes its own part of it often
function place(ip) {
  const a = String(ip || '').toLowerCase().replace(/^::ffff:(?=\d+\.)/, ''); if (!a.includes(':')) return a;
  const [l, r] = a.split('::'); const L = l ? l.split(':') : []; const R = r ? r.split(':') : [];
  const all = r === undefined ? L : [...L, ...Array(Math.max(0, 8 - L.length - R.length)).fill('0'), ...R];
  return all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}
const codeOf = (req) => crypto.createHmac('sha256', own.key).update(place(req.ip)).digest('base64url').slice(0, 22);
// the owner is using Alpha from here
function mark(req) {
  if (!file || !req.ip) return; const now = Date.now(); const c = codeOf(req); if (now - (own.seen[c] || 0) < HOUR) return;
  own.seen[c] = now; for (const k of Object.keys(own.seen)) if (now - own.seen[k] > KEEP) delete own.seen[k];
  try { fs.writeFileSync(file, JSON.stringify(own), { mode: 0o600 }); } catch (e) { console.error('own visits:', e.message); } // still kept in memory
}
const isOwn = (req) => !!(file && req && req.ip) && Date.now() - (own.seen[codeOf(req)] || 0) < KEEP;
module.exports = { init, mark, isOwn };
