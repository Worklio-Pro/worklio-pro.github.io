// Team roles: each business makes its own (Settings → Roles & Permissions). Owner and Admin are built in with full access;
// every other role is a name and a set of permissions from the catalog below. Each permission opens app pages and API routes,
// so the server and the app enforce exactly the same thing.
const ID = '[^/]+';
const route = (method, re) => [method, new RegExp('^/api/' + re + '$')];
const crypto = require('crypto');

// every login gets these: their own profile, password and hours, help, feedback, support access requests, and the basics pages load
const COMMON_API = [route('POST', 'surveys'), route('GET', 'auth/.+'), route('POST', 'auth/.+'), route('POST', 'support'), route('POST', 'feedback'), route('GET', 'account/support-access'),
  route('POST', `account/support-access/${ID}/(grant|decline|revoke)`), route('GET', '(company|staff)'),
  route('GET', 'time-off'), route('POST', 'time-off'), route('POST', `time-off/${ID}/(decide|cancel)`), route('GET', 'changelog'), // changelog: the top bar's Latest updates; time off: everyone asks; deciding is checked in the route
  route('GET', 'time(/status)?'), route('POST', 'time/clock-(in|out)'), route('POST', 'time(/approve)?'), route('PUT', `time/${ID}`), route('DELETE', `time/${ID}`)]; // timesheets: everyone clocks in and sees their own; managing (others' time, approving, pay rates) is checked in the routes
const COMMON_PAGES = ['/profile', '/settings/preferences', '/settings/support-access', '/requests', '/timesheets'];
// pages that list clients or services in a picker need to read them, even without the Clients or Products permission
const READ_PICKERS = [route('GET', 'clients'), route('GET', 'services')];

const PERMS = [
  { key: 'home', group: 'Operations', label: 'Home dashboard', desc: 'The Home page and the summary numbers above lists', pages: ['/business-overview'], api: [route('GET', 'overview')] },
  { key: 'schedule', group: 'Operations', label: 'Calendar', desc: 'See the calendar with everyone’s jobs, tasks and events', pages: ['/calendar'], api: [route('GET', '(jobs|tasks|events|dispatch)')], feature: null },
  { key: 'clients.view', group: 'Clients', label: 'See clients', desc: 'Client list and details', pages: ['/clients', '/clients/view', '/clients/property'], api: [route('GET', 'clients'), route('GET', `clients/${ID}/requests`), route('GET', 'equipment')] },
  { key: 'clients.edit', group: 'Clients', label: 'Add and edit clients', needs: 'clients.view', pages: ['/clients/new', '/clients/edit'], api: [route('POST', 'clients'), route('PUT', `clients/${ID}`), route('POST', `clients/${ID}/portal-email`), route('POST', `clients/${ID}/requests`)] },
  { key: 'messages', group: 'Clients', label: 'Text messages', desc: 'Read clients’ texts in Messages and answer them', feature: 'sms', needs: 'clients.view', pages: ['/messages'], api: [route('GET', 'messages(/unread)?'), route('GET', `messages/${ID}`), route('POST', `messages/${ID}`)] },
  { key: 'jobs.view', group: 'Jobs', label: 'See jobs', desc: 'Job details, notes and photos, fill in checklists, collect client signatures, and send On my way on their own jobs', pages: ['/jobs', '/jobs/edit', '/jobs/site-visit'], api: [route('GET', 'jobs'), route('GET', 'equipment'), route('POST', `site-visits/${ID}/(complete|reopen|notes)`), route('DELETE', `site-visits/${ID}/notes/${ID}`), route('POST', `jobs/${ID}/(signature|notes|on-my-way|work-order/signature)`), route('PUT', `jobs/${ID}/notes/${ID}`), route('DELETE', `jobs/${ID}/notes/${ID}`),
    route('GET', 'form-templates'), route('GET', `jobs/${ID}/forms/${ID}/pdf`), route('PUT', `jobs/${ID}/forms/${ID}`), route('POST', `jobs/${ID}/forms/${ID}/photo`)] }, // checklists: fill in the job's forms (sharing with the client is checked in the route)
  { key: 'jobs.edit', group: 'Jobs', label: 'Create, edit and delete jobs', desc: 'Schedule and assign work (jobs, tasks and events), send reminders, mark jobs complete, and set up checklists, forms and the Design Center', needs: 'jobs.view', pages: ['/jobs/new', '/tasks/new', '/jobs/site-visits/new', '/settings/job-forms', '/settings/design-center'],
    api: [...READ_PICKERS, route('POST', '(jobs|tasks|events)'), route('PUT', `(jobs|tasks|events)/${ID}`), route('DELETE', `(jobs|tasks|events)/${ID}`), route('POST', `jobs/${ID}/(remind|create-invoice|repeat|work-order/send)`), route('DELETE', `jobs/${ID}/repeat`), route('DELETE', `jobs/${ID}/signature`), route('POST', 'dispatch/optimize'), route('POST', 'services/describe'),
      route('POST', 'form-templates'), route('PUT', `form-templates/${ID}`), route('DELETE', `form-templates/${ID}`), route('GET', 'designs/settings'), route('PUT', 'designs/settings'), route('POST', `jobs/${ID}/forms`), route('DELETE', `jobs/${ID}/forms/${ID}`)] },
  { key: 'changeOrders', group: 'Jobs', label: 'Change orders', desc: 'Write change orders on jobs (with their prices), get the client’s signature on this device or email it to them', needs: 'jobs.view',
    api: [...READ_PICKERS, route('GET', 'change-orders'), route('POST', `jobs/${ID}/change-orders`), route('PUT', `change-orders/${ID}`), route('DELETE', `change-orders/${ID}`), route('POST', `change-orders/${ID}/(send|signature|approve|decline)`)] }, // approve / decline also need Create, edit and delete jobs (checked in the route)
  { key: 'jobs.prices', group: 'Jobs', label: 'See prices on jobs', desc: 'Line items, totals and billing on jobs', needs: 'jobs.view' },
  { key: 'equipment', group: 'Jobs', label: 'Client equipment', desc: 'Add and edit the equipment at a client’s property, its photos and its service history. Everyone who sees clients or jobs can look at it', feature: 'equipment',
    api: [route('GET', 'equipment(/from-design/[^/]+)?'), route('POST', 'equipment(/.+)?'), route('PUT', `equipment/${ID}`), route('DELETE', 'equipment/.+')] }, // deleting what someone else added also needs jobs.edit or clients.edit (checked in lib/equipment.js)
  { key: 'designs', group: 'Jobs', label: 'Design Center', desc: 'Make, edit and share designs: equipment on blueprints and maps. Making a quote from one also needs Quotes', feature: 'designCenter', pages: ['/design-center', '/design-center/edit'],
    api: [route('GET', 'designs'), route('GET', `designs/${ID}`), route('POST', 'designs'), route('PUT', `designs/${ID}`), route('DELETE', `designs/${ID}`), route('POST', `designs/${ID}(/(copy|quote|share|email|text|comments|job|invoice))?`)] }, // designs/for, place, links, plan and settings match ID (showing one on an invoice also needs Invoices, checked in lib/design-center.js; changing settings needs jobs.edit, checked in lib/design-center.js); deleting others' designs also needs jobs.edit (checked in the route)
  { key: 'quotes', group: 'Sales', label: 'Quotes', desc: 'Create, edit, send and approve quotes and deposits', feature: 'quotes', pages: ['/quotes', '/quotes/new', '/quotes/edit', '/quotes/view', '/quotes/snap-to-quote'],
    api: [...READ_PICKERS, route('GET', '(quotes|email-templates)'), route('POST', 'quotes'), route('PUT', `quotes/${ID}`), route('DELETE', `quotes/${ID}`), route('GET', `quotes/${ID}/(short-link|email-draft|pdf)`), route('POST', `(quotes)/${ID}/notes`), route('PUT', `(quotes)/${ID}/notes/${ID}`), route('DELETE', `(quotes)/${ID}/notes/${ID}`), route('POST', `quotes/${ID}/(send|approve|signature|convert-to-job|mark-deposit-paid|set-deposit|changes-done)`), route('POST', '(services/describe|ai/rewrite)'),
    route('GET', 'snap-quote'), route('POST', 'snap-quote')] }, // Snap to quote
  { key: 'rentals', group: 'Sales', label: 'Equipment rentals', desc: 'Rental quotes, agreements, equipment and deposits. Making an invoice from one also needs Invoices', feature: 'rentals', pages: ['/rentals', '/rentals/edit', '/rentals/view'],
    api: [...READ_PICKERS, route('GET', 'rentals(/.+)?'), route('POST', 'rentals(/.+)?'), route('PUT', 'rentals/.+'), route('DELETE', 'rentals/.+')] }, // only for accounts with rentals on (lib/tenancy.js)
  { key: 'invoices', group: 'Sales', label: 'Invoices', desc: 'Create, edit and send invoices and record payments', feature: 'invoices', pages: ['/invoices', '/invoices/new', '/invoices/edit', '/invoices/view'],
    api: [...READ_PICKERS, route('GET', '(invoices|invoices/batch|email-templates)'), route('POST', '(invoices|invoices/batch)'), route('PUT', `invoices/${ID}`), route('DELETE', `invoices/${ID}`), route('GET', `invoices/${ID}/(short-link|email-draft|pdf)`), route('POST', `invoices/${ID}/(send|mark-paid|payments|signature|notes)`), route('PUT', `invoices/${ID}/notes/${ID}`), route('DELETE', `invoices/${ID}/notes/${ID}`), route('DELETE', `invoices/${ID}/payments/${ID}`), route('POST', '(services/describe|ai/rewrite)')] },
  { key: 'servicePlans', group: 'Sales', label: 'Service plans', desc: 'Set up service plans, put clients on them and cancel memberships', feature: 'servicePlans', pages: ['/service-plans'],
    api: [...READ_PICKERS, route('GET', 'service-plans'), route('POST', 'service-plans'), route('PUT', `service-plans/${ID}`), route('DELETE', `service-plans/${ID}`), route('POST', 'memberships'), route('PUT', `memberships/${ID}`), route('POST', `memberships/${ID}/cancel`)] },
  { key: 'payments', group: 'Money', label: 'Payments', desc: 'See payments and payouts, download receipts and send them to clients', pages: ['/payments', '/payments/view'],
    api: [route('GET', '(quotes|invoices)'), route('GET', 'payments/stripe'), route('GET', 'payment-detail/[\\w-]+'), route('GET', 'payment-detail/[\\w-]+/pdf'), route('POST', 'payment-detail/[\\w-]+/receipt'), route('POST', 'payments/payouts/email')] },
  { key: 'services', group: 'Money', label: 'Products & services', desc: 'Manage the price list', feature: 'services', pages: ['/services', '/services/import'], api: [route('GET', 'services'), route('GET', 'home-depot(/search)?'), route('POST', '(services|services/describe|services/import|services/delete|services/bulk-edit|services/rename-category)'), route('PUT', `services/${ID}`), route('DELETE', `services/${ID}`)] },
  { key: 'expenses', group: 'Money', label: 'Expenses', feature: 'expenses', pages: ['/expenses'], api: [route('GET', 'expenses'), route('GET', 'expenses/subcontractors'), route('POST', 'expenses/subcontractors/tax-email'), route('POST', 'expenses'), route('PUT', `expenses/${ID}`), route('DELETE', `expenses/${ID}`)] },
  { key: 'reports', group: 'Money', label: 'Reports and tax summary', desc: 'Every report (money, work, clients, expenses), with exports', feature: 'reports', pages: ['/reports', '/reports/view', '/tax-summary'], api: [route('GET', '(reports(/(profit-loss|jobs|aging|list/[a-z]+))?|tax-summary)'), route('GET', `(invoices|jobs|quotes)/${ID}/profit`)] }, // profit: the Profit box on quote, invoice and job pages
  { key: 'gallery', group: 'Records', label: 'Project gallery', desc: 'See and upload job photos', feature: 'gallery', pages: ['/project-gallery'], api: [route('GET', 'photos'), route('POST', 'photos'), route('DELETE', `photos/${ID}`)] },
  { key: 'notifications', group: 'Records', label: 'Notifications log', desc: 'Every email and text sent to clients', pages: ['/notifications'], api: [route('GET', 'notifications')] },
  { key: 'reviews', group: 'Marketing', label: 'Reviews', desc: 'Read and reply to client and Google reviews, and choose when clients are asked', feature: 'reviews', pages: ['/reviews'], api: [route('GET', 'reviews'), route('GET', 'reviews/client'), route('PUT', 'reviews/(reply|settings|questions)'), route('DELETE', 'reviews/reply'), route('PUT', `reviews/client/${ID}/reply`), route('DELETE', `reviews/client/${ID}/reply`)] },
  { key: 'automations', group: 'Marketing', label: 'Automations', desc: 'Build and turn on rules that message clients and the team', feature: 'automations', pages: ['/automations', '/automations/edit'], api: [route('GET', 'automations'), route('POST', 'automations'), route('PUT', `automations/${ID}`), route('DELETE', `automations/${ID}`), route('POST', `automations/${ID}`)] },
  { key: 'social', group: 'Marketing', label: 'Social posts', desc: 'Post to your social accounts, and approve the posts drafted from finished jobs', feature: 'socialPosts', pages: ['/social-posts'], api: [route('GET', 'social-posts'), route('POST', 'social-posts'),
    route('GET', 'social-posts/jobs'), route('PUT', `social-posts/jobs/${ID}`), route('POST', `social-posts/jobs/${ID}/caption`), route('DELETE', `social-posts/jobs/${ID}`)] },
];
const KEYS = PERMS.map((p) => p.key);
const byKey = Object.fromEntries(PERMS.map((p) => [p.key, p]));

// the starting roles: exactly the access Manager and Technician had before roles could be edited
const DEFAULT_ROLES = [
  { id: 'manager', name: 'Manager', desc: 'Runs jobs, quotes and invoices, and the Money section', perms: ['home', 'schedule', 'clients.view', 'clients.edit', 'messages', 'jobs.view', 'jobs.edit', 'changeOrders', 'designs', 'equipment', 'jobs.prices', 'quotes', 'invoices', 'servicePlans', 'payments', 'services', 'expenses', 'reports', 'gallery', 'reviews', 'social'] },
  { id: 'technician', name: 'Technician', desc: 'Sees their jobs, clients and the schedule, without job prices, and writes change orders', perms: ['schedule', 'clients.view', 'jobs.view', 'changeOrders', 'designs', 'equipment'] },
];
const defaults = () => JSON.parse(JSON.stringify(DEFAULT_ROLES));
// without the Custom roles feature (a paid plan feature): Owner plus these two fixed levels, with the same access as the starting roles
const fixed = () => [{ ...defaults()[0] }, { ...defaults()[1], name: 'Team Member' }];

// a permission that needs another (e.g. editing clients needs seeing them) brings it along
const complete = (perms) => { const s = new Set((perms || []).filter((k) => byKey[k])); for (const k of [...s]) if (byKey[k].needs) s.add(byKey[k].needs); return KEYS.filter((k) => s.has(k)); };
const isAdminRole = (role) => role === 'owner' || role === 'admin';
// what a login can do: owner/admin everything; anyone else their role's permissions (none if the role was deleted)
function permsOf(roles, role) { if (isAdminRole(role)) return [...KEYS]; const r = (roles || []).find((x) => x.id === role); return r ? complete(r.perms) : []; }
const can = (roles, role, key) => isAdminRole(role) || permsOf(roles, role).includes(key);
function routesFor(roles, role) { return [...COMMON_API, ...permsOf(roles, role).flatMap((k) => byKey[k].api || [])]; }
function pagesFor(roles, role) { return [...COMMON_PAGES, ...permsOf(roles, role).flatMap((k) => byKey[k].pages || [])]; }
const allows = (routes, method, path) => routes.some(([m, re]) => m === method && re.test(path));
const nameOf = (roles, role) => (role === 'owner' ? 'Owner' : role === 'admin' ? 'Admin' : ((roles || []).find((x) => x.id === role) || {}).name || 'No role');

// save the whole list from the Roles & Permissions page; a role still given to someone can't be deleted
function validate(list, inUse) {
  const fail = (m) => Object.assign(new Error(m), { status: 400 });
  if (!Array.isArray(list)) throw fail('Nothing to save');
  if (list.length > 30) throw fail('Up to 30 roles');
  const out = []; const names = new Set();
  for (const r of list) {
    const name = String(r.name || '').trim().slice(0, 40); if (!name) throw fail('Give every role a name');
    const lower = name.toLowerCase(); if (lower === 'owner' || lower === 'admin') throw fail(`“${name}” is a built-in role. Choose another name.`);
    if (names.has(lower)) throw fail(`There are two roles named “${name}”`); names.add(lower);
    const id = /^[a-z0-9_-]{2,40}$/.test(r.id || '') && !isAdminRole(r.id) ? r.id : 'r' + crypto.randomBytes(4).toString('hex');
    out.push({ id, name, desc: String(r.desc || '').trim().slice(0, 160), perms: complete(r.perms) });
  }
  for (const [roleId, n] of Object.entries(inUse)) if (!isAdminRole(roleId) && n && !out.some((r) => r.id === roleId)) throw fail(`Move the ${n} team member${n === 1 ? '' : 's'} with that role to another role before deleting it`);
  return out;
}
// for the Roles & Permissions page: the catalog without routes
const catalog = () => PERMS.map(({ key, group, label, desc, needs, feature }) => ({ key, group, label, desc: desc || '', needs: needs || null, feature: feature || null }));

module.exports = { defaults, fixed, permsOf, can, routesFor, pagesFor, allows, nameOf, validate, catalog, isAdminRole, KEYS };
