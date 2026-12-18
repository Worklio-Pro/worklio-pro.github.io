# Help videos

Narrated how-to videos for the Help Center and YouTube, made free on this Mac:
the app is filmed in headless Chrome, a free Kokoro voice reads the lines, and ffmpeg joins them into an MP4.

Output goes to `public/video/help/<id>.mp4`, with a poster (`.jpg`) and captions (`.vtt`).

## One-time setup

```bash
cd tools/help-video
npm install          # puppeteer-core (uses your Google Chrome), kokoro-js, ffmpeg-static
node seed.mjs        # makes the demo business "Evergreen Lawn Co." (login in seed.mjs)
```

The demo app's data lives in `~/Library/Caches/worklio-help-video/` (not iCloud, not the repo):
`pristine/` is the seeded business, and every recording starts from a fresh copy of it.
Run `node seed.mjs` again after app changes that need new sample data.

## Make a video

```bash
node record.mjs create-quote          # scripts/create-quote.mjs → public/video/help/create-quote.mp4
node record.mjs create-quote --keep   # also keeps the shots and voice lines in out/create-quote/
```

The recorder starts the demo app on port 3100 by itself and stops it when done.
A video takes about 6 minutes, mostly encoding.

## Write a script

Each `scripts/<id>.mjs` is a title, an intro line, a start page and a list of scenes.
A scene is one screen held while its line is read. See the comment at the top of `record.mjs` for the fields.
Keep each line to one or two short sentences, and name buttons exactly as the app shows them.

Script-wide options:

- `phone: true` films the app as an iPhone and shows each shot in a phone frame (see `using-on-phone.mjs`).
- `ai: { … }` gives features that ask Claude (Snap to quote) a fixed answer from `ai-stub.mjs`, since the demo has no AI key.
  The app's own code still builds the quote from it, with prices from the demo's price list (see `snap-to-quote.mjs`).
- `h.upload(selector, ...files)` chooses files in a file box (photos, a CSV), with paths relative to this folder.

Don't click a real Send Email or Send Text in a script: the demo app reads the repo's `.env`, so it could really send.
The Notifications Log has a few sample entries from `seed.mjs` instead.

Use `node record.mjs <id> --dry` to run through the screens without voice or video (shots in `out/<id>/`).
Use `HV_PORT=3102 ./queue.sh a b c` to record a second batch alongside another one.

If a scene fails, the recorder stops and saves what the screen looked like as `out/<id>/fail<n>.png`.

## After making videos

- Embed in the help article (`lib/help-content.js`) as a `<figure class="video">`, like the Good / Better / Best one.
- Add a `REFRESHED` entry in `lib/help-store.js`, or live never sees the article change.
- iPhones: don't put a `<track>` in the video markup; see the existing article for how captions are added after load.
