// Help Center → Get reviews from your clients
const paid = async (h) => (await h.api('GET', '/api/invoices')).find((i) => i.number === 'INV-3001');
export default {
  title: 'Get reviews from your clients',
  summary: 'Clients are asked for a review when a job is done or an invoice is paid.',
  side: [{ label: 'Hannah B.', value: '★★★★★', on: true, tag: 'New' }, { label: 'Average', value: '5.0 ★' }],
  intro: 'Here’s how Worklio Pro asks your clients for reviews, and where you read them.',
  start: '/reviews',
  scenes: [
    { say: 'Open Marketing, then Reviews. On From your clients, choose when clients are asked: when a job is completed, when an invoice is paid, or both.', point: { sel: 'main h2, main h3', text: 'Ask clients automatically' } },
    { say: 'Clients with an email address get a private link to rate the work. A regular client is asked at most once a month.', point: { sel: 'main label, main .sw-row', text: 'job' } },
    { say: 'Under Your questions, you can add questions of your own, like a star rating or a yes or no.', point: { sel: 'main h2, main h3', text: 'Your questions' } },
    { say: 'A paid invoice also asks How did we do?, with five big stars. Here’s what your client sees.',
      before: async (h) => { await h.asClient('/pay/' + (await paid(h)).token); }, point: '.rvc', },
    { say: 'Your client taps a star, writes a few words, and can add photos.',
      before: async (h) => { await h.click('.rvc a[aria-label="5 out of 5 stars"]'); await h.wait(800); await h.type('#comment', 'Sprinkler fixed the same day. Friendly crew, and they cleaned up after. Highly recommend!'); },
      point: '#comment' },
    { say: 'They choose whether you may show it on your website, then send it.', point: { sel: 'button', text: 'Send review' }, click: true },
    { say: 'The review shows up under Reviews, and you get an email. Reply to say thanks. Your reply shows with the review.',
      before: async (h) => { await h.asOwner(); await h.go('/reviews'); }, point: { sel: 'main button, main a', text: 'Reply' } },
    { say: 'Turn on Show reviews on your website, and tick the reviews to show, to put your best reviews on your own site.', point: { sel: 'main h2, main h3', text: 'On your website' } },
  ],
};
