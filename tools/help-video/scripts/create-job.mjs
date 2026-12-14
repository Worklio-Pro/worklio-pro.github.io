// Help Center → Create and schedule a job
export const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; // local date, like the calendar
// pick exactly these days on the job's day calendar (a new job starts with today picked)
export const pickDays = (days) => async (h) => {
  // add the new days first: the calendar won't let the last picked day go
  await h.eval((want) => { for (const d of want) { const b = document.querySelector(`button[data-d="${d}"]`); if (b && !b.classList.contains('on')) b.click(); } for (const b of [...document.querySelectorAll('button[data-d].on')]) if (!want.includes(b.dataset.d)) document.querySelector(`button[data-d="${b.dataset.d}"]`).click(); }, days);
  await h.wait(400);
};
export const setVal = (sel, v) => (h) => h.eval((s, v) => { const i = document.querySelector(s); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, sel, v);
const DAY = inDays(3);
export default {
  title: 'Create and schedule a job',
  summary: 'Add a job, put it on the calendar, and assign your team.',
  side: [{ label: 'Hedge trimming', value: '$120' }, { label: 'Visit', value: '9 AM–12 PM', on: true, tag: 'Scheduled' }, { label: 'Team', value: '2 people' }],
  intro: 'Here’s how to create a job and schedule it for your team.',
  start: '/jobs',
  scenes: [
    { say: 'Go to Jobs and click New Job. You can also click a time on the calendar.', point: { text: 'New Job' }, click: true },
    { say: 'Choose the client. Their address fills in for you.', before: async (h) => { await h.type('input.cpick-in', 'Hannah'); }, point: '.cpick-opt', after: async (h) => { await h.click('.cpick-opt'); } },
    { say: 'Give the job a title.', before: async (h) => { await h.type('main [name=title]', 'Hedge trimming and clean-up', { blur: true }); }, point: 'main [name=title]' },
    { say: 'Doing work from a quote you sent? Pick it in From quote, and the client, title and prices fill in.', point: 'main [name=quoteId]' },
    { say: 'Add line items if you want them carried onto the invoice.',
      before: async (h) => { await h.type('.item-row input.desc', 'Hedge'); }, point: '.svc-ac [role=option]', after: async (h) => { await h.click('.svc-ac [role=option]'); } },
    { say: 'Under Scheduled visit, tap the day, and set the start and end times. For visits on several days, tap each day.',
      before: async (h) => { await pickDays([DAY])(h); await setVal('main [name=startTime]', '09:00')(h); await setVal('main [name=endTime]', '12:00')(h); }, point: `button[data-d="${DAY}"]` },
    { say: 'Tick the team members doing the work.',
      before: async (h) => { await h.eval(() => { const s = [...document.querySelectorAll('main [name=staff]')]; s.slice(0, 2).forEach((c) => { if (!c.checked) c.click(); }); }); }, point: { sel: 'main label', text: 'Marcus Reed' } },
    { say: 'Click Save.', point: { sel: 'button', text: 'Save job' }, click: true },
    { say: 'The job is on the calendar with its team. Open it any time to mark it complete, create the invoice, or send the client a reminder.', before: async (h) => { await h.wait(1000); await h.top(); }, point: 'main h1' },
  ],
};
