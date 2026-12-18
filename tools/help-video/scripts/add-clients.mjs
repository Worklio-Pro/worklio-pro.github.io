// Help Center → Add and manage clients (and Import clients from a CSV file)
const field = (label) => ({ sel: 'form label', text: label });
const typeIn = (label, text) => async (h) => { const e = await h.page.waitForFunction((l) => [...document.querySelectorAll('form label')].find((x) => x.textContent.replace(/\s+/g, ' ').trim().startsWith(l) && x.querySelector('input')) || null, { timeout: 8000 }, label); const i = await e.asElement().$('input'); await i.click({ clickCount: 3 }); await h.page.keyboard.type(text, { delay: 8 }); };
export default {
  title: 'Add and import your clients',
  summary: 'Add a client in a minute, or bring your whole list over from a spreadsheet.',
  side: [{ label: 'New client', value: '1 min' }, { label: 'CSV import', value: '4 new', on: true, tag: 'Imported' }, { label: 'Duplicates', value: 'Skipped' }],
  intro: 'Here’s how to add a client, and how to bring in your whole client list at once.',
  start: '/clients',
  scenes: [
    { say: 'Go to Clients and click New Client.', point: { text: 'New Client' }, click: true },
    { say: 'Under Primary contact details, enter their first and last name. For a business, tick Commercial client and use the company name.',
      before: async (h) => { await h.type('form [name=firstName]', 'Rosa'); await h.type('form [name=lastName]', 'Mendez'); }, point: 'form [name=firstName]' },
    { say: 'Add their phone number and email, so you can send quotes and invoices.',
      before: async (h) => { await typeIn('Phone', '(713) 555-0420')(h); await typeIn('Email', 'rosa@example.com')(h); }, point: field('Email') },
    { say: 'Choose a lead source, like Google or Referral, to see where your work comes from.',
      before: async (h) => { await h.type('form [name=leadSource]', 'Referral'); await h.press('Escape'); }, point: 'form [name=leadSource]' },
    { say: 'Enter the property address. For clients with more than one property, click Add Another Address.',
      before: async (h) => { await h.type('[data-ce-props] [data-k=street1]', '915 Yale St'); await h.press('Escape'); await h.type('[data-ce-props] [data-k=city]', 'Houston'); await h.type('[data-ce-props] [data-k=zip]', '77008'); },
      point: '[data-ce-props] [data-k=street1]' },
    { say: 'Click Save Client.', point: { sel: 'button', text: 'Save Client' }, click: true },
    { say: 'Their profile opens, with their quotes, jobs, invoices and messages in one place.', before: async (h) => { await h.wait(800); await h.top(); }, point: 'main h1' },
    { say: 'Have a list in a spreadsheet or your old software? Save it as a CSV file. Then open Settings, Import and Export, and click Import CSV next to Clients.',
      before: async (h) => { await h.go('/settings/import-export'); }, point: { sel: 'a, button', text: 'Import' } },
    { say: 'Choose your CSV file.', before: async (h) => { await h.go('/clients/import'); }, point: '#importFile',
      after: async (h) => { await h.upload('#importFile', 'assets/clients-from-old-app.csv'); } },
    { say: 'Worklio Pro matches your columns for you. Check them, and change any that are wrong.', point: '.map-tbl' },
    { say: 'Clients already in your list are found and skipped, so nobody is added twice.', scroll: '.m-climp', point: { sel: '.m-climp .badge', text: 'already in list' } },
    { say: 'Click Import, and your clients are ready to quote.', point: { sel: 'button', text: 'Import 4 clients' }, click: true },
    { say: 'Imported clients get emails until they agree to texts. Tick that on their profile once they say yes.', before: async (h) => { await h.wait(800); await h.go('/clients'); await h.click({ sel: '[role=tab], button, a', text: 'All' }); }, point: { sel: 'main tr, main a', text: 'Luis Ortega' } },
  ],
};
