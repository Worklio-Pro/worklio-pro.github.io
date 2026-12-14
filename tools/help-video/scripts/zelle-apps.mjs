// Help Center → Accept Zelle, Venmo, Cash App and PayPal
const payTab = async (h) => { await h.go('/settings'); await h.click({ sel: '[role=tab]', text: 'Payments' }); };
const inv = async (h) => (await h.api('GET', '/api/invoices')).find((i) => i.number === 'INV-3005');
export default {
  title: 'Accept Zelle, Venmo, Cash App and PayPal',
  summary: 'Give clients a button for the payment app they already use.',
  side: [{ label: 'Zelle', value: '✓' }, { label: 'Venmo', value: '✓', on: true, tag: 'Opens the app' }, { label: 'Cash App', value: '✓' }],
  intro: 'Here’s how to let clients pay you with Zelle, Venmo, Cash App or PayPal.',
  start: '/business-overview',
  scenes: [
    { say: 'Go to Settings, then App Settings, and open the Payments tab.', before: payTab, point: { sel: '[role=tab]', text: 'Payments' } },
    { say: 'For Zelle, enter the email or phone number registered with Zelle, and the name your clients will see.',
      before: async (h) => { await h.type('[name=zelleRecipient]', 'payments@evergreenlawn.example', { blur: true }); await h.type('[name=zelleName]', 'Evergreen Lawn Co.', { blur: true }); await h.wait(800); },
      point: { sel: '#zelle h2', text: 'Zelle payments' } },
    { say: 'For Venmo, Cash App and PayPal, enter your username, your Cashtag, or your PayPal dot me name. Leave any of them blank to hide it.',
      before: async (h) => { await h.type('[name=venmoHandle]', '@EvergreenLawn', { blur: true }); await h.type('[name=cashappTag]', '$EvergreenLawn', { blur: true }); await h.wait(800); },
      point: '[name=venmoHandle]' },
    { say: 'Changes save as you type. Use a business profile for Venmo and Cash App: their rules don’t allow business payments to personal accounts.', point: { sel: '#pay-apps h2', text: 'Venmo, Cash App and PayPal' } },
    { say: 'Each one gets its own switch under Client payments, on every invoice and quote.', before: async (h) => { await h.go('/invoices/view?id=' + (await inv(h)).id); }, point: { sel: 'main h2', text: 'Client payments' } },
    { say: 'On the pay page, your client taps the app they use. Venmo, Cash App and PayPal open with the amount filled in. For Zelle, they copy your details.',
      before: async (h) => { await h.asClient('/pay/' + (await inv(h)).token); }, point: { sel: 'button, a', text: 'venmo' } },
    { say: 'These apps don’t tell Worklio Pro when money arrives. When a client says they’ve paid, you get an email. Check the app, then use Collect Payment on the invoice.',
      before: async (h) => { await h.asOwner(); await h.go('/invoices/view?id=' + (await inv(h)).id); }, point: 'summary[aria-label="More actions"]' },
  ],
};
