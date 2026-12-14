// Help Center → Using the calendar
export default {
  title: 'Using the calendar',
  summary: 'See every job, task and event, and who’s doing it, at a glance.',
  side: [{ label: 'Mon', value: '2 jobs' }, { label: 'Tue', value: '3 jobs', on: true, tag: 'Today' }, { label: 'Wed', value: '1 job' }],
  intro: 'Here’s how to find your way around the calendar in Worklio Pro.',
  start: '/calendar',
  scenes: [
    { say: 'Calendar, in the menu, shows every job, task and event on a time grid, with the client and the team members assigned.',
      before: async (h) => { await h.click('main button[aria-label="Next"]'); }, point: 'main .sc-item' },
    { say: 'Use the arrows to move back and forward, and Today to jump back to now.', point: { sel: 'main button', text: 'Today' } },
    { say: 'Switch between Day, Week, Month, Team and Map at the top right.', point: { sel: 'main button, main [role=tab]', text: 'Month' }, click: true },
    { say: 'Month shows the whole month at a glance. Click a day’s date to open that day.', point: 'main h2' },
    { say: 'Team shows one day, with a column for each team member, and the hours booked for each. Drag a job into someone’s column to give it to them.',
      before: async (h) => { await h.click({ sel: 'main button, main [role=tab]', text: 'Team' }); }, point: { sel: 'main button, main [role=tab]', text: 'Team' } },
    { say: 'Untick a team member under Team calendars to hide their work.', before: async (h) => { await h.click({ sel: 'main button, main [role=tab]', text: 'Week' }); }, point: { sel: 'main h2, main h3', text: 'Team calendars' } },
    { say: 'To add something, click an empty time on the calendar, or use Job, Task, Event or Site visit at the top.', point: { sel: 'main button', text: 'Job' } },
  ],
};
