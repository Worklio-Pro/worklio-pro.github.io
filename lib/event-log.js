// The files behind Alpha → Reports: one line of JSON per event in data/<name>/YYYY-MM.jsonl (lib/usage.js: what people do in the app; lib/visits.js: visits to the website).
// Lines wait in memory for a moment and are added to the file together, so recording never holds up a request.
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const KEEP_MONTHS = 24; // older months are deleted (the Privacy Policy says so)
const FILE = /^\d{4}-\d{2}\.jsonl$/;
const monthOf = (t) => new Date(t).toISOString().slice(0, 7);

function eventLog(name) {
  let dir = null; let buf = []; let chain = Promise.resolve();
  const files = () => { try { return fs.readdirSync(dir).filter((f) => FILE.test(f)).sort(); } catch (e) { return []; } };
  const queue = (fn) => { chain = chain.then(fn).catch((e) => console.error(`${name} statistics:`, e.message)); return chain; }; // file work happens one at a time
  function prune() {
    const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - KEEP_MONTHS); const first = d.toISOString().slice(0, 7);
    for (const f of files()) if (f.slice(0, 7) < first) fs.unlink(path.join(dir, f), () => {});
  }
  function flush() {
    if (!buf.length || !dir) return chain;
    const by = {}; for (const e of buf) (by[monthOf(e.t)] = by[monthOf(e.t)] || []).push(JSON.stringify(e)); buf = [];
    return queue(async () => { for (const [m, l] of Object.entries(by)) await fs.promises.appendFile(path.join(dir, `${m}.jsonl`), l.join('\n') + '\n'); });
  }
  function init(dataDir) {
    dir = path.join(dataDir, name); fs.mkdirSync(dir, { recursive: true });
    setInterval(flush, 2000).unref(); prune(); setInterval(prune, 864e5).unref(); return dir;
  }
  // when recording started
  async function since() { const f = files()[0]; if (!f) return 0; for await (const e of lines(f)) return e.t; return 0; }
  async function* lines(f) {
    for await (const line of readline.createInterface({ input: fs.createReadStream(path.join(dir, f)), crlfDelay: Infinity })) { let e; try { e = JSON.parse(line); } catch (x) { continue; } yield e; }
  }
  // every event from the month of `from` (YYYY-MM) on, oldest first
  async function* read(from) { await flush(); for (const f of files()) if (f.slice(0, 7) >= from) yield* lines(f); }
  // take out the events whose line has this text
  function remove(match, mark) {
    if (!dir) return chain;
    buf = buf.filter((e) => !match(e));
    return queue(async () => {
      for (const f of files()) {
        const file = path.join(dir, f); const old = await fs.promises.readFile(file, 'utf8'); if (!old.includes(mark)) continue;
        await fs.promises.writeFile(file + '.tmp', old.split('\n').filter((l) => !l.includes(mark)).join('\n')); await fs.promises.rename(file + '.tmp', file);
      }
    });
  }
  return { init, add: (e) => buf.push(e), flush, read, since, remove };
}

// the period a report covers, in the reader's time zone. q: { days, tz }
function period(q) {
  const days = [1, 7, 30, 90, 365].includes(Number(q.days)) ? Number(q.days) : 30;
  let tz = 'America/New_York'; try { new Intl.DateTimeFormat('en-US', { timeZone: String(q.tz) }); if (q.tz) tz = String(q.tz); } catch (e) { /* unknown time zone */ }
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short' });
  const slots = new Map(); // working out the local day and hour is slow: once per quarter hour
  const local = (t) => {
    const s = Math.floor(t / 9e5); let r = slots.get(s);
    if (!r) { const p = Object.fromEntries(fmt.formatToParts(s * 9e5).map((x) => [x.type, x.value])); r = { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) }; slots.set(s, r); }
    return r;
  };
  const now = Date.now(); const today = local(now).day;
  const dayAt = (i) => new Date(Date.parse(today + 'T00:00:00Z') - i * 864e5).toISOString().slice(0, 10);
  const first = dayAt(days - 1); const before = dayAt(2 * days - 1); const byMonth = days > 92; // before: the first day of the period before, for the comparison
  const keys = []; if (days > 1) { for (let i = days - 1; i >= 0; i--) { const d = byMonth ? dayAt(i).slice(0, 7) : dayAt(i); if (!keys.includes(d)) keys.push(d); } } else for (let h = 0; h < 24; h++) keys.push(String(h));
  return {
    days, tz, now, local, first, before, keys, from: monthOf(Date.parse(before + 'T00:00:00Z') - 864e5),
    keyOf: (at) => (days === 1 ? String(at.hour) : byMonth ? at.day.slice(0, 7) : at.day), // the bar of the chart it belongs to
    // 'now' in this period, 'before' in the one before (up to the same time of day, so the two are the same length), or '' in neither
    side: (t) => { const d = local(t).day; return d >= first ? 'now' : d >= before && t <= now - days * 864e5 ? 'before' : ''; },
    comparable: (since) => !!since && local(since).day <= before, // recording had started by then
  };
}

module.exports = { eventLog, period, KEEP_MONTHS };
