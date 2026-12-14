// Help Center → Create and send an invoice
export default {
  title: 'Create and send an invoice',
  summary: 'Bill a finished job in a couple of clicks, and send your client a link to pay online.',
  side: [{ label: 'Gutter clean-out', value: '$275' }, { label: 'Tax', value: '$22.69' }, { label: 'Total', value: '$297.69', on: true, tag: 'Pay online' }],
  intro: 'Here’s how to invoice a finished job and send it to your client.',
  start: '/jobs',
  scenes: [
    { say: 'Open the finished job from Jobs. Jobs waiting for an invoice are under Requires invoicing.', before: async (h) => { await h.click({ text: 'Requires invoicing' }); }, point: { sel: 'tr.crow', text: 'Gutter clean-out' }, click: true },
    { say: 'Open the menu with the three dots, and choose Create Invoice.', before: async (h) => { await h.click('summary[aria-label="More actions"]'); }, point: { sel: '.mi', text: 'Create Invoice' }, click: true },
    { say: 'A draft invoice opens with the job’s client and line items. Any deposit already paid is taken off.', before: async (h) => { await h.wait(800); await h.top(); }, point: 'main h1' },
    { say: 'On the right, Client payments sets how your client can pay, like by card or Zelle.', point: { sel: 'main h2', text: 'Client payments' } },
    { say: 'Client view sets what they see on the invoice, such as quantities and unit prices.', point: { sel: 'main h2', text: 'Client view' } },
    { say: 'To send it, click Send Text, or open the menu and choose Email.', before: async (h) => { await h.click('summary[aria-label="More actions"]'); }, point: { sel: '.mi', text: 'Email' }, click: true },
    { say: 'Check the email and click Send Email. Your client gets a link to view the invoice and pay online, with the PDF attached.', point: { text: 'Send Email' } },
    { say: 'Once it’s sent, the invoice shows Awaiting payment in Invoices. When the client pays by card, it’s marked paid for you.',
      before: async (h) => { await h.click({ text: 'Cancel' }); await h.api('PUT', '/api/invoices/' + await h.eval(() => new URLSearchParams(location.search).get('id')), { status: 'sent' }); await h.go('/invoices'); },
      point: { sel: 'tr.crow', text: 'Marcus Bell' } },
  ],
};
