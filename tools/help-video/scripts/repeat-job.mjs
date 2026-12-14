// Help Center → Set up a repeating job
import { inDays, pickDays, setVal } from './create-job.mjs';
// the next Monday at least two days away
const MON = (() => { for (let n = 2; n < 10; n++) { const d = new Date(); d.setDate(d.getDate() + n); if (d.getDay() === 1) return inDays(n); } return inDays(7); })();
export default {
  title: 'Set up a repeating job',
  summary: 'Weekly mowing, a monthly pool service: schedule it once and it keeps going.',
  side: [{ label: 'Every week', value: 'Mon' }, { label: 'Next visit', value: '9 AM', on: true, tag: 'Repeats' }, { label: 'Ends', value: 'Never' }],
  intro: 'For work you do on a schedule, like weekly mowing, here’s how to set a job to repeat.',
  start: '/jobs/new',
  scenes: [
    { say: 'Create a job as usual: choose the client, and give it a title.',
      before: async (h) => { await h.type('input.cpick-in', 'Grace'); await h.click('.cpick-opt'); await h.type('main [name=title]', 'Weekly lawn care', { blur: true }); }, point: 'main [name=title]' },
    { say: 'Pick the first visit’s day and times.',
      before: async (h) => { await pickDays([MON])(h); await setVal('main [name=startTime]', '09:00')(h); await setVal('main [name=endTime]', '10:00')(h); }, point: `button[data-d="${MON}"]` },
    { say: 'Under Repeats, choose Daily, Weekly or Monthly.', before: async (h) => { await h.select('main [name=rpFreq]', 'week'); await h.eval(() => { for (const c of document.querySelectorAll('main [name=rpDay]')) if (c.checked !== (c.value === '1')) c.click(); }); }, point: 'main [name=rpFreq]' },
    { say: 'Set Every. One is every week, two is every other week. For weekly, tick the days of the week.', point: 'main [name=rpEvery]' },
    { say: 'Choose when it ends: never, after a number of visits, or on a date.', point: 'main [name=rpEnd]' },
    { say: 'The line underneath reads the schedule back to you, so you can check it.', point: { sel: 'main p, main div, main small', text: 'Every week on' } },
    { say: 'Click Save.', before: async (h) => { await h.eval(() => { const s = document.querySelector('main [name=staff]'); if (s && !s.checked) s.click(); }); }, point: { sel: 'button', text: 'Save job' }, click: true },
    { say: 'Each visit is its own job, with its own time, team and invoice, so you can change one visit without touching the rest. Visits are added ahead on the calendar as time goes by.',
      before: async (h) => { await h.go('/calendar'); await h.click({ sel: 'main button, main [role=tab]', text: 'Month' }); }, point: 'main h2' },
  ],
};
