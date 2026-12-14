// Help Center → Create and send a quote
export default {
  title: 'Create and send a quote',
  summary: 'Price the job from your catalog and send it for your client to approve online.',
  side: [{ label: 'Spring Clean-Up', value: '$275' }, { label: 'Mulch × 4', value: '$340' }, { label: 'Total', value: '$665.74', on: true, tag: 'Sent' }],
  intro: 'Here’s how to create a quote in Worklio Pro and send it to your client.',
  start: '/quotes',
  scenes: [
    { say: 'Go to Quotes, then click New Quote.', point: { text: 'New Quote' }, click: true },
    { say: 'Choose the client. Start typing a name, address, phone number or email, and pick them from the list.',
      before: async (h) => { await h.type('input.cpick-in', 'Priya'); }, point: '.cpick-opt' ,
      after: async (h) => { await h.click('.cpick-opt'); } },
    { say: 'Give the quote a title, so you and your client know what it’s for.',
      before: async (h) => { await h.type('input[name=title]', 'Backyard clean-up and mulch', { blur: true }); }, point: 'input[name=title]' },
    { say: 'Now add your line items. Start typing a product or service, and pick it from your catalog. The description and price fill in for you.',
      before: async (h) => { await h.type('.item-row input.desc', 'Spring'); }, point: '.svc-ac [role=option]',
      after: async (h) => { await h.click('.svc-ac [role=option]'); } },
    { say: 'Click Add line item for each extra item. Change the quantity, and the total updates as you go.',
      before: async (h) => {
        await h.click({ text: '+ Add line item' });
        await h.type('.item-row:last-of-type input.desc', 'Mulch'); await h.click('.svc-ac [role=option]');
        await h.eval(() => { const q = [...document.querySelectorAll('.item-row input.qty')].pop(); q.value = '4'; q.dispatchEvent(new Event('input', { bubbles: true })); q.dispatchEvent(new Event('change', { bubbles: true })); });
      }, point: { text: '+ Add line item' } },
    { say: 'Check the tax and total. You can also add a discount or ask for a deposit here.', scroll: { text: 'Add Discount' }, point: { text: 'Add Deposit' } },
    { say: 'When it looks right, click Save.', point: { sel: 'button', text: 'Save' }, click: true },
    { say: 'Your quote is saved as a draft. To send it, open the menu with the three dots.', before: async (h) => { await h.wait(1200); await h.top(); }, point: 'summary[aria-label="More actions"]', click: true },
    { say: 'Choose Email, or Text Message to send it by text.', point: { sel: '.mi, button, a', text: 'Email' }, click: true },
    { say: 'Check the email, then click Send Email. Your client gets a button to view and approve the quote online, and the PDF is attached.', point: { text: 'Send Email' } },
    { say: 'Once it’s sent, the quote shows Awaiting response. When your client approves it, you’ll see it right here, ready to turn into a job.',
      before: async (h) => { await h.click({ text: 'Cancel' }); await h.api('PUT', '/api/quotes/' + await h.eval(() => new URLSearchParams(location.search).get('id')), { status: 'sent' }); await h.go('/quotes'); }, point: { sel: 'tr.crow', text: 'Backyard clean-up and mulch' } },
  ],
};
