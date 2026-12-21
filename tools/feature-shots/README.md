# Features page screenshots

The pictures in `public/img/features/*.webp` (the /features pages and the Features menu's "Just added" pins) are taken from a
local demo account filled with a sample lawn and home-services business. Everything in it is made up and runs only on this Mac.

## Retake them

1. Pick an empty data folder outside iCloud and the repo, for example `~/Library/Caches/worklio-feature-shots`.
2. Start the app on it (port 3013), open http://localhost:3013, and create the owner login from `demo-login.json`:
   ```bash
   DATA_DIR=~/Library/Caches/worklio-feature-shots PORT=3013 STRIPE_SECRET_KEY=sk_test_featureshots_demo node server.js
   ```
   (In the Claude desktop app this is the `feature-shots` entry in `.claude/launch.json`.)
3. Stop the app, fill the account, and start it again:
   ```bash
   node tools/feature-shots/seed.mjs ~/Library/Caches/worklio-feature-shots
   ```
4. With the app running, take the shots (all of them, or name a few):
   ```bash
   node tools/feature-shots/shoot.mjs
   node tools/feature-shots/shoot.mjs messages campaigns
   ```

`shoot.mjs` uses puppeteer-core from `tools/help-video` (run `npm install` there once) and your Google Chrome.
App pages are 1440 × 900, client pages narrower, and the crew app a 390 × 844 phone, all at 2× for sharp screens.
Pop-ups that aren't part of the feature (the welcome tour, How to tiles, Get set up, the install banner, promos) are hidden in the shot.

The seed dates everything around today, so retake the shots in one go after seeding. Re-run `seed.mjs` when you want fresh
dates or after changing it (stop the app first: it overwrites the account's records).

After retaking, check each picture, and update the `alt` text in `lib/feature-pages-content.js` if what it shows changed.
