// Help Center → Invoice all your completed jobs at once
export default {
  title: 'Invoice all your completed jobs at once',
  summary: 'At the end of the day or week, bill every finished job in one go.',
  side: [{ label: 'Marcus Bell', value: '$297.69' }, { label: 'Grace Kim', value: '$129.90' }, { label: '2 invoices', value: '$427.59', on: true, tag: 'Sent' }],
  intro: 'Instead of invoicing jobs one at a time, here’s how to invoice all your finished jobs together.',
  start: '/invoices',
  scenes: [
    { say: 'Go to Invoices. When finished jobs are waiting, a bar at the top says how many. Click Invoice them.', point: { sel: 'main button', text: 'Invoice them' }, click: true },
    { say: 'You see every completed job without an invoice, grouped by client, with what each one will cost. Untick any you don’t want to invoice yet.', point: '.modal [name=job]' },
    { say: 'Choose one invoice per job, or one invoice per client to put each client’s jobs together.', point: { sel: '.modal label', text: 'One invoice per client' } },
    { say: 'Leave Email them to clients now ticked to send each one with its pay link. Or untick it to keep them as drafts you can check first.',
      point: { sel: '.modal label', text: 'Email them to clients now' }, after: async (h) => { await h.click('.modal [name=send]'); } },
    { say: 'Click Create invoices.', point: { sel: '.modal button', text: 'Create' }, click: true },
    { say: 'Each invoice gets the job’s line items, tax and discount. Its due date follows the client’s payment terms.', before: async (h) => { await h.wait(1200); await h.go('/invoices'); }, point: { sel: 'tr.crow', text: 'Marcus Bell' } },
  ],
};
