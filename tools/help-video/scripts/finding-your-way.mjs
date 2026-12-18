// Help Center → Finding your way around Worklio Pro
const closeAll = async (h) => { await h.eval(() => { document.querySelectorAll('details.menu[open]').forEach((d) => d.removeAttribute('open')); const s = document.getElementById('featSearch'); if (s) { s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); s.blur(); } }); await h.press('Escape'); await h.wait(300); };
export default {
  title: 'Finding your way around',
  summary: 'A quick tour of the menu, search, help and settings.',
  side: [{ label: 'Menu', value: '☰' }, { label: 'Search', value: '⌘K', on: true, tag: 'Fast' }, { label: 'Help', value: '?' }],
  intro: 'Here’s a quick tour of Worklio Pro, so you always know where to find things.',
  start: '/business-overview',
  scenes: [
    { say: 'The menu on the left holds your everyday pages: Home, Calendar, Clients, Quotes, Jobs and Invoices.', point: { sel: '#side a', text: 'Quotes' } },
    { say: 'Below them are Payments, your Products and Services, Expenses and Reports. Then Marketing, Reviews and the Notifications Log.', point: { sel: '#side a', text: 'Reports' } },
    { say: 'Looking for something? Type in Search, like invoice or logo, and press Enter to jump straight there.',
      before: async (h) => { await h.type('#featSearch', 'logo'); await h.wait(400); }, point: '#featSearch' },
    { say: 'Press the slash key, or Command K, from anywhere to start a search.', point: '#featResults' },
    { say: 'Need more room? Collapse the menu with the round arrow button.', before: closeAll, point: '#sideMiniBtn', click: true },
    { say: 'Now the menu shows just icons. Hover one to see its name, and click the arrow again to open the menu.', point: '#sideMiniBtn', click: true },
    { say: 'Settings is at the bottom of the menu. It opens your settings pages, grouped into My Business, Business Services and Other Settings.', point: '#side .side-set-btn', click: true },
    { say: 'Click Go Back to return to the main menu.', point: '#side .side-back', click: true },
    { say: 'At the top, Feedback lets you suggest a feature or tell us what you think.', point: { sel: '#topbar button', text: 'Feedback' } },
    { say: 'The question mark opens Help: quick guides, a tour of the app, the Help Center, and Get Support.', point: '#topbar [data-act=openHelp]', click: true },
    { say: 'Take a tour of the app any time from here.', point: { sel: '#helpPanel button, #helpPanel a', text: 'Take a tour of the app' } },
    { say: 'Your initials, at the top right, open your profile, your business’s QR code, and Log out.',
      before: async (h) => { await h.press('Escape'); await h.eval(() => document.querySelector('#helpPanel [data-act=closeHelp], #helpPanel .help-x, #helpShade')?.click()); await h.wait(400); await h.click('#topbar .tb-avatar'); }, point: '#meMenu' },
    { say: 'You only see the pages your role and plan include. If a page you expect is missing, ask your account owner.', before: closeAll, point: '#side' },
  ],
};
