// Help Center → Charge late fees on overdue invoices
const payTab = async (h) => { await h.go('/settings'); await h.click({ sel: '[role=tab]', text: 'Payments' }); };
export default {
  title: 'Charge late fees on overdue invoices',
  summary: 'Add a fee to invoices still unpaid after their due date, automatically.',
  side: [{ label: 'Invoice', value: '$281.45' }, { label: 'Late fee', value: '$25.00', on: true, tag: '5 days late' }],
  intro: 'Here’s how to add late fees to overdue invoices automatically.',
  start: '/business-overview',
  scenes: [
    { say: 'Go to Settings, then App Settings, and open the Payments tab. Find Late fees.', before: payTab, point: { sel: '#late-fees h2', text: 'Late fees' } },
    { say: 'Switch on Charge late fees.', point: { sel: '#late-fees label, #late-fees .sw-row', text: 'Charge late fees' },
      after: async (h) => { await h.click('#late-fees input[type=checkbox][name=on]'); await h.wait(300); await h.type('#late-fees [name=amount]', '25', { blur: true }); await h.wait(3500); } },
    { say: 'Enter the fee: a flat amount, like twenty-five dollars, or a percentage of what’s owed.', point: '#late-fees [name=amount]' },
    { say: 'Choose when it’s added: the day after the due date, or after a few days’ grace.',
      before: async (h) => { await h.select('#late-fees [name=days]', '5'); }, point: '#late-fees [name=days]' },
    { say: 'Choose how often: once, or again every thirty days while the invoice is unpaid.', point: '#late-fees [name=times]' },
    { say: 'Leave Email the client switched on to tell them when a fee is added. Changes save as you make them.', point: { sel: '#late-fees label, #late-fees .sw-row', text: 'Email' } },
    { say: 'Your client’s invoice page says how much the fee is, and the date it will be added, so nobody is surprised.',
      before: async (h) => { const i = (await h.api('GET', '/api/invoices')).find((x) => x.number === 'INV-3005'); await h.asClient('/pay/' + i.token); }, point: { sel: 'p', text: 'late fee' } },
    { say: 'When an invoice is late, the fee goes on as its own line. To waive it, delete that line. Drafts and paid invoices never get a fee.', before: async (h) => { await h.asOwner(); await h.go('/invoices'); }, point: { sel: 'tr.crow', text: 'INV-3006' } },
  ],
};
