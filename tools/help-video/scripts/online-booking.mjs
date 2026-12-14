// Help Center → Take bookings online
// Locally the address is my-business.localhost: show the address a real business gets instead
const ADDR = { url: 'https://evergreenlawn.workliopro.com/book', script: 'https://evergreenlawn.workliopro.com/book/widget.js' };
export default {
  title: 'Take bookings online',
  summary: 'A booking page new clients can use any time, on your website and on Google.',
  side: [{ label: 'Booking page', value: 'Copy' }, { label: 'New request', value: 'Lead', on: true, tag: 'Just now' }, { label: 'Book on Google', value: '✓' }],
  intro: 'Here’s how to let new clients book with you online.',
  start: '/settings/booking',
  scenes: [
    { say: 'Go to Settings, then Online Booking.', before: async (h) => { await h.mock('/api/booking', ADDR); await h.go('/settings/booking'); }, point: 'main h1' },
    { say: 'Under Your booking page, click Copy. Put the link in your social media bio, your email signature, or a text to a new client.', point: { sel: 'main button', text: 'Copy' } },
    { say: 'Here’s the page. Your client says what they need, and when, and sends it.', before: async (h) => { await h.asClient('/book'); }, point: 'form' },
    { say: 'Each request arrives in Clients as a lead, and you get an email, so you can follow up with a quote.',
      before: async (h) => { await h.asOwner(); await h.go('/settings/booking'); }, point: { sel: 'main h2', text: 'Your booking page' } },
    { say: 'To put the form on your own website, pick a style: the form on the page, a Book button, or a button in the corner.', point: { sel: 'main button, main label', text: 'Book button' }, click: true },
    { say: 'Click Copy code, and paste it into a custom HTML or embed block in your website builder. You only add it once.', point: { sel: 'main button', text: 'Copy code' } },
    { say: 'And connect your Google Business Profile to add a Book button to your Google listing.', point: { sel: 'main a, main button', text: 'Connect your Google Business' } },
  ],
};
