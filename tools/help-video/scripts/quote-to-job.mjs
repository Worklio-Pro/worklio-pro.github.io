// Help Center → Turn an approved quote into a job
const setVal = (sel, v) => (h) => h.eval((s, v) => { const i = document.querySelector(s); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, sel, v);
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
export default {
  title: 'Turn an approved quote into a job',
  summary: 'Schedule the work from an approved quote without retyping anything.',
  side: [{ label: 'Quote', value: 'Approved' }, { label: 'Job', value: 'Scheduled', on: true, tag: 'Thursday 9 AM' }],
  intro: 'When your client approves a quote, here’s how to turn it into a job on your calendar.',
  start: '/quotes',
  scenes: [
    { say: 'In Quotes, approved quotes are under Approved. Open the one you want to schedule.', point: { sel: 'tr.crow', text: 'Lawn aeration' }, click: true },
    { say: 'Open the menu with the three dots.', point: 'summary[aria-label="More actions"]', click: true },
    { say: 'Choose Convert to Job.', point: { sel: '.mi', text: 'Convert to Job' }, click: true },
    { say: 'Pick the date, and the start and end times. No set time? Tick Anytime instead.',
      before: async (h) => { await setVal('.modal [name=date]', inDays(4))(h); await setVal('.modal [name=startTime]', '09:00')(h); await setVal('.modal [name=endTime]', '11:00')(h); }, point: '.modal [name=date]' },
    { say: 'Tick the team members doing the work.', before: async (h) => { await h.click('.modal [name=staff]'); }, point: { sel: '.modal label', text: 'Jordan Rivera' } },
    { say: 'Click Create job.', point: { sel: '.modal button', text: 'Create job' }, click: true },
    { say: 'The job has the client, the title and the line items from the quote, so there’s nothing to retype.', before: async (h) => { await h.wait(800); await h.top(); }, point: 'main h1' },
    { say: 'It’s on your calendar too, with the team you picked. When the work is done, click Mark Complete, then create the invoice.', point: { sel: 'main button', text: 'Mark Complete' } },
  ],
};
