// Fills a local demo account with a believable lawn and home-services business, for the Features page screenshots (shoot.mjs).
// Run it with the server stopped, on a data folder that already has the owner login from demo-login.json (see README.md):
//   node tools/feature-shots/seed.mjs <DATA_DIR>
// It keeps the app's own sample team (Marcus Reed, Priya Nair, Tom Alvarez) and replaces the sample records with fuller ones,
// dated around today so the lists read Today / Upcoming / Late. Local test data only: every address and number is made up.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const dir = process.argv[2]; if (!dir) { console.error('usage: node seed.mjs <DATA_DIR>'); process.exit(1); }
const here = path.dirname(new URL(import.meta.url).pathname);
const file = path.join(dir, 'db.json'); const db = JSON.parse(fs.readFileSync(file, 'utf8'));
const tok = () => crypto.randomBytes(12).toString('hex');
const ymd = (d) => d.toISOString().slice(0, 10);
const day = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return ymd(d); };
const at = (n, hh = 10, mm = 0) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(hh, mm, 0, 0); return d.toISOString(); };

db.company = { ...db.company, name: 'Worklio Pro', email: 'hello@workliopro.com', phone: '+17135550100', website: 'workliopro.com', address: '100 Commerce St, Houston, TX 77002',
  addrStreet1: '100 Commerce St', addrCity: 'Houston', addrState: 'TX', addrZip: '77002', addrCountry: 'US', timezone: 'America/Chicago', taxRate: 8.25, taxName: 'TX Sales Tax',
  workflow: { preset: 'simple', team: 'team' }, zelleRecipient: 'pay@workliopro.com', zelleName: 'Worklio Pro', venmoHandle: 'WorklioPro' };

const services = [
  ['v1', 'Lawn Maintenance', 'Mow, edge, blow and haul clippings.', 65, 'visit', 'Lawn'], ['v2', 'Gutter Cleaning', 'Clear gutters and downspouts, flush and inspect.', 140, 'job', 'Exterior'],
  ['v3', 'Pressure Washing', 'Driveway, patio or siding wash.', 220, 'job', 'Exterior'], ['v4', 'Sprinkler Repair', 'Diagnose and repair zone issues.', 95, 'hour', 'Irrigation'],
  ['v5', 'Tree Trimming', 'Prune and remove branches up to 6 inches.', 350, 'job', 'Trees'], ['v6', 'Hedge Trimming', 'Shape hedges and shrubs, clean-up included.', 120, 'visit', 'Lawn'],
  ['v7', 'Mulch Installation', 'Premium hardwood mulch, spread 3 inches deep.', 85, 'yard', 'Lawn'], ['v8', 'Aeration', 'Core aeration for the whole lawn.', 150, 'job', 'Lawn'],
  ['v9', 'Fall Clean-Up', 'Leaves, branches and beds cleared.', 275, 'job', 'Lawn'], ['v10', 'Window Washing', 'Inside and out, screens and tracks.', 180, 'job', 'Exterior'],
];
db.services = services.map(([id, name, description, price, unit, category]) => ({ id, name, description, price, cost: Math.round(price * 0.35), unit, category }));
const S = Object.fromEntries(db.services.map((s) => [s.name, s]));

const C = [
  ['Hannah Brooks', '412 Willow Creek Dr, Houston, TX 77008', -230], ['Owen Fischer', '2525 Yale St, Houston, TX 77008', -190], ['Danielle Price', '9010 Memorial Dr, Houston, TX 77024', -160],
  ['Kevin Walsh', '611 Harvard St, Houston, TX 77007', -140], ['Grant & Co. Realty', '500 Westheimer Rd, Houston, TX 77006', -120], ['Marisol Ortega', '3405 Rice Blvd, Houston, TX 77005', -95],
  ['Lakeside Apartments', '7700 Lakeside Dr, Houston, TX 77057', -80], ['Samir Patel', '2290 Bayou Ln, Houston, TX 77019', -60], ['Oakridge HOA', '1 Oakridge Blvd, Houston, TX 77024', -45],
  ['Rachel Kim', '1820 Bissonnet St, Houston, TX 77005', -30], ['Delgado Dental', '88 Main St, Houston, TX 77002', -21], ['Ben Carter', '410 Heights Blvd, Houston, TX 77007', -12],
  ['Ana Morales', '2611 Kirby Dr, Houston, TX 77098', -6], ['Jordan Lee', '5150 Bellaire Blvd, Bellaire, TX 77401', -2],
];
db.clients = C.map(([name, address, ago], n) => ({ id: 'c' + (n + 1), name, email: name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '') + '@example.com',
  phone: '+1713555' + String(201 + n).padStart(4, '0'), address, notes: n === 0 ? 'Gate code 4412' : '', createdAt: day(ago), portalToken: tok(), smsConsent: { at: day(ago), source: 'business' },
  ...(n >= 12 ? { lead: true } : {}), ...(name === 'Ana Morales' ? { lang: 'es' } : {}), tags: n % 3 === 0 ? ['Residential'] : n === 4 || n === 6 || n === 8 || n === 10 ? ['Commercial'] : [] }));
const cl = (name) => db.clients.find((c) => c.name === name);

const line = (svc, qty) => ({ desc: svc.name, details: svc.description, qty, cost: svc.price, markup: 0, markupType: 'percent', price: svc.price }); // the app works price out from cost + markup
const money = (items) => { const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0); const tax = Math.round(subtotal * 8.25) / 100; return { items, taxRate: 8.25, subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 }; };

let qn = 1000; db.quotes = [];
const quote = (who, title, status, ago, items, extra = {}) => { const q = { id: 'q' + (++qn), number: 'Q-' + qn, clientId: cl(who).id, title, status, createdAt: day(ago), sentAt: status === 'draft' ? null : day(ago), token: tok(), notes: 'Valid for 30 days.', address: cl(who).address, depositFee: 0, depositStatus: null, signedAt: status === 'approved' ? day(ago + 1) : null, respondedAt: status === 'approved' ? at(ago + 1) : null, ...money(items), ...extra }; db.quotes.push(q); return q; };
quote('Samir Patel', 'Backyard refresh', 'sent', -3, [line(S['Tree Trimming'], 1), line(S['Lawn Maintenance'], 1), line(S['Sprinkler Repair'], 2)]);
const qOak = quote('Oakridge HOA', 'Spring pressure wash', 'approved', -20, [line(S['Pressure Washing'], 2)]);
quote('Rachel Kim', 'Mulch and hedges', 'sent', -2, [line(S['Mulch Installation'], 4), line(S['Hedge Trimming'], 1)]);
quote('Jordan Lee', 'Aeration and overseeding', 'draft', -1, [line(S['Aeration'], 1)]);
quote('Ana Morales', 'Window washing', 'sent', -5, [line(S['Window Washing'], 1)], { changesRequested: { at: at(-1, 15), message: '¿Pueden venir un sábado?' } });
quote('Delgado Dental', 'Monthly grounds care', 'approved', -15, [line(S['Lawn Maintenance'], 4), line(S['Hedge Trimming'], 1)]);
quote('Ben Carter', 'Gutter clean-out', 'approved', -8, [line(S['Gutter Cleaning'], 1)]);
quote('Grant & Co. Realty', 'Make-ready clean-up', 'declined', -25, [line(S['Fall Clean-Up'], 1)]);

const crew = { M: ['s1'], P: ['s2'], T: ['s3'], MT: ['s1', 's3'] };
let jn = 2000; db.jobs = [];
const job = (who, title, d, s, e, team, items, status = 'scheduled', extra = {}) => { const j = { id: 'j' + (++jn), number: 'J-' + jn, clientId: cl(who).id, title, description: '', date: day(d), startTime: s, endTime: e, staffIds: crew[team], status, quoteId: null, address: cl(who).address, createdAt: day(Math.min(d, 0) - 25), ...money(items), ...extra }; db.jobs.push(j); return j; };
const done = [];
done.push(job('Hannah Brooks', 'Weekly lawn care', -14, '09:00', '10:30', 'M', [line(S['Lawn Maintenance'], 1)], 'completed'));
done.push(job('Owen Fischer', 'Driveway pressure wash', -12, '09:00', '11:00', 'T', [line(S['Pressure Washing'], 1)], 'completed'));
done.push(job('Lakeside Apartments', 'Monthly lawn maintenance', -10, '08:00', '12:00', 'MT', [line(S['Lawn Maintenance'], 8)], 'completed'));
done.push(job('Kevin Walsh', 'Hedge and tree trimming', -9, '08:00', '12:00', 'MT', [line(S['Hedge Trimming'], 1), line(S['Tree Trimming'], 1)], 'completed'));
done.push(job('Hannah Brooks', 'Weekly lawn care', -7, '09:00', '10:30', 'M', [line(S['Lawn Maintenance'], 1)], 'completed'));
done.push(job('Danielle Price', 'Fall clean-up', -6, '13:00', '15:30', 'P', [line(S['Fall Clean-Up'], 1)], 'completed'));
const jMar = job('Marisol Ortega', 'Sprinkler tune-up', -2, '09:00', '11:00', 'M', [line(S['Sprinkler Repair'], 2)], 'completed');
const jGrant = job('Grant & Co. Realty', 'Gutter cleaning', -1, '12:30', '14:30', 'P', [line(S['Gutter Cleaning'], 1)], 'completed');
job('Owen Fischer', 'Window washing', -1, '08:00', '10:00', 'T', [line(S['Window Washing'], 1)]); // late
job('Hannah Brooks', 'Weekly lawn care', 0, '09:00', '10:30', 'M', [line(S['Lawn Maintenance'], 1)]);
job('Delgado Dental', 'Monthly grounds care', 0, '13:00', '15:00', 'P', [line(S['Lawn Maintenance'], 1), line(S['Hedge Trimming'], 1)]);
job('Ben Carter', 'Gutter clean-out', 1, '10:00', '12:00', 'T', [line(S['Gutter Cleaning'], 1)]);
job('Oakridge HOA', 'Spring pressure wash', 2, '08:00', '14:00', 'MT', [line(S['Pressure Washing'], 2)], 'scheduled', { quoteId: qOak.id });
job('Danielle Price', 'Mulch installation', 2, '13:00', '15:30', 'P', [line(S['Mulch Installation'], 3)]);
job('Kevin Walsh', 'Lawn aeration', 3, '09:00', '11:00', 'M', [line(S['Aeration'], 1)]);
job('Lakeside Apartments', 'Monthly lawn maintenance', 4, '08:00', '12:00', 'MT', [line(S['Lawn Maintenance'], 8)], 'scheduled',
  { visits: [{ id: 'v1', date: day(4), startTime: '08:00', endTime: '12:00' }, { id: 'v2', date: day(7), startTime: '08:00', endTime: '12:00' }] });
job('Hannah Brooks', 'Weekly lawn care', 7, '09:00', '10:30', 'M', [line(S['Lawn Maintenance'], 1)]);
job('Marisol Ortega', 'Hedge trimming', 8, '13:00', '15:00', 'P', [line(S['Hedge Trimming'], 1)]);
job('Samir Patel', 'Tree trimming', 9, '08:00', '12:00', 'MT', [line(S['Tree Trimming'], 1)], 'unscheduled', { date: '', startTime: '', endTime: '' });

let inN = 3000; db.invoices = [];
const invoice = (j, status, issue, extra = {}) => { const i = { id: 'i' + (++inN), number: 'INV-' + inN, clientId: j.clientId, jobId: j.id, status, issueDate: day(issue), dueDate: day(issue + 14), sentAt: day(issue), paidAt: status === 'paid' ? at(issue + 3) : null, token: tok(), createdAt: day(issue), notes: '', ...money(j.items), ...extra }; db.invoices.push(i); return i; };
const paid = [];
paid.push(invoice(done[0], 'paid', -13)); paid.push(invoice(done[1], 'paid', -11)); paid.push(invoice(done[3], 'paid', -8));
invoice(done[2], 'sent', -9); invoice(done[4], 'sent', -6); invoice(done[5], 'sent', -5);
invoice({ ...done[0], id: 'old', items: [line(S['Lawn Maintenance'], 4)], clientId: cl('Rachel Kim').id }, 'sent', -40); // overdue
db.payments = []; // card payments are on the invoices themselves (paidAt); the Payments page reads them
for (const i of paid) Object.assign(i, { paidVia: 'card', paidAmount: i.total, payments: [{ id: tok().slice(0, 10), at: i.paidAt, amount: i.total, method: 'card' }] });

db.expenses = [
  { id: 'e1', date: day(-12), category: 'Materials', vendor: 'Home Depot', description: 'Sprinkler heads and fittings', amount: 38.4, jobId: jMar.id },
  { id: 'e2', date: day(-9), category: 'Subcontractor', vendor: 'Lone Star Chipping', description: 'Debris haul-off', amount: 120, jobId: done[3].id },
  { id: 'e3', date: day(-3), category: 'Fuel', vendor: 'Shell', description: 'Truck fuel', amount: 74.15, jobId: null },
  { id: 'e4', date: day(-10), category: 'Materials', vendor: 'Ewing Irrigation', description: 'Drip line and valves', amount: 162.3, jobId: null },
  { id: 'e5', date: day(-6), category: 'Equipment', vendor: 'Stihl Shop', description: 'Trimmer line and blades', amount: 54.99, jobId: done[5].id },
  { id: 'e6', date: day(-1), category: 'Dump fees', vendor: 'City of Houston', description: 'Green waste drop-off', amount: 35, jobId: jGrant.id },
  { id: 'e7', date: day(-14), category: 'Fuel', vendor: 'Buc-ee’s', description: 'Truck and mower fuel', amount: 88.6, jobId: null },
];
db.counters = { quote: qn, job: jn, invoice: inN };

// texts back and forth, newest first (Messages)
const sms = (who, h, dir, body, extra = {}) => ({ id: 'sm' + tok().slice(0, 8), at: new Date(Date.now() - h * 3600e3).toISOString(), clientId: cl(who).id, clientName: who, channel: 'sms', kind: dir === 'in' ? 'reply' : 'manual',
  to: cl(who).phone, subject: body, body, status: dir === 'in' ? 'received' : 'delivered', detail: 'Twilio', ...(dir === 'in' ? { direction: 'in' } : {}), ...extra });
const q1 = db.quotes[0];
db.notifications = [
  sms('Samir Patel', 0.2, 'in', 'Looks great. Can the crew start with the trees in the back?', { unread: true }),
  sms('Samir Patel', 1.5, 'out', `Hi Samir, here's your quote ${q1.number} for the backyard refresh: https://workliopro.com/q/${q1.token.slice(0, 8)}`, { kind: 'quote', refId: q1.id, refNumber: q1.number }),
  sms('Ben Carter', 3, 'in', 'Perfect, see you tomorrow at 10!'),
  sms('Ben Carter', 3.4, 'out', 'Hi Ben, reminder: gutter clean-out tomorrow 10:00 AM – 12:00 PM with Tom.', { kind: 'reminder' }),
  sms('Hannah Brooks', 5, 'in', 'Gate code is still 4412. Thanks!', { unread: true }),
  sms('Hannah Brooks', 5.5, 'out', 'Hi Hannah, Marcus is on his way and should be there in about 15 minutes.', { kind: 'onMyWay' }),
  sms('Rachel Kim', 26, 'in', 'Can we do Friday instead?'),
  sms('Rachel Kim', 27, 'out', 'Hi Rachel, your quote for mulch and hedges is ready to look over.', { kind: 'quote' }),
  sms('Delgado Dental', 49, 'out', 'Hi, your invoice is paid. Thank you! Here is your receipt.', { kind: 'receipt' }),
  sms('Owen Fischer', 72, 'in', 'Driveway looks brand new, thanks guys'),
];

// a sent email campaign with its results (Marketing → Email Campaigns)
const sentTo = db.clients.slice(0, 11).map((c, n) => ({ k: tok().slice(0, 12), c: c.id, e: c.email, s: 'sent', at: at(-9, 9, n), ...(n % 3 !== 2 ? { o: at(-9, 11, n) } : {}), ...(n % 4 === 0 ? { ck: at(-9, 12, n), cl: [0] } : {}) }));
db.campaigns = [
  { id: 'cmp1', name: 'Fall clean-up is here', subject: 'Leaves piling up, {{first_name}}?', body: 'Hi {{first_name}},\n\nFall clean-up spots are filling up. Book yours this week and we’ll haul every leaf away.\n\nBook now: https://workliopro.com/book', audience: { kind: 'all' }, starter: 'seasonal',
    status: 'sent', createdAt: at(-10), createdBy: 'Alex Morgan', startedAt: at(-9, 9), finishedAt: at(-9, 9, 5), links: ['https://workliopro.com/book'], to: sentTo },
  { id: 'cmp2', name: 'We miss you', subject: 'It’s been a while, {{first_name}}', body: 'Hi {{first_name}},\n\nIt’s been a little while since we last worked together…', audience: { kind: 'quiet', months: 6 }, starter: 'missYou',
    status: 'scheduled', sendAt: at(3, 9), createdAt: at(-1), createdBy: 'Alex Morgan', to: [] },
];
// make two of the campaign's clients book within its 30 days
db.jobs.find((j) => j.clientId === cl('Danielle Price').id && j.title === 'Mulch installation').createdAt = at(-8);
db.jobs.find((j) => j.clientId === cl('Kevin Walsh').id && j.title === 'Lawn aeration').createdAt = at(-7);

// a design (Design Center): a dental office's cameras, Wi-Fi and front desk on a blank grid, cabled back to a rack. Positions are in feet, 31.25 plan pixels each
const gear = [['g1', 'Dome camera, installed', 285, 'dome'], ['g2', 'Bullet camera, installed', 310, 'bullet'], ['g3', 'Access point, installed', 340, 'ap'], ['g4', 'Card reader, installed', 425, 'reader'], ['g5', 'Network drop', 95, 'computer'], ['g6', 'Wall rack', 480, 'rack'],
  ['g7', 'Network cable', 1.45, 'run/cat6'], ['g8', '24-port patch panel', 165, 'rack/patch'], ['g9', '24-port switch', 690, 'switch'], ['g13', 'Gateway', 380, 'router'], ['g10', '16-channel recorder', 890, 'nvr'], ['g11', 'Battery backup', 260, 'rack/ups'], ['g12', 'POS network drop', 95, 'pos']];
db.services.push(...gear.map(([id, name, price]) => ({ id, name, description: '', price, cost: Math.round(price * 0.6 * 100) / 100, unit: id === 'g7' ? 'ft' : 'each', category: 'Low voltage' })));
db.designLinks = Object.fromEntries(gear.map(([id, , , k]) => [k, id]));
const px = (v) => Math.round(v * 31.25 * 10) / 10; let dn = 0; const did = () => 'dsgn' + String(++dn).padStart(3, '0');
const it = (k, x, y, label, extra = {}) => ({ id: did(), k, x: px(x), y: px(y), a: 0, label, ...extra });
const sh = (t, k, pts, extra = {}) => ({ id: did(), t, k, pts: pts.map((p) => p.map(px)), ...extra });
const box = (name, x1, y1, x2, y2) => sh('room', 'room', [[x1, y1], [x2, y1], [x2, y2], [x1, y2]], { label: name });
const rack = it('rack', 57, 35, 'RK 1');
const wired = [it('dome', 23, 5, 'CAM 1', { a: 215, r: 28, f: 80 }), it('dome', 59, 21, 'CAM 2', { a: 270, r: 34, f: 50 }), it('bullet', 3, 37, 'CAM 3', { a: 20, r: 24, f: 45 }), it('dome', 45, 37, 'CAM 4', { a: 315, r: 24, f: 85 }),
  it('ap', 13, 29, 'AP 1', { r: 20 }), it('ap', 41, 21, 'AP 2', { r: 24 }), it('pos', 20, 13, 'POS 1'), it('computer', 20, 17.5, 'PC 1'), it('computer', 30, 7, 'PC 2'), it('computer', 42, 7, 'PC 3'), it('computer', 54, 7, 'PC 4'), it('reader', 25.5, 27, 'CR 1')];
rack.rack = { size: 12, units: [['patch', 1, 12, 'Patch panel', { p: 24 }], ['switch', 1, 11, 'PoE switch', { p: 24 }], ['router', 1, 10, 'Gateway'], ['nvr', 2, 7, 'Camera recorder'], ['ups', 2, 1, 'Battery backup']].map(([k, u, unit, n, more = {}]) => ({ id: did(), k, u, at: unit, n, ...more })) };
const office = { id: did(), name: 'Office', src: 'blank', bg: '', w: 2000, h: 1313, credit: '', ft: 1 / 31.25, scaled: true, items: [...wired, rack],
  shapes: [box('Reception', 4, 4, 24, 38), box('Exam 1', 24, 4, 36, 18), box('Exam 2', 36, 4, 48, 18), box('Exam 3', 48, 4, 60, 18), box('Staff room', 24, 24, 46, 38), box('IT closet', 51, 24, 60, 38),
    sh('wall', 'brick', [[4, 12], [4, 4], [60, 4], [60, 38], [4, 38], [4, 30]]), sh('wall', 'glass', [[4, 12], [4, 30]]), sh('wall', 'drywall', [[24, 4], [24, 18], [32, 18]]), sh('wall', 'drywall', [[24, 38], [24, 24], [46, 24]]),
    sh('wall', 'drywall', [[36, 4], [36, 18], [44, 18]]), sh('wall', 'drywall', [[48, 4], [48, 18], [56, 18]]), sh('wall', 'drywall', [[46, 38], [46, 24]]), sh('wall', 'drywall', [[51, 38], [51, 24], [56, 24]]),
    ...wired.map((i, n) => ({ id: did(), t: 'run', k: 'cat6', pts: [[i.x, i.y], [i.x, rack.y], [rack.x, rack.y]], from: i.id, to: rack.id, auto: true, port: n + 1 }))] };
db.designs = [{ id: 'design01', name: 'Cameras and Wi-Fi', clientId: cl('Delgado Dental').id, address: cl('Delgado Dental').address, rev: 1, createdAt: at(-2), updatedAt: at(-1), createdById: '', updatedBy: 'Alex Morgan', floors: JSON.stringify([office]),
  share: { token: 'demodesignshare000000000', comments: true, save: true, rack: true, show: { cover: true, walls: true, rooms: true, runs: false, labels: true }, at: at(-1), by: 'Alex Morgan', sent: [] } }];

// before and after photos (the Project Gallery), from the site's own stock pictures
const up = path.join(dir, 'uploads'); fs.mkdirSync(up, { recursive: true });
const pics = [['lawn-care', done[0], 'after', 'Fresh cut and edged'], ['pressure-washing', done[1], 'after', 'Driveway after washing'], ['tree-care', done[3], 'progress', 'Crown thinning on the oak'],
  ['irrigation', jMar, 'progress', 'Zone 3 head replaced'], ['window-cleaning', done[2], 'after', 'Clubhouse windows'], ['pest-control', done[5], 'progress', 'Weed treatment on the beds']];
db.photos = pics.map(([img, j, type, caption], n) => { const f = `photo-demo-${n}.jpg`; fs.copyFileSync(path.join(here, '../../public/img/industries', img + '.jpg'), path.join(up, f)); return { id: 'p' + n, jobId: j.id, caption, type, file: '/uploads/' + f, createdAt: at(-n - 1) }; });

fs.writeFileSync(file, JSON.stringify(db, null, 2));
// Email campaigns are offered on live (Alpha → Settings → Integrations → Email campaigns); a fresh install shows Coming soon instead
const pf = path.join(dir, 'platform.json'); const plat = JSON.parse(fs.readFileSync(pf, 'utf8')); plat.campaignsOn = true; fs.writeFileSync(pf, JSON.stringify(plat, null, 2));
console.log('Seeded', db.clients.length, 'clients,', db.jobs.length, 'jobs,', db.quotes.length, 'quotes,', db.invoices.length, 'invoices,', db.notifications.length, 'texts, 2 campaigns');
