// What's new: the updates the bell in the app's top bar lists, newest first, and the Changelog tab on ideas.<domain> (lib/ideas.js) shows them all.
// Add an entry at the top for each release. tag: new, improved or fixed. A body line that starts with "- " is a bullet,
// "## " a heading; other lines are paragraphs.
const ENTRIES = [
  {
    id: 'payment-schedules', date: '2026-12-27', tag: 'new', title: 'Payment schedules: get paid in stages on big jobs',
    body: [
      'Split a quote or job into stages, like 30% to start, 40% halfway and the rest at the end, and invoice each one as it’s finished. It’s in beta, on the Advanced and Unlimited plans.',
      '- Click Split into stages in the Payment schedule box on a quote or job. Up to 12 stages, each a percentage or an amount, and the last is whatever is left',
      '- Your client sees the stages on the quote and its PDF',
      '- On the job, click Create invoice next to a stage when it’s done. Approved change orders go on the last one',
      '- Already sent the invoice? Split it into stages too, each with its own due date. It stays one invoice, and payments already recorded count',
    ],
  },
  {
    id: 'client-equipment', date: '2026-12-27', tag: 'new', title: 'Client equipment: know what’s installed before you get there',
    body: [
      'Keep the make, model, serial number and warranty of everything at a client’s property. It’s in beta, on the Advanced and Unlimited plans.',
      '- An Equipment box on client, property and job pages, with photos and a service history for each piece',
      '- See at a glance what’s under warranty and what’s about to run out',
      '- Add everything on a Design Center plan at once',
      '- Reports → Client equipment lists it all, with the warranties that end soonest first',
      '- Choose who can add and edit it in Settings → Roles & Permissions',
    ],
  },
  {
    id: 'design-center-sharing', date: '2026-12-27', tag: 'improved', title: 'Design Center: share plans with clients, and keep them on the job',
    body: [
      'Click Share on a design to email it, text it or copy a link. Your client looks around the plan without logging in, and never sees prices or crew notes.',
      '- Let them comment on the plan, or save and print it, with a switch for each',
      '- A job has a Designs box, so the crew can open the plan on site. A job made from a design’s quote has it already',
      '- An invoice shows its job’s designs. Click Show to client to put a link to the plan on their invoice page',
      '- Rename a room with the pencil in the list, or by double-clicking inside it',
    ],
  },
  {
    id: 'design-center-share-rack', date: '2026-12-27', tag: 'new', title: 'Design Center: share the rack layout',
    body: ['Click Share and switch on Show the rack layout. The client’s link then also shows each rack, with the equipment in it and what’s on each port. It’s view only, and off until you switch it on.'],
  },
  {
    id: 'design-center-corners', date: '2026-12-27', tag: 'improved', title: 'Design Center: add corner points to a cable',
    body: ['Route any cable, wire, conduit or pipe around walls and rooms after it’s on the plan: click it and drag a + to add a corner point, or double-click the cable where you want one. Its length updates as you go.'],
  },
  {
    id: 'design-center-rack-names', date: '2026-12-27', tag: 'improved', title: 'Design Center: an equipment list in the rack layout',
    body: ['The rack layout lists the equipment (such as Dome camera) and label of everything in the rack and on each port, on screen and on paper.', 'Servers, switches and other equipment in the rack can be put on a patch panel port: click one and choose its port.'],
  },
  {
    id: 'design-center-cables', date: '2026-12-26', tag: 'improved', title: 'Design Center: more than one cable to a rack',
    body: [
      'Equipment connected to a rack can have as many cables as it needs. Click it on the plan, then Add another cable.',
      '- Each cable has its own type, label and length, and each network cable gets its own port in the rack layout',
      '- Choose which patch panel port each cable uses, from the equipment or from Ports in the rack layout. Pick one that’s taken and the two swap',
      '- Every cable is counted in the cable schedule, the pricing and the quote',
    ],
  },
  {
    id: 'design-center-workspace', date: '2026-12-25', tag: 'improved', title: 'Design Center: a new workspace, rooms and automatic cabling',
    body: [
      'The Design Center opens as a full-window workspace, with the project on the left, the tools on top and the details on the right.',
      '- The project list shows every plan, its layers, and the equipment in each room. Hide or lock walls, rooms, cable or a whole category',
      '- Draw rooms on the plan. Equipment is grouped by room on the pricing page and on the quote',
      '- Connect a camera or access point to a rack, or connect everything on the plan in one click. The cables follow when you move something',
      '- See the design’s value while you work, and open Equipment and pricing for every item by room or by system',
      '- The cable schedule lists every run with both ends and its length, and downloads as a CSV file',
      '- Rack layout: see what goes where in each rack, filled in from the plan, with a port for every network cable',
      '- Alarm zones: every sensor gets a zone number, partition and type, in a list you can print or download',
      '- See Wi-Fi coverage as a heat map',
      '- A dark canvas that shows your floor plan as light lines. Prefer it light? Turn off Dark workspace under the gear',
    ],
  },
  {
    id: 'design-center', date: '2026-12-22', tag: 'new', title: 'Design Center: plan the job on a blueprint or a map',
    body: [
      'Place equipment where it will go, check what it covers, and turn the plan into a quote. Open it from Design Center in the menu. It’s in beta, on the Advanced and Unlimited plans.',
      '- Draw on a floor plan (PDF or picture), an aerial photo or street map of the property, or a blank grid',
      '- Place cameras, access points, computers, POS terminals, AC units, sprinklers, outlets and more, or anything from your price list',
      '- See Wi-Fi, camera, speaker, light and sprinkler coverage. Walls you draw shorten Wi-Fi and block cameras',
      '- Measure cable, pipe and fence runs in feet, and lawns, floors and roofs in square feet',
      '- Hide coverage and direction for one item, a selection or the whole plan',
      '- Download a picture, print it, or create a draft quote with the quantities filled in and prices from your price list',
      '## Set it up your way',
      'In Settings → Design Center Settings, turn off the categories and equipment you don’t use, change names, colors and icons, and choose the range, size and other defaults new equipment and designs start with.',
    ],
  },
  {
    id: 'dec-22-fixes', date: '2026-12-22', tag: 'fixed', title: 'Color picker stays open',
    body: ['- The color picker, on App Settings and other pages, could close by itself right after you opened it. It now stays open until you’re done'],
  },
  {
    id: 'how-to-on-pages', date: '2026-12-21', tag: 'new', title: 'How-to videos right on the page, and six more videos',
    body: [
      'Pages with a how-to video now show it the first few times you open them, so you can see how the page works before you start.',
      '- A How To tile under the page title plays the video with captions, links to its Help Center article and lists the page’s other videos',
      '- Once you’ve watched it or closed it with ×, it becomes a small How to button beside the page’s main button, so it’s always one click away',
      '- On Home, Calendar, Clients, Quotes, Jobs, Invoices, Payments, Reviews, Social posts, and the payment, booking and Business Page settings',
      '- Shown on computers; phones keep the page clear',
      'Six new videos, too: Snap to quote, adding and importing clients, using the app on your phone, a quick tour of the app, the client portal, and sending by email or text.',
    ],
  },
  {
    id: 'dec-21-improvements', date: '2026-12-21', tag: 'improved', title: 'Tidier photo lists in notes',
    body: [
      '- A note with lots of photos shows the first 6, then a View more images link, so the Notes and files card no longer runs far down the page',
      '- Photos in notes load as you scroll to them, so pages open faster',
    ],
  },
  {
    id: 'email-campaigns', date: '2026-12-17', tag: 'new', title: 'Email campaigns: email a group of your clients',
    body: [
      'Marketing → Email Campaigns sends one email to a group of your clients, to bring past clients back, remind them it’s time for a service, or share your holiday hours.',
      '- Choose who gets it: all clients, clients without a job in a few months, leads who never booked, a tag, or everyone who had a service',
      '- Start from a ready-made campaign, write your own, or click Write it for me and let AI draft it',
      '- Send it now or schedule it, and email yourself a test first',
      '- See who opened it, clicked, and booked or paid you within 30 days',
      '- Every email has your logo, an unsubscribe link and your mailing address. Unsubscribed clients and addresses that bounced are left out for you',
      'Rather not show your address? Add a PO box in Company Profile → Company details → Mailing address for marketing emails, and campaigns use it instead.',
      'Email campaigns are part of the Marketing suite: included in Unlimited, and an add-on for other plans.',
    ],
  },
  {
    id: 'dec-17-improvements', date: '2026-12-17', tag: 'improved', title: 'A roomier phone menu, easier email confirmation, and tidier visit times',
    body: [
      '- On phones, the bottom bar shows icons only, so each one is easier to tap',
      '- Haven’t confirmed your email yet? A bar at the top of the app has Resend the email, and we send a reminder with a fresh link a couple of days later. Older confirmation links keep working',
      '- On a job with more than one visit, each visit’s Start and End times line up side by side on phones, and Ends the next day no longer pushes End out of line',
    ],
  },
  {
    id: 'help-videos', date: '2026-12-14', tag: 'new', title: 'Short how-to videos in the Help Center',
    body: [
      'Seventeen new narrated videos, each about a minute long, show you how to do the most common things step by step. Turn on captions with CC.',
      '- Getting started: first steps, quotes, turning a quote into a job, invoices and recording a payment',
      '- Getting paid: card payments, Zelle and payment apps, late fees and batch invoicing',
      '- Scheduling: the calendar, creating a job, repeating jobs and appointment reminders',
      '- Marketing: client reviews, online booking, job posts and your Business Page',
      'Find each one at the top of its Help Center article.',
    ],
  },
  {
    id: 'dec-13-improvements', date: '2026-12-13', tag: 'improved', title: 'Turn Service Plans off, share your Business Page, and more',
    body: [
      '- Don’t sell service plans? Settings → App Settings → General → Service plans turns them off and hides them from the menu, client pages and reports',
      '- The QR code pop-up for your Business Page now has a Share button, so you can text or post the link from your phone',
      '- On a quote, a line item set to Good, Better or Best can be put back to All options',
      '- Line item descriptions on the quote page use the full width again',
      '- On phones, the tab bar stays at the bottom of the screen while you scroll',
      '- Desktop View is no longer in the Settings menu on a computer, where it did nothing',
    ],
  },
  {
    id: 'subcontractor-hours', date: '2026-12-12', tag: 'new', title: 'Subcontractor hours and W-9 requests',
    body: [
      'Log the hours a subcontractor works on a job, and ask them for the W-9 you need to file their 1099.',
      '- On a job, Subcontractor hours → + Log hours: who, the date, hours and hourly rate. It’s saved as a Subcontractor expense on the job, so it counts in the job’s profit and your reports',
      '- Add their email and tick Email them for a W-9 so you can file their 1099. Resend it at any time',
      '- Expenses → Subcontractors lists everyone you’ve paid, with this year’s and last year’s totals. Email everyone not asked yet sends the rest in one go',
      '- Don’t use subcontractors? Settings → App Settings → General → Subcontractors turns it off',
    ],
  },
  {
    id: 'overnight-jobs', date: '2026-12-12', tag: 'new', title: 'Jobs that run overnight',
    body: [
      'Set an end time earlier than the start, like 10:00 PM to 6:00 AM, and the job ends the next morning.',
      '- The End field says Ends the next day, and the job reads 10:00 PM – 6:00 AM (next day)',
      '- The calendar shows the morning part on the next day, and hours, overlap checks, your calendar feed and automatic clock-out count it too',
    ],
  },
  {
    id: 'calendar-share-link', date: '2026-12-09', tag: 'new', title: 'Share your schedule with family',
    body: [
      'Give a partner or family member their own link to your schedule, so they can see when and where you’re working in their calendar app.',
      '- Settings → Preferences → Share your schedule → Get a share link',
      '- It shows only the date, time, title and address of your own work, plus your time off. No client names, phone numbers, notes or prices',
      '- It’s separate from your own calendar link: get a new one or turn it off at any time without touching yours',
    ],
  },
  {
    id: 'job-visit-calendar', date: '2026-12-04', tag: 'improved', title: 'Pick a job’s visit days on a calendar',
    body: [
      'Scheduling a job now starts with a month calendar. Tap the days the work happens: one day for a one-time visit, or several for separate visits at the same times.',
      '- The first day you pick is visit 1 and gets the Start and End you set. Tap a day again to take it off',
      '- Each extra day appears under the calendar, where you can give it its own times or Anytime',
      '- It works the same on the job form and in the phone’s Scheduled visit sheet. + Add another visit is gone: tap days instead',
    ],
  },
  {
    id: 'job-visits-page', date: '2026-12-04', tag: 'new', title: 'Visits list, and a page for each visit',
    body: [
      'A job page now lists its visits, one row each with the date, times and status: Upcoming, Today, Past, Late, Completed or Cancelled.',
      '- On a phone, tap a visit to open its own page: Visit 2 of 3 · Job #22, the client, address with Call, Text, Email and Directions, and the day and times',
      '- Complete Visit marks just that visit done (↺ Reopen visit undoes it). Completing the last open visit asks whether to mark the whole job complete',
      '- Each visit can have its own instructions and its own team. Without them, it uses the job’s',
      '- ⋯ on a visit lets you open the job, change the visit’s date and time, or remove the visit',
      'It’s still one job, with one price and one invoice.',
    ],
  },
  {
    id: 'phone-new-job', date: '2026-12-04', tag: 'improved', title: 'New job on one page on your phone',
    body: [
      'On a phone, New job is now a single page: Client info, Overview, Product / Service, Schedule and Team, with Save pinned at the bottom.',
      '- Turn on Schedule later to save a job without a date. It shows as Unscheduled (a new status on the Jobs tabs and in Needs action) instead of Late',
      '- Line items, discounts and tax open their own pages, and nothing is saved until you tap Save',
      '- Overlaps, time off and working hours are checked before the job is saved',
    ],
  },
  {
    id: 'job-separate-visits', date: '2026-12-03', tag: 'new', title: 'Jobs with visits on different days',
    body: [
      'A job can now have several visits, each on its own day and at its own time: say Monday 8–12, Thursday 1–5 and next Monday anytime. It stays one job, with one price, one invoice and one team.',
      '- On the job page (Scheduled visit) or the job form, click + Add another visit. Each visit has its own date, start and end, or Anytime',
      '- The calendar shows each visit at its time, as Visit 2 of 4. Drag one and only that visit moves',
      '- Reminders, the dispatch map, Today, your calendar feed and the client portal all use each visit’s own time',
      '- Jobs that run several days in a row now show every day in your Google, Outlook or Apple calendar, not just the first',
    ],
  },
  {
    id: 'site-visit-to-job', date: '2026-12-03', tag: 'new', title: 'Site visit → Create job',
    body: [
      'Don’t need a quote after a site visit? The visit’s Next step card now has Create job next to Create final quote.',
      '- The new job starts with the visit’s client, property and team, and your visit notes in its internal notes',
      '- Add the title, date and line items, then save. The visit then shows the job it led to',
    ],
  },
  {
    id: 'directions-choice', date: '2026-12-03', tag: 'improved', title: 'Directions in Apple Maps, Google Maps or Waze',
    body: [
      'Tapping an address for directions (on a job, quote, visit, client, timesheet or your business page) now asks which app to use: Apple Maps on an iPhone, iPad or Mac, your Maps app on Android, Google Maps or Waze.',
      'Routes with several stops from the dispatch map still open in Google Maps.',
    ],
  },
  {
    id: 'dec3-smaller', date: '2026-12-04', tag: 'improved', title: 'Smaller improvements',
    body: [
      '- Quote and invoice PDFs now show the property the work is for, not always the client’s first address',
      '- On a phone, the box you’re typing in stays above the keyboard, and the bottom tab bar comes back to the bottom when you’re done',
      '- Pages and the app load faster',
    ],
  },
  {
    id: 'all-day-vs-anytime', date: '2026-12-02', tag: 'new', title: 'All day: hold a whole day on the calendar',
    body: [
      'Jobs, tasks and events now have two choices instead of one: Anytime and All day. Each has an “i” that explains it.',
      '- Anytime means there’s no set time. Other things can still be booked that day',
      '- All day holds the whole day. Nothing else can be booked on it, and you’re told what’s in the way if something already is',
      '- Clients booking a site visit online see no times on a day that’s held',
      '- Find it on the calendar pop-up, the job form, Reschedule, Convert to Job and a client’s Add task',
      '- Drag an all-day item onto a time to make it a normal timed one',
    ],
  },
  {
    id: 'tips-zelle-venmo', date: '2026-12-02', tag: 'improved', title: 'Tips with Zelle, Venmo, Cash App and PayPal',
    body: [
      'With Let clients add a tip turned on (Payments → Payment settings), clients can now add a tip when they pay you with an app too.',
      '- The pay page asks Add a tip? (No tip, 10%, 15%, 20% or Other), and the amount to send includes it',
      '- Collect Payment has a new Tip (optional) box, filled in for you when the client says they sent one. It works for cash and checks too',
      '- Tips show on the payment, the receipt, the Payments page and Profit',
      '- New Tips switch on each invoice, in its Client payments box, to turn tips off for just that invoice',
    ],
  },
  {
    id: 'dec2-smaller', date: '2026-12-03', tag: 'improved', title: 'Smaller improvements',
    body: [
      '- On a phone, the client can turn it sideways to sign. Everywhere else the app stays upright',
      '- Your phone and email sit on their own lines at the top of invoice and quote PDFs and pay pages',
      '- Automated emails to clients now work with the Unsubscribe button Gmail and Yahoo show at the top of an email. Quotes, invoices and receipts don’t get it',
    ],
  },
  {
    id: 'messages-inbox', date: '2026-12-01', tag: 'new', title: 'Messages: text back and forth with clients',
    body: [
      'When a client replies to one of your texts, the reply now comes to you. Open Messages in the main menu, under Clients (on a phone, under More).',
      '- Each client has one conversation with every text to and from them: quotes, invoices, reminders and replies, with whether each was delivered',
      '- Answer right there, or tap New message to text any client who has agreed to texts',
      '- Turn on Client texted back in gear → Preferences to get a notification for each reply. On a Home Screen app, the icon shows how many you haven’t read',
      '- If a client texts STOP, their profile says so and texts to them stay off until they text START',
      '- Who can see Messages is set by the new Text messages permission in Roles & Permissions',
    ],
  },
  {
    id: 'message-templates', date: '2026-12-01', tag: 'improved', title: 'Message Templates, with your texts too',
    body: [
      'gear → Email Templates is now Message Templates. It lays out every email and text in the order your client gets them: Request, Quote, Job, Invoice and After the work.',
      '- Messages that also go as a text have an Email tab and a Text Message tab, with a preview of the text as it arrives',
      '- Texts start from your wording, in the client’s language',
    ],
  },
  {
    id: 'texting-dec1', date: '2026-12-01', tag: 'improved', title: 'Sending texts',
    body: [
      '- Every text you send by hand shows you the message first: quotes, invoices, receipts, reminders, On my way and new site visits',
      '- Add or remove numbers on the To line, up to 5. Type 10 digits, or + and the country code for a number outside the US',
      '- Texts read like a note from you: a greeting, the link on its own line, then “Reply STOP to opt out.” and “Message sent by Worklio Pro”',
      '- A new site visit can text the client the details',
      '- On a phone, Send opens a sheet with Email and Text message, and the text page slides up from the bottom',
      '- The send button says Resend once a quote or invoice has gone out',
    ],
  },
  {
    id: 'phone-swipe-lists', date: '2026-12-01', tag: 'improved', title: 'Swipe rows on your phone',
    body: [
      'On a phone, slide a row left on Quotes, Jobs, Site visits, Invoices or Search to see its buttons.',
      '- Archive or Unarchive and Delete on quotes, estimates and jobs; Delete on invoices',
      '- Site visits get Cancel (Delete once the visit is done)',
      '- You only see the buttons your login is allowed to use, and Delete asks first',
    ],
  },
  {
    id: 'reviews-on-website', date: '2026-11-30', tag: 'new', title: 'Show your best reviews on your website',
    body: [
      'Client reviews can now go on your own website, only when the client says it’s OK.',
      '- The review form has a box: “{business} can show my review on their website”. It starts unticked, and only the first name and last initial are shown',
      '- Marketing → Reviews → From your clients → On your website: turn on Show reviews on your website, then tick Show on your website on the reviews you want',
      '- You get a reviews page link to share, and a line of code to paste into your website. It shows your average rating, your picked reviews with their photos, and your replies',
      '- A paid invoice’s page now has a bright “How did we do?” card with five stars. Tapping a star opens the review with that rating picked',
    ],
  },
  {
    id: 'texts-from-phone', date: '2026-11-30', tag: 'improved', title: 'Texts go from your own phone',
    body: [
      'While our texting service is waiting on carrier approval, texts you send by hand open your own messaging app with the client’s number and the message filled in.',
      '- Works for Send Text on a quote or invoice, receipts, text reminders and On my way',
      '- Tap Open in Messages in the “Your text is ready” box, check it and send',
      '- They’re logged in the Notifications Log as “from phone” and don’t count toward your texts a month',
    ],
  },
  {
    id: 'phone-search', date: '2026-11-30', tag: 'new', title: 'Search on your phone',
    body: [
      'The phone’s bottom bar is now Home, Calendar, Search and More. Quotes and Jobs are under More.',
      '- Search opens on what needs you: quotes and invoices waiting on the client (the late ones in red), today’s and late jobs and site visits, what’s been paid lately and your recent clients',
      '- Type a name, number, address, phone or amount, or tap Clients, Quotes, Jobs or Invoices. Quotes includes estimates, and Jobs includes site visits',
      '- Matching pages and settings show under the results',
    ],
  },
  {
    id: 'small-2611-30', date: '2026-11-30', tag: 'improved', title: 'Photos in emails, editing notes, site visits and more',
    body: [
      '## Quotes and invoices',
      '- Emailing a quote or invoice: tick photos from its notes (and its job’s notes) to attach them. On a phone, Send has the same “Attach to the email” list',
      '- On a computer, notes on a quote, job or invoice have a pencil to edit and a trash can to delete',
      '- Quotes, Jobs and Invoices open on the All tab. Needs action is one click away',
      '- Create Similar Invoice opens a filled-in New invoice form, so you can pick a different client before saving',
      '- Invoice for lists the most recent job first, and site visits are in the list too',
      '## Site visits',
      '- Cancel Visit on the visit’s page takes it off the calendar and can email the client',
      '- On a phone, a visit with no quote has Create quote and Create invoice',
      '## Also',
      '- Collecting a signature on a phone asks who signed, for when it’s a property manager or family member',
      '- Archived quotes no longer show in the calendar’s To schedule list',
      '- Emails we send for you are less likely to land in spam',
    ],
  },
  {
    id: 'custom-domain-auto', date: '2026-11-28', tag: 'improved', title: 'Your own domain sets itself up',
    body: [
      'Adding your own web address, like app.yourbusiness.com, no longer waits on us. Add one DNS record and the rest happens on its own, secure connection included.',
      '- gear → App Settings → Branding → Web address shows the one record to add: a CNAME with its name and value',
      '- Check now opens a box with the record to add, or “Almost there” while the secure connection is being issued. It stays until you click OK',
      '- We check every few minutes and email you as soon as your domain works',
    ],
  },
  {
    id: 'small-2611-28', date: '2026-11-28', tag: 'improved', title: 'A friendlier collapsed menu, and commas in prices',
    body: [
      '- With the menu collapsed, hover an icon to see its name in a bubble next to it',
      '- Click any blank space in the collapsed menu to open it again',
      '- Home greets you with a different one-liner about running a business each visit',
      '- Prices on client quote and invoice pages, emails and PDFs now have commas, like $19,185.75',
    ],
  },
  {
    id: 'review-card-feature-pages', date: '2026-11-25', tag: 'improved', title: 'A colorful review card, and a page for every feature',
    body: [
      '- The free Google review link tool shows your card as you make it, QR code included, and changes as you edit the name, headline or color',
      '- Download card gives you a bright 3.5 × 2 in card to print and hand out, with your business name, stars and a Scan me QR code that prints sharp',
      '- Each feature has its own page on our website (quotes, scheduling, online approvals and more), so you can send someone a link to the one they asked about',
    ],
  },
  {
    id: 'industries-tools-guides', date: '2026-11-25', tag: 'new', title: '54 industries, free tools and guides for your trade',
    body: [
      'We added 31 industries, from snow removal and junk removal to kitchen hood cleaning and backflow testing, so there are 54 in all. Pick yours in Company Profile, and each has its own page on our site.',
      '- Free tools you can share or use yourself: a pricing calculator, an invoice generator, an estimate template and a Google review link & QR code maker, each with a version for your industry',
      '- The review tool finds your business on Google by name and town, then gives you the review link, a QR code, a counter sign and a printable card',
      '- Guides: practical articles on pricing, getting paid and finding work, with real numbers and worked examples. New ones every week',
    ],
  },
  {
    id: 'quote-directions', date: '2026-11-24', tag: 'improved', title: 'Directions from a quote, and a cleaner quote page for clients',
    body: [
      '- On a phone, a quote ends with a card showing the client and the property address. The round map button opens driving directions in Google Maps',
      '- The quote page your clients open has a plain bar with your logo at the top, without the client portal menu. The Back button to their portal stays',
      '- On the quote PDF, the note under Required deposit (like “products + 50% of labor”) sits on its own line',
    ],
  },
  {
    id: 'logo-shows-name', date: '2026-11-23', tag: 'improved', title: 'Your logo without your name twice',
    body: [
      'If your logo already has your business name in it, turn on My logo already shows my business name in App Settings → Branding → Logo and colors. The name next to the logo is hidden in the menu, the client portal, the quote page and the emails your clients get.',
    ],
  },
  {
    id: 'desktop-view', date: '2026-11-22', tag: 'new', title: 'Desktop View on your phone',
    body: [
      'Need the full computer layout on your phone? In the Settings menu, tap Desktop View. The page opens in a new window laid out as on a computer, and stays that way until you close it.',
    ],
  },
  {
    id: 'upgrade-pages', date: '2026-11-22', tag: 'improved', title: 'See what every feature does',
    body: [
      'Owners and admins now see the pages their plan doesn’t include, with a lock next to the name, in the menus and in the feature search.',
      '- Opening one shows what the feature does for your business, a sample of the page, what it can be worth and which plan has it',
      '- Upgrade goes straight to Account and Billing. Team members still don’t see locked pages',
    ],
  },
  {
    id: 'job-team-clock', date: '2026-11-20', tag: 'improved', title: 'Timesheets follow changes to a job’s team',
    body: [
      '- Taking someone off a job while they’re clocked in on it clocks them out. The job asks first, and their time stays on the job',
      '- Time a manager adds for someone who isn’t on the job puts them on the team. Deleting that time takes them off again',
    ],
  },
  {
    id: 'how-you-work', date: '2026-11-20', tag: 'new', title: 'Choose how you work',
    body: [
      'gear → How You Work lets you pick the steps your business uses, so the app only shows what you need.',
      '- Simple: quote, job, invoice. Best when you work on your own',
      '- Standard: adds change orders and a sign-off when the work is done',
      '- Full protection: estimate first, site visit, work order, change orders and sign-off',
      '- Or turn each step on or off. A step that’s off can still be used on a single job from its More menu',
    ],
  },
  {
    id: 'price-records', date: '2026-11-20', tag: 'new', title: 'A record of every price you gave',
    body: [
      'If a client ever says “that’s not what you quoted”, you have the answer.',
      '- The estimate a client approved is kept for good, with a PDF in the quote’s notes',
      '- Every version you send is kept (v1, v2…). The quote’s Estimate & versions box shows the approved estimate, the quote now and the difference',
      '- Why it changed: a note your client sees next to the new price',
      '- Show an estimate as a price range, like $4,000 – $4,800',
      '- Work order: the client signs the work, price and dates before you start, and gets a PDF',
      '- Sign-off when done: the client signs that the work is finished, and the PDF lists every approved change order',
    ],
  },
  {
    id: 'change-orders', date: '2026-11-20', tag: 'new', title: 'Change orders',
    body: [
      'When a client asks for more (or less) work on a job, add a change order and get it approved before you do it.',
      '- Each one has a number (CO-1, CO-2…), what changed and why, and line items. A negative price takes work off',
      '- The client signs on your phone or online from an emailed link, or you mark it approved',
      '- Approved change orders are locked, saved as a PDF and billed with the job. An invoiced job gets a Remaining balance invoice for them',
      '- Managers and technicians can write them (the Change orders permission)',
    ],
  },
  {
    id: 'job-from-quote', date: '2026-11-20', tag: 'improved', title: 'Start a new job from a quote',
    body: [
      'New job has a From quote menu with the quotes that don’t have a job yet. Pick one and the client, title, address, line items, tax and discount fill in. When you save, the job is linked to the quote and the quote is marked approved, like Convert to Job.',
      '- Once you choose a client, the menu lists only that client’s quotes',
      '- On a phone, it’s under the title on New job',
    ],
  },
  {
    id: 'profit-box', date: '2026-11-20', tag: 'new', title: 'See the profit on every quote, job and invoice',
    body: [
      'A Profit box on quotes, jobs and invoices shows what the work brings in before tax, what it costs you and what’s left, with the margin.',
      '- Jobs and invoices: materials and expenses, labor from timesheets, card fees, net profit, plus what’s paid and due',
      '- Quotes: the estimated profit from the line items. With Good / Better / Best, every option’s total, profit and margin are listed',
      '- Products & services have an optional Your cost, so profit counts what you pay for an item, not its price. Older quotes, jobs and invoices use it too',
      '- Reports → Job profit has a Card fees column',
      '- Owners, admins and managers see it (anyone whose role opens Reports). Pay rates stay with the owner and admins',
    ],
  },
  {
    id: 'site-visit-pages', date: '2026-11-19', tag: 'new', title: 'Site visits get their own page and list',
    body: [
      'Site surveys are now called site visits, and each one has its own page, like a job.',
      '## The page',
      '- The client, address and directions, when and who, instructions and visit notes (clients never see notes)',
      '- Create final quote makes the quote with your visit notes in its internal notes. Update final quote opens it',
      '- The team can clock in and out on a site visit. On a phone it’s one big button',
      '- Mark Complete clocks out everyone still on the visit. Only owners, admins and managers can complete or reopen one',
      '## The list',
      '- Jobs has a Jobs | Site visits switch, with Needs action, Quote to send, Today, Upcoming and Done tabs',
      '- Clients pick a day and an open time when they book, from your business hours. You then assign who goes, one or more people',
      '- Calendar has a New button for a job, task, event or site visit',
    ],
  },
  {
    id: 'multi-day-jobs', date: '2026-11-19', tag: 'new', title: 'Jobs that run several days',
    body: [
      'A job’s Scheduled visit has Ends on and Skip weekends. It stays one job, with one price, invoice and profit, and shows on the calendar every day it runs as Day 1 of 3 and so on.',
      '- Moving the start date moves the end date with it',
      '- The client’s reminder goes before the first day',
    ],
  },
  {
    id: 'timesheet-safety', date: '2026-11-19', tag: 'improved', title: 'No more forgotten clock-outs',
    body: [
      'Timesheets → Clock-out rules (on by default): 30 minutes after a job’s or site visit’s scheduled end, anyone still on the clock gets a Still clocked in? notification. If they don’t clock out, they’re clocked out at the scheduled end, and the entry shows under Needs review.',
      '- Mark Complete on a job clocks out everyone still on it',
      '- Clock In shows only on the day the job or site visit is scheduled',
      '- Every change a manager makes to a time entry is kept, with who made it',
      '- A job’s and site visit’s team shows a Clocked in tag next to anyone on the clock for it',
      '- On a phone, the job page has one big Clock In / Clock Out button for the crew',
    ],
  },
  {
    id: 'deposits-2611-19', date: '2026-11-19', tag: 'improved', title: 'More ways to ask for a deposit',
    body: [
      '- Good / Better / Best options can each ask for their own deposit. The client pays the deposit of the option they choose',
      '- A new deposit type, Products + % of labor: products saved in Products & services count in full, plus a percentage of the rest',
      '- App Settings → Payments → Deposits sets the deposit new quotes start with',
      '- Emails and texts for a quote with options list every option’s price until the client picks one',
    ],
  },
  {
    id: 'lists-2611-19', date: '2026-11-19', tag: 'improved', title: 'Archive quotes and jobs, and check group emails before they go',
    body: [
      '- Tick quotes or jobs to archive or delete several at once. Archived ones move to the Archived tab',
      '- Send follow-ups and Send reminders show the email first, with who it goes to, so you can check or change it before it sends',
      '- Quotes, jobs and invoices have a Sent line with when and how they went to the client. Quotes show the latest send',
      '- When a client has several properties, the property’s name shows above its address',
      '- Job and site visit pages have a Directions link under the address',
      '- Everything you send clients now says “Powered by Worklio Pro”',
    ],
  },
  {
    id: 'calendar-roles', date: '2026-11-19', tag: 'improved', title: 'Only owners, admins and managers change the calendar',
    body: [
      'Technicians still see the calendar, but can’t add, drag, resize or delete anything on it. A task or event opens read-only for them.',
    ],
  },
  {
    id: 'repeat-fix-2611-19', date: '2026-11-19', tag: 'fixed', title: 'A job can stop repeating',
    body: [
      'Choosing Doesn’t repeat, or More → Stop repeating, now turns the job into a one-time job. Later visits nobody has worked on are removed.',
    ],
  },
  {
    id: 'phones-2611-18', date: '2026-11-18', tag: 'improved', title: 'Phones feel more like an app',
    body: [
      '- The top bar and bottom menu float in rounded glass bars, and buttons, cards and pop-ups have round corners',
      '- The top bar has the search box. Feedback, What’s new, Refer & earn and Help moved into the menu under your name',
      '- Calendar → Team shows one person’s day at a time, picked from a dropdown',
      '- Pages made for a computer (Marketing, settings pages, Account and billing changes, report tables) leave the phone’s menu',
      '- The app stays upright when you turn the phone sideways',
    ],
  },
  {
    id: 'address-suggestions', date: '2026-11-17', tag: 'new', title: 'Address suggestions as you type',
    body: [
      'Start typing a street in a client’s, property’s or billing address and up to 6 matching addresses show under the box, nearest your business first. Pick one and the street, city, state, ZIP and country are filled in for you.',
      '- Works on New and Edit client, properties, the billing address, the job’s property address, and profile and team addresses',
      '- Arrow keys, Enter and Esc work too',
    ],
  },
  {
    id: 'plan-calendar', date: '2026-11-17', tag: 'improved', title: 'Marketing → Plan gets a calendar',
    body: [
      'The week strip on Marketing → Plan is now a calendar, with Week and Month views, Today and arrows to move a week or a month at a time.',
      '- Drag a post to another day in the Month view. It keeps its time, and a skipped or expired post goes back to To approve',
      '- Filter by content type, social network and status',
      '- Delete a skipped post for good with the trash can next to Use it',
      '- Plan can post to TikTok too, with TikTok’s own choices for each post',
      '- On a phone, the week is a list of days and the month shows each post as a colored bar',
    ],
  },
  {
    id: 'marketing-suite-2611-17', date: '2026-11-17', tag: 'improved', title: 'Your marketing tools, together in the Marketing suite',
    body: [
      'Reviews, Social posting with Every job markets itself, Referrals and Automations are now part of the Marketing suite, with Performance and Plan. The suite is included in Unlimited and is an add-on for other plans, with the first 14 days free.',
      '- Without the suite, those pages say what they do and how to add it',
    ],
  },
  {
    id: 'map-surveys', date: '2026-11-17', tag: 'improved', title: 'Site surveys on the dispatch map',
    body: [
      'Site surveys with an address now show on Calendar → Map as square pins, numbered in the surveyor’s route. Drag one or use Assign to to give it to someone else, and click it to open the survey.',
    ],
  },
  {
    id: 'custom-domain-2611-17', date: '2026-11-17', tag: 'improved', title: 'Your own domain: set up with us',
    body: [
      'When you add your own domain in App Settings → Branding → Web address, we’re told right away and finish the setup on our end, including its secure connection. The domain shows Being activated until then, and we email you when it’s ready.',
      '- Links in emails and texts use your domain only once its secure connection works, so nobody sees a browser warning',
    ],
  },
  {
    id: 'small-2611-17', date: '2026-11-17', tag: 'improved', title: 'Smaller improvements',
    body: [
      '- A bigger color picker everywhere you choose a color, with a large color area, a hex box and quick colors',
      '- App Settings: White Label is now Branding, with your logos and colors in one Logo and colors box. Tax settings and Saved discounts are on Payments',
      '- On a phone, Marketing’s tabs are one button that opens a list of every tab',
      '- On a phone, the Clients, Expenses and Payouts lists fit the screen without scrolling sideways',
      '- Scrolling the side menu no longer scrolls the page behind it',
    ],
  },
  {
    id: 'marketing-plan', date: '2026-11-17', tag: 'new', title: 'A week of social posts, suggested for you',
    body: [
      'Every Monday morning, Marketing → Plan suggests 3 to 5 posts for the week, written by AI from your trade, services and town, the season, jobs you finished lately, new 4 and 5 star reviews and days with nothing booked. Nothing goes out until you approve it.',
      '- Each post comes with a picture made for it: your brand color and logo, a headline you can change, and your name and town',
      '- Pick a photo of the subject for the background, or search for another. Job and review posts always use the job’s own photos',
      '- Change the words or have AI rewrite them, add photos, choose the day, time and networks, then click Approve and schedule',
      '- Approved posts go out on their own, and each one counts its booking page visits on Marketing → Performance',
      '- Plan settings: on or off, 3 to 5 posts a week, pictures on or off, and an email to the owner',
    ],
  },
  {
    id: 'marketing-hub', date: '2026-11-16', tag: 'new', title: 'Marketing, all in one place',
    body: [
      'Marketing in the sidebar now opens a dashboard, with every marketing tool in a tab: Dashboard, Performance, Plan, Reviews, Email Campaigns and Website, with Social posting, Referrals and Automations under More.',
      '- Dashboard shows your tools grouped as Get found online, Build trust and Win the job, and which ones are on or still to set up',
      '- Performance shows where your new clients from the last 90 days came from, how many have paid and how much, visits from your posts and your top referrers',
      '- The Marketing suite (Performance, Plan, and Email Campaigns and Website when they arrive) is included in Unlimited, and is an add-on for other plans at $39 a month with the first 14 days free',
    ],
  },
  {
    id: 'referral-rewards', date: '2026-11-16', tag: 'new', title: 'Reward clients who send you new clients',
    body: [
      'Turn on Referral rewards in App Settings → General (or Marketing → More → Referrals). When a friend who came through a client’s referral link pays their first invoice in full, the client who referred them gets a credit on their next invoice, a dollar amount or a percentage you choose.',
      '- Give the friend a welcome offer too, taken off their first invoice',
      '- The credit shows on the invoice, the pay page and the PDF, and you can remove it or put it back',
      '- See your top referrers: how many they referred, how many became paying clients and the credits they earned',
      '- Clients see what they can earn under Refer a Friend in the client portal, in English and Spanish',
    ],
  },
  {
    id: 'your-plan-2611-16', date: '2026-11-16', tag: 'improved', title: 'Your plan moves to Account and Billing',
    body: [
      '- The Your plan box is now on Account and Billing: what your plan includes, what upgrading unlocks, and the add-ons you can put on any plan',
      '- App Settings opens straight on its settings',
      '- Boxes with a title have a dark title band that matches the side menu, in light and dark mode',
    ],
  },
  {
    id: 'estimates-site-surveys', date: '2026-11-15', tag: 'new', title: 'Send an estimate first, and let clients book a site survey',
    body: [
      'Turn on Estimate on a quote (or for every new quote in App Settings → General → Defaults) and it goes out as an estimate. Your client sees the line items and options, can ask for changes as often as they like, and has nothing to sign or pay. When they approve it, it becomes the quote on the same page, where they sign and pay any deposit.',
      '- Turn on Site survey too, and approving the estimate lets the client book a visit with you on a calendar of your free times, inside working hours and clear of other work',
      '- App Settings → General → Site surveys sets who can be booked, how much notice you need and how far ahead clients can book',
      '- Owners, admins and managers can book a survey themselves from the Calendar’s new Site survey tab',
      '- The client gets an email with a link to change or cancel, and a reminder before the visit',
      '- Quotes has an Estimate sent tab, and drafts whose survey is done show under Needs action',
    ],
  },
  {
    id: 'holiday-hours', date: '2026-11-15', tag: 'new', title: 'Holiday hours',
    body: [
      'Under Business hours in Company Profile, add the days you’re closed or keep different hours. In the US, Add US holidays fills in the main holidays for the next 12 months.',
      '- Holidays show on the calendar and, if you show your business hours, in the client portal',
      '- Scheduling a job on a day you’re closed asks first',
      '- Clients can’t book a site survey on a closed day',
    ],
  },
  {
    id: 'jobs-invoices-2611-16', date: '2026-11-16', tag: 'improved', title: 'Jobs and invoices stay in step',
    body: [
      '- A completed job is locked so it matches what you billed. Click Reopen to change it. Invoices, signatures, checklists and notes still work',
      '- Create Invoice only bills what’s left: a job invoiced in full isn’t billed twice, and a partly invoiced job gets a draft for the remaining balance',
      '- An invoice paid in full gets a red PAID stamp in the app, on the client’s pay page and on the PDF',
      '- Email Reminder on a job opens a preview of the email as your client will see it, so you can change it before it goes',
      '- Create Similar Quote opens a new quote filled in from the original, on a phone too, and you pick the client',
    ],
  },
  {
    id: 'smaller-2611-16', date: '2026-11-16', tag: 'improved', title: 'Smaller improvements',
    body: [
      '- Typing a US ZIP code fills in the city and state on client properties, team members and My Profile',
      '- Changing a property’s address updates its quotes, jobs, invoices, requests and tasks',
      '- The owner can approve their own time off',
      '- Settings → Support lists every way to get help, including Support chat and Share device diagnostics. The chat button no longer floats over the app',
      '- Clients show by name unless Commercial client is on, with the company underneath',
      '- Products & Services: drag a column’s edge to resize it. The item picker on quotes, jobs and invoices is A–Z within each category',
      '- Quotes, Jobs and Invoices open on All when nothing needs action',
      '- Business Page images are click-to-upload boxes',
      '- If your plan payment doesn’t go through, a red bar at the top says so, with a link to update your card',
    ],
  },
  {
    id: 'team-location', date: '2026-11-15', tag: 'new', title: 'See where your team clocked in',
    body: [
      'Turn on Team location in App Settings → General to save where each person is when they Clock In, Clock Out or tap On My Way. It never tracks anyone in between, and it’s off until you turn it on.',
      '- Timesheets show where each clock in and out happened and how far it was from the job, in red when it’s over a quarter mile',
      '- The timesheet export gets two location columns',
      '- Calendar → Map shows each person’s last saved spot today as a pin with their initials',
      '- Each person is asked first, and saying no never stops them clocking in',
      'Team location is on the Advanced and Unlimited plans.',
    ],
  },
  {
    id: 'slack', date: '2026-11-15', tag: 'new', title: 'Slack messages for new work and payments',
    body: [
      'Connect Slack in the App Marketplace and pick a channel. You get a message there when a request or online booking comes in, a client approves a quote, or an invoice is paid, each with a button that opens it.',
      'Click Manage on Slack to choose which messages it gets or send a test message.',
    ],
  },
  {
    id: 'calendar-team-view', date: '2026-11-14', tag: 'improved', title: 'Calendar: Team view, To schedule and resizing',
    body: [
      '- Team shows one day with a column for each team member and their booked hours. Drag a job into someone’s column to give it to them',
      '- The To schedule list shows approved quotes with no job yet and jobs without a date. Drag one onto the calendar to schedule it',
      '- Drag the bottom edge of anything on the calendar to change how long it takes',
      '- The day stretches past 6 AM–9 PM to fit earlier or later work',
      '- On a computer, every date field opens a bigger month calendar',
    ],
  },
  {
    id: 'logos-home-screen', date: '2026-11-14', tag: 'improved', title: 'A logo for dark mode, and an easier Add to Home Screen',
    body: [
      '- Company Profile → Logo has two boxes: one for light backgrounds (quotes, invoices, emails, client portal) and one for dark backgrounds (the menu in dark mode)',
      '- The Add to Home Screen banner shows the steps for your phone, with an Install button on Android. The steps are also in Preferences → App on your phone',
      '- In the App Marketplace, apps marked Coming soon all have an I want this button. Account Connections and Marketing only list the networks you can connect',
    ],
  },
  {
    id: 'phone-fixes-2611-14', date: '2026-11-14', tag: 'fixed', title: 'Help videos play on iPhones, and tidier phone screens',
    body: [
      '- Help Center videos play on iPhones in Safari, Chrome and Firefox, with captions',
      '- The chat button sits just above the bottom menu instead of floating high on the screen',
      '- The Business Page buttons fit on a phone, two to a row',
      '- Calendar columns line up with the names and days above them',
    ],
  },
  {
    id: 'client-languages', date: '2026-11-13', tag: 'new', title: 'Quotes, invoices and the client portal in Spanish',
    body: [
      'Send your Spanish-speaking clients everything in Spanish. Turn it on in App Settings → General → Languages by choosing Español.',
      '- Each client gets a Preferred language (English or Español) on their profile',
      '- Their quote, invoice, reminder, On my way, receipt, review and late fee emails go out in that language. Edit the Spanish wording in Email Templates with the English | Español switch',
      '- The quote and invoice PDFs, the quote page (approve, request changes, sign, deposit), the pay page and the card checkout page are in Spanish too',
      '- The client portal is in Spanish for clients whose Preferred language is Español, with an English | Español switch at the bottom of its menu',
      '- The Email box tells you when an email goes out in Spanish. Your line items and notes stay as you typed them',
      'Need another language? Use Request it in App Settings → Languages.',
    ],
  },
  {
    id: 'roadmap-see-all', date: '2026-11-13', tag: 'improved', title: 'An easier Roadmap to browse',
    body: [
      'Each Roadmap column (Planned, In progress, Beta and Done) shows its first 6 ideas, with See all to open the whole column and search it. Done is newest first, grouped by month with the day each shipped.',
    ],
  },
  {
    id: 'out-of-beta-2611-13', date: '2026-11-13', tag: 'improved', title: 'Twelve features are out of Beta',
    body: [
      'Thanks to everyone who tried these and sent feedback. They’re now full features, with no Beta label:',
      '- Snap to quote',
      '- Good / Better / Best quote options',
      '- Service plans & memberships',
      '- Recurring jobs',
      '- Time tracking & timesheets',
      '- Dispatch map & route optimization',
      '- Job checklists & forms',
      '- Project photo gallery',
      '- Time-off requests',
      '- Online booking',
      '- Tax summary',
      '- Financial reports',
      'Every job markets itself, QuickBooks & Xero sync, and batch invoicing & late fees are still in Beta.',
    ],
  },
  {
    id: 'pay-qr-code', date: '2026-11-12', tag: 'new', title: 'Pay by QR code',
    body: [
      'Client wants to pay by card on the spot? No card reader needed: show them a QR code and they pay the invoice on their own phone.',
      '- Open the invoice and choose More → Show Pay QR Code, or click Client paying by card? in Collect Payment',
      '- The box shows Paid in full (or the new balance after a part payment) a few seconds after they pay',
    ],
  },
  {
    id: 'lists-needs-action', date: '2026-11-12', tag: 'improved', title: 'Lists open on what needs you',
    body: [
      'Quotes, Jobs, Invoices and Clients now open on what’s waiting on you, with the button to deal with it right on the row.',
      '- Quotes: changes requested, deposits the client says they paid, approved quotes with no job, and no reply in 7 days (Follow up all)',
      '- Jobs: late jobs, finished jobs to invoice (Invoice all) and today’s jobs (On my way, Complete)',
      '- Invoices: past due (Remind all) and clients who say they paid',
      '- Clients: past-due balances, new leads with no quote, and clients you haven’t worked for in over a year',
      '- Tabs across the top show each status with its count and amount, and your stats sit on one line above them',
      '- Service Plans, Timesheets, Payments and Expenses get the same layout. Service Plans opens on members to look at, Timesheets on hours waiting for approval (with Approve all), and Expenses has a tab per category and a total for each month',
      '- On a phone, tap the Needs action chip',
    ],
  },
  {
    id: 'import-export-page', date: '2026-11-12', tag: 'improved', title: 'Import & Export in one place',
    body: [
      'Every import and export now lives in Settings → Import & Export, on phone and computer.',
      '- Import clients and products & services',
      '- Export clients, quotes, jobs, invoices, products & services, expenses, and timesheets between two dates',
      '- Reports keep their own Export CSV',
    ],
  },
  {
    id: 'small-things-2611-12', date: '2026-11-12', tag: 'improved', title: 'More improvements',
    body: [
      '- Clients and Products & Services: choose which columns show with the filter button beside the search',
      '- Bigger checkboxes on the Clients, Quotes and Invoices lists',
      '- More actions menus are a square ⋯ button on a computer',
      '- The chat button sits higher, so it no longer covers Save buttons',
      '- Calendar shows its page title like every other page',
      '- A friendlier Page not found, with Yoya, our Yorkie, and buttons to take you home or back',
    ],
  },
  {
    id: 'two-step-login', date: '2026-11-12', tag: 'new', title: 'Two-step login',
    body: [
      'Protect your login with a code from an authenticator app on your phone, so a stolen password isn’t enough to get in.',
      '- Turn it on in My profile → Two-step login: scan a QR code with Google Authenticator, Microsoft Authenticator, Authy or 1Password, then save your 10 backup codes',
      '- Each login asks for the 6-digit code after your password, including Continue with Google and password reset links',
      '- Owners and admins can require it for everyone on the team. Anyone without it sets it up at their next login',
      '- Lost a phone? Use a backup code, or the owner can reset a team member’s two-step login from Manage Team',
      '## Security improvements',
      '- Every page now has extra browser protections, and uploaded images are handled more safely',
    ],
  },
  {
    id: 'home-today', date: '2026-11-11', tag: 'new', title: 'Home shows your day',
    body: [
      'Home now starts with what’s happening today and what needs you, above your numbers.',
      '- Today: today’s jobs and tasks in time order with who’s on each, who’s off, and how many jobs are tomorrow',
      '- Needs attention: past-due invoices, finished jobs not invoiced yet, jobs from earlier days not marked complete, quotes with no answer for a week, draft invoices not sent and time off waiting for approval. Click one to open that list already filtered',
      '- Get set up (owners and admins): a checklist from adding your logo to inviting your team, with a progress bar. Hide it any time',
    ],
  },
  {
    id: 'automation-branches', date: '2026-11-11', tag: 'new', title: 'Automations: branches',
    body: [
      'One automation can now do different things at different times. After the trigger and conditions, click Add a branch (up to 10).',
      '- Each branch has its own wait, send time, who gets it and message. For example, email the client after 3 days and tell the team after 7',
      '- The Quote follow-up template comes with two branches',
      '- Your existing automations keep working as one branch, with their history',
      '- On a phone, tabs switch between branches',
    ],
  },
  {
    id: 'small-things-2611-11b', date: '2026-11-11', tag: 'improved', title: 'More improvements',
    body: [
      '- Quotes, Jobs and Invoices lists: choose which columns show with the filter button beside the search. Add Title, Sent or Deposit on quotes; Title, Team or Invoiced on jobs; Issued or Paid on on invoices',
      '- Reports: Edit columns is the same filter button, and reports are listed A to Z in each section',
      '- A description typed on a quote, job or invoice line stays on that document. Saving the line to Products & services saves its name and price only',
      '- Bank payments (ACH) shows on every quote and invoice, greyed out with a link to Payment settings until you turn it on there',
      '- The Calendar’s add and edit box closes when you go to another page',
      '- The chat button has a new look, an AI assistant with a name and photo, a time on every message, and a soft chime for replies (switch it off in the chat’s ⋮ menu)',
      '- Stronger spam protection on your booking, referral and business page forms, invisible to real clients',
      '- The help center home shows the latest new and updated articles',
    ],
  },
  {
    id: 'review-form-preview', date: '2026-11-11', tag: 'improved', title: 'Reviews: see what clients see',
    body: [
      'Reviews now shows an example of the review form beside your questions, so you know exactly what a client gets.',
      '- “What clients see” changes as you edit your questions, with a toggle between the job and invoice forms',
      '- Drag a question by the dotted handle on its left to change the order (or use the arrow keys)',
      '- Remove is a trash can icon',
    ],
  },
  {
    id: 'small-things-2611-11', date: '2026-11-11', tag: 'improved', title: 'Smaller improvements',
    body: [
      '- Line items can stay at $0: a Snap to quote line tagged Needs a price no longer stops you sending. You’re asked “Is $0 right?” first',
      '- Dragging a line item by its dotted handle moves it as many rows as you like in one go',
      '- Click a row to open it in the Expense Tracker and the Notifications Log (no more Edit or View buttons)',
      '- Tax Summary is now under Reports → Taxation',
      '- Every app in the App Marketplace shows its own logo',
      '- On a phone, a quote option’s Approve button fits long option names',
      '- Timesheets → Add time’s Clock in and Clock out boxes fit the screen on iPhone',
      '- On the Feedback board, click a long post to read all of it',
    ],
  },
  {
    id: 'google-sign-in', date: '2026-11-10', tag: 'new', title: 'Log in with Google',
    body: [
      'Continue with Google is on every login page and on the sign-up forms, so there’s one less password to remember.',
      '- It finds your business from your Google email. With more than one business, pick the one you want',
      '- Starting a free trial with Google skips choosing a password and confirming your email',
      '- Already have a login with that email? It just logs you in',
    ],
  },
  {
    id: 'quote-change-requests', date: '2026-11-10', tag: 'new', title: 'See when a client asks for changes',
    body: [
      'When a client clicks Request Changes on a quote, you now see it right in the app.',
      '- The quote shows a Changes requested notice at the top with the client’s message (and any earlier ones), in the editor too',
      '- The Quotes list labels it Changes requested',
      '- Edit quote takes you straight to it; sending the quote again, or Mark as handled, clears the notice',
      '- A new phone alert, Client asked for changes, is on by default for logins that can see quotes',
    ],
  },
  {
    id: 'deposit-to-job', date: '2026-11-10', tag: 'improved', title: 'From deposit to job, faster',
    body: [
      '- Record a deposit on an approved quote, and Worklio Pro asks “Do you want to create the job now?”',
      '- Scheduling a job from a quote has Anytime that day (no set time) for visits without a fixed start',
      '- When the deposit covers the whole job, Create invoice makes the invoice Paid in full right away, and reports don’t count the money twice',
    ],
  },
  {
    id: 'pay-apps', date: '2026-11-09', tag: 'new', title: 'Venmo, Cash App and PayPal',
    body: [
      'Clients can now pay with Venmo, Cash App or PayPal as well as Zelle.',
      '- Add your Venmo username, $Cashtag or PayPal.me name in App Settings → Payments',
      '- Clients see one row of buttons in each app’s colors. Venmo, Cash App and PayPal open with the amount filled in',
      '- When a client taps I’ve sent the payment, you get an email and the invoice or quote shows a badge like Venmo sent',
      '- Each app has its own switch on every quote and invoice',
    ],
  },
  {
    id: 'partial-payments', date: '2026-11-09', tag: 'new', title: 'Partial payments on invoices',
    body: [
      'Turn on Partial payments in an invoice’s Client payments box, and the client can choose how much to pay online now. The invoice shows Partly paid until the rest comes in. It’s off until you turn it on.',
    ],
  },
  {
    id: 'ach-switch', date: '2026-11-09', tag: 'improved', title: 'Card or bank (ACH), your choice on each quote and invoice',
    body: [
      '- Bank payments (ACH) has its own switch next to Card payments, so you can offer one without the other',
      '- When both are on, clients see two buttons, Pay with card and Pay from your bank (ACH), before Stripe’s page opens',
    ],
  },
  {
    id: 'send-receipt', date: '2026-11-09', tag: 'new', title: 'Send a receipt for a paid invoice',
    body: [
      'A paid invoice’s More menu has Send receipt as… → Email. You can check and change the message first, and the invoice PDF goes with it. On plans with texting, you can text a short thank-you with the receipt link instead.',
    ],
  },
  {
    id: 'reports-page', date: '2026-11-09', tag: 'new', title: 'Reports: over 20 reports in one place',
    body: [
      'Financial Reports is now Reports, with every report on one page in four groups: Money, Work, Clients and Expenses.',
      '- New reports include Transaction list, Projected income, Client balance summary, Visits, Recurring jobs, Requests, Quotes, Team productivity, Products & services, Timesheets, Lead source, Client re-engagement, Service plans and more',
      '- Each one has totals, a chart by day, week or month, and a breakdown by status, method or category',
      '- Pick dates (or All time), search, filter by status, sort any column, and choose which columns to show',
      '- Export CSV gives you exactly the rows and columns on screen',
      '- Star the reports you use most to keep them at the top',
    ],
  },
  {
    id: 'line-item-shortcuts', date: '2026-11-09', tag: 'improved', title: 'Faster line items',
    body: [
      'Building quotes, jobs and invoices takes fewer clicks.',
      '- A line’s ⋯ menu has Add line item below and Duplicate line item, so you don’t have to add at the bottom and drag up',
      '- Typed a line that isn’t in Products & services? After saving, Worklio Pro offers to add it (on a phone, Also save to Products & services)',
      '- On a computer, each label sits beside its box, so lines are shorter and easier to scan',
      '- A line Snap to quote couldn’t price has a Needs a price tag instead of a red-looking outline',
    ],
  },
  {
    id: 'app-settings-tabs', date: '2026-11-09', tag: 'improved', title: 'App Settings in three tabs',
    body: [
      'App Settings is split into General, White Label and Payments, so things are easier to find.',
      '- General: your plan, regional settings, defaults, saved discounts and number prefixes',
      '- White Label: your web address and your brand colors',
      '- Payments: card payments, Zelle and late fees',
    ],
  },
  {
    id: 'approve-pay-deposit', date: '2026-11-09', tag: 'improved', title: 'Approve and pay deposit',
    body: [
      'When a quote asks for a deposit that isn’t paid yet, the client’s button now says Approve and pay deposit, so they know a payment comes after they approve and sign. With options, it names the option and its total.',
    ],
  },
  {
    id: 'snap-to-quote-details', date: '2026-11-09', tag: 'improved', title: 'See what Snap to quote can do',
    body: [
      'Not on the Unlimited plan yet? A new, empty quote shows the Snap to quote bar with Get more details: a page on what it does, how it works and how it pays for itself. The account owner can upgrade from there. Click ✕ on the bar to hide it.',
    ],
  },
  {
    id: 'phone-easier', date: '2026-11-08', tag: 'improved', title: 'Easier to use on your phone',
    body: [
      '- Every button and box is big enough to tap with a thumb',
      '- On a job, Clock In and On My Way are in the ⋯ menu, so Mark Complete fits; Clock Out stays out front while you’re on the clock',
      '- Roles & Permissions shows one role at a time, with switches',
      '- The Notifications Log and Clients list are easy-to-read rows, with each client’s status and address',
      '- View as client has a Back bar at the top to return to the app',
    ],
  },
  {
    id: 'sub-items', date: '2026-11-08', tag: 'new', title: 'Sub items',
    body: [
      'Group line items under a main item on quotes, jobs and invoices: click a line’s ⋯ and choose Make sub item.',
      '- Sub items sit indented under the line above, for you and your client, and on the PDF',
      '- They keep their own price; one at $0 shows “Included”',
      '- On a phone, check “Sub item of the line above” on the line',
    ],
  },
  {
    id: 'saved-discounts', date: '2026-11-08', tag: 'new', title: 'Saved discounts',
    body: [
      'Save the discounts you give often, each with a name, in App Settings → General → Saved discounts.',
      '- Click Add Discount on a quote, job or invoice and pick one, or enter a custom amount',
      '- The name shows to your client, like “Senior discount (10%)”',
      '- On a phone, the Add discount page lists them at the top',
    ],
  },
  {
    id: 'services-bulk', date: '2026-11-08', tag: 'improved', title: 'Change, delete and rename in Products & services',
    body: [
      'Check the boxes beside items in Products & services to change or delete several at once.',
      '- Edit puts the checked items in one category (or takes them out of it), or makes them all services or all products',
      '- Delete removes the checked items; quotes and invoices that already use them keep their lines',
      '- Categories, at the top of the list, renames a category on every item, and on the quotes, jobs, invoices and expenses that use it',
    ],
  },
  {
    id: 'invoice-tips', date: '2026-11-08', tag: 'new', title: 'Let clients add a tip',
    body: [
      'Turn on Let clients add a tip in Payments → Payment settings. When clients pay an invoice online, they can add 10%, 15%, 20% or an amount of their own.',
      '- The tip never changes the invoice’s total or balance',
      '- The invoice and the payment show how much was a tip, and so do your payment email and the client’s receipt',
      '- A refund comes off the tip first',
    ],
  },
  {
    id: 'booking-widget', date: '2026-11-08', tag: 'new', title: 'Put your booking form on your own website',
    body: [
      'Go to Settings → Online Booking, copy the code and paste it into your website. Pick how it looks:',
      '- Form on the page: the booking form sits right in your page',
      '- Book button: a button that opens the form in a popup',
      '- Button in the corner: a round button in the bottom-right corner of the page',
      'Choose your own button text and color, and see a live preview before you copy. Requests arrive in Clients as leads, and say which website they came from. Your booking page link and last 30 days’ bookings are on the same page.',
    ],
  },
  {
    id: 'service-categories', date: '2026-11-08', tag: 'new', title: 'Categories for products & services, with their own reports',
    body: [
      'Do more than one kind of work? Give each product or service a category, like Low voltage or T-shirts, and see how each one is doing.',
      '- Add a Category to items in Products & Services (or a Category column when you import)',
      '- The line-item picker on quotes, jobs and invoices groups items by category',
      '- Expenses: choose which category an expense counts toward',
      '- Financial Reports: pick a category to see its own overview, profit & loss, job profit and unpaid invoices, plus revenue by category',
    ],
  },
  {
    id: 'batch-invoicing-late-fees', date: '2026-11-08', tag: 'new', title: 'Invoice all your completed jobs at once, and late fees',
    body: [
      '## Batch invoicing',
      'Go to Invoices and click Invoice them (or More Actions → Invoice completed jobs).',
      '- Every completed job without an invoice, grouped by client, ready to invoice in one go',
      '- One invoice per job, or one per client with all their jobs on it',
      '- Email them to clients right away with the pay link, or keep them as drafts',
      '- Due dates follow each client’s payment terms',
      '## Late fees',
      'Turn them on in Settings → App Settings → Late fees.',
      '- A flat fee or a percentage of the balance, added when an invoice is still unpaid after its due date',
      '- Once, or again every 30 days while it stays unpaid',
      '- Never taxed or discounted, and the client’s invoice says when the fee will be added',
      '- Clients get an email when a fee is added; switch it off on any invoice, or delete the line to waive it',
    ],
  },
  {
    id: 'calendar-month', date: '2026-11-08', tag: 'new', title: 'Month view on the Calendar',
    body: [
      'See the whole month at a glance. On the Calendar, click Month next to Day and Week.',
      '- Every job, task and event in time order, in each team member’s color, and who’s off',
      '- Click a date (or +more on a busy day) to open that day',
      '- Click an empty part of a day to add a job, task or event on it',
      '- Drag anything to another day to move it; it keeps its time',
    ],
  },
  {
    id: 'calendar-feed', date: '2026-11-08', tag: 'new', title: 'Your work in Google Calendar, Outlook or Apple Calendar',
    body: [
      'Everyone on your team can now see their work in the calendar app they already use.',
      '- Get your own calendar link in Settings → Preferences → Calendar link, then tap Add to Google Calendar or Add to Apple Calendar or Outlook',
      '- Your jobs, tasks, events and time off, with the client, the address and a link back to the job (never prices)',
      '- Changes here show there on their own',
      '- Anyone who can see the whole calendar can show everyone’s schedule instead of just their own',
    ],
  },
  {
    id: 'snap-to-quote', date: '2026-11-08', tag: 'new', title: 'Snap to quote (Beta)',
    body: [
      'Draft a quote from a few photos. Take photos of the job, say what the client needs, and AI drafts the quote for you to check and send.',
      '- Line items and prices come from your own Products & services list, never from the AI',
      '- Good / Better / Best options when the job has real choices, with one recommended',
      '- Anything not on your list is added at $0 and highlighted, and the quote can’t be sent until it’s priced',
      '- A list of things to check before sending, from what the photos don’t show',
      '- Talk instead of typing with the mic button, and the photos and notes stay on the quote for your team',
      'On a phone: Quotes → + New Quote → Snap to quote. On a computer: Draft from photos at the top of a new quote. On the Unlimited plan.',
    ],
  },
  {
    id: 'social-stay-connected', date: '2026-11-08', tag: 'improved', title: 'Social accounts stay connected',
    body: [
      'Your connected social accounts now stay signed in, even when you don’t post for a while.',
      '- Worklio Pro renews your TikTok, Instagram, Threads, LinkedIn, Pinterest, YouTube and Google Business Profile sign-ins in the background, before they run out',
      '- If a network signs you out anyway (say you changed your password), the account shows Needs reconnecting in Account Connections and Marketing, and the account owner gets an email',
      '- Click Reconnect and sign in again; there’s no need to disconnect first, and nothing you’ve posted is lost',
      '- Error messages now say how to fix the problem instead of showing the network’s own error',
      '- LinkedIn asks you to sign in again once a year: you’ll see Reconnect soon and get an email two weeks ahead',
    ],
  },
  {
    id: 'texts-heads-up', date: '2026-11-08', tag: 'improved', title: 'A heads-up before your texts run out',
    body: [
      'The account owner now gets an email when 80% of the month’s texts are used, with how many are sent and how many are left. Owners and admins also see a note at the top of the app.',
      '- When the last text of the month goes out, you’re told straight away',
      '- The owner’s note has Get more texts, which goes to Account and Billing',
    ],
  },
  {
    id: 'phone-pdfs-refresh', date: '2026-11-08', tag: 'improved', title: 'On your phone: PDFs in the app, and pull to refresh',
    body: [
      '- Quote, invoice, checklist and payment PDFs now open inside the app, with a Back button',
      '- In the app on your Home Screen, pull down at the top of a page to refresh it',
      '- Save bars at the bottom of the screen now sit flush with the edge',
    ],
  },
  {
    id: 'quote-options-pick', date: '2026-11-08', tag: 'fixed', title: 'Quote options: saving an approved quote',
    body: [
      'Saving an approved quote with options no longer fails with “Choose the option the client picked”. If the choice isn’t on screen, Worklio Pro asks which option the client picked and saves it.',
      'On a phone, the Options sheet now shows each line item’s option, so a quote that’s already been sent can get its options and their items in one save.',
    ],
  },
  {
    id: 'job-posts', date: '2026-11-08', tag: 'new', title: 'Every job markets itself (Beta)',
    body: [
      'Your finished jobs now market themselves. When a job is completed and has photos, a ready-to-post social post is made for you in Marketing, under Ready to post.',
      '- The job’s before and after photos go first; tick the ones you want',
      '- A caption written by AI from the photos and the job, naming the town but never the client or the street',
      '- Write it again as Friendly, Proud, Professional or Shorter, or edit it yourself',
      '- Post to Facebook, Instagram, Google Business Profile and your other accounts in one tap; nothing goes out until you approve it',
      '- Each post links to your booking page, so you see the visits and booking requests it brings in, with a results email on the 1st of each month',
      'On the Advanced and Unlimited plans.',
    ],
  },
  {
    id: 'quote-options', date: '2026-11-08', tag: 'new', title: 'Good / Better / Best quote options (Beta)',
    body: [
      'Give clients a choice on one quote: repair, replace, or replace with the premium model. Turn it on with Offer options in a quote’s Product / Service section, or Options on a phone.',
      '- Two or three options, each with a name, what’s included and its own line items and total',
      '- Mark one Recommended to highlight it, and put items like a service call fee in every option',
      '- The client sees the options side by side and approves the one they want; you’re told which',
      '- Only the chosen option’s items go on the job and invoice',
      '- Mark a quote approved with the client’s choice when they tell you in person',
      'On the Advanced and Unlimited plans.',
    ],
  },
  {
    id: 'job-checklists', date: '2026-11-08', tag: 'new', title: 'Job checklists & forms (Beta)',
    body: [
      'Make checklists your team fills in on site in the new gear → Checklists & Forms, or start from a sample: job completion, site safety check or equipment inspection.',
      '- Items can be checkboxes, Pass / Fail / N/A, typed answers, numbers, dates, choose-one and photos, each optionally required',
      '- Add a checklist to a job from its page, or have it added automatically to every new job or to jobs with certain products or services',
      '- Fill it in on a phone or computer; answers save as you go and photos come straight from the camera',
      '- Make one required, so a job can’t be marked complete until it’s finished',
      '- Print or save any checklist as a PDF, with its photos',
      '- Share finished checklists with the client in their portal, where they can download a PDF too',
      'On the Advanced and Unlimited plans.',
    ],
  },
  {
    id: 'dispatch-map', date: '2026-11-06', tag: 'new', title: 'Dispatch map & route optimization (Beta)',
    body: [
      'The Calendar has a new Map view, next to Day and Week. It shows one day’s visits on a map: each team member’s visits are numbered pins in their color, with a line for their route from your business address.',
      '- Drag a visit onto someone in the list to assign it, or use Assign to on its pin (works on phones too)',
      '- Best order puts a person’s visits in the shortest driving order and shows the new times before you save them',
      '- Directions opens the route through their stops in Google Maps',
      '- Completed visits aren’t moved, and a visit shared with someone else is called out',
      'On the Advanced and Unlimited plans. Drive times are estimates from the distance between stops.',
    ],
  },
  {
    id: 'service-plans', date: '2026-11-06', tag: 'new', title: 'Service plans & memberships (Beta)',
    body: [
      'Sell maintenance plans like “Comfort Club: $19 a month, 2 tune-ups a year, 15% off repairs” from the new Service Plans page in the sidebar.',
      '- Set the price, billed every month, quarter or year, the visits included and a member discount',
      '- Put clients on a plan from Service Plans or the new Service plan card on their page',
      '- Each billing period an invoice is made for every member and, if you like, emailed with the pay link',
      '- The plan’s visits are scheduled ahead as a repeating job, with the time and team you choose',
      '- Members’ new quotes and invoices get the discount automatically',
      '- See active members, monthly recurring revenue and who bills in the next 30 days',
      'On the Advanced and Unlimited plans. Team members need the new Service plans permission (Managers have it).',
    ],
  },
  {
    id: 'recurring-jobs', date: '2026-11-06', tag: 'new', title: 'Recurring jobs (Beta)',
    body: [
      'Set Repeats on a job for work you do on a schedule. Every visit is its own job, with its own number, team, time, invoice and hours.',
      '- Daily, weekly on the days you pick, or monthly on the same date or the same weekday (the 2nd or last Tuesday)',
      '- Every 1, 2, 3… days, weeks or months, ending never, after a number of visits or on a date',
      '- Visits are put on the calendar months ahead and topped up automatically',
      '- Change one visit, or this and all following visits',
      '- More → Stop Repeating After This Visit',
      '- Works on phones too, from the New job screen and the Scheduled visit sheet',
      'Visits that already have an invoice, hours, photos, notes or a signature are never removed. On every plan.',
    ],
  },
  {
    id: 'time-tracking', date: '2026-11-06', tag: 'new', title: 'Time tracking & timesheets (Beta)',
    body: [
      'Your team clocks in and out on a job’s page, or on the new Timesheets page for time without a job.',
      '- Managers see everyone’s week, with overtime over 40 hours flagged',
      '- Fix or add entries, approve them, and export CSV for payroll',
      '- Team members see only their own hours',
      '- Owners and admins can set pay rates, and hours on a job then count as labor in Financial Reports → Job profit',
      'On the Advanced and Unlimited plans.',
    ],
  },
  {
    id: 'reports-accounting', date: '2026-11-06', tag: 'new', title: 'Profit & loss, job profit, and QuickBooks & Xero sync (Beta)',
    body: [
      '## Financial Reports',
      '- Profit & loss, on a cash or accrual basis',
      '- Job profit: what each job was invoiced against its expenses and labor',
      '- Unpaid invoices grouped by how long they’re past due',
      '- Each with dates, Export CSV and Print',
      '## QuickBooks & Xero (Beta)',
      'Connect QuickBooks Online or Xero in Settings → QuickBooks & Xero. Clients, invoices, payments and expenses are sent there every 15 minutes, from a start date you choose, with Sync now and a list of anything that couldn’t be sent.',
    ],
  },
  {
    id: 'on-my-way', date: '2026-11-06', tag: 'new', title: 'On My Way',
    body: [
      'Tap On My Way on a job and pick about how long until you arrive. The client gets a text (if they’ve agreed to texts) or an email with the arrival time, and the job shows “On the way” for the day.',
      '- On computers and phones, for the team on the job and anyone who edits jobs',
      '- Edit the email’s wording in Email Templates',
    ],
  },
  {
    id: 'services-import', date: '2026-11-06', tag: 'improved', title: 'Import products & services from a CSV file',
    body: [
      'Bring your price list in with Import on Products & Services. Columns are matched for you, and the preview skips items already in your list and inactive rows.',
    ],
  },
  {
    id: 'roadmap-beta', date: '2026-11-06', tag: 'improved', title: 'Roadmap: a Beta column',
    body: [
      'The Roadmap now shows what’s in Beta, between In progress and Done, so you can see what’s ready to try.',
    ],
  },
  {
    id: 'automations-flow', date: '2026-11-06', tag: 'new', title: 'Automations: a visual flow editor',
    body: [
      'Each automation now opens as a flow you can see at a glance. The trigger, wait, who it goes to and each action are cards on a canvas joined by lines.',
      '- Tap a card to change its settings in the panel on the right (a sheet from the bottom on phones)',
      '- Add an action with + and remove one with the × on its card',
      '- Cards that are missing a message show a warning, and a save error opens the step it’s about',
      '- Rename the automation right in the header',
      '- Zoom in and out, or fit the whole flow on screen, with the controls in the corner',
    ],
  },
  {
    id: 'client-hub-quotes', date: '2026-11-06', tag: 'improved', title: 'Client hub: quotes look like the rest of the hub',
    body: [
      'When a client opens a quote, it now sits inside their client hub with the hub menu beside it.',
      '- Approve and Request Changes are on the right, and on top on phones',
      '- Download PDF is right on the quote',
      '- New Request is in the hub menu on every page',
      '- When you preview the hub as your business, buttons like Approve, Pay now and Write a review show greyed out with a note, so you can see exactly what your client sees',
    ],
  },
  {
    id: 'auto-save', date: '2026-11-06', tag: 'improved', title: 'Settings save on their own',
    body: [
      'No more Save buttons. Each field saves as soon as you change it.',
      '- My profile, including your photo',
      '- Company Profile',
      '- Team members in Manage Team',
      '- App Settings: branding colors, invoice footer, regional settings, Zelle and number prefixes',
    ],
  },
  {
    id: 'team-access-fixes', date: '2026-11-06', tag: 'fixed', title: 'Fixes for team member logins',
    body: [
      '- Latest updates now lists the newest changes for everyone on your team',
      '- The client page no longer shows a Create button or blank menu lines to people who can’t use them',
      '- Log in as Client shows only for people who can see prices, since the client hub shows quotes and invoices with prices',
    ],
  },
  {
    id: 'instagram-login', date: '2026-11-06', tag: 'improved', title: 'Instagram connects with Instagram Login',
    body: [
      'Connect Instagram by signing in with Instagram itself. You no longer need a Facebook account or Page.',
      'If you connected Instagram before this change, you’ll be asked to connect it again once.',
    ],
  },
  {
    id: 'phone-numbers', date: '2026-11-06', tag: 'improved', title: 'Phone numbers with country codes',
    body: [
      'Every phone number box now has a country code picker, and US numbers are written (123) 456-7890 as you type.',
      'This works everywhere you or your clients enter a phone number: the app, the client hub, your business page and the booking and referral forms.',
    ],
  },
  {
    id: 'sidebar-collapse', date: '2026-11-06', tag: 'improved', title: 'Collapse the sidebar to icons',
    body: [
      'On a computer, the round button on the sidebar’s edge shrinks the menu to icons for more room. Names show when you hover over an icon, and your browser remembers your choice.',
    ],
  },
  {
    id: 'smaller-nov', date: '2026-11-06', tag: 'improved', title: 'Smaller improvements',
    body: [
      '- Clients list: Phone and Email columns after Name; tap one to call or email',
      '- New industries: Low voltage, Networking & Wi-Fi, Security cameras, and Audio & video',
      '- Calendar quick add: the client search list opens right under its box, and tasks and events have just Save',
      '- Marketing → New post lists only the networks you’ve connected',
      '- Account and Billing: Modify subscription opens a step-by-step window to upgrade or change your plan',
    ],
  },
  {
    id: 'business-page', date: '2026-11-03', tag: 'new', title: 'Business Page: a page for your business that your QR code opens',
    body: [
      'Every business now has its own page with your logo, cover, contact buttons, links and a Book online button. Your QR code opens it, so a scan from a truck, flyer or business card lands on one page with everything a client needs.',
      '## What’s new',
      '- Edit it in Settings → Business Page and see a phone preview as you go',
      '- QR code appearance: colors, shapes, a logo in the middle, a frame and text around the code',
      '- Links for X, Instagram, Facebook, LinkedIn and YouTube with their icons, plus custom links with a name and an icon of your choice',
      '- Drag the dotted handle to put links in any order',
      '- Visitors can save your contact card or send you their details, which come in as a new client and request',
      '- Set a scan limit or an end date for the QR code',
      '## How to get started',
      'Open your initials at the top right, choose the QR code, then Edit business page.',
    ],
  },
  {
    id: 'youtube-x', date: '2026-11-03', tag: 'new', title: 'Marketing: post to YouTube and X',
    body: [
      'Upload a post’s video straight to your YouTube channel with a title and privacy setting, and post photos and captions to X.',
      '- YouTube connects with your Google account',
      '- X connects with your own X developer app keys, so X bills your business directly for what you post',
    ],
  },
  {
    id: 'more-networks', date: '2026-11-03', tag: 'new', title: 'Marketing: LinkedIn, Pinterest, TikTok, Threads, Bluesky and Google posts',
    body: [
      'Connect your business’s social accounts in Marketing and post to them from one place.',
      '- LinkedIn company pages, Pinterest boards, Threads, TikTok and Bluesky',
      '- Google Business Profile updates with a photo, and a Book button while online booking on Google is on',
      '- Each connection is its own card in Account Connections',
    ],
  },
  {
    id: 'new-settings', date: '2026-11-03', tag: 'improved', title: 'A new home for Settings and search',
    body: [
      'Settings now opens its own column in the sidebar, grouped under My Business, Business Services and Other Settings, with Go Back to return.',
      '- Search sits under your business logo in the sidebar',
      '- Your initials at the top right open your name, the business QR code and Log out',
      '- Team Requests moves to Settings → My Business, under Manage Team',
    ],
  },
  {
    id: 'link-checkout', date: '2026-11-02', tag: 'improved', title: 'Faster checkout with Link by Stripe',
    body: [
      'Clients can pay invoices and deposits with a card or Link right on the checkout page. Turn Link off in Payments → Settings if you prefer.',
    ],
  },
  {
    id: 'automations', date: '2026-11-01', tag: 'new', title: 'Automations',
    body: [
      'Build rules that email or text clients, or notify your team, when something happens, such as a job completed or an invoice paid.',
      '- Add a Review link to ask happy clients for a review',
      '- Each automation has its own page to edit, turn on or off, or delete',
    ],
  },
  {
    id: 'client-reviews', date: '2026-10-31', tag: 'new', title: 'Client reviews',
    body: [
      'Clients get a private review link when a job is completed or an invoice is paid. Write your own questions, choose which modules ask them, and read the answers under Reviews.',
      '- Clients can add photos and videos and edit their own reviews',
      '- Reply to a review and the client sees your reply in their portal',
    ],
  },
  {
    id: 'phone-signatures', date: '2026-10-31', tag: 'improved', title: 'Signatures and editing on phones',
    body: [
      '- Collect signature opens a full-screen sideways pad, and a signature on a quote approves it',
      '- Signing adds a note with a signed PDF; quotes, jobs and invoices can collect several signatures',
      '- Add line items from a searchable list of products and services',
      '- Rotating the phone no longer closes open pages',
    ],
  },
];

const TAGS = { new: 'New', improved: 'Improved', fixed: 'Fixed' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const niceDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
// the first paragraph, for the bell's short preview
const summary = (e) => (e.body.find((l) => !l.startsWith('## ')) || '').replace(/^- /, '');
const latest = (n) => ENTRIES.slice(0, n).map((e) => ({ id: e.id, date: e.date, tag: e.tag, label: TAGS[e.tag], title: e.title, summary: summary(e) }));

function bodyHtml(lines) {
  let out = ''; let list = false;
  for (const l of lines) {
    if (l.startsWith('- ')) { if (!list) { out += '<ul>'; list = true; } out += `<li>${esc(l.slice(2))}</li>`; continue; }
    if (list) { out += '</ul>'; list = false; }
    out += l.startsWith('## ') ? `<h3>${esc(l.slice(3))}</h3>` : `<p>${esc(l)}</p>`;
  }
  return out + (list ? '</ul>' : '');
}

// the entries, for the Changelog tab on ideas.<domain>
const ENTRY_CSS = `.cl-entry{display:grid;grid-template-columns:170px 1fr;gap:20px;padding:24px 0;border-top:1px solid var(--line);scroll-margin-top:16px}
.cl-entry[hidden]{display:none}
.cl-date{color:var(--muted);font-size:14px;padding-top:4px}
.cl-card h2{font-size:21px;line-height:1.3;margin:8px 0 10px}
.cl-card h3{font-size:16px;margin:18px 0 6px}
.cl-card p{margin:0 0 10px}.cl-card ul{margin:0 0 10px;padding-left:22px}.cl-card li{margin:3px 0}
.cl-tag{display:inline-block;font-size:12px;font-weight:700;padding:2px 8px;border-radius:4px;border:1px solid currentColor}
.cl-new{color:var(--new)}.cl-improved{color:var(--improved)}.cl-fixed{color:var(--fixed)}
.cl-entry:target .cl-card h2{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}
.cl-none{color:var(--muted);padding:24px 0;border-top:1px solid var(--line)}
.cl-none[hidden]{display:none}
@media (max-width:640px){.cl-entry{grid-template-columns:1fr;gap:4px}.cl-date{padding:0}}`;
const entriesHtml = () => ENTRIES.map((e) => `<article class="cl-entry" id="${esc(e.id)}" data-tag="${esc(e.tag)}">
  <div class="cl-date"><time datetime="${esc(e.date)}">${esc(niceDate(e.date))}</time></div>
  <div class="cl-card"><span class="cl-tag cl-${esc(e.tag)}">${esc(TAGS[e.tag])}</span><h2>${esc(e.title)}</h2>${bodyHtml(e.body)}</div>
</article>`).join('\n');

module.exports = { ENTRIES, TAGS, latest, entriesHtml, ENTRY_CSS };
