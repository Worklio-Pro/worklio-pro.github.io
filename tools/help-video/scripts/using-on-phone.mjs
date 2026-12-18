// Help Center → Using Worklio Pro on your phone (filmed as an iPhone: phone: true in record.mjs)
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export default {
  title: 'Using Worklio Pro on your phone',
  summary: 'Add it to your Home Screen, find your way around, and clock in on the job.',
  side: [{ label: 'Home Screen', value: '✓' }, { label: 'Search', value: '🔍' }, { label: 'Clock In', value: '1 tap', on: true, tag: 'On site' }],
  intro: 'Here’s how to use Worklio Pro on your phone. There’s nothing to download from an app store.',
  phone: true,
  start: '/business-overview',
  scenes: [
    { say: 'Open your account’s web address in your phone’s browser and log in. A banner shows how to add Worklio Pro to your Home Screen.',
      before: async (h) => { await h.eval(() => localStorage.removeItem('installPrompt')); await h.go('/business-overview'); }, point: '#installBar' },
    { say: 'Follow the steps for your phone. Then Worklio Pro opens full screen from its own icon, like any other app.', point: '#installBar .ib-steps' },
    { say: 'The bar at the bottom holds Home, Calendar, a plus button to add things, and Search.', before: async (h) => { await h.eval(() => { localStorage.setItem('installPrompt', '1'); document.getElementById('installBar').hidden = true; }); await h.wait(300); }, point: '#bnav' },
    { say: 'Tap More for every other page, like Quotes, Jobs and Invoices.', before: async (h) => { await h.click('#bnav [data-act=toggleSide]'); await h.wait(500); }, point: { sel: '#side a', text: 'Quotes' },
      after: async (h) => { await h.click('#bnav [data-act=toggleSide]'); } },
    { say: 'Search opens on what needs you: quotes and invoices waiting on the client, today’s jobs, and recent clients.',
      before: async (h) => { await h.go('/search'); }, point: 'main' },
    { say: 'Type a name, number, address or amount to find anything fast.', before: async (h) => { await h.type('main input[type=search]', 'Hannah'); await h.wait(500); }, point: 'main input[type=search]' },
    { say: 'On a list, swipe a row to the left for Archive and Delete.', before: async (h) => { await h.go('/quotes'); await h.eval(() => { const s = document.querySelectorAll('.sr-sw')[1]; const w = s.querySelector('.sr-acts').offsetWidth; s.lastElementChild.style.transform = `translateX(-${w}px)`; s.classList.add('open'); }); await h.wait(300); }, point: '.sr-sw.open .sr-acts' },
    { say: 'If you’re on a job’s team, its page has one big Clock In button. Tap it when you start.',
      before: async (h) => {
        const me = await h.api('GET', '/api/auth/me'); const c = (await h.api('GET', '/api/clients')).find((x) => x.name === 'Marcus Bell');
        const j = await h.api('POST', '/api/jobs', { clientId: c.id, title: 'Lawn care', date: today(), startTime: '08:00', endTime: '17:00', address: c.address, staffIds: [me.staffId], items: [{ desc: 'Lawn Maintenance', qty: 1, cost: 65, markup: 0, markupType: 'percent', price: 65 }] });
        await h.go('/jobs/edit?id=' + j.id); h.jobId = j.id;
      }, point: '.md-clock-btn', click: true },
    { say: 'It turns into a red Clock Out, with how long you’ve been on. Tap the three dots for On My Way, Collect Signature and more.', before: async (h) => { await h.wait(800); await h.top(); }, point: '.md-clock-btn' },
    { say: 'To add a quote, job or invoice, tap the plus button. Choose the client, add the line items, and tap Save.', before: async (h) => { await h.go('/quotes/new'); await h.top(); }, point: { text: 'Select Existing Client' } },
    { say: 'Pages made for a big screen, like Marketing and most settings, aren’t in the phone menu. Open them on a computer.', before: async (h) => { await h.go('/business-overview'); }, point: '#bnav' },
  ],
};
