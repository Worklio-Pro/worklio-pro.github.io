// The platform's own emails (sign-up, invites, password resets, support access, notices to you): editable templates
// in the platform console (Messages → Email templates), sent as HTML in the home page's style with a plain-text copy.
// Businesses' emails to their clients (quotes, invoices, reminders) are separate: each account edits those in App Settings.
const tenancy = require('./tenancy');
const brandLib = require('./brand');

// Template text: blank lines split paragraphs, "# " starts the heading, "> " lines are a quoted box,
// **bold**, [text](url) is a link and a line holding only [text](url) is a button. {{name}} fills in a value.
const TEMPLATES = {
  verifyEmail: {
    group: 'users', label: 'Confirm email address', when: 'Right after a business signs up on the pricing page (once a paid plan is paid for).',
    vars: { name: 'Their name', business: 'Business name', link: 'Confirm link (works for 7 days)', account_url: 'Their account’s web address' },
    subject: 'Confirm your email for {{product}}',
    body: `# Confirm your email address

Hi {{name}},

Thanks for signing up {{business}} for {{product}}. Confirm this is your email address so we can reach you about your account.

[Confirm my email]({{link}})

The link works for 7 days. If you didn’t sign up, you can ignore this email.`,
  },
  verifyReminder: {
    group: 'users', label: 'Confirm email reminder', when: 'When a new owner still hasn’t confirmed their email: 2 days and 6 days after the first email, with a fresh link.',
    vars: { name: 'Their name', business: 'Business name', link: 'Confirm link (works for 7 days)', account_url: 'Their account’s web address' },
    subject: 'Reminder: confirm your email for {{product}}',
    body: `# One quick step left

Hi {{name}},

You signed up {{business}} for {{product}}, but your email address isn’t confirmed yet. Confirm it so we can reach you about your account, billing and password resets.

[Confirm my email]({{link}})

The link works for 7 days. Your account is at **{{account_url}}**.

If you didn’t sign up, you can ignore this email.`,
  },
  newsConfirm: {
    group: 'visitors', label: 'Confirm newsletter sign-up', when: 'When a visitor signs up for updates in the website’s pop-up (Messages → Newsletter). They’re only on the list once they click the link.',
    vars: { link: 'Confirm link', gift_note: 'A line about the free gift they picked (empty when there’s none)', site_url: 'Your website’s address' },
    sample: { gift_note: 'Confirm and we’ll email you the free estimate template right away.' },
    subject: 'Confirm your email for {{product}} updates',
    body: `# One click and you’re on the list

Thanks for signing up for {{product}} updates and specials. Confirm this is your email address and we’ll start sending them.

> {{gift_note}}

[Yes, sign me up]({{link}})

If you didn’t sign up, ignore this email and you won’t hear from us.`,
  },
  newsGift: {
    group: 'visitors', label: 'Newsletter gift', when: 'Right after a visitor confirms their newsletter sign-up, when the pop-up on that page offered a free gift (Messages → Newsletter → Pop-up and email settings).',
    vars: { gift: 'The gift, e.g. free estimate template', gift_link: 'Link to the gift', unsubscribe_link: 'Unsubscribe link', site_url: 'Your website’s address' },
    sample: { gift: 'free estimate template', gift_link: 'https://workliopro.com/tools/estimate-template', unsubscribe_link: 'https://workliopro.com/news/unsub/example' },
    subject: 'Your {{gift}} from {{product}}',
    body: `# Here’s your {{gift}}

Thanks for confirming. As promised, here it is:

[Open the {{gift}}]({{gift_link}})

From here on you’ll get about one email a month from us: pricing tips, new features and the occasional special. Short, and no spam.

You signed up on our website. [Unsubscribe]({{unsubscribe_link}}) anytime.`,
  },
  welcome: {
    group: 'users', label: 'Welcome', when: 'When the owner of a new sign-up confirms their email address.',
    vars: { name: 'Their name', business: 'Business name', account_url: 'Their account’s web address' },
    subject: 'Welcome to {{product}}',
    body: `# Welcome to {{product}}, {{name}}

Your email is confirmed and {{business}} is ready at **{{account_url}}**. Bookmark it: it’s where you and your team log in.

A few things to do first:

**1. Add your services** with their prices, so quotes take minutes.
**2. Invite your team** so they can see their jobs from the truck.
**3. Connect card payments** so clients can pay invoices online.

[Open {{business}}]({{account_url}})

Questions? Just reply to this email.`,
  },
  accountReady: {
    group: 'users', label: 'Account created for a business', when: 'When you create an account in Alpha (Accounts → New account).',
    vars: { name: 'Owner’s name', business: 'Business name', link: 'Link to choose a password (works for 7 days)', account_url: 'Their account’s web address' },
    subject: 'Your {{product}} account for {{business}} is ready',
    body: `# Your account is ready

Hi {{name}},

Your {{product}} account for {{business}} is set up at **{{account_url}}**. Choose your password to log in.

[Choose my password]({{link}})

The link works for 7 days.`,
  },
  alphaInvite: {
    group: 'users', label: 'Alpha support user invite', when: 'When you add a support user in Alpha (Settings → Alpha team).',
    vars: { name: 'Their name', inviter: 'Who added them', link: 'Link to activate and choose a password (works for 7 days)', alpha_url: 'The Alpha address' },
    subject: 'You’re invited to the {{product}} support team',
    body: `# Welcome to the team

Hi {{name}},

{{inviter}} added you as a support user in Alpha, the console for {{product}}. You’ll be able to help with accounts, messages and live chat, and the help center.

Activate your login by choosing a password:

[Activate my account]({{link}})

The link works for 7 days. After that, you log in at {{alpha_url}}.`,
  },
  alphaCode: {
    group: 'users', label: 'Alpha verification code', when: 'When someone uses “Forgot your password?” on the Alpha login page.',
    vars: { name: 'Their name', code: 'The 6-digit code (works for 15 minutes)', alpha_url: 'The Alpha address' },
    subject: '{{code}} is your {{product}} Alpha verification code',
    body: `# Your verification code

Hi {{name}},

Enter this code on the Alpha login page to choose a new password:

**{{code}}**

The code works for 15 minutes. If you didn’t ask for it, you can ignore this email; your password hasn’t changed.`,
  },
  alphaEmailCode: {
    group: 'users', label: 'Alpha new email confirmation', when: 'When someone changes the email of their Alpha login (sent to the new address).',
    vars: { name: 'Their name', code: 'The 6-digit code (works for 15 minutes)' },
    subject: '{{code}} confirms your new {{product}} Alpha email',
    body: `# Confirm your new email

Hi {{name}},

Enter this code in Alpha to start using this address for your login:

**{{code}}**

The code works for 15 minutes. If you didn’t ask for this, you can ignore this email.`,
  },
  alphaEmailChanged: {
    group: 'users', label: 'Alpha email changed notice', when: 'After an Alpha login’s email changes (sent to the old address).',
    vars: { name: 'Their name', new_email: 'The new email address', alpha_url: 'The Alpha address' },
    subject: 'Your {{product}} Alpha login email was changed',
    body: `# Your login email was changed

Hi {{name}},

Your Alpha login now uses **{{new_email}}**. Log in with that address from now on.

If you didn’t make this change, contact the Alpha owner right away.`,
  },
  alphaReset: {
    group: 'users', label: 'Alpha support user password reset', when: 'When you send a support user a password reset from Alpha (Settings → Alpha team).',
    vars: { name: 'Their name', link: 'Link to choose a new password (works for 7 days)', alpha_url: 'The Alpha address' },
    subject: 'Choose a new password for {{product}} Alpha',
    body: `# Choose a new password

Hi {{name}},

Use this link to choose a new password for your Alpha login. Until you do, your old password won’t work.

[Choose a new password]({{link}})

The link works for 7 days. Then log in at {{alpha_url}}.`,
  },
  timeOffRequested: {
    group: 'users', label: 'Time-off request', when: 'When a team member asks for time off (sent to the owner, admins and anyone who can edit jobs).',
    vars: { name: 'Who it’s sent to', person: 'Who asked', when: 'The dates and times', reason: 'Their reason', jobs: 'Jobs they’re assigned to then', business: 'Business name', link: 'Link to the request' },
    subject: '{{person}} asked for time off {{when}}',
    body: `# Time-off request

Hi {{name}},

{{person}} asked for time off **{{when}}**.

> {{reason}}

{{jobs}}

[Review the request]({{link}})`,
  },
  timeOffDecided: {
    group: 'users', label: 'Time-off decision', when: 'When a time-off request is approved or declined (sent to the team member who asked).',
    vars: { name: 'Team member’s name', decision: 'approved or declined', when: 'The dates and times', note: 'A note from whoever decided', decider: 'Who decided', business: 'Business name', link: 'Link to Requests' },
    subject: 'Your time off {{when}} was {{decision}}',
    body: `# Time off {{decision}}

Hi {{name}},

{{decider}} {{decision}} your time off **{{when}}**.

{{note}}

[See your time off]({{link}})`,
  },
  teamInvite: {
    group: 'users', label: 'Team member invite', when: 'When someone in an account invites a team member to log in.',
    vars: { name: 'Team member’s name', inviter: 'Who invited them', business: 'Business name', link: 'Link to choose a password', days: 'Days the link works' },
    subject: 'You’re invited to {{business}}',
    body: `# You’re invited

Hi {{name}},

{{inviter}} invited you to log in to {{business}}’s scheduling and jobs app on {{product}}.

[Set my password]({{link}})

The link works for {{days}} days.`,
  },
  passwordReset: {
    group: 'users', label: 'Password reset', when: 'When someone clicks “Forgot password?” on an account’s login page.',
    vars: { name: 'Their name', business: 'Business name', link: 'Reset link (works for 1 hour)' },
    subject: 'Reset your {{business}} password',
    body: `# Reset your password

Hi {{name}},

Use the button below to choose a new password for {{business}}. The link works for 1 hour.

[Choose a new password]({{link}})

If you didn’t ask for this, you can ignore this email. Your password stays the same.`,
  },
  supportAccessRequest: {
    group: 'users', label: 'Support access request', when: 'When you ask one of an account’s logins for Support Access.',
    vars: { name: 'Their name', admin: 'Your name', business: 'Business name', reason: 'Why you need access', link: 'Page where they approve or decline' },
    subject: '{{product}} support is asking for access to your {{business}} login',
    body: `# Support is asking for access

Hi {{name}},

{{admin}} from {{product}} support is asking for access to your login at {{business}} to help troubleshoot an issue.

> {{reason}}

Nothing changes until you approve it.

[Review the request]({{link}})`,
  },
  supporterCode: {
    sample: { tier: 'Unlimited', reward: '12 months of Unlimited', plan: 'Unlimited', months: '12', code: 'FS-7K2Q-9MXD', signup_link: 'https://example.com/pricing?code=FS-7K2Q-9MXD', after_price: '$149/month (or $1,490/year)' },
    group: 'users', label: 'Founding Supporter code', when: 'When you email a supporter their code from Alpha → Accounts → Founding Supporters.',
    vars: { name: 'Supporter’s first name', tier: 'Their reward tier', reward: 'What the code is worth, e.g. 12 months of Unlimited', plan: 'The plan', months: 'Prepaid months', code: 'Their one-time code', signup_link: 'Sign-up link with the code filled in', after_price: 'Their Founding Supporter price after the prepaid months, e.g. $149/month (or $1,490/year)' },
    subject: 'Your {{product}} supporter code: {{reward}}',
    body: `# Thank you for backing {{product}}

Hi {{name}},

Your {{tier}} reward is ready: **{{reward}}**, prepaid. Here’s your code:

> **{{code}}**

**New to {{product}}?** Create your account with the code already filled in. No card needed.

[Create my account]({{signup_link}})

**Already have an account?** Log in, go to Settings → Account and Billing, and enter the code under “Have a supporter code?”. If you’re already paying, your next charge moves out by {{months}} months.

**After your prepaid months,** you keep the Founding Supporter price of {{after_price}} for {{plan}}, for as long as you stay on it.

The code works once, for one account. Thank you for helping us build {{product}}.`,
  },
  supporterThanks: {
    sample: { name: 'Sam', tier: 'Advanced', plan: 'Advanced', months: '12', until: 'November 20, 2027', after_price: '$79/month (or $790/year)', regular: ' instead of the regular $109/month', extras: 'Your plan also keeps 10 team logins for good (Advanced normally includes 5).' },
    group: 'users', label: 'Founding Supporter thank-you', when: 'When someone claims a Founding Supporter code, at sign-up or in Account and Billing.',
    vars: { name: 'First name of whoever claimed the code', tier: 'Their reward tier', plan: 'The plan', months: 'Prepaid months', until: 'Last prepaid day', after_price: 'Their locked price after the prepaid months', regular: 'e.g. “ instead of the regular $109/month” (blank when it isn’t lower)', extras: 'Extra lines (plain text): Advanced’s 10 logins, Founding Crew’s setup and training call' },
    subject: 'Good news: your {{product}} price is locked in',
    body: `# Thank you for backing {{product}}!

Hi {{name}},

Your supporter code is in, and you’re all set: **{{months}} months of {{plan}}**, prepaid until **{{until}}**. No card needed until then.

**Here’s the good news: your price is locked in.** When your prepaid months end, you keep the Founding Supporter price of **{{after_price}}**{{regular}}, for as long as you stay on {{plan}}.

{{extras}}

Thank you for believing in {{product}} early. We couldn’t build it without you.`,
  },
  referralInvite: {
    sample: { friend_name: 'Casey', referrer_name: 'Jordan Rivera', referrer_business: 'Rivera HVAC', offer: 'FRIEND30: 30% off the first 3 months', link: 'https://example.com/pricing?ref=a1b2c3d4' },
    group: 'users', label: 'Referral invitation', when: 'When a business invites a friend from its Refer & earn page (the referral program in Alpha → Pricing).',
    vars: { friend_name: 'Friend’s first name', referrer_name: 'Who invited them', referrer_business: 'Their business', offer: 'The friend’s offer (from the referral program)', link: 'Referral link to the pricing page' },
    subject: '{{referrer_name}} invited you to try {{product}}',
    body: `# {{referrer_name}} thinks you’ll like {{product}}

Hi {{friend_name}},

{{referrer_name}} from {{referrer_business}} runs their business on {{product}}: quotes clients approve online, a schedule the whole crew can see, and invoices that get paid by card. They invited you to try it.

> {{offer}}

[See plans and get started]({{link}})

Questions? Reply to this email to reach {{referrer_name}}.`,
  },
  referralCredit: {
    sample: { friend_business: 'Blue Lawn Care', months: '3', total: '6', link: 'https://rivera.example.com/rewards' },
    group: 'users', label: 'Referral credit earned', when: 'When a business someone referred becomes a paying customer.',
    vars: { name: 'Owner’s name', friend_business: 'The business they referred', months: 'Months earned this time', total: 'Months earned in total', link: 'Their Refer & earn page' },
    subject: 'You earned {{months}} free months of {{product}}',
    body: `# You earned {{months}} free months

Hi {{name}},

{{friend_business}} just subscribed to {{product}} with your referral. Thank you!

We added **{{months}} months of credit** to your account ({{total}} months earned so far). Your next charge moves out by {{months}} months, or the free months start when you subscribe.

[See your referrals]({{link}})`,
  },
  referralMilestone: {
    sample: { reward: '$100 prepaid card', count: '3', link: 'https://rivera.example.com/rewards' },
    group: 'users', label: 'Referral milestone reached', when: 'When a business reaches a milestone reward in the referral program.',
    vars: { name: 'Owner’s name', reward: 'The reward unlocked', count: 'Paying referrals it took', link: 'Their Refer & earn page' },
    subject: 'You unlocked a reward: {{reward}}',
    body: `# You unlocked {{reward}}

Hi {{name}},

You’ve referred {{count}} businesses that now subscribe to {{product}}. That unlocks **{{reward}}**.

We’ll be in touch soon to send it your way.

[See your rewards]({{link}})`,
  },
  expiryReminder: {
    sample: { plan: 'Trial', link: 'https://rivera.example.com/settings/billing' },
    group: 'users', label: 'Access ending soon', when: 'A few days before the last day of access you set on an account (the number of days is in Alpha → Settings).',
    vars: { name: 'Owner’s name', business: 'Business name', plan: 'Their plan, e.g. Trial', when: '“today”, “tomorrow” or “on October 28”', days_left: 'Days left', link: 'Their Account and billing page' },
    subject: 'Your {{product}} access ends {{when}}',
    body: `# Your access ends {{when}}

Hi {{name}},

Your {{plan}} access to {{product}} for {{business}} ends {{when}}. After that, your team can’t log in and client links stop working.

Choose a plan to keep going. Your clients, jobs, quotes and invoices stay right where they are.

[Choose a plan]({{link}})

Questions? Just reply to this email.`,
  },
  paymentReceived: {
    group: 'users', label: 'Online payment received', when: 'When a client pays a business online (if the business turned on payment emails).',
    vars: { client: 'Client’s name', amount: 'Amount paid', what: 'What it paid for, e.g. “Invoice 1042”', how: '“online” or “from their bank account”', reference: 'Stripe payment reference', business: 'Business name', account_url: 'The account’s web address' },
    subject: 'Online payment received: {{what}}',
    body: `# You got paid

{{client}} paid **{{amount}}** {{how}} for {{what}}.

Stripe payment: {{reference}}

[Open {{business}}]({{account_url}})`,
  },
  reviewReceived: {
    group: 'users', label: 'Client review received', when: 'When a client leaves a review for a business (if the business left this on in Reviews).',
    vars: { client: 'Client’s name', rating: 'Their rating, e.g. 5 out of 5 stars', work: 'The job or invoice reviewed', comment: 'What they wrote', business: 'Business name', link: 'The business’s Reviews page' },
    sample: { rating: '5 out of 5 stars', work: 'Sprinkler repair', comment: 'On time, friendly and the sprinklers work perfectly.' },
    subject: 'New review from {{client}}: {{rating}}',
    body: `# You got a new review

{{client}} gave you **{{rating}}** for {{work}}.

> {{comment}}

[See your reviews]({{link}})`,
  },
  reviewUpdated: {
    group: 'users', label: 'Client review updated', when: 'When a client changes a review they already sent (if the business left review emails on in Reviews).',
    vars: { client: 'Client’s name', rating: 'Their rating now, e.g. 4 out of 5 stars', work: 'The job or invoice reviewed', comment: 'What the review says now', business: 'Business name', link: 'The business’s Reviews page' },
    sample: { rating: '4 out of 5 stars', work: 'Sprinkler repair', comment: 'On time and friendly. One sprinkler needed a second visit.' },
    subject: 'Review updated by {{client}}: {{rating}}',
    body: `# A client updated their review

{{client}} changed their review of {{work}}. It’s now **{{rating}}**.

> {{comment}}

[See your reviews]({{link}})`,
  },
  zelleReported: {
    group: 'users', label: 'Payment by Zelle, Venmo, Cash App or PayPal reported', when: 'When a client says they paid a business by Zelle, Venmo, Cash App or PayPal.',
    vars: { client: 'Client’s name', amount: 'Amount', what: 'What it’s for', method: 'Zelle, Venmo, Cash App or PayPal', business: 'Business name', account_url: 'The account’s web address' },
    subject: '{{method}} payment reported: {{what}}',
    body: `# {{method}} payment reported

{{client}} says they sent **{{amount}}** by {{method}} for {{what}}.

Check that it arrived, then record the payment in the app.

[Open {{business}}]({{account_url}})`,
  },
  quoteStatus: {
    sample: { status: 'approved', what: 'quote Q-1001 (Backyard refresh)', next: 'They’ll sign it next, then pay the deposit.' },
    group: 'users', label: 'Quote approved, declined or signed', when: 'When a client approves, declines or signs a quote on their quote page.',
    vars: { client: 'Client’s name', status: '“approved”, “declined” or “signed”', what: 'Quote number and title', total: 'Quote total', next: 'What happens next', business: 'Business name', account_url: 'The account’s web address' },
    subject: '{{client}} {{status}} {{what}}',
    body: `# Quote {{status}}

{{client}} {{status}} {{what}} ({{total}}).

{{next}}

[Open {{business}}]({{account_url}})`,
  },
  referral: {
    sample: { title: 'AC repair' },
    group: 'users', label: 'New referral', when: 'When someone fills in a client’s referral link.',
    vars: { name: 'New lead’s name', referrer: 'Client who referred them', title: 'What they need', details: 'Phone, email, address and referrer', request: 'Their description', business: 'Business name', account_url: 'The account’s web address' },
    subject: 'Referral from {{referrer}}: {{name}} needs {{title}}',
    body: `# New referral: {{title}}

{{details}}

> {{request}}

They’ve been added to your clients as a lead.

[Open {{business}}]({{account_url}})`,
  },
  workRequest: {
    sample: { title: 'AC repair' },
    group: 'users', label: 'New work request', when: 'When a client asks for work from their client portal.',
    vars: { client: 'Client’s name', title: 'What they need', details: 'Phone, email, address and preferred time', request: 'Their description', business: 'Business name', account_url: 'The account’s web address' },
    subject: 'New request from {{client}}: {{title}}',
    body: `# New request: {{title}}

{{details}}

> {{request}}

[Open {{business}}]({{account_url}})`,
  },
  billingFailed: {
    sample: { amount: '$109.00', plan: 'Pro' },
    group: 'users', label: 'Plan payment failed', when: 'When a business’s plan payment doesn’t go through (sent to the owner, once for each try).',
    vars: { name: 'Owner’s name', business: 'Business name', amount: 'Amount due', plan: 'Plan', next_try: 'When the card is tried again', billing_url: 'Account and Billing page', account_url: 'The account’s web address' },
    subject: 'Action needed: your {{product}} payment didn’t go through',
    body: `# Your payment didn’t go through

Hi {{name}},

We couldn’t charge your card {{amount}} for the {{plan}} plan for **{{business}}**. {{next_try}}

To keep your account running without interruption, update your card or retry the payment in Account and Billing.

[Update payment method]({{billing_url}})

If your bank declined the charge, it may help to call them. Reply to this email if you need a hand.`,
  },
  newSignup: {
    group: 'you', label: 'New sign-up', when: 'When a business signs up (sent to your contact email).',
    vars: { owner: 'Owner’s name', email: 'Owner’s email', business: 'Business name', plan: 'Plan', how: 'Free plan, paid by card or demo checkout', account_url: 'Their account’s web address' },
    subject: 'New sign-up: {{business}} ({{plan}})',
    body: `# New sign-up

{{owner}} ({{email}}) signed up **{{business}}** on the {{plan}} plan ({{how}}).

[Open {{business}}]({{account_url}})`,
  },
  guideReview: {
    group: 'you', label: 'Guide ready to review', when: 'When the weekly writer sends a new or revised guide (Alpha → Help Center → Guides → Review emails go to).',
    vars: { title: 'The guide’s title', what: '“A new guide is ready” or “The guide was revised after your note”', about: 'Who it’s for, its category and length', summary: 'Its summary', copy_check: 'The copy check: whether any passages match the pages the writer used', review_url: 'Link to read it and publish it' },
    subject: 'Guide to review: {{title}}',
    body: `# {{title}}

{{what}}. {{about}}.

> {{summary}}

{{copy_check}}

[Read it and publish]({{review_url}})

Read the guide, then tap **Publish this guide** to put it live, or **Ask for changes** and say what to fix in your own words. Nothing goes live until you publish it.`,
  },
  contactRequest: {
    group: 'you', label: 'Contact request', when: 'When someone sends “Contact us” on the pricing page.',
    vars: { name: 'Their name', details: 'Email, phone, business and plan', message: 'Their message' },
    subject: '{{product}} enquiry from {{name}}',
    body: `# New message from the pricing page

{{details}}

> {{message}}

Reply to this email to answer {{name}}.`,
  },
  chatWaiting: {
    group: 'you', label: 'Chat: someone wants a person', when: 'When someone taps “Talk to a person” in the chat (Alpha → Messages → Live chat).',
    vars: { name: 'Their name (or “A visitor”)', details: 'Email, business and page', conversation: 'The chat so far', alpha_url: 'Link to Live chat in Alpha', how_to_reply: 'How to answer (reply to this email, when answering by email is on)' },
    subject: '{{product}} chat: {{name}} wants to talk to a person',
    body: `# {{name}} wants to talk to a person

{{details}}

> {{conversation}}

{{how_to_reply}}

[Open Live chat]({{alpha_url}})`,
  },
  chatMore: {
    group: 'you', label: 'Chat: a new message while you’re away', when: 'When someone in a chat with you writes again and Live chat isn’t open in Alpha (sent a minute later, with everything they wrote).',
    vars: { name: 'Their name (or “A visitor”)', message: 'What they wrote', alpha_url: 'Link to Live chat in Alpha', how_to_reply: 'How to answer (reply to this email, when answering by email is on)' },
    subject: '{{product}} chat: {{name}} wrote',
    body: `# {{name}} wrote

> {{message}}

{{how_to_reply}}

[Open Live chat]({{alpha_url}})`,
  },
  chatReply: {
    group: 'users', label: 'Chat reply', when: 'When you reply in Live chat and the person has left the page (they gave their email).',
    vars: { name: 'Their name', agent: 'Your name', message: 'Your reply', page: 'The page they chatted from' },
    subject: 'Reply from {{product}}',
    body: `# {{agent}} replied to your chat

> {{message}}

Reply to this email, or pick up the chat where you left off.

[Continue the chat]({{page}})`,
  },
  forumActivity: {
    group: 'users', label: 'Board reply', when: 'When someone comments on a business’s Board post or replies to their comment, or you change the post’s status in Alpha → Help Center → Board.',
    vars: { name: 'Their name', title: 'The post’s title', what: 'What happened, e.g. “Sam L. from Lee Plumbing commented on your post”', message: 'The comment', link: 'The post on the Board' },
    subject: 'New on your post: {{title}}',
    body: `# {{title}}

Hi {{name}}, {{what}}.

> {{message}}

[See the post]({{link}})`,
  },
  supportRequest: {
    group: 'you', label: 'Support request', when: 'When someone sends “Get Support” from an account’s help panel.',
    vars: { name: 'Their name', business: 'Business name', subject: 'Their subject or topic', details: 'Email, phone, plan, account and page', message: 'Their message' },
    subject: 'Support request from {{business}}: {{subject}}',
    body: `# Support request from {{business}}

{{details}}

> {{message}}

Reply to this email to answer {{name}}.`,
  },
  helpMessage: {
    group: 'you', label: 'Help center message', when: 'When someone uses the contact form in the help center.',
    vars: { name: 'Their name', topic: 'Topic they picked', details: 'Email, phone, business and page', message: 'Their message' },
    subject: 'Help center: {{topic}} from {{name}}',
    body: `# New message from the help center

{{details}}

> {{message}}

Reply to this email to answer {{name}}.`,
  },
  feedback: {
    group: 'you', label: 'User feedback', when: 'When someone sends feedback from an account’s top bar.',
    vars: { name: 'Their name', business: 'Business name', rating: 'Their rating, e.g. 4/5', kind: 'Type of feedback', details: 'Role, plan, account, page and whether to contact them', message: 'Their message' },
    subject: 'Feedback from {{business}} ({{rating}}): {{kind}}',
    body: `# Feedback from {{business}}

{{details}}

> {{message}}`,
  },
  forumPost: {
    group: 'you', label: 'New Board post', when: 'When an owner or admin posts an issue or feature request on the Board (Alpha → Help Center → Board → Board settings can turn this off).',
    vars: { name: 'Their name', business: 'Business name', kind: 'Feature request or Issue', title: 'The post’s title', message: 'What they wrote', link: 'Alpha → Help Center → Board' },
    subject: '{{kind}} from {{business}}: {{title}}',
    body: `# {{title}}

{{name}} from {{business}} posted a {{kind}} on the Board.

> {{message}}

[Open the Board]({{link}})`,
  },
  accountActivity: {
    group: 'you', label: 'Billing and support updates', when: 'Plan changes, new subscriptions, cancellations and Support Access answers.',
    vars: { title: 'What happened, e.g. “Plan changed: Acme → Pro”', message: 'The details', link: 'Where to look' },
    subject: '{{title}}',
    body: `# {{title}}

{{message}}

[Open]({{link}})`,
  },
  test: {
    group: 'you', label: 'Test email', when: 'Settings → Integrations → Send test email.',
    vars: {},
    subject: 'Test email from {{product}}',
    // about as much text as a real quote or invoice email, so a spam checker (e.g. mail-tester.com) scores it like one: a logo with two lines reads as "mostly image"
    body: `# Email is working

This is a test message from {{product}}. If you can read this, email delivery is connected and your mail server accepted the message.

Businesses use {{product}} to send their clients quotes, invoices, appointment reminders and follow-ups. Each of those emails goes out through the same mail server as this one, with the business's name as the sender and replies going straight to the business.

If this message landed in your spam or junk folder, check that your sending domain has SPF, DKIM and DMARC records, then send another test. Nothing else needs to be done if it arrived in your inbox.`,
  },
};
// example values for the preview and test sends
const SAMPLE = {
  name: 'Jordan Rivera', owner: 'Jordan Rivera', email: 'jordan@riverahvac.com', business: 'Rivera HVAC', inviter: 'Sam Lee', admin: 'Alex Morgan', days: '7',
  link: 'https://example.com/link', account_url: 'https://rivera.example.com', plan: 'Pro', how: 'paid $49/month by card', reason: 'The schedule isn’t showing next week’s jobs.',
  when: 'on October 28', days_left: '3', subject: 'Invoices', topic: 'Billing', client: 'Pat Chen', amount: '$450.00', what: 'Invoice 1042', how: 'online', reference: 'pi_3Q8x2L', referrer: 'Pat Chen', request: 'The AC upstairs is blowing warm air.', rating: '5/5', kind: 'Idea or suggestion', title: 'Plan changed: Rivera HVAC → Pro',
  details: 'Email: jordan@riverahvac.com\nPhone: (713) 555-0100\nBusiness: Rivera HVAC\nPlan: Pro', message: 'Could invoices show the job photos too? Our clients keep asking for them.',
};

const P = () => tenancy.platform();
const saved = () => P().emailTemplates || {};
const template = (key) => ({ subject: TEMPLATES[key].subject, body: TEMPLATES[key].body, ...(saved()[key] || {}) });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const allVars = (vars) => ({ product: P().settings.productName, year: String(new Date().getFullYear()), ...vars });
const fill = (s, v) => String(s).replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in v ? String(v[k] ?? '') : m));

// home page colors (public/styles.css): brand blue, navy, the hero's pale blue, muted gray
const C = { brand: '#2563eb', navy: '#0f1f3d', tint: '#eef3fb', text: '#0f172a', muted: '#64748b', line: '#dbe4f0', soft: '#f8fafc' };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
// values are escaped after the markup is read, so nothing in a value (a client's message, say) can add links or formatting
// color: the button and link color (a business's brand color in its emails to clients)
function html(body, v, color = C.brand) {
  const vals = []; const hold = (k) => { vals.push(k); return `\u0000${vals.length - 1}\u0000`; };
  const src = String(body).replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in v ? hold(k) : m));
  const link = (u) => `<a href="${esc(u)}" style="color:${color};font-weight:600;word-break:break-all">${esc(u)}</a>`; // a web address on its own as a value becomes a link
  const put = (s, attr) => s.replace(/\u0000(\d+)\u0000/g, (m, i) => { const val = String(v[vals[i]] ?? ''); return attr ? esc(val) : /^https?:\/\/\S+$/.test(val) ? link(val) : esc(val).replace(/\n/g, '<br>'); });
  const inline = (s) => put(esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${put(u, true)}" style="color:${color};font-weight:600">${t}</a>`));
  return src.trim().split(/\n\s*\n/).map((block) => {
    const b = block.trim(); if (!b.replace(/\u0000(\d+)\u0000/g, (m, i) => String(v[vals[i]] ?? '')).replace(/^>\s?/gm, '').trim()) return ''; // e.g. a quote box whose value is empty
    // a picture on its own line: ![what it shows](full web address), or [![what it shows](picture)](link). JPG, PNG or GIF: Outlook doesn't show WebP
    const pic = b.match(/^(?:\[(?=.*\]\([^)\s]+\)$))?!\[([^\]]*)\]\(([^)\s]+)\)(?:\]\(([^)\s]+)\))?$/);
    if (pic) { const im = `<img src="${put(pic[2], true)}" alt="${put(esc(pic[1]))}" width="496" style="display:block;width:100%;height:auto;border:0;border-radius:12px;font-size:15px;color:${C.muted}">`; return `<div style="margin:0 0 22px">${pic[3] ? `<a href="${put(pic[3], true)}">${im}</a>` : im}</div>`; }
    const btn = b.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (btn) return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:${color};border-radius:10px"><a href="${put(btn[2], true)}" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px">${put(esc(btn[1]))}</a></td></tr></table>`;
    if (b.startsWith('# ')) return `<h1 style="margin:0 0 16px;font-family:${FONT};font-size:26px;line-height:1.2;letter-spacing:-0.02em;color:${C.text}">${inline(b.slice(2))}</h1>`;
    if (b.split('\n').every((l) => l.startsWith('>'))) return `<div style="margin:0 0 18px;padding:14px 18px;background:${C.soft};border-left:4px solid ${color};border-radius:8px;font-size:15px;line-height:1.6;color:${C.text}">${b.split('\n').map((l) => inline(l.replace(/^>\s?/, ''))).join('<br>')}</div>`;
    return `<p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:${C.text}">${b.split('\n').map(inline).join('<br>')}</p>`;
  }).filter(Boolean).join('\n');
}
// the application logo from Settings → Logo (email clients don't show SVG or WebP, so those show just the name), else the name
function header(v) {
  const b = brandLib.brand(); const url = /\.(png|jpg|gif)$/.test(b.logo) ? `${(v.site_url || tenancy.platformUrl()).replace(/\/+$/, '')}${b.logo}` : '';
  const name = `<td style="${url ? 'padding-left:12px;' : ''}font-family:${FONT};font-size:18px;font-weight:800;color:${C.navy};letter-spacing:-0.01em">${esc(v.product)}</td>`;
  const mark = url ? `<td style="vertical-align:middle"><img src="${esc(url)}" alt="${esc(v.product)}" height="40" style="display:block;height:40px;width:auto;max-width:220px;border:0"></td>` : '';
  return `<table role="presentation" cellpadding="0" cellspacing="0"><tr>${mark}${url && b.logoHasName ? '' : name}</tr></table>`;
}
// head: the header row (the logo); foot: extra lines above "Sent by …"
// sentUrl (a business's email to its client): the product name links there, followed by "· Try it free" (lib/powered-by.js)
function layout(content, v, { head = header(v), foot = '', sentBy = 'Sent by', lang = 'en', sentUrl = '', tryFree = 'Try it free' } = {}) {
  const a = (s, line) => `<a href="${esc(sentUrl)}" style="color:${C.muted};text-decoration:${line ? 'underline' : 'none'}">${s}</a>`;
  const sent = sentUrl ? `${esc(sentBy)} ${a(esc(v.product))} &middot; ${a(esc(tryFree), true)}` : `${esc(sentBy)} ${esc(v.product)} &middot; &copy; ${esc(v.year)}`;
  return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(v.product)}</title></head>
<body style="margin:0;padding:0;background:${C.tint};font-family:${FONT};-webkit-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.tint}"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 20px">${head}</td></tr>
<tr><td style="background:#ffffff;border:1px solid ${C.line};border-radius:18px;padding:36px 32px 18px;font-family:${FONT}">${content}</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.muted};text-align:center">${foot}${sent}</td></tr>
</table></td></tr></table></body></html>`;
}
// the plain-text copy: buttons and links become "text: url", markup is dropped
const text = (body, v, signoff = v.product) => fill(String(body).replace(/^\[?!\[[^\]]*\]\([^)\s]+\)(?:\]\([^)\s]+\))?$/gm, '').replace(/^# /gm, '').replace(/^>\s?/gm, '  ').replace(/\*\*(.+?)\*\*/g, '$1')
  .replace(/^\[([^\]]+)\]\(([^)\s]+)\)$/gm, '$1: $2').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)'), v).replace(/^\s+$/gm, '').replace(/\n{3,}/g, '\n\n').trim() + (signoff ? `\n\n${signoff}` : '');

function render(key, vars = {}, override) {
  const t = override || template(key); const v = allVars(vars);
  return { subject: fill(t.subject, v).replace(/\s+/g, ' ').trim(), text: text(t.body, v), html: layout(html(t.body, v), v) };
}
// a business's email to its client (quote, invoice, reminder, receipt): the business's logo, name and brand color, "Powered by <product>" (server.js renderEmail)
// co: { name, logoUrl (absolute), color, contact: [phone, email, website] }
function renderBusiness(t, vars, co) {
  const v = allVars(vars); const color = /^#[0-9a-f]{6}$/i.test(co.color || '') ? co.color : C.brand;
  const logo = /\.(png|jpe?g|gif)$/i.test(co.logoUrl || '') ? `<td style="vertical-align:middle;padding-right:12px"><img src="${esc(co.logoUrl)}" alt="" height="44" style="display:block;height:44px;width:auto;max-width:180px;border:0"></td>` : '';
  const head = `<table role="presentation" cellpadding="0" cellspacing="0"><tr>${logo}${logo && co.logoHasName ? '' : `<td style="font-family:${FONT};font-size:19px;font-weight:800;color:${C.navy};letter-spacing:-0.01em">${esc(co.name)}</td>`}</tr></table>`;
  const contact = (co.contact || []).filter(Boolean); const foot = contact.length ? `<div style="margin-bottom:6px">${esc(co.name)} &middot; ${contact.map(esc).join(' &middot; ')}</div>` : '';
  return { subject: fill(t.subject, v).replace(/\s+/g, ' ').trim(), text: text(t.body, v, ''), html: layout(html(t.body, v, color), v, { head, foot, sentBy: co.sentBy, lang: co.lang, sentUrl: co.sentUrl, tryFree: co.tryFree }) }; // co.sentBy / co.tryFree / co.lang: the client's language (lib/i18n.js); co.sentUrl: lib/powered-by.js
}
const sample = (key) => ({ ...Object.fromEntries(Object.keys(TEMPLATES[key].vars).map((k) => [k, SAMPLE[k] ?? k])), ...TEMPLATES[key].sample });
const list = () => Object.entries(TEMPLATES).map(([key, d]) => ({ key, group: d.group, label: d.label, when: d.when, vars: { product: 'Your product name', ...d.vars },
  subject: template(key).subject, body: template(key).body, defaultSubject: d.subject, defaultBody: d.body, custom: !!saved()[key] }));
function save(key, { subject, body }) {
  if (!TEMPLATES[key]) throw Object.assign(new Error('Unknown email'), { status: 404 });
  subject = String(subject || '').trim().slice(0, 200); body = String(body || '').trim().slice(0, 10000);
  if (!subject || !body) throw Object.assign(new Error('Write a subject and a message'), { status: 400 });
  const d = TEMPLATES[key]; const all = { ...saved() };
  if (subject === d.subject && body === d.body) delete all[key]; else all[key] = { subject, body };
  P().emailTemplates = all; tenancy.savePlatform();
}
function reset(key) { const all = { ...saved() }; delete all[key]; P().emailTemplates = all; tenancy.savePlatform(); }
// "Name: value" lines for the notices to you, leaving out empty values
const details = (pairs) => pairs.filter(([, val]) => val).map(([k, val]) => `${k}: ${val}`).join('\n');

module.exports = { TEMPLATES, render, renderBusiness, sample, list, save, reset, details };
