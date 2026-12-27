// The free design tool: its page (/tools/design-center) and the drawing window (/tools/design-center/draw), which is the app's own editor
// (public/design-center.js) opened without an account by public/design-free.js. One plan, kept in the visitor's browser; it moves into their
// account when they start a trial from it (public/trial.js sends it with the sign-up, lib/platform.js hands it to lib/design-center.js bring()).
// Also here: showcase(), the big section on the home page, and band(), the Design Center section on the features, pricing, comparison and industry pages, in each trade's words where it fits.
const tenancy = require('./tenancy');
const industries = require('./industries');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const product = () => esc(tenancy.platform().settings.productName || 'Worklio Pro');
const PATH = '/tools/design-center'; const DRAW = PATH + '/draw'; const FULL = '/features/design-center';
const shot = (alt, lazy = true) => `<div class="f-browser"><div class="f-bar" aria-hidden="true"><i></i><i></i><i></i></div><img src="/img/features/design.webp?v=2" alt="${esc(alt)}" width="1440" height="900"${lazy ? ' loading="lazy"' : ''}></div>`;
const ALT = 'A dental office floor plan in the Design Center: cameras and access points with their coverage shaded, every cable measured back to the rack, and the design’s value on the left';

const FAQ = [
  ['Is it really free?', 'Yes. There’s no sign-up and no watermark across your plan, just a small line at the bottom of the picture that says where it was made.'],
  ['Where is my plan saved?', 'In your browser, on this device. Your blueprint isn’t uploaded to us. If you start a trial, you can choose to bring the plan into your account. Clearing your browser’s data deletes it, so download the picture when you’re done.'],
  ['Does it work with any brand of camera or access point?', 'Yes. Place a camera or access point, then set its range and field of view to match the model’s spec sheet.'],
  ['How accurate is the coverage?', 'Treat it as an estimate. Walls you draw block a camera’s view and shorten Wi-Fi range by material, but real signal depends on the equipment and the building. Test on site before you promise anything.'],
  ['Is it only for cameras and Wi-Fi?', 'No. There are outlets, panels, AC units, vents, water heaters, sprinklers, speakers and trees, plus pipe, duct, fence, lawn, flooring and roof measurements.'],
  ['Can I use it on a phone?', 'Yes, though a computer or tablet is easier for a big plan.'],
];

function page() {
  const rows = [['Blueprint, PDF or photo as the background', 1, 1], ['Blank grid to draw your own space', 1, 1], ['All the equipment, with coverage and walls', 1, 1], ['Cable, pipe, fence and area measurements', 1, 1], ['Rooms, automatic cabling and rack layouts', 1, 1], ['Download a picture', 1, 1],
    ['The property from above, or a street map', 0, 1], ['Every floor and every job saved in your account', 0, 1], ['Your own price list, names, colors and icons', 0, 1], ['Print or PDF with your business name', 0, 1], ['A quote made from the plan, at your prices', 0, 1], ['A link your client can open and comment on', 0, 1], ['The plan on the job, with notes for the crew', 0, 1]];
  return industries.shell({ head: require('./seo').designToolHead(FAQ), body: `
    <section class="h-hero"><div class="h-wrap i-hero-solo">
      <nav class="i-crumbs" aria-label="Breadcrumb" style="justify-content:center"><a href="/tools">Free tools</a><span aria-hidden="true">/</span><span aria-current="page">Design tool</span></nav>
      <span class="h-eyebrow">free, no sign-up</span>
      <h1>Draw the job on the blueprint</h1>
      <p class="lead">Drop in a floor plan, drag on the cameras, access points, outlets or sprinklers, and see what they cover. Then send the client a picture of it.</p>
      <div class="h-ctas" style="justify-content:center"><a class="btn" href="${DRAW}">Start drawing</a></div>
    </div></section>

    <section class="h-sec" style="padding-top:28px"><div class="h-wrap"><a href="${DRAW}" aria-label="Start drawing" style="display:block;max-width:980px;margin:0 auto">${shot(ALT, false)}</a></div></section>

    <section class="h-sec" style="padding-top:0"><div class="h-wrap calc-read">
      <h2>How it works</h2>
      <ol>
        <li><b>Bring the plan.</b> A PDF, a picture, or a photo of the paper one. No plan? Start on a blank grid and draw the walls.</li>
        <li><b>Set the scale.</b> Click both ends of something you know the length of, like a doorway. Now every distance is real.</li>
        <li><b>Place the equipment.</b> Turn each camera, stretch its range, and draw the walls to find the blind spots.</li>
        <li><b>Measure the runs.</b> Trace the cable or pipe and it adds up the feet.</li>
        <li><b>Download the picture.</b> Send it with your bid, or bring it to the walkthrough.</li>
      </ol>
    </div></section>

    <section class="h-sec" style="padding-top:0"><div class="h-wrap">
      <div class="h-sec-head"><span class="h-kicker">when it turns into a job</span><h2>The drawing is free. The full version does the paperwork.</h2><p>In ${product()}, the same plan becomes a link your client can open and a quote they can sign. It’s on Advanced and Unlimited, and free to try for 30 days.</p></div>
      <div class="cmp-wrap"><table class="cmp-table"><thead><tr><th scope="col">What you get</th><th scope="col">In ${product()}</th><th scope="col">Free tool</th></tr></thead>
      <tbody>${rows.map(([t, f, p]) => `<tr><th scope="row" style="font-weight:600;text-transform:none;letter-spacing:0;font-size:16px;color:var(--text)">${esc(t)}</th><td>${p ? 'Yes' : 'No'}</td><td>${f ? 'Yes' : '<span style="margin:0;font-size:inherit">No</span>'}</td></tr>`).join('')}</tbody></table></div>
      <p class="f-all"><a class="btn" href="/pricing" data-trial>Try the full version free</a><a class="btn alt" href="${FULL}">See the full version</a></p>
    </div></section>

    <section class="h-sec" id="faq"><div class="h-wrap">
      <div class="h-sec-head"><span class="h-kicker">Questions</span><h2>About the free design tool</h2></div>
      <div class="h-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
    </div></section><div style="height:64px"></div>` });
}

// the drawing window: the app's styles and editor, full window, with the trial pop-up
function drawPage() {
  const site = tenancy.platformUrl().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return `<!doctype html>
<html lang="en" data-product="${product()}" data-site="${esc(site + PATH)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  ${require('./seo').designDrawHead()}
  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="/favicon.ico">
  <link rel="stylesheet" href="/styles.css?v=335">
  <link rel="stylesheet" href="/design-center.css?v=14">
  <link rel="stylesheet" href="/theme.css">
  <link rel="stylesheet" href="/trial.css?v=1">
</head>
<body class="dc-free">
  <main id="main"><noscript><p style="padding:24px">The design tool needs JavaScript. Turn it on and reload the page.</p></noscript></main>
  <div id="toast" aria-live="polite"></div>
  <script src="/design-free.js?v=1"></script>
  <script src="/design-equipment.js?v=6"></script>
  <script src="/design-center.js?v=21"></script>
  <script src="/oauth-buttons.js?v=1"></script>
  <script src="/trial.js?v=10"></script>
</body>
</html>`;
}

// ---------- the Design Center section on other pages ----------
// slug: [headline, text]. Only trades that plan a layout; keep each to what the feature really does
const TRADES = {
  'security-cameras': ['Show them every blind spot, before you drill', 'Put the cameras on the client’s floor plan and draw the walls. They see what each one covers, you see the gaps, and the cable run is already measured.'],
  networking: ['Plan the Wi-Fi before you pull the cable', 'Place access points on the floor plan, draw the walls and see roughly where the signal thins out. Trace the runs back to the rack and you have your footage.'],
  'low-voltage': ['Every drop on the plan, every foot counted', 'Mark the jacks, racks, readers and cameras on the blueprint and trace the runs. The footage and the counts go straight into the quote.'],
  'audio-video': ['Lay out the room with the client watching', 'Place the TVs, speakers and projector to scale on the floor plan, see how far the sound reaches, and quote it from the same drawing.'],
  electrical: ['Mark up the plan, then quote from it', 'Drop outlets, switches, fixtures and the panel onto the blueprint, trace the wire runs, and the quote starts with your counts and feet filled in.'],
  'ev-generators': ['Show where the charger goes, and the run to it', 'Put the panel, charger or generator on the plan or an aerial photo, trace the conduit and quote the footage you measured.'],
  'fire-safety': ['Every alarm on the floor plan', 'Place smoke and CO alarms on each floor, label them, add notes for the crew and turn the count into a quote.'],
  hvac: ['Put the system on the floor plan', 'Place the condenser, air handler, mini-splits, vents and returns to scale, trace the duct runs, and make the quote from the plan.'],
  plumbing: ['Sketch the run before you open the wall', 'Place fixtures, shut-offs and the water heater on the plan, trace the pipe and quote the feet you measured.'],
  irrigation: ['See every head’s spray before you trench', 'Draw the yard on an aerial photo, place the heads and valves, watch for dry corners, and measure the line. Then quote it from the same plan.'],
  'lawn-care': ['Measure the yard from above', 'Find the property on an aerial photo and outline the lawn and beds. You get the square feet without walking it with a wheel.'],
  'pool-service': ['The equipment pad, on paper', 'Put the pump, lines and lights on an aerial photo of the yard, with notes your techs can open on site.'],
  'decks-fencing': ['Measure the fence from your desk', 'Find the property on an aerial photo, trace the fence line and quote the footage. Bring the picture to the walkthrough.'],
  'paving-sealcoating': ['Square feet, before you drive out', 'Outline the lot or driveway on an aerial photo and quote the area you measured.'],
  'concrete-masonry': ['Outline the slab, quote the square feet', 'Draw the driveway or patio on an aerial photo and the area is worked out for you.'],
  flooring: ['Room by room, measured on the plan', 'Upload the floor plan, outline each room and quote the square feet at your own price.'],
  remodeling: ['Walk them through it on the plan', 'Mark the outlets, lights, fixtures and flooring on the blueprint, room by room, and make the quote from it.'],
  'holiday-lighting': ['Show the client the layout first', 'Trace the light lines on a photo of the property, count the feet and send the picture with your quote.'],
};
// i: an industry (nothing for a trade it doesn't fit), or none for the general one. The site's own picture row (.h-row, home.css)
function band(i, { flip = false, top = false } = {}) {
  const t = i ? TRADES[i.slug] : ['Drop the equipment on the blueprint. Quote it from there.', 'Put cameras, access points, AC units or sprinklers on a floor plan or an aerial photo of the property. The client sees what each one covers, and the quantities go straight into the quote.'];
  if (!t) return '';
  return `
    <section class="h-sec dc-band"${top ? '' : ' style="padding-top:0"'}><div class="h-wrap"><div class="h-row${flip ? ' flip' : ''}" style="margin-bottom:0">
      <figure class="h-art f-shot t1" style="margin:0">${shot(ALT)}</figure>
      <div class="h-copy"><span class="h-kicker">Design Center</span><h3>${esc(t[0])}</h3><p>${esc(t[1])}</p>
        <ul><li><i>✓</i><span><b>Blueprint, PDF, aerial photo or blank grid</b></span></li><li><i>✓</i><span><b>Coverage, cable runs and square feet</b></span></li><li><i>✓</i><span><b>A link the client can open on their phone</b></span></li><li><i>✓</i><span><b>Plan to quote in one click</b></span></li></ul>
        <div class="h-ctas" style="margin-top:20px"><a class="btn" href="${FULL}">See the Design Center</a><a class="btn alt" href="${DRAW}">Try the free tool</a></div>
        <p style="font-size:14px;margin:12px 0 0">On Advanced and Unlimited, in beta. The free tool needs no sign-up.</p></div>
    </div></div></section>`;
}

// the home page's section: the workspace on a blueprint, with a tab for the plan, the pricing and the rack, and the client's phone in front.
// Without JavaScript the plan shows and the tabs stay hidden. Styles: public/home.css, "Design Center showcase"
const VIEWS = [
  ['plan', 'Draw it', 'design.webp?v=2', ALT, 'Drop in the floor plan and place the gear. Walls block the cameras and weaken the Wi-Fi, so the gaps show up here and not after the install.'],
  ['price', 'Price it', 'design-price.webp', 'The Equipment and pricing page: every item on the plan by room, with its quantity, price and total', 'Everything on the plan is counted by room, at the prices from your own list. One click turns it into a quote.'],
  ['rack', 'Wire it', 'design-rack.webp', 'The Rack layout page: a patch panel, switch, gateway, recorder and battery backup in a 12-unit rack', 'Connect the gear to the rack and each cable is measured, with a port of its own. Your crew gets the cable list and the rack layout.'],
];
function showcase() {
  return `<section class="dcs" id="design-center" aria-labelledby="dcs-h"><div class="h-wrap">
      <div class="dcs-top">
        <div><span class="h-kicker">new: the Design Center</span><h2 id="dcs-h">Draw the job on the blueprint. The <span class="scribble">quote</span> fills itself in.</h2></div>
        <div><p>Cameras, Wi-Fi, outlets, AC units, sprinklers, fence. Put it on the client’s floor plan or an aerial photo of the property, show them what they’re paying for, and quote it from the same drawing.</p>
          <div class="h-ctas"><a class="btn" href="${DRAW}">Try it free, no sign-up</a><a class="dcs-more" href="${FULL}">See everything it does</a></div></div>
      </div>
      <div class="dcs-tabs" role="tablist" aria-label="The Design Center" hidden>${VIEWS.map(([k, name], n) => `<button type="button" role="tab" id="dcs-t-${k}" aria-controls="dcs-${k}" aria-selected="${!n}"${n ? ' tabindex="-1"' : ''}>${name}</button>`).join('')}</div>
      <div class="dcs-stage">
        ${VIEWS.map(([k, , img, alt, text], n) => `<figure class="dcs-view" id="dcs-${k}" role="tabpanel" aria-labelledby="dcs-t-${k}"${n ? ' hidden' : ''}><img src="/img/features/${img}" alt="${esc(alt)}" width="1440" height="900" loading="lazy"><figcaption>${esc(text)}</figcaption></figure>`).join('\n        ')}
        <div class="dcs-client"><div class="f-phone"><img src="/img/features/design-client.webp" alt="The same plan on the client’s phone, with a button to add a comment" width="390" height="844" loading="lazy"></div><p class="h-note">what your client opens</p></div>
      </div>
      <p class="dcs-fine">The full Design Center is on Advanced and Unlimited, in beta. Coverage is an estimate.</p>
    </div>
    <script>(function () {
      var s = document.getElementById('design-center'), bar = s.querySelector('.dcs-tabs'), T = [].slice.call(bar.children); bar.hidden = false;
      function show(t, focus) { T.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; }); if (focus) t.focus(); }
      T.forEach(function (t, n) { t.addEventListener('click', function () { show(t); });
        t.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show(T[(n + d + T.length) % T.length], true); } }); });
    })();</script></section>`;
}

module.exports = { PATH, DRAW, TRADES, page, drawPage, band, showcase };
