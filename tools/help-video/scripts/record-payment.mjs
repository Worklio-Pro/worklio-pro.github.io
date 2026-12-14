// Help Center → Record a payment on an invoice
export default {
  title: 'Record a payment on an invoice',
  summary: 'Log cash, check, Zelle and other payments, including part payments.',
  side: [{ label: 'Check #1042', value: '$281.45' }, { label: 'Balance', value: '$0.00', on: true, tag: 'Paid' }],
  intro: 'Card payments made online are recorded for you. Here’s how to record cash, checks and other payments.',
  start: '/invoices',
  scenes: [
    { say: 'Go to Invoices, and open the invoice the client paid.', point: { sel: 'tr.crow', text: 'INV-3004' }, click: true },
    { say: 'Open the menu with the three dots, and choose Collect Payment.', before: async (h) => { await h.click('summary[aria-label="More actions"]'); }, point: { sel: '.mi', text: 'Collect Payment' }, click: true },
    { say: 'The amount starts at what’s owed. Change it if they paid part of it.', point: '.modal [name=amount]' },
    { say: 'Choose how they paid: cash, check, card, Zelle, Venmo and more. Add the date, and a reference like the check number.',
      before: async (h) => { await h.select('.modal [name=method]', 'check'); await h.type('.modal [name=reference]', 'Check #1042'); }, point: '.modal [name=method]' },
    { say: 'If they added a tip, put it in Tip. It isn’t part of the invoice.', point: '.modal [name=tip]' },
    { say: 'Click Record payment.', point: { sel: '.modal button', text: 'Record payment' }, click: true },
    { say: 'When the balance reaches zero, the invoice is marked paid. A part payment keeps it open and shows what’s still owed.', before: async (h) => { await h.wait(800); await h.top(); }, point: { sel: 'main [class*=status]', text: 'Paid' } },
  ],
};
