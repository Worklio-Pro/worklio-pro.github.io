// Help Center → Accept card payments with Stripe
// The demo can't connect a real Stripe account, so Card payments is staged: first as a business that hasn't connected, then connected.
import { STRIPE_NEW } from './first-steps.mjs';
const STRIPE_DONE = { payments: true, paymentsMode: 'live', stripe: { serverKey: false, chargesEnabled: true, accountId: 'acct_demo', accountType: 'standard', name: 'Evergreen Lawn Co.', available: true, ownKeys: false } };
const payTab = async (h) => { await h.go('/settings'); await h.click({ sel: '[role=tab]', text: 'Payments' }); };
const invoiceToken = async (h) => (await h.api('GET', '/api/invoices')).find((i) => i.number === 'INV-3005');
export default {
  title: 'Accept card payments with Stripe',
  summary: 'Let clients pay invoices and deposits by card. The money goes straight to your bank.',
  side: [{ label: 'Invoice INV-3005', value: '$70.36' }, { label: 'Paid by card', value: '✓', on: true, tag: 'Automatic' }],
  intro: 'Here’s how to let your clients pay you by card, with Stripe.',
  start: '/business-overview',
  scenes: [
    { say: 'Go to Settings, then App Settings, and open the Payments tab. Card payments is at the top.',
      before: async (h) => { await h.mock('/api/integrations', STRIPE_NEW); await payTab(h); }, point: { sel: '#payments h2', text: 'Card payments' } },
    { say: 'Click Connect with Stripe. You’ll go to Stripe’s secure site.', point: { text: 'Connect with Stripe' } },
    { say: 'There, set up your Stripe account: your business details, and the bank account your payouts go to. Then you come back here.', point: { sel: '#payments li', text: 'Set up your Stripe account' } },
    { say: 'Card payments now shows Connected.', before: async (h) => { await h.mock('/api/integrations', STRIPE_DONE); await payTab(h); }, point: { sel: '#payments h2', text: 'Card payments' } },
    { say: 'Every invoice and quote deposit can now be paid by card. You can switch it off for one invoice under Client payments.',
      before: async (h) => { const i = await invoiceToken(h); await h.go('/invoices/view?id=' + i.id); }, point: { sel: 'main h2', text: 'Client payments' } },
    { say: 'Your client gets a button to pay by card. The money goes to your Stripe account, and the invoice is marked paid for you.',
      before: async (h) => { const i = await invoiceToken(h); await h.asClient('/pay/' + i.token); }, point: { sel: 'button, a', text: 'with card' } },
    { say: 'The Payments page shows every card payment, and the payouts to your bank.', before: async (h) => { await h.asOwner(); await h.mock('/api/integrations', null); await h.go('/payments'); }, point: 'main h1' },
  ],
};
