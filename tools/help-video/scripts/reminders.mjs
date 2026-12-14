// Help Center → Send appointment reminders
const job = async (h) => (await h.api('GET', '/api/jobs')).find((j) => j.title === 'Sprinkler repair' && j.status === 'scheduled');
export default {
  title: 'Send appointment reminders',
  summary: 'Remind your client of the visit by text or email, in one click.',
  side: [{ label: 'Sprinkler repair', value: 'Tue' }, { label: 'Reminder', value: '1:00 PM', on: true, tag: 'Sent' }],
  intro: 'Here’s how to remind a client about an upcoming visit.',
  start: '/calendar',
  scenes: [
    { say: 'Open the job from Jobs or the Calendar.', before: async (h) => { await h.go('/jobs/edit?id=' + (await job(h)).id); }, point: 'main h1' },
    { say: 'Open the menu with the three dots.', point: 'summary[aria-label="More actions"]', click: true },
    { say: 'Under Send as, choose Text Reminder. If your plan doesn’t include texting, it’s Email Reminder.', point: { sel: '.mi', text: 'Reminder' }, click: true },
    { say: 'The message is filled in from your Appointment reminder template, with the job, date, time and address. Change anything you like.', point: '.modal textarea' },
    { say: 'Then click Send Text. For an email, you see a preview of exactly what your client gets, and click Send Email.', point: { sel: '.modal button', text: 'Send Text' } },
    { say: 'To change the wording for every reminder, edit the Appointment reminder template in Message Templates.', before: async (h) => { await h.click({ sel: '.modal button', text: 'Cancel' }); await h.go('/settings/emails'); }, point: { sel: 'main *', text: 'Appointment reminder' } },
  ],
};
