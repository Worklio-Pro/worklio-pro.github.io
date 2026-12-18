// Help Center → Draft a quote from photos with Snap to quote
// The AI's answer comes from ai-stub.mjs (the demo has no AI key): the app builds the quote from it with its own code and catalog prices.
export default {
  title: 'Snap to quote',
  summary: 'A few photos and a quick note become a draft quote, priced from your own price list.',
  side: [{ label: 'Photo', value: '1' }, { label: 'Your note', value: '✓' }, { label: 'Draft quote', value: '30 s', on: true, tag: 'AI' }],
  intro: 'Here’s how Snap to quote turns a few photos and a quick note into a draft quote.',
  start: '/quotes',
  ai: {
    title: 'Front yard refresh',
    clientMessage: 'Thanks for walking the yard with us. We’ll trim the hedges back into shape, refresh the beds with new mulch, and leave everything mowed and edged. Pick the option that suits you best.',
    sharedItems: [{ catalog: 'Lawn Maintenance', qty: 1, details: 'Mow, edge and blow the front lawn.' }],
    options: [
      { name: 'Good', description: 'Hedges trimmed and the lawn mowed.', recommended: false, items: [{ catalog: 'Hedge Trimming', qty: 1, details: 'Trim the hedges along the front of the house.' }] },
      { name: 'Better', description: 'Hedges trimmed and fresh mulch in the front beds.', recommended: true, items: [{ catalog: 'Hedge Trimming', qty: 1, details: 'Trim the hedges along the front of the house.' }, { catalog: 'Mulch Installation', qty: 3, details: 'Fresh hardwood mulch in the front beds.' }] },
      { name: 'Best', description: 'Everything in Better, plus edging stones reset and old mulch hauled away.', recommended: false, items: [{ catalog: 'Hedge Trimming', qty: 1 }, { catalog: 'Mulch Installation', qty: 3 }, { name: 'Reset edging stones', qty: 1, details: 'Lift and re-level the stone border along the beds.' }] },
    ],
    questions: ['How deep are the beds? 3 yards of mulch is a guess from the photos.', 'Does the client want the clippings hauled away or mulched in?'],
  },
  scenes: [
    { say: 'Go to Quotes and click New Quote.', point: { text: 'New Quote' }, click: true },
    { say: 'Choose the client first.', before: async (h) => { await h.type('input.cpick-in', 'Hannah'); }, point: '.cpick-opt', after: async (h) => { await h.click('.cpick-opt'); } },
    { say: 'Then click Draft from photos.', point: { sel: 'button', text: 'Draft from photos' }, click: true },
    { say: 'Take a photo, or choose up to six from your phone.',
      before: async (h) => { await h.upload('.snap input[type=file][multiple]', '../../public/img/industries/lawn-care.jpg'); }, point: '.snap-pics' },
    { say: 'Say what the client needs. Tap Talk and speak, or just type it, the way you’d tell the office.',
      before: async (h) => { await h.type('.snap textarea[name=notes]', 'Front hedges are overgrown, trim them back. Beds need fresh mulch, about three yards. Client asked about fixing the stone edging too.'); }, point: '.snap textarea[name=notes]' },
    { say: 'Tap Draft quote. It takes about thirty seconds.', point: { sel: 'button', text: 'Draft quote' }, click: true },
    { say: 'The draft opens with its line items. Prices come from your own price list, never from the AI.', before: async (h) => { await h.wait(3500); await h.top(); }, point: '.snap-note' },
    { say: 'When the job has real choices, you get Good, Better and Best options, with one recommended.', point: 'label.qo-r:has(input:checked)' },
    { say: 'Anything that isn’t on your price list goes in at zero dollars with Needs a price. Give it a price before you send.', point: '.item-row.np-on' },
    { say: 'The yellow box lists what to check before sending, like a detail the photos don’t show.', before: async (h) => { await h.top(); }, point: '.snap-note details' },
    { say: 'Change anything you like, then save and send it as usual. Nothing goes to the client until you send it.', point: { sel: 'button', text: 'Save' } },
  ],
};
