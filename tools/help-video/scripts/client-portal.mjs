// Help Center → What clients see in the client portal
const hannah = async (h) => (await h.api('GET', '/api/clients')).find((c) => c.name === 'Hannah Brooks');
const nav = (text) => ({ sel: '.cp-navs button, .cp-navs a', text });
export default {
  title: 'Your client portal',
  summary: 'Every client gets a private page for their quotes, visits, invoices and payments.',
  side: [{ label: 'Quotes', value: 'Approve' }, { label: 'Invoices', value: 'Pay', on: true, tag: 'Online' }, { label: 'Requests', value: 'New work' }],
  intro: 'Here’s what your clients see in their own client portal, and how to send it to them.',
  start: '/clients',
  scenes: [
    { say: 'Open the client’s profile, and click the three dots.', before: async (h) => {
        const c = await hannah(h); // a quote waiting for her answer, so Estimates & quotes has something to show
        await h.api('POST', '/api/quotes', { clientId: c.id, title: 'Mulch refresh', status: 'sent', address: c.address, items: [{ desc: 'Mulch Installation', details: 'Premium hardwood mulch, spread 3 inches deep.', qty: 3, cost: 85, markup: 0, markupType: 'percent', price: 85 }] });
        await h.go('/clients/view?id=' + (await hannah(h)).id); }, point: 'main .head summary, main summary[aria-label="More actions"], main summary.icon-more', click: true },
    { say: 'Send Login Email gives them a private link to their portal. Log in as Client shows it to you just as they see it.', point: { sel: '.mi', text: 'Send Login Email' } },
    { say: 'Here’s the portal. It shows your business name, colors and logo, so it looks like yours.',
      before: async (h) => { const href = await h.eval(() => [...document.querySelectorAll('a.mi')].find((a) => a.textContent.includes('Log in as Client')).getAttribute('href')); h.portal = new URL(href, 'http://x').pathname + new URL(href, 'http://x').search; await h.press('Escape'); await h.asClient(h.portal); }, point: '.cp-side' },
    { say: 'Under Requests, clients can ask you for new work, with the details you need.', before: async (h) => { await h.click(nav('Requests')); }, point: nav('Requests') },
    { say: 'Estimates and quotes lists everything you’ve sent them, to view and approve online.', before: async (h) => { await h.click(nav('quotes')); }, point: nav('quotes') },
    { say: 'Appointments shows their upcoming and past visits.', before: async (h) => { await h.click(nav('Appointments')); }, point: nav('Appointments') },
    { say: 'Invoices shows what they owe and what they’ve paid. They can pay online right from here.', before: async (h) => { await h.click(nav('Invoices')); }, point: nav('Invoices') },
    { say: 'They can also leave a review, see their payments in Wallet, and find your phone and email under Contact Us.', point: '.cp-navs' },
    { say: 'Clients who speak Spanish see the portal in Spanish. Set their Preferred language on their profile.',
      before: async (h) => { await h.asOwner(); await h.go('/clients/view?id=' + (await hannah(h)).id); await h.top(); }, point: 'main h1' },
  ],
};
