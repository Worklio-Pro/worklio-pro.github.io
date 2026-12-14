// Help Center → Share your Business Page and QR code
// Locally the page's address is my-business.localhost: show the address a real business gets instead
const ADDR = { url: 'https://evergreenlawn.workliopro.com/card' };
export default {
  title: 'Share your Business Page and QR code',
  summary: 'Your digital business card: one link and a QR code for your phone, website, directions and booking.',
  side: [{ label: 'Business Page', value: '✓' }, { label: 'QR code', value: 'Scan', on: true, tag: 'Share' }],
  intro: 'Here’s how to share your Business Page, your digital business card, from your phone or your computer.',
  start: '/business-overview',
  scenes: [
    { say: 'Go to Settings, then Business Page. Fill in your details, links and colors, and click View page to see it.',
      before: async (h) => { await h.mock('/api/business-page', ADDR); await h.go('/settings/business-page'); }, point: { sel: 'main a', text: 'View page' } },
    { say: 'Your page has your logo, buttons to call, email, visit your website, get directions and book, and a button to save your contact.', before: async (h) => { await h.asClient('/card'); }, point: 'body h1' },
    { say: 'To share it, open your profile menu at the top right, and tap the QR code button.',
      before: async (h) => { await h.asOwner(); await h.go('/business-overview'); await h.click('summary.tb-avatar'); }, point: '.me-qr', click: true },
    { say: 'Someone can scan the code with their phone camera to open your page. Handy on a job site, a truck, or a flyer.', point: '.modal img, .modal canvas, .modal svg' },
    { say: 'On a phone, tap Share to send the link by text, email or any app. Or copy the link, or download the code to print it.', point: { sel: '.modal button, .modal a', text: 'Share' } },
  ],
};
