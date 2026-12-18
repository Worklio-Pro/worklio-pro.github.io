// Fills the local demo app (port 3100, its own DATA_DIR) with a sample business to film: Evergreen Lawn Co. in Houston.
// Run once on an empty data folder:  node seed.mjs
// Demo login (local only, never used anywhere else): see DEMO below.
export const BASE = process.env.DEMO_URL || 'http://localhost:' + (process.env.HV_PORT || 3100);
export const DEMO = { name: 'Jordan Rivera', email: 'jordan@example.com', password: 'evergreen-demo-2026' };

let cookie = '';
export async function api(method, path, body) {
  const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  const set = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
  if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${typeof j === 'object' ? j.error : String(j).slice(0, 120)}`);
  return j;
}
export const login = () => api('POST', '/api/auth/login', { email: DEMO.email, password: DEMO.password });

const ymd = (d) => d.toISOString().slice(0, 10);
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };

async function seed() {
  await api('POST', '/api/auth/setup', DEMO);
  await api('POST', '/api/auth/tour', { done: true }).catch(() => {});
  await api('PUT', '/api/company', { workflow: { preset: 'simple', team: 'team' } }); // answers the first-run “How do you work?” pop-up
  await api('PUT', '/api/company', {
    name: 'Evergreen Lawn Co.', email: 'hello@evergreenlawn.example', phone: '(713) 555-0144', website: 'evergreenlawn.example',
    addrStreet1: '2200 Westheimer Rd', addrCity: 'Houston', addrState: 'TX', addrZip: '77098', addrCountry: 'US',
    taxRate: 8.25, taxName: 'TX Sales Tax', timezone: 'America/Chicago', brandColor: '#2f7d4f', paymentTermsDays: 14,
  });
  // a new install starts with the app's own sample business (server.js seed()): clear its records so the demo's clients aren't doubled.
  // Its team (Marcus Reed and the others) stays: the scripts use them
  for (const kind of ['invoices', 'jobs', 'quotes', 'clients', 'services']) for (const x of await api('GET', '/api/' + kind)) await api('DELETE', `/api/${kind}/${x.id}`).catch(() => {});
  const S = {};
  for (const [name, description, price, unit] of [
    ['Lawn Maintenance', 'Mow, edge, blow and haul clippings.', 65, 'visit'],
    ['Hedge Trimming', 'Shape and trim hedges and shrubs, clean-up included.', 120, 'visit'],
    ['Mulch Installation', 'Premium hardwood mulch, spread 3 inches deep.', 85, 'yard'],
    ['Spring Clean-Up', 'Leaves, branches and beds cleared, first mow of the season.', 275, 'job'],
    ['Sprinkler Repair', 'Diagnose and fix a broken head or line.', 95, 'hour'],
    ['Aeration', 'Core aeration for the whole lawn.', 150, 'job'],
  ]) S[name] = await api('POST', '/api/services', { name, description, price, unit });
  const C = {};
  for (const [name, email, phone, address, notes] of [
    ['Hannah Brooks', 'hannah@example.com', '+17135550201', '412 Willow Creek Dr, Houston, TX 77008', 'Gate code 4412'],
    ['Marcus Bell', 'marcus@example.com', '+17135550202', '88 Heights Blvd, Houston, TX 77007', ''],
    ['Priya Shah', 'priya@example.com', '+17135550203', '1500 Bissonnet St, Houston, TX 77005', 'Dog in the back yard'],
    ['Tom Alvarez', 'tom@example.com', '+17135550204', '731 Yale St, Houston, TX 77007', ''],
    ['Grace Kim', 'grace@example.com', '+17135550205', '2400 Bagby St, Houston, TX 77006', ''],
  ]) C[name] = await api('POST', '/api/clients', { name, email, phone, address, notes });
  const line = (svc, qty, details) => ({ desc: svc.name, details: details ?? svc.description, qty, cost: svc.price, markup: 0, markupType: 'percent', price: svc.price });
  // quotes: one sent, one approved, one draft
  await api('POST', '/api/quotes', { clientId: C['Marcus Bell'].id, title: 'Spring clean-up and mulch', status: 'sent', address: C['Marcus Bell'].address, items: [line(S['Spring Clean-Up'], 1), line(S['Mulch Installation'], 4)] });
  const qA = await api('POST', '/api/quotes', { clientId: C['Priya Shah'].id, title: 'Hedge trimming', status: 'approved', address: C['Priya Shah'].address, items: [line(S['Hedge Trimming'], 2)] });
  await api('POST', '/api/quotes', { clientId: C['Grace Kim'].id, title: 'Aeration and overseeding', status: 'draft', address: C['Grace Kim'].address, items: [line(S['Aeration'], 1)] });
  // jobs this week and next
  const job = (c, title, d, startTime, endTime, items, extra = {}) => api('POST', '/api/jobs', { clientId: c.id, title, date: d, startTime, endTime, address: c.address, items, ...extra });
  const j1 = await job(C['Hannah Brooks'], 'Weekly lawn care', day(-3), '09:00', '10:30', [line(S['Lawn Maintenance'], 1)], { status: 'completed' });
  await job(C['Hannah Brooks'], 'Weekly lawn care', day(1), '09:00', '10:30', [line(S['Lawn Maintenance'], 1)]);
  await job(C['Tom Alvarez'], 'Sprinkler repair', day(2), '13:00', '15:00', [line(S['Sprinkler Repair'], 2)]);
  await job(C['Priya Shah'], 'Hedge trimming', day(3), '08:00', '11:00', [line(S['Hedge Trimming'], 2)], { quoteId: qA.id });
  const j5 = await job(C['Grace Kim'], 'Fall clean-up', day(-6), '10:00', '14:00', [line(S['Spring Clean-Up'], 1, 'Leaves and beds cleared.')], { status: 'completed' });
  // for "Turn an approved quote into a job": approved, no deposit, no job yet
  await api('POST', '/api/quotes', { clientId: C['Tom Alvarez'].id, title: 'Lawn aeration', status: 'approved', address: C['Tom Alvarez'].address, items: [line(S['Aeration'], 1)] });
  // for "Create an invoice" and "Invoice all your completed jobs": finished, not invoiced yet
  await job(C['Marcus Bell'], 'Gutter clean-out', day(-1), '13:00', '15:00', [line(S['Spring Clean-Up'], 1, 'Gutters and downspouts cleared.')], { status: 'completed' });
  await job(C['Grace Kim'], 'Hedge trimming', day(-2), '08:00', '10:00', [line(S['Hedge Trimming'], 1)], { status: 'completed' });
  // invoices: one paid, one sent and due, one overdue
  const inv = (c, jobId, items, status, issue, due) => api('POST', '/api/invoices', { clientId: c.id, jobId, items, status, issueDate: issue, dueDate: due });
  await inv(C['Hannah Brooks'], j1.id, [line(S['Lawn Maintenance'], 1)], 'sent', day(-3), day(11));
  await inv(C['Grace Kim'], j5.id, [line(S['Spring Clean-Up'], 1, 'Leaves and beds cleared.')], 'sent', day(-40), day(-26));
  console.log('Seeded Evergreen Lawn Co.:', Object.keys(C).length, 'clients,', Object.keys(S).length, 'services');
}
// node seed.mjs: makes the demo business from scratch in PRISTINE (see app.mjs)
if (process.argv[1].endsWith('seed.mjs')) {
  const { startApp, stopApp, PRISTINE } = await import('./app.mjs');
  const fsm = await import('node:fs'); fsm.rmSync(PRISTINE, { recursive: true, force: true }); fsm.mkdirSync(PRISTINE, { recursive: true });
  const app = await startApp(PRISTINE);
  try { await seed(); } finally { await stopApp(app); }
  // a few emails and texts in the Notifications Log, as if sent earlier (the demo never sends real ones: see send-email-text.mjs)
  const pathm = await import('node:path'); const file = pathm.join(PRISTINE, 'db.json'); const db = JSON.parse(fsm.readFileSync(file, 'utf8'));
  const cl = (n) => db.clients.find((c) => c.name === n); const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const note = (h, c, channel, kind, doc, subject, status, detail) => ({ id: 'hv' + h, at: ago(h), clientId: c.id, clientName: c.name, channel, kind, refId: doc ? doc.id : '', refNumber: doc ? doc.number : '',
    to: channel === 'email' ? c.email : c.phone, subject, body: subject, status, detail });
  const inv = db.invoices.find((i) => i.clientId === cl('Hannah Brooks').id); const q = db.quotes.find((x) => x.clientId === cl('Marcus Bell').id);
  db.notifications = [
    note(2, cl('Hannah Brooks'), 'email', 'invoice', inv, `Invoice ${inv.number} from Evergreen Lawn Co.`, 'sent', 'Mail server'),
    note(5, cl('Marcus Bell'), 'email', 'quote', q, `Quote ${q.number} from Evergreen Lawn Co.`, 'sent', 'Mail server'),
    note(26, cl('Priya Shah'), 'sms', 'reminder', null, 'Reminder: hedge trimming on Monday at 8:00 AM', 'sent', 'Twilio'),
    note(50, cl('Tom Alvarez'), 'email', 'reminder', null, 'Reminder: sprinkler repair on Sunday at 1:00 PM', 'sent', 'Mail server'), // not on Grace's invoice: send-email-text.mjs films it unsent
    ...(db.notifications || [])];
  fsm.writeFileSync(file, JSON.stringify(db, null, 2));
}
