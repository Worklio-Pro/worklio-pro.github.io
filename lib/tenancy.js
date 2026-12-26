// Hosting many companies (accounts) on one server.
// Each account has its own data file and uploads folder, and is reached at <slug>.<PLATFORM_DOMAIN> or its own verified domain.
// A request runs "inside" its account (AsyncLocalStorage), so server code keeps using the one `db` object it always had.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { AsyncLocalStorage } = require('async_hooks');
const stripe = require('./stripe'); // plan price helpers
const speed = require('./speed'); // Alpha → Settings → Server speed: how long saves take

// DATA_DIR: where data and uploads are kept; point it at a persistent disk when hosting (a folder outside the deployed code, so redeploys keep it)
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, '..', 'data');
const PLATFORM_FILE = path.join(DATA_DIR, 'platform.json');
const PORT = process.env.PORT || 4000;
// PLATFORM_DOMAIN: the domain you sell from (e.g. yourapp.com). Accounts live at <slug>.<PLATFORM_DOMAIN>.
// Unset (local development): every unknown address opens the default account, and <slug>.localhost:<port> opens the others.
const PLATFORM_DOMAIN = String(process.env.PLATFORM_DOMAIN || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
const devMode = !PLATFORM_DOMAIN;
const ROOT_DOMAIN = PLATFORM_DOMAIN || `localhost:${PORT}`;
const PROTO = /^https:/.test(process.env.BASE_URL || '') ? 'https' : 'http';

// ---------- features a plan can include ----------
// partOf: part of another feature (Reviews, Social posting, Every job markets itself, Referral links and Automations come with the Marketing suite): on exactly when that one is, Beta when it is,
// and not its own line in Alpha → Plans or on the plan pages.
// betaWith: in Beta exactly when that feature is, though plans include it on its own (none use it now).
// pages: app pages that need it. api: [method ('*' = any), path pattern] the server refuses without it.
// Some features are also checked in code (text messages, card payments, Zelle, referrals, branding).
const FEATURES = [
  { key: 'quotes', group: 'Sales', label: 'Quotes', desc: 'Quotes clients approve and sign online, with deposits', pages: ['/quotes', '/quotes/new', '/quotes/edit'], api: [['*', /^\/api\/quotes(\/|$)/]] },
  { key: 'invoices', group: 'Sales', label: 'Invoices', desc: 'Invoices with online pay links and payment tracking', pages: ['/invoices', '/invoices/new', '/invoices/edit'], api: [['*', /^\/api\/invoices(\/|$)/], ['POST', /^\/api\/jobs\/[^/]+\/create-invoice$/]] },
  { key: 'services', group: 'Sales', label: 'Products & services catalog', desc: 'Saved products and services with prices', pages: ['/services', '/services/import'], api: [['*', /^\/api\/services(\/|$)/]] },
  { key: 'onlinePayments', group: 'Payments', label: 'Online card payments', desc: 'Clients pay invoices and deposits by card through the company’s own Stripe account', api: [['*', /^\/api\/integrations\/stripe(\/|$)/]] },
  { key: 'zelle', group: 'Payments', label: 'Zelle, Venmo, Cash App & PayPal', desc: 'Zelle details and Venmo, Cash App and PayPal pay links on invoices and quotes' },
  { key: 'snapQuote', group: 'Sales', label: 'Snap to quote', desc: 'Draft a quote from job site photos and what the tech says: line items from the price list, Good / Better / Best options and questions to check, ready to review and send', api: [['*', /^\/api\/snap-quote$/]] },
  { key: 'quoteOptions', group: 'Sales', label: 'Good / Better / Best quote options', desc: 'Offer 2 or 3 options on a quote, each with its own line items and total; the client picks one when they approve' },
  { key: 'servicePlans', group: 'Sales', label: 'Service plans & memberships', desc: 'Sell plans billed monthly, quarterly or yearly with visits included and a member discount; invoices and visits are made automatically', pages: ['/service-plans'], api: [['*', /^\/api\/(service-plans|memberships)(\/|$)/]] },
  { key: 'dispatchMap', group: 'Team', label: 'Dispatch map & route optimization', desc: 'A day’s jobs on a map in each team member’s color; assign visits there and put each person’s visits in the shortest driving order', api: [['*', /^\/api\/dispatch(\/|$)/]] },
  { key: 'teamLocation', group: 'Team', label: 'Team location', desc: 'Save where each person is when they clock in, clock out or tap On My Way; timesheets show how far it was from the job, and the dispatch map shows everyone’s last spot today' },
  { key: 'recurringJobs', group: 'Team', label: 'Recurring jobs', desc: 'Jobs that repeat every few days, weeks or months; each visit is scheduled ahead with its own team, time and invoice', api: [['*', /^\/api\/jobs\/[^/]+\/repeat$/]] },
  { key: 'customRoles', group: 'Team', label: 'Custom roles & permissions', desc: 'Create team roles (plus Admin) and choose what each can see and do. Without it: Owner, Manager and Team Member', pages: ['/settings/roles'], api: [['PUT', /^\/api\/roles$/]] },
  { key: 'timeOff', group: 'Team', label: 'Time-off requests', desc: 'Team members ask for time off; managers approve it, see who’s off and take them off affected jobs', pages: ['/requests'], api: [['*', /^\/api\/time-off(\/|$)/]] },
  { key: 'timesheets', group: 'Team', label: 'Time tracking & timesheets', desc: 'The team clocks in and out on jobs; managers fix and approve timesheets and export them for payroll. Hours on a job count as labor cost in Job profit', pages: ['/timesheets'], api: [['*', /^\/api\/time(\/|$)/]] },
  { key: 'jobForms', group: 'Team', label: 'Job checklists & forms', desc: 'Checklists and forms (inspections, safety checks, required photos) added to jobs and filled in on site; one can be required before a job is marked complete or shared in the client portal', pages: ['/settings/job-forms'], api: [['*', /^\/api\/(form-templates(\/|$)|jobs\/[^/]+\/forms(\/|$))/]] },
  { key: 'signatures', group: 'Team', label: 'On-site signatures', desc: 'Collect a client’s signature on a job or invoice', api: [['POST', /^\/api\/(jobs|invoices)\/[^/]+\/signature$/]] },
  { key: 'gallery', group: 'Team', label: 'Project photo gallery', desc: 'Before, progress and after photos on jobs', pages: ['/project-gallery'], api: [['*', /^\/api\/photos(\/|$)/]] },
  { key: 'designCenter', group: 'Sales', label: 'Design Center', desc: 'Place equipment on a blueprint or a map, see Wi-Fi, camera and sprinkler coverage, measure cable and areas, and turn the design into a quote', pages: ['/design-center', '/design-center/edit', '/settings/design-center'], api: [['*', /^\/api\/designs(\/|$)/]] },
  { key: 'paymentSchedule', group: 'Sales', label: 'Payment schedules', desc: 'Split a big quote or job into stages, like 30% to start, 40% at rough-in and the rest at the end, and invoice each one as it’s finished' },
  { key: 'equipment', group: 'Clients', label: 'Client equipment', desc: 'Keep what’s installed at each property: make, model, serial number, warranty, photos and service history. Add it on a job, or straight from a Design Center plan', api: [['*', /^\/api\/equipment(\/|$)/]] },
  { key: 'clientPortal', group: 'Clients', label: 'Client portal', desc: 'Clients see their visits, quotes and invoices and send work requests' , api: [['*', /^\/api\/portal\//], ['POST', /^\/api\/clients\/[^/]+\/portal-email$/]] },
  { key: 'referrals', partOf: 'marketingSuite', group: 'Clients', label: 'Referral links', desc: 'Clients share a link; referred friends arrive as leads', betaPages: ['/marketing/referrals'] },
  { key: 'reviews', partOf: 'marketingSuite', group: 'Clients', label: 'Reviews', desc: 'Clients review finished jobs and paid invoices; see and reply to Google reviews in the app (Google Business Profile connection)', needs: 'connections', pages: ['/reviews'], api: [['*', /^\/api\/reviews(\/|$)/]] },
  { key: 'onlineBooking', group: 'Clients', label: 'Online booking', desc: 'A booking page for new clients, linked from Google and the business’s website (with a widget for the website)', pages: ['/settings/booking'], api: [['*', /^\/api\/booking$/]] },
  { key: 'clientImport', group: 'Clients', label: 'Client import & merge', desc: 'Import clients from a CSV file and merge duplicates', pages: ['/clients/import'], api: [['POST', /^\/api\/clients\/(import|merge)$/]] },
  { key: 'sms', group: 'Messages', label: 'Text messages', desc: 'Send quotes, invoices and reminders by text, and answer clients’ replies in Messages', pages: ['/messages'], api: [['*', /^\/api\/messages(\/|$)/]] },
  { key: 'numberPrefixes', group: 'Sales', label: 'Custom number prefixes', desc: 'Choose the letters in front of quote, job and invoice numbers (e.g. INV-)' },
  { key: 'emailTemplates', group: 'Messages', label: 'Custom email templates', desc: 'Edit the wording of quote, invoice and reminder emails', pages: ['/settings/emails'], api: [['PUT', /^\/api\/email-templates\//], ['DELETE', /^\/api\/email-templates\//]] },
  { key: 'expenses', group: 'Money', label: 'Expenses', desc: 'Track expenses and link them to jobs', pages: ['/expenses'], api: [['*', /^\/api\/expenses(\/|$)/]] },
  { key: 'reports', group: 'Money', label: 'Reports', desc: 'Over 20 reports with charts and CSV export: profit & loss, transactions, invoices, aged receivables, visits, quotes, team productivity, lead source, client lists and more', pages: ['/reports', '/reports/view'], api: [['GET', /^\/api\/reports(\/(profit-loss|jobs|aging|list\/[a-z]+))?$/]] },
  { key: 'taxSummary', group: 'Money', label: 'Tax summary', desc: 'Sales tax collected by month', pages: ['/tax-summary'], api: [['GET', /^\/api\/tax-summary$/]] },
  { key: 'accounting', group: 'Money', label: 'QuickBooks & Xero sync', desc: 'Send clients, invoices, payments and expenses to QuickBooks Online or Xero automatically', pages: ['/settings/accounting'], api: [['*', /^\/api\/accounting(\/|$)/]] },
  { key: 'ai', group: 'Extras', label: 'AI descriptions', desc: '“Write with AI” drafts product and service descriptions, in the catalog and on quote, invoice and job lines, and rewrites client messages and contracts', api: [['POST', /^\/api\/(services\/describe|ai\/rewrite)$/]] },
  { key: 'socialPosts', partOf: 'marketingSuite', group: 'Extras', label: 'Social media posts', desc: 'Post project photos to Facebook, Instagram, Bluesky and Google Business Profile', needs: 'connections', pages: ['/social-posts'], api: [['*', /^\/api\/social-posts(\/|$)/]] },
  { key: 'jobPosts', partOf: 'marketingSuite', group: 'Extras', label: 'Every job markets itself', desc: 'When a job is completed, its photos become a ready-to-post social post with a caption written by AI; approve it and it goes to your accounts with a tracked booking link, and a monthly email shows the results', needs: 'socialPosts', api: [['*', /^\/api\/social-posts\/jobs(\/|$)/]] },
  { key: 'marketingSuite', betaPages: ['/marketing/dashboard', '/marketing/plan', '/marketing/performance', '/marketing/email', '/marketing/email/edit', '/marketing/email/view', '/marketing/website'], group: 'Extras', label: 'Marketing suite', desc: 'Marketing → Performance (where new clients come from and what they pay), Marketing → Plan (a week of AI-suggested posts to approve), Reviews, Social posting with Every job markets itself, Referrals, Automations, and the Marketing pieces as they arrive: email campaigns and website builder. Included in Unlimited; an add-on for the other plans' },
  { key: 'automations', partOf: 'marketingSuite', group: 'Extras', label: 'Automations', desc: 'Build rules that message clients or the team: quote follow-ups, invoice and job reminders, thank-yous and more', pages: ['/automations', '/automations/edit'], api: [['*', /^\/api\/automations(\/|$)/]] },
  { key: 'branding', group: 'Extras', label: 'Custom branding', desc: 'Own logo, brand and accent colors', api: [['POST', /^\/api\/company\/logo$/], ['DELETE', /^\/api\/company\/logo$/]] },
  { key: 'connections', group: 'Extras', label: 'Account connections', desc: 'Connect the business’s Google Business Profile, Facebook Page and Instagram account (Google reviews, online booking on Google and social posts need it)', pages: ['/settings/connections'], api: [['*', /^\/api\/connections(\/|$)/]] },
  // private: in no plan and never listed, locked or advertised anywhere. Alpha turns it on for one account at a time (t.rentals, the account's page in Alpha)
  { key: 'rentals', private: true, group: 'Sales', label: 'Equipment rentals', desc: 'Rental quotes with dates and an agreement clients sign online', pages: ['/rentals', '/rentals/edit', '/rentals/view'], api: [['*', /^\/api\/rentals(\/|$)/]] },
  { key: 'customDomain', group: 'Extras', label: 'Custom domain', desc: 'Use their own web address (e.g. app.theirbusiness.com)', api: [['*', /^\/api\/account\/domains/]] },
];
const FEATURE_KEYS = FEATURES.filter((f) => !f.private).map((f) => f.key); // what a plan can include
const ALWAYS_INCLUDED = ['Home dashboard', 'Clients', 'Jobs', 'Calendar', 'Team members', 'Notifications log', 'Company profile & settings', 'Own web address (subdomain)'];
const pick = (...keys) => keys;
const CORE = pick('recurringJobs', 'quotes', 'invoices', 'services', 'zelle', 'clientPortal', 'signatures');
const ADVANCED = [...CORE, 'timesheets', 'jobForms', 'quoteOptions', 'servicePlans', 'dispatchMap', 'designCenter', 'equipment', 'paymentSchedule', 'teamLocation', 'connections', 'reviews', 'onlineBooking', 'socialPosts', 'jobPosts', 'expenses', 'reports', 'accounting', 'gallery', 'emailTemplates', 'clientImport', 'sms', 'onlinePayments', 'branding', 'numberPrefixes'];
const DEFAULT_PLANS = [
  { id: 'core', name: 'Core', monthly: 29, yearly: 290, price: '$29/month or $290/year', description: 'The essentials for a small crew.', maxUsers: 1, smsLimit: 100, features: CORE },
  { id: 'advanced', name: 'Advanced', monthly: 109, yearly: 1090, price: '$109/month or $1,090/year', description: 'Payments, texting, reports and a bigger team.', maxUsers: 5, extraUser: 15, smsLimit: 500, features: ADVANCED },
  { id: 'expert', name: 'Unlimited', monthly: 199, yearly: 1990, price: '$199/month or $1,990/year', description: 'Everything, including AI and your own domain.', maxUsers: 0, smsLimit: 2000, features: [...FEATURE_KEYS] },
];
// hidden plans never show on the pricing page or at checkout; only the platform owner can put an account on one
const TRIAL_PLAN = { id: 'trial', name: 'Trial', monthly: null, yearly: null, priceLabel: 'Free', price: 'Free', description: 'Try everything free, by invitation.', maxUsers: 3, smsLimit: 100, features: [...FEATURE_KEYS], hidden: true };
// The prices set Nov 7 2026 (yearly is 10× monthly: two months free). extraUser: dollars a month for each login past maxUsers.
// smsLimit: texts a month each account can send through the platform's Twilio number (0 = no limit).
const PRICES_NOV_2026 = { core: { monthly: 29, yearly: 290, smsLimit: 100 }, advanced: { monthly: 109, yearly: 1090, maxUsers: 5, extraUser: 15, smsLimit: 500 }, expert: { monthly: 199, yearly: 1990, smsLimit: 2000 }, trial: { smsLimit: 100 } };

// ---------- platform store: plans, accounts, platform admins ----------
let platform;
const savePlatform = () => {
  for (const t of platform.tenants || []) if (t.priceLock && t.priceLock.planId !== t.planId) delete t.priceLock; // moved to another plan: its locked price is gone
  const t0 = Date.now(); const out = JSON.stringify(platform, null, 2); fs.writeFileSync(PLATFORM_FILE, out);
  speed.saved('Alpha (platform.json)', Date.now() - t0, out.length); // Alpha → Settings → Server speed
};
// addresses the platform itself may need some day (its own sites, email and DNS, look-alikes of sign-in or payment pages); no account can ever take one
const RESERVED = new Set([
  'www', 'www1', 'www2', 'web', 'site', 'home', 'admin', 'administrator', 'root', 'sysadmin', 'superuser', 'owner', 'staff', 'team', 'internal', 'intranet', 'platform',
  'api', 'apis', 'app', 'apps', 'mobile', 'ios', 'android', 'desktop', 'download', 'downloads', 'developer', 'developers', 'dev', 'sandbox', 'staging', 'stage', 'test', 'testing', 'demo', 'beta', 'alpha', 'preview', 'qa', 'uat', 'prod', 'production', 'local', 'localhost',
  'mail', 'email', 'emails', 'smtp', 'imap', 'pop', 'pop3', 'mx', 'webmail', 'send', 'bounce', 'bounces', 'newsletter', 'news', 'autodiscover', 'autoconfig', 'ftp', 'sftp', 'ssh', 'vpn', 'dns', 'ns1', 'ns2', 'ns3', 'ns4',
  'static', 'assets', 'cdn', 'img', 'images', 'media', 'files', 'uploads', 'storage', 'backup', 'backups',
  'help', 'design', 'designs', 'ideas', 'idea', 'roadmap', 'changelog', 'support', 'docs', 'documentation', 'faq', 'guide', 'guides', 'learn', 'academy', 'community', 'forum', 'forums', 'chat', 'contact', 'feedback', 'status', 'blog', 'about', 'press', 'careers', 'jobs', 'legal', 'privacy', 'terms', 'security', 'trust', 'abuse', 'compliance',
  'signup', 'register', 'join', 'login', 'logout', 'signin', 'auth', 'oauth', 'sso', 'account', 'accounts', 'my', 'profile', 'secure', 'password', 'verify', 'dashboard', 'portal', 'console', 'manage',
  'billing', 'pay', 'payment', 'payments', 'checkout', 'invoice', 'invoices', 'quote', 'quotes', 'book', 'booking', 'bookings', 'schedule', 'store', 'shop', 'pricing', 'plans', 'upgrade', 'subscribe', 'wallet', 'stripe',
  'link', 'links', 'url', 'short', 'track', 'tracking', 'analytics', 'stats', 'metrics', 'events', 'webhook', 'webhooks', 'hooks', 'sms', 'text', 'voice', 'call', 'calls',
  'partner', 'partners', 'affiliate', 'affiliates', 'referral', 'referrals', 'reseller', 'resellers', 'marketplace', 'integrations', 'social',
  'tiktok', 'facebook', 'instagram', 'meta', 'messenger', 'whatsapp', 'threads', 'twitter', 'youtube', 'linkedin', 'pinterest', 'snapchat', 'reddit', 'nextdoor', 'yelp', 'google', 'gmb',
  'bluesky', 'mastodon', 'tumblr', 'discord', 'telegram', 'signal', 'wechat', 'twitch', 'vimeo', 'quora', 'medium', 'substack', 'thumbtack', 'angi', 'houzz', 'bbb',
  'official', 'null', 'undefined', 'example', 'default',
]);
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;
const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32).replace(/-+$/, '');
// reservedSlugs: addresses the platform owner holds back (Platform → Settings); only the owner can give them to an account
function slugProblem(slug, exceptId, { allowReserved = false } = {}) {
  if (!SLUG_RE.test(slug)) return 'Use 3–32 lowercase letters, numbers or dashes (not at the start or end)';
  if (RESERVED.has(slug)) return 'That address is reserved. Choose another.';
  if (!allowReserved && platform.reservedSlugs.some((r) => r.slug === slug)) return 'That address is reserved. Choose another.';
  if (!allowReserved && slug.startsWith('worklio')) return 'That address is reserved. Choose another.'; // anything that passes for us
  if (platform.tenants.some((t) => t.slug === slug && t.id !== exceptId)) return 'Another account already uses that address';
  return '';
}
function loadPlatform() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(PLATFORM_FILE)) { platform = JSON.parse(fs.readFileSync(PLATFORM_FILE, 'utf8')); }
  else {
    // first start of the multi-company version: the existing business (data/db.json) becomes the default account, files stay where they are
    let name = 'My Business';
    try { name = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'db.json'), 'utf8')).company.name || name; } catch (e) { /* new install */ }
    const slug = slugify(name).length >= 3 && !RESERVED.has(slugify(name)) ? slugify(name) : 'main';
    platform = {
      settings: { productName: 'Worklio Pro', contactEmail: '', allowSignups: false, signupPlan: 'core' },
      plans: [...DEFAULT_PLANS],
      tenants: [{ id: 'main', slug, name, planId: 'expert', status: 'active', domains: [], dir: '.', createdAt: new Date().toISOString().slice(0, 10) }],
      defaultTenantId: 'main', admins: [], sessions: {},
    };
  }
  platform.settings = { productName: 'Worklio Pro', contactEmail: '', allowSignups: false, signupPlan: 'core', ...(platform.settings || {}) };
  if (platform.settings.productName === 'Job Monkey') platform.settings.productName = 'Worklio Pro'; // the old default name
  platform.admins = platform.admins || []; platform.reservedSlugs = platform.reservedSlugs || []; platform.inquiries = platform.inquiries || []; platform.feedback = platform.feedback || []; platform.sessions = platform.sessions || {}; platform.resetTokens = platform.resetTokens || {};
  if (!platform.trialPlanAdded) { if (!platform.plans.some((p) => p.id === TRIAL_PLAN.id)) platform.plans.push({ ...TRIAL_PLAN, features: [...TRIAL_PLAN.features] }); platform.trialPlanAdded = true; } // once, so deleting it sticks
  for (const p of platform.plans) if (!('monthly' in p) && !('yearly' in p)) { // plans from before monthly/yearly prices: read their price text once
    const c = stripe.parsePriceText(p.price); p.monthly = c && c.interval === 'month' ? c.cents / 100 : null; p.yearly = c && c.interval === 'year' ? c.cents / 100 : null;
    if (!c) p.priceLabel = p.price || ''; p.price = stripe.planPriceText(p);
  }
  if (!platform.numberPrefixesAdded) { for (const p of platform.plans) if (!(p.features || []).includes('numberPrefixes')) (p.features = p.features || []).push('numberPrefixes'); platform.numberPrefixesAdded = true; }
  if (!platform.timeOffAdded) { for (const p of platform.plans) if (['expert', 'trial'].includes(p.id) && !(p.features || []).includes('timeOff')) (p.features = p.features || []).push('timeOff'); platform.timeOffAdded = true; } // once: an extra on the top plans
  if (!platform.customRolesAdded) { for (const p of platform.plans) if (['expert', 'trial'].includes(p.id) && !(p.features || []).includes('customRoles')) (p.features = p.features || []).push('customRoles'); platform.customRolesAdded = true; } // once: an extra on the top plans; add it to others in Alpha → Plans
  if (!platform.marketingSuiteAdded) { for (const p of platform.plans) if (['expert', 'trial'].includes(p.id) && !(p.features || []).includes('marketingSuite')) (p.features = p.features || []).push('marketingSuite'); platform.marketingSuiteAdded = true; } // once: the Marketing suite is part of Unlimited (and Trial); the add-on adds it to the others
  if (!platform.automationsAdded) { for (const p of platform.plans) if (['expert', 'trial'].includes(p.id) && !(p.features || []).includes('automations')) (p.features = p.features || []).push('automations'); platform.automationsAdded = true; } // once: an extra on the top plans; add it to others in Alpha → Plans
  if (!platform.socialAdded) { for (const p of platform.plans) if (p.id !== 'core') for (const k of ['reviews', 'onlineBooking', 'socialPosts']) if (!(p.features || []).includes(k)) (p.features = p.features || []).push(k); platform.socialAdded = true; } // once: the connection features go on every plan but Core; untick them in Alpha → Plans // once: plans from before prefixes were a feature keep them until you untick it
  if (!platform.connectionsAdded) { for (const p of platform.plans) if (!(p.features || []).includes('connections')) (p.features = p.features || []).push('connections'); platform.connectionsAdded = true; } // once: every plan keeps Account Connections, which every account had before it was a feature; untick it in Alpha → Plans
  if (!platform.servicePlansAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('servicePlans')) (p.features = p.features || []).push('servicePlans'); platform.servicePlansAdded = true; } // once: Service plans goes on Advanced, Unlimited and Trial; add it to others in Alpha → Plans & features
  if (!platform.dispatchMapAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('dispatchMap')) (p.features = p.features || []).push('dispatchMap'); platform.dispatchMapAdded = true; } // once: Dispatch map goes on Advanced, Unlimited and Trial
  if (!platform.teamLocationAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('teamLocation')) (p.features = p.features || []).push('teamLocation'); platform.teamLocationAdded = true; } // once: Team location goes on Advanced, Unlimited and Trial; change it in Alpha → Plans & features
  if (!platform.recurringJobsAdded) { for (const p of platform.plans) if (!(p.features || []).includes('recurringJobs')) (p.features = p.features || []).push('recurringJobs'); platform.recurringJobsAdded = true; } // once: Recurring jobs goes on every plan (every competitor includes it); untick it in Alpha → Plans & features
  if (!platform.timesheetsAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('timesheets')) (p.features = p.features || []).push('timesheets'); platform.timesheetsAdded = true; } // once: Time tracking goes on Advanced, Unlimited and Trial; add it to others in Alpha → Plans & features
  if (!platform.quoteOptionsAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('quoteOptions')) (p.features = p.features || []).push('quoteOptions'); platform.quoteOptionsAdded = true; } // once: Good / Better / Best goes on Advanced, Unlimited and Trial; add it to others in Alpha → Plans & features
  if (!platform.snapQuoteAdded) { for (const p of platform.plans) if (['expert', 'trial'].includes(p.id) && !(p.features || []).includes('snapQuote')) (p.features = p.features || []).push('snapQuote'); platform.snapQuoteAdded = true; } // once: Snap to quote goes on Unlimited and Trial
  if (!platform.jobPostsAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('jobPosts')) (p.features = p.features || []).push('jobPosts'); platform.jobPostsAdded = true; } // once: Every job markets itself goes on Advanced, Unlimited and Trial
  if (!platform.designCenterAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('designCenter')) (p.features = p.features || []).push('designCenter'); platform.designCenterAdded = true; } // once: Design Center goes on Advanced, Unlimited and Trial; change it in Alpha → Plans
  if (!platform.paymentScheduleAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('paymentSchedule')) (p.features = p.features || []).push('paymentSchedule'); platform.paymentScheduleAdded = true; } // once: Payment schedules go on Advanced, Unlimited and Trial; change it in Alpha → Plans
  if (!platform.equipmentAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('equipment')) (p.features = p.features || []).push('equipment'); platform.equipmentAdded = true; } // once: Client equipment goes on Advanced, Unlimited and Trial; change it in Alpha → Plans
  if (!platform.rentalsSet) { const t = platform.tenants.find((x) => x.id === platform.defaultTenantId); if (t) t.rentals = true; platform.rentalsSet = true; } // once: Equipment rentals is on for the platform owner's own business only
  if (!platform.jobFormsAdded) { for (const p of platform.plans) if (['advanced', 'expert', 'trial'].includes(p.id) && !(p.features || []).includes('jobForms')) (p.features = p.features || []).push('jobForms'); platform.jobFormsAdded = true; } // once: Job checklists & forms goes on Advanced, Unlimited and Trial; add it to others in Alpha → Plans & features
  if (!platform.accountingAdded) { for (const p of platform.plans) if ((p.features || []).includes('reports') && !p.features.includes('accounting')) p.features.push('accounting'); platform.accountingAdded = true; } // once: QuickBooks & Xero sync goes on every plan with Financial Reports; untick it in Alpha → Plans
  if (!platform.trialCodeFixed) { // once, so deleting or editing it in Alpha → Pricing sticks: sign up with TRIAL26 for 30 days free, no card
    platform.discounts = platform.discounts || []; const old = platform.discounts.find((d) => d.code === 'TRIAL26');
    if (old && old.type !== 'trial') Object.assign(old, { type: 'trial', trialDays: 30, value: 0, duration: 'once', months: 0, active: true }); // a TRIAL26 made before trial codes existed (e.g. 100% off) becomes the no-card trial, keeping its rules
    else if (!old && !platform.trialCodeAdded) platform.discounts.push({ id: 'trial26', code: 'TRIAL26', note: '30-day free trial, no card', active: true, type: 'trial', trialDays: 30, value: 0, duration: 'once', months: 0,
      plans: [], interval: 'any', startsAt: '', endsAt: '', maxUses: 0, onePerEmail: true, uses: [], createdAt: new Date().toISOString() });
    platform.trialCodeAdded = platform.trialCodeFixed = true;
  }
  if (!platform.trialCodeExpert) { const d = (platform.discounts || []).find((x) => x.code === 'TRIAL26'); if (d && !(d.plans || []).length && platform.plans.some((p) => p.id === 'expert')) d.plans = ['expert']; platform.trialCodeExpert = true; } // once: TRIAL26 is a free trial of Expert, which it picks when entered; change its plans in Alpha → Discounts
  if (!platform.unlimitedRenamed) { const p = platform.plans.find((x) => x.id === 'expert'); if (p && p.name === 'Expert') p.name = 'Unlimited'; for (const x of ((platform.supporters || {}).people || [])) if (x.tier === 'Expert') x.tier = 'Unlimited'; platform.unlimitedRenamed = true; } // once: Expert is now called Unlimited (its id stays 'expert'); rename it again in Alpha → Plans
  for (const p of platform.plans) p.features = (p.features || []).filter((k) => FEATURE_KEYS.includes(k)); // drop features that no longer exist
  platform.betaFeatures = (platform.betaFeatures || []).filter((k) => FEATURE_KEYS.includes(k)); // features marked "Beta" in the platform console
  if (!platform.betaNov06Set) { for (const k of ['timesheets', 'recurringJobs', 'servicePlans', 'dispatchMap', 'accounting']) if (!platform.betaFeatures.includes(k)) platform.betaFeatures.push(k); platform.betaNov06Set = true; } // once: the features shipped Nov 6 start in Beta; untick them in Alpha → Plans when they're done
  if (!platform.betaQuoteOptionsSet) { if (!platform.betaFeatures.includes('quoteOptions')) platform.betaFeatures.push('quoteOptions'); platform.betaQuoteOptionsSet = true; } // once: quote options start in Beta; untick it in Alpha → Plans when it's done
  if (!platform.betaSnapQuoteSet) { if (!platform.betaFeatures.includes('snapQuote')) platform.betaFeatures.push('snapQuote'); platform.betaSnapQuoteSet = true; } // once: Snap to quote starts in Beta; untick it in Alpha → Plans when it's done
  if (!platform.betaJobPostsSet) { if (!platform.betaFeatures.includes('jobPosts')) platform.betaFeatures.push('jobPosts'); platform.betaJobPostsSet = true; } // once: Every job markets itself starts in Beta; untick it in Alpha → Plans when it's done
  if (!platform.betaJobFormsSet) { if (!platform.betaFeatures.includes('jobForms')) platform.betaFeatures.push('jobForms'); platform.betaJobFormsSet = true; } // once: checklists & forms start in Beta; untick it in Alpha → Plans when it's done
  if (!platform.betaDesignCenterSet) { if (!platform.betaFeatures.includes('designCenter')) platform.betaFeatures.push('designCenter'); platform.betaDesignCenterSet = true; } // once: Design Center starts in Beta; untick it in Alpha → Plans when it's done
  if (!platform.betaPaymentScheduleSet) { if (!platform.betaFeatures.includes('paymentSchedule')) platform.betaFeatures.push('paymentSchedule'); platform.betaPaymentScheduleSet = true; } // once: Payment schedules start in Beta
  if (!platform.betaEquipmentSet) { if (!platform.betaFeatures.includes('equipment')) platform.betaFeatures.push('equipment'); platform.betaEquipmentSet = true; } // once: Client equipment starts in Beta; untick it in Alpha → Plans when it's done
  if (!platform.betaGraduated261113) { const out = ['snapQuote', 'quoteOptions', 'servicePlans', 'recurringJobs', 'timesheets', 'dispatchMap', 'jobForms']; platform.betaFeatures = platform.betaFeatures.filter((k) => !out.includes(k)); platform.betaGraduated261113 = true; } // once: these leave Beta on Nov 13 (Every job markets itself and QuickBooks & Xero sync stay); change it in Alpha → Plans
  if (!platform.betaGraduated261113b) { const out = ['gallery', 'timeOff', 'onlineBooking', 'taxSummary', 'reports']; platform.betaFeatures = platform.betaFeatures.filter((k) => !out.includes(k)); platform.betaGraduated261113b = true; } // once: project photo gallery, time-off requests, online booking, tax summary and reports (financial reports) leave Beta on Nov 13
  if (!platform.roadmapBetaSet) { // once: a Board feature request named after a feature ticked Beta (e.g. "Online booking") moves to Beta on the Roadmap; change it in Alpha → Board
    const beta = new Set(FEATURES.filter((f) => platform.betaFeatures.includes(f.key)).map((f) => f.label.trim().toLowerCase())); const now = new Date().toISOString();
    for (const x of ((platform.forum || {}).posts || [])) if (x.kind === 'idea' && ['open', 'review', 'planned', 'progress'].includes(x.status) && beta.has(String(x.title || '').trim().toLowerCase())) { x.status = 'beta'; x.statusAt = now; }
    platform.roadmapBetaSet = true;
  }
  if (!platform.pricesNov2026Set) { // once: the Nov 2026 prices; accounts already on a plan keep the price and logins they had (see lockPrices). Change them in Alpha → Plans
    const before = platform.plans.map((p) => ({ ...p }));
    for (const p of platform.plans) { const n = PRICES_NOV_2026[p.id]; if (n) { Object.assign(p, n); p.price = stripe.planPriceText(p); } }
    lockPrices(before, platform.plans); platform.pricesNov2026Set = true;
  }
  savePlatform();
}

// ---------- price locks: raising a plan's price never raises it for the accounts already on it ----------
// When a plan's monthly or yearly price goes up, or its included logins go down (here or in Alpha → Plans), every account on
// that plan gets t.priceLock = { planId, monthly, yearly, maxUsers, since } with what it had. planOf() gives the account the
// better of the lock and the plan for as long as it stays on that plan; moving to another plan drops the lock (savePlatform).
// Stripe subscriptions keep their own amount anyway; the lock is what the app shows, and what trials, prepaid accounts and
// monthly↔yearly switches are charged. A plan with no yearly price before gets a locked yearly price of 10× its old monthly one.
const above = (was, now) => Number(now) > 0 && (!(Number(was) > 0) || Number(now) > Number(was));
function lockPrices(before, after) {
  const today = new Date().toISOString().slice(0, 10); let n = 0;
  for (const p of after) {
    const o = before.find((x) => x.id === p.id); if (!o || !(Number(o.monthly) > 0 || Number(o.yearly) > 0)) continue; // a new or free plan: nothing to keep
    const oYear = Number(o.yearly) > 0 ? Number(o.yearly) : Number(o.monthly) > 0 ? Number(o.monthly) * 10 : null;
    const was = Number(o.maxUsers) || 0; const now = Number(p.maxUsers) || 0; const fewer = now > 0 && (was === 0 || now < was);
    if (!(Number(o.monthly) > 0 && above(o.monthly, p.monthly)) && !above(oYear, p.yearly) && !fewer) continue;
    for (const t of platform.tenants) {
      if (t.planId !== p.id || t.id === platform.defaultTenantId) continue;
      if (t.priceLock && t.priceLock.planId === p.id) continue; // an older lock keeps its own (lower) prices
      t.priceLock = { planId: p.id, monthly: Number(o.monthly) > 0 ? Number(o.monthly) : null, yearly: oYear, maxUsers: was, since: today }; n++;
    }
  }
  return n; // how many accounts were locked
}
const lower = (a, b) => (Number(a) > 0 && Number(b) > 0 ? Math.min(Number(a), Number(b)) : Number(b) > 0 ? Number(b) : null);
// a sale price (e.g. Early Bird) is kept for good by whoever subscribes during the sale: called once the subscription goes through,
// with stripe.saleLock(plan) or the Checkout metadata (lockMonthly, lockYearly, lockName). An older, lower lock on the plan keeps its prices.
function lockSale(t, planId, l) {
  if (!t || !l || t.planId !== planId || t.id === platform.defaultTenantId) return false;
  const m = Number(l.monthly || l.lockMonthly) || null; const y = Number(l.yearly || l.lockYearly) || null; if (!m && !y) return false;
  const had = t.priceLock && t.priceLock.planId === planId ? t.priceLock : null; const plan = basePlanOf(t);
  // a sale with a set number of spots (e.g. Founding Member, first 25): this account takes one, unless it already had a lock on this plan
  if ((l.spot || l.lockSpot) && !had) { const sp = platform.plans.find((p) => p.id === planId); if (sp && Number(sp.saleSpots) > 0) sp.saleTaken = (Number(sp.saleTaken) || 0) + 1; }
  // included logins: the most of the older lock (or the plan) and l.maxUsers (e.g. a backer reward's), 0 = unlimited
  const was = had ? Number(had.maxUsers) || 0 : Number(plan.maxUsers) || 0; const want = l.maxUsers == null ? null : Number(l.maxUsers) || 0;
  const maxUsers = want == null ? was : was === 0 || want === 0 ? 0 : Math.max(was, want);
  t.priceLock = { planId, monthly: had ? lower(had.monthly, m) : m, yearly: had ? lower(had.yearly, y) : y, maxUsers,
    since: had ? had.since : new Date().toISOString().slice(0, 10), ...((had && had.name) || l.name || l.lockName ? { name: (had && had.name) || l.name || l.lockName } : {}) };
  return true;
}

// ---------- account stores ----------
const hooks = { seed: null, emptySeed: null, migrate: null };
const als = new AsyncLocalStorage();
const stores = new Map(); // tenant id -> loaded data
const tenantDir = (t) => path.join(DATA_DIR, t.dir || path.join('tenants', t.id));
const dbFile = (t) => path.join(tenantDir(t), 'db.json');
function storeOf(t) {
  if (stores.has(t.id)) return stores.get(t.id);
  fs.mkdirSync(path.join(tenantDir(t), 'uploads'), { recursive: true });
  const s = fs.existsSync(dbFile(t)) ? JSON.parse(fs.readFileSync(dbFile(t), 'utf8')) : hooks.seed();
  stores.set(t.id, s);
  als.run({ tenant: t, store: s }, () => { hooks.migrate(); saveStore(); }); // bring data saved by older versions up to date
  return s;
}
const ctx = () => { const c = als.getStore(); if (!c) throw new Error('No account selected for this request'); return c; };
const current = () => ctx().tenant;
const store = () => ctx().store;
function saveStore() { const c = ctx(); const t0 = Date.now(); const out = JSON.stringify(c.store, null, 2); fs.writeFileSync(dbFile(c.tenant), out); speed.saved(c.tenant.name || c.tenant.slug, Date.now() - t0, out.length); }
function replaceStore(obj) { const c = ctx(); for (const k of Object.keys(c.store)) delete c.store[k]; Object.assign(c.store, obj); saveStore(); }
const run = (t, fn) => als.run({ tenant: t, store: storeOf(t) }, fn);
const uploadDir = () => path.join(tenantDir(current()), 'uploads');
// `db` for server code: always the data of the account the current request belongs to
const db = new Proxy({}, {
  get: (_, k) => store()[k],
  set: (_, k, v) => { store()[k] = v; return true; },
  deleteProperty: (_, k) => delete store()[k],
  has: (_, k) => k in store(),
  ownKeys: () => Reflect.ownKeys(store()),
  getOwnPropertyDescriptor: (_, k) => { const d = Reflect.getOwnPropertyDescriptor(store(), k); if (d) d.configurable = true; return d; },
});

// ---------- plans and features ----------
const basePlanOf = (t) => platform.plans.find((p) => p.id === t.planId) || { id: t.planId, name: 'No plan', features: [], maxUsers: 1 };
// the account's plan with its price lock applied (see lockPrices): the lower price and the more logins win. locked: { since, monthly, yearly }
const lockOf = (t) => (t && t.priceLock && t.priceLock.planId === t.planId ? t.priceLock : null);
function planOf(t) {
  const p = basePlanOf(t); const l = lockOf(t); if (!l) return p;
  const maxUsers = !l.maxUsers || !p.maxUsers ? 0 : Math.max(l.maxUsers, p.maxUsers);
  const out = { ...p, monthly: Number(p.monthly) > 0 ? lower(l.monthly, p.monthly) : p.monthly, yearly: Number(p.yearly) > 0 ? lower(l.yearly, p.yearly) : p.yearly, maxUsers };
  out.locked = { since: l.since, name: l.name || '', monthly: out.monthly, yearly: out.yearly, maxUsers }; out.price = stripe.planPriceText(out); return out;
}
// a feature that needs another one (needs:) is off while the plan leaves that one out, e.g. Reviews without Account connections
// Alpha → Settings → Integrations → AI has a switch per use of AI (aiDescriptions, aiRewrite, aiCaptions, aiSnapQuote). With both of the
// businesses' uses off, the plan feature is off too; plans keep it for when one is back on
const aiOn = (k) => platform.settings[k] !== false;
const aiForBusinesses = () => aiOn('aiDescriptions') || aiOn('aiRewrite');
const usableFeatures = (keys) => { const f = new Set(keys); for (const x of FEATURES) if (x.partOf) { if (f.has(x.partOf)) f.add(x.key); else f.delete(x.key); }
  for (const x of FEATURES) if (x.needs && !f.has(x.needs)) f.delete(x.key); if (!aiForBusinesses()) f.delete('ai'); return f; };
// the Marketing suite add-on (t.addons.marketing, bought in the app) adds its feature to any plan; endsAt: removed, on until that day
// t.marketingFree: Alpha includes the suite for this account at no charge (its page in the Alpha console)
const addonFeatures = (t) => { const a = t && t.addons && t.addons.marketing; return (t && t.marketingFree) || (a && (!a.endsAt || a.endsAt >= new Date().toISOString().slice(0, 10))) ? ['marketingSuite'] : []; };
const featuresOf = (t) => usableFeatures([...(planOf(t).features || []), ...addonFeatures(t), ...(t && t.rentals ? ['rentals'] : [])]);
const has = (key) => featuresOf(current()).has(key);
const isDefault = (t = current()) => t.id === platform.defaultTenantId;
// pages and API calls the current account's plan doesn't include
const BETA_OF = Object.fromEntries(FEATURES.filter((x) => x.partOf || x.betaWith).map((x) => [x.key, x.partOf || x.betaWith]));
const isBeta = (key) => platform.betaFeatures.includes(BETA_OF[key] || key);
const ownLine = (x) => !x.partOf && !x.private; // features listed on their own in Alpha → Plans and on the plan pages
// betaPages: pages that show the Beta banner but aren't locked by the plan (each page handles its own pitch)
const betaPages = () => [...FEATURES.filter((x) => isBeta(x.key)).flatMap((x) => [...(x.pages || []), ...(x.betaPages || [])]), ...(platform.settings.marketplaceBeta ? ['/marketplace'] : [])]; // App Marketplace isn't a plan feature: Alpha → Integrations marks it Beta
const lockedPages = (t) => { const f = featuresOf(t); return FEATURES.filter((x) => !x.private && !f.has(x.key)).flatMap((x) => x.pages || []); };
// for the upgrade card on each locked page: the feature behind it and the cheapest plan on the pricing page that includes it
function lockedInfo(t) {
  const f = featuresOf(t); const plans = platform.plans.filter((p) => !p.hidden && Number(p.monthly) > 0).sort((a, b) => Number(a.monthly) - Number(b.monthly)); const out = {};
  // also: the other features that plan adds to this account (listed on their own on the plan pages), for "Also in Advanced"
  const also = (plan) => { const g = usableFeatures(plan.features || []); return FEATURES.filter((y) => ownLine(y) && y.key !== 'sms' && g.has(y.key) && !f.has(y.key)).map((y) => y.label); };
  for (const x of FEATURES) if (!x.private && !f.has(x.key)) { const plan = plans.find((p) => usableFeatures(p.features || []).has(x.key)); for (const pg of x.pages || []) out[pg] = { key: x.key, label: x.label, desc: x.desc, plan: plan ? plan.name : '', monthly: plan ? Number(plan.monthly) : null, also: plan ? also(plan).filter((l) => l !== x.label) : [] }; }
  return out;
}
function lockedFeatureFor(t, method, p) {
  const f = featuresOf(t);
  return FEATURES.find((x) => !f.has(x.key) && (x.api || []).some(([m, re]) => (m === '*' || m === method) && re.test(p)));
}

// ---------- web addresses ----------
const hostOnly = (h) => String(h || '').toLowerCase().replace(/:\d+$/, '');
// custom domains work only while the account's plan includes them (they come back if it's upgraded again)
const liveDomains = (t) => (featuresOf(t).has('customDomain') ? (t.domains || []).filter((d) => d.verified) : []);
const findByDomain = (host) => platform.tenants.find((t) => liveDomains(t).some((d) => d.host === host));
// which account (or the platform's own site) a Host header points at
function resolve(rawHost) {
  const host = String(rawHost || '').toLowerCase();
  const bare = hostOnly(host); const root = hostOnly(ROOT_DOMAIN);
  const suffix = '.' + root;
  if (bare.endsWith(suffix)) {
    const sub = bare.slice(0, -suffix.length);
    if (sub === 'www' && !devMode) return { kind: 'platform' };
    const t = platform.tenants.find((x) => x.slug === sub);
    return t ? { kind: 'tenant', tenant: t } : { kind: 'unknown' };
  }
  const byDomain = findByDomain(bare);
  if (byDomain) return { kind: 'tenant', tenant: byDomain };
  if (!devMode && bare === root) return { kind: 'platform' };
  if (devMode) return { kind: 'tenant', tenant: platform.tenants.find((t) => t.id === platform.defaultTenantId) || platform.tenants[0], dev: true };
  return { kind: 'unknown' };
}
const subdomainUrl = (t) => `${PROTO}://${t.slug}.${ROOT_DOMAIN}`;
// the address put in links (emails, texts, Stripe return pages): the primary verified domain, else the subdomain
function tenantUrl(t) {
  // a custom domain is used in links only while its secure connection works (d.https, checked by checkHttpsAll); until it has its own
  // certificate, people opening a link (and networks fetching a photo, or a sign-in returning) would hit a browser security warning
  const live = liveDomains(t).filter((x) => x.https !== false); const d = live.find((x) => x.primary) || live[0];
  if (d) return `${PROTO}://${d.host}`;
  if (devMode && isDefault(t) && process.env.BASE_URL) return process.env.BASE_URL.replace(/\/+$/, '');
  return subdomainUrl(t);
}
const platformUrl = () => (devMode ? (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '') : `${PROTO}://${PLATFORM_DOMAIN}`);
// the help center: help.<platform domain> (help.localhost:<port> while developing); "help" is a reserved address, so no account can take it
const HELP_HOST = `help.${ROOT_DOMAIN}`;
const helpUrl = () => `${PROTO}://${HELP_HOST}`;
const isHelpHost = (raw) => hostOnly(raw) === hostOnly(HELP_HOST);
// ideas.<platform domain>: the public Roadmap, Feedback and Changelog (lib/ideas.js); "ideas" is reserved too
const IDEAS_HOST = `ideas.${ROOT_DOMAIN}`;
const ideasUrl = () => `${PROTO}://${IDEAS_HOST}`;
const isIdeasHost = (raw) => hostOnly(raw) === hostOnly(IDEAS_HOST);
// design.<platform domain>: opens the Design Center (server.js designHost); "design" is reserved too
const isDesignHost = (raw) => hostOnly(raw) === `design.${hostOnly(ROOT_DOMAIN)}`;
const DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
function domainProblem(host, t) {
  if (!DOMAIN_RE.test(host)) return 'Enter a domain like app.yourbusiness.com (no https:// or slashes)';
  if (host === hostOnly(ROOT_DOMAIN) || host.endsWith('.' + hostOnly(ROOT_DOMAIN))) return `Addresses on ${hostOnly(ROOT_DOMAIN)} are set by your account address`;
  const other = platform.tenants.find((x) => x.id !== t.id && (x.domains || []).some((d) => d.host === host));
  if (other) return 'Another account already uses that domain';
  return '';
}
// a domain is verified once its DNS points at this platform: a CNAME to the account's address (or the root), or the same A record
// whether https://<host> answers with a valid certificate (any HTTP status is fine; a certificate or connection error is not)
async function httpsWorks(host) {
  try { await fetch(`https://${host}/manifest.webmanifest`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(10000) }); return true; } catch (e) { return false; }
}
// every verified custom domain: is its secure connection working? (runs at start and every 30 minutes; not while developing)
async function checkHttpsAll(onLive) { // onLive(t, d): a domain that had no working HTTPS has it now
  if (devMode) return; let changed = false;
  for (const t of platform.tenants) for (const d of (t.domains || []).filter((x) => x.verified)) {
    const ok = await httpsWorks(d.host); if (d.https !== ok) { if (ok && d.https === false && onLive) onLive(t, d); d.https = ok; changed = true; if (!ok) console.error(`custom domain ${d.host}: no working HTTPS, links use ${subdomainUrl(t)}`); }
  }
  if (changed) savePlatform();
}
async function checkDns(host, t) {
  const dns = require('dns').promises;
  const targets = [`${t.slug}.${hostOnly(ROOT_DOMAIN)}`, hostOnly(ROOT_DOMAIN)];
  try { const c = await dns.resolveCname(host); if (c.some((x) => targets.includes(x.toLowerCase().replace(/\.$/, '')))) return { ok: true, how: 'CNAME' }; } catch (e) { /* no CNAME */ }
  try {
    const mine = new Set([...(process.env.SERVER_IP ? process.env.SERVER_IP.split(',').map((s) => s.trim()) : []), ...(devMode ? [] : await dns.resolve4(hostOnly(ROOT_DOMAIN)).catch(() => []))]);
    const theirs = await dns.resolve4(host);
    if (theirs.some((ip) => mine.has(ip))) return { ok: true, how: 'A record' };
    return { ok: false, detail: `${host} points to ${theirs.join(', ')}, not to this platform yet` };
  } catch (e) { return { ok: false, detail: `No DNS record found for ${host} yet. DNS changes can take up to a few hours.` }; }
}

// ---------- accounts ----------
function createTenant({ name, slug, planId, demo }) {
  const t = { id: crypto.randomBytes(6).toString('hex'), slug, name, planId, status: 'active', domains: [], createdAt: new Date().toISOString().slice(0, 10) };
  fs.mkdirSync(path.join(tenantDir(t), 'uploads'), { recursive: true });
  const s = demo ? hooks.seed() : hooks.emptySeed();
  s.company.name = name;
  fs.writeFileSync(dbFile(t), JSON.stringify(s, null, 2));
  platform.tenants.push(t); savePlatform();
  return t;
}
// deleting keeps a copy of the account's folder in data/deleted/, so a mistake can be undone by hand
function deleteTenant(t) {
  if (isDefault(t)) throw new Error('The default account can’t be deleted');
  const dest = path.join(DATA_DIR, 'deleted', `${t.slug}-${Date.now()}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (fs.existsSync(tenantDir(t))) fs.renameSync(tenantDir(t), dest);
  try { fs.mkdirSync(dest, { recursive: true }); fs.writeFileSync(path.join(dest, 'account.json'), JSON.stringify({ ...t, deletedAt: new Date().toISOString() }, null, 2)); } catch (e) { /* the copy is still there without it */ }
  stores.delete(t.id); platform.tenants = platform.tenants.filter((x) => x.id !== t.id); savePlatform();
  require('./usage').forget(t.id); // its usage statistics go too
}

// ---------- deleted copies (Alpha → Accounts → Deleted accounts): list them, and erase them for good ----------
const DELETED_DIR = () => path.join(DATA_DIR, 'deleted');
const DELETED_RE = /^[a-z0-9][a-z0-9-]{0,80}-\d{13}$/; // <address>-<time deleted>, as deleteTenant names them
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const folderSize = (dir) => { let n = 0; try { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); n += e.isDirectory() ? folderSize(p) : fs.statSync(p).size; } } catch (e) { /* unreadable: counted as 0 */ } return n; };
function listDeleted() {
  let names = []; try { names = fs.readdirSync(DELETED_DIR(), { withFileTypes: true }).filter((e) => e.isDirectory() && DELETED_RE.test(e.name)).map((e) => e.name); } catch (e) { return []; }
  return names.map((name) => {
    const dir = path.join(DELETED_DIR(), name); const meta = readJson(path.join(dir, 'account.json')) || {}; const db = readJson(path.join(dir, 'db.json')) || {};
    const owner = (db.users || []).find((u) => u.role === 'owner'); const at = Number(name.slice(-13));
    return { name, slug: meta.slug || name.slice(0, -14), business: meta.name || (db.company && db.company.name) || '', planId: meta.planId || '', ownerName: owner ? owner.name : '', ownerEmail: owner ? owner.email : '',
      logins: (db.users || []).length, clients: (db.clients || []).length, invoices: (db.invoices || []).length, createdAt: meta.createdAt || '', deletedAt: meta.deletedAt || new Date(at).toISOString(), bytes: folderSize(dir) };
  }).sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : -1));
}
// erase one copy (or every copy) for good: there's no undo
function purgeDeleted(name) {
  if (!DELETED_RE.test(String(name || ''))) { const e = new Error('Unknown deleted account'); e.status = 404; throw e; }
  const dir = path.join(DELETED_DIR(), name); if (path.dirname(dir) !== DELETED_DIR() || !fs.existsSync(dir)) { const e = new Error('That copy is already gone'); e.status = 404; throw e; }
  fs.rmSync(dir, { recursive: true, force: true });
}
const purgeAllDeleted = () => { const l = listDeleted(); for (const x of l) purgeDeleted(x.name); return l.length; };

// a paid subscription has ended (cancelled, or switched to a free plan at the end of the period):
// move to the plan the owner picked, or pause the account until they subscribe again
// an account with a last day of access (t.expiresAt, set in Alpha) pauses the day after it; t.expiredOn remembers why. True when it just paused.
function expireIfDue(t) {
  if (!t.expiresAt || t.status !== 'active' || isDefault(t) || new Date().toISOString().slice(0, 10) <= t.expiresAt) return false;
  pause(t, t.billing && t.billing.status === 'trial' ? 'trial' : 'ended'); t.expiredOn = t.expiresAt; savePlatform(); return true;
}
// why a paused account is paused: 'trial' (its free trial or prepaid months ran out), 'ended' (its last day of access passed),
// 'cancelled' (a cancelled subscription ran out), 'billing' (a payment failed) or 'platform' (paused from Alpha).
// Accounts paused before the reason was recorded get it worked out from what's left.
function pauseReason(t) {
  if (t.status !== 'suspended') return null;
  if (t.pauseReason) return t.pauseReason;
  const b = t.billing || {};
  if (b.pausedForBilling) return 'billing';
  if (b.status === 'trial') return 'trial';
  return t.expiredOn ? 'ended' : 'platform';
}
// every reason but 'platform' is one the business fixes itself: choosing a plan, or updating its card
const reopenable = (t) => !isDefault(t) && !!pauseReason(t) && pauseReason(t) !== 'platform';
function pause(t, reason) {
  t.status = 'suspended'; t.pauseReason = reason; t.pausedOn = new Date().toISOString().slice(0, 10);
  if (reason === 'billing' || reason === 'cancelled') (t.billing || (t.billing = {})).pausedForBilling = true;
}
function resume(t) { t.status = 'active'; delete t.pauseReason; delete t.pausedOn; delete t.expiredOn; if (t.billing) delete t.billing.pausedForBilling; }
function endSubscription(t) {
  const b = t.billing || (t.billing = {});
  if (b.pendingPlanId && platform.plans.some((p) => p.id === b.pendingPlanId)) { t.planId = b.pendingPlanId; if (b.pausedForBilling || t.status === 'suspended') resume(t); delete b.pausedForBilling; }
  else if (!isDefault(t)) pause(t, b.endsAt ? 'cancelled' : 'billing'); // cancelled at the end of the period, or ended by failed payments
  delete b.pendingPlanId; delete b.endsAt; b.subscriptionId = null; b.subscriptionStatus = 'canceled'; savePlatform();
}
function init(h) { Object.assign(hooks, h); loadPlatform(); }

module.exports = {
  listDeleted, purgeDeleted, purgeAllDeleted,
  init, db, run, current, store, saveStore, replaceStore, storeOf, uploadDir, isDefault,
  platform: () => platform, savePlatform, resolve, tenantUrl, checkHttpsAll, httpsWorks, subdomainUrl, platformUrl, helpUrl, isHelpHost, ideasUrl, isIdeasHost, isDesignHost, hostOnly,
  FEATURES, FEATURE_KEYS, ownLine, ALWAYS_INCLUDED, DEFAULT_PLANS, planOf, basePlanOf, lockPrices, lockSale, aiOn, aiForBusinesses, usableFeatures, featuresOf, has, isBeta, betaPages, lockedPages, lockedInfo, lockedFeatureFor,
  slugify, slugProblem, SLUG_RE, RESERVED, endSubscription, expireIfDue, pauseReason, reopenable, pause, resume, domainProblem, checkDns, createTenant, deleteTenant,
  PLATFORM_DOMAIN, ROOT_DOMAIN, devMode, DATA_DIR,
};
