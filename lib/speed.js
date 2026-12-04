// Server speed (Alpha → Settings → Server speed): notes the moments the server was slow, so a slow spell can be traced to its cause.
// The app runs as one Node process: while it does something heavy (a big save, a background job going through every account), no other
// request is answered. Those moments are "stalls". A timer that should tick every 100 ms notices when it was held up, and notes for how long,
// which requests were open at the time and which background jobs started in the minute before. Also noted: requests that took long (e.g. waiting on Stripe
// or AI: slow for that person only), saves that took long, and every server start. Kept in memory and in data/speed-log.json (last 300).
const fs = require('fs');
const path = require('path');
const { monitorEventLoopDelay } = require('perf_hooks');

let file = null;
let events = [];
let dirty = false;
const open = new Map(); // request id -> { m, p, host, t }
let nextId = 1;
let jobs = []; // background jobs started lately: [{ name, t }]
const STALL_MS = 200; // held up longer than this: noted
const SLOW_REQ_MS = 3000;
const SLOW_SAVE_MS = 50;
const KEEP = 300;
const MEDIA = /\.(mp4|m4v|mov|webm|m4a|mp3|vtt)$/i; // videos stream for as long as they play

// an hourly summary: how the server did, hour by hour (the last 48)
let hour = null; let hours = [];
const hist = monitorEventLoopDelay({ resolution: 20 }); hist.enable();
function rollHour() {
  const now = Date.now(); const h = new Date(now); h.setMinutes(0, 0, 0);
  if (hour && hour.start === h.getTime()) return hour;
  if (hour) {
    hour.p99 = Math.round(hist.percentile(99) / 1e6); hour.max = Math.round(hist.max / 1e6); hist.reset();
    hours.push(hour); hours = hours.slice(-48); dirty = true;
  }
  hour = { start: h.getTime(), requests: 0, stalls: 0, stallMs: 0, saves: 0, saveMs: 0, maxSaveMs: 0, maxSaveKb: 0 };
  return hour;
}

// tokens in client links (/p/<token>, /pay/<token>…) aren't kept
const clean = (u) => String(u || '').split('?')[0].replace(/[A-Za-z0-9_-]{16,}/g, '…').slice(0, 120);
function note(e) {
  events.push({ at: new Date().toISOString(), ...e }); if (events.length > KEEP) events = events.slice(-KEEP); dirty = true;
}

function init(dataDir) {
  file = path.join(dataDir, 'speed-log.json');
  try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); events = d.events || []; hours = d.hours || []; } catch (e) { /* first start */ }
  rollHour();
  note({ kind: 'start', node: process.version });
  // the watch: a tick every 100 ms; a late one means the server was busy with something else all that time
  let last = Date.now();
  setInterval(() => {
    const now = Date.now(); const late = now - last - 100; last = now; const h = rollHour();
    if (late < STALL_MS) return;
    h.stalls++; h.stallMs += late;
    const reqs = [...open.values()].slice(0, 4).map((r) => `${r.m} ${r.host ? r.host + ' ' : ''}${r.p}`);
    jobs = jobs.filter((j) => now - j.t < 60e3);
    note({ kind: 'stall', ms: late, reqs, ...(process.uptime() < 20 ? { startup: true } : {}), jobs: jobs.map((j) => `${j.name} (${Math.round((now - j.t) / 1000)}s before)`) });
  }, 100).unref();
  // written every minute when something changed, never on a request
  setInterval(() => {
    if (!dirty) return; dirty = false;
    fs.writeFile(file, JSON.stringify({ events, hours }), () => {});
  }, 60e3).unref();
}

// every request: noted as open until it's answered
function track(req, res) {
  const id = nextId++; const p = clean(req.url); const t = Date.now();
  open.set(id, { m: req.method, p, host: String(req.headers.host || '').split(':')[0], t });
  rollHour().requests++;
  res.on('close', () => {
    open.delete(id); const ms = Date.now() - t;
    if (ms >= SLOW_REQ_MS && !MEDIA.test(p)) note({ kind: 'slow', ms, req: `${req.method} ${String(req.headers.host || '').split(':')[0]} ${p}`, status: res.statusCode });
  });
}

// a background job (server.js timers): its name goes with any stall that follows
function job(name, fn) {
  return (...a) => { jobs.push({ name, t: Date.now() }); if (jobs.length > 20) jobs = jobs.slice(-20); return fn(...a); };
}

// a save of an account's data or the platform's (lib/tenancy.js)
function saved(what, ms, bytes) {
  const h = rollHour(); h.saves++; h.saveMs += ms; h.maxSaveMs = Math.max(h.maxSaveMs, ms); h.maxSaveKb = Math.max(h.maxSaveKb, Math.round(bytes / 1024));
  if (ms >= SLOW_SAVE_MS) note({ kind: 'save', ms, what, kb: Math.round(bytes / 1024) });
}

function view() {
  const h = rollHour();
  const now = { ...h, p99: Math.round(hist.percentile(99) / 1e6), max: Math.round(hist.max / 1e6), current: true };
  return { events: events.slice().reverse(), hours: [now, ...hours.slice().reverse()], uptime: Math.round(process.uptime()), memMb: Math.round(process.memoryUsage().rss / 1048576) };
}
function clear() { events = []; hours = []; dirty = true; }

module.exports = { init, track, job, saved, view, clear };
