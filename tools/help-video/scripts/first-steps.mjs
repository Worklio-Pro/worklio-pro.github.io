// Help Center → First steps: basic account setup
// Card payments is staged as a business that hasn't connected Stripe yet (the demo is the server's own account).
export const STRIPE_NEW = { stripe: { serverKey: false, chargesEnabled: false, accountId: null, accountType: null, ownKeys: false, available: true, methods: ['standard'] } };
export default {
  title: 'First steps: set up your account',
  summary: 'The few settings to fill in before you send your first quote.',
  side: [{ label: 'Business details', value: '✓' }, { label: 'Tax and payments', value: '✓' }, { label: 'Your services', value: '✓', on: true, tag: 'Ready' }],
  intro: 'Here are the few things to set up in Worklio Pro before you send your first quote.',
  start: '/business-overview',
  scenes: [
    { say: 'Your Home page has a Get set up list that tracks what’s left. Let’s work through it.', point: { sel: 'main h2', text: 'Get set up' } },
    { say: 'Click Settings, at the bottom of the menu.', point: '#side .side-set-btn', click: true },
    { say: 'Open Company Profile.', point: { sel: '#side a', text: 'Company Profile' }, click: true },
    { say: 'Enter your business name, phone, email, website and address. They appear on your quotes, invoices and emails. Each change saves as you go.', point: 'main [name=name]' },
    { say: 'Further down, set your business hours. Online booking and site visits use them.', point: { sel: 'main h2, main h3, main strong, main div', text: 'Business hours' } },
    { say: 'Next, open App Settings.', before: async (h) => { await h.mock('/api/integrations', STRIPE_NEW); }, point: { sel: '#side a', text: 'App Settings' }, click: true },
    { say: 'On the General tab, set your time zone, date format and the first day of the week.', point: { sel: '#as-general h2', text: 'Regional settings' } },
    { say: 'On the Payments tab, enter your default tax rate. New quotes, jobs and invoices use it.',
      before: async (h) => { await h.click({ sel: '[role=tab]', text: 'Payments' }); }, point: { sel: '#as-payments h2', text: 'Tax settings' } },
    { say: 'Card payments are here too. Connect Stripe, and your clients can pay invoices and deposits by card.', before: async (h) => { await h.top(); }, point: { text: 'Connect with Stripe' } },
    { say: 'Now add what you sell in Products and Services. Click Add Item for each service, with its price. Quotes and invoices fill them in for you.', before: async (h) => { await h.go('/services'); }, point: { text: '+ Add Item' } },
    { say: 'If others work with you, add them in Manage Team, and invite them to log in.', before: async (h) => { await h.go('/team'); }, point: { text: 'Add Team Member' } },
    { say: 'That’s it. You’re ready to send your first quote.', before: async (h) => { await h.go('/business-overview'); }, point: { text: '+ Quote' } },
  ],
};
