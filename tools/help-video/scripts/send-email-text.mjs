// Help Center → Email or text a quote or invoice
// Send Email isn't clicked: the demo app reads the repo's .env, so a real send could go out. The last scenes show where sent messages are listed.
const grace = async (h) => (await h.api('GET', '/api/invoices')).find((i) => i.number === 'INV-3006') || (await h.api('GET', '/api/invoices')).find((i) => i.status === 'sent');
export default {
  title: 'Email or text a quote or invoice',
  summary: 'Send it with your own message, the PDF and any photos, and see that it arrived.',
  side: [{ label: 'Email', value: '✓', on: true, tag: 'PDF attached' }, { label: 'Text', value: '✓' }, { label: 'Notifications Log', value: 'Delivered' }],
  intro: 'Here’s how to email or text a quote or invoice to your client.',
  start: '/invoices',
  scenes: [
    { say: 'Open the quote or invoice, and click More.', before: async (h) => { await h.go('/invoices/view?id=' + (await grace(h)).id); await h.top(); }, point: 'summary[aria-label="More actions"]', click: true },
    { say: 'Under Send as, choose Email. Text Message is here too, for clients who agreed to texts.', point: { sel: '.mi, button, a', text: 'Email' }, click: true },
    { say: 'To starts with the client’s email. Add more addresses, separated by commas.', before: async (h) => { await h.wait(500); }, point: '.modal input[name=to], .modal [name=to]' },
    { say: 'The subject and message come from your email template. Change them for this client if you like.', point: '.modal textarea' },
    { say: 'Under Attachments, tick the PDF to attach it, and click Preview to check it. You can add other files too, and photos from your notes.', scroll: { sel: '.modal h3, .modal h4, .modal strong, .modal label', text: 'Attach' }, point: { sel: '.modal h3, .modal h4, .modal strong, .modal label', text: 'Attach' } },
    { say: 'Tick Send me a copy to get one yourself.', before: async (h) => { await h.eval(() => { const l = document.querySelector('.modal .em-copy'); if (l) l.hidden = false; }); }, point: '.modal .em-copy' },
    { say: 'Click Send Email. Your client gets a button to view and pay online, right under your message.', point: { sel: '.modal button', text: 'Send Email' } },
    { say: 'To text it instead, click Send Text. Check the number and the message, then click Send Text.', before: async (h) => { await h.press('Escape'); await h.eval(() => document.querySelector('.modal [data-act=closeModal]')?.click()); await h.wait(400); await h.top(); }, point: { sel: 'main button, main a', text: 'Send Text' } },
    { say: 'Every email and text is listed in the Notifications Log, with how it went. It’s on the client’s Communication tab too.',
      before: async (h) => { await h.go('/notifications'); }, point: 'main table, main .tablewrap' },
    { say: 'Need a paper copy? Use More, then Print or Save PDF.', before: async (h) => { await h.go('/invoices/view?id=' + (await grace(h)).id); await h.top(); await h.click('summary[aria-label="More actions"]'); }, point: { sel: '.mi', text: 'PDF' } },
  ],
};
