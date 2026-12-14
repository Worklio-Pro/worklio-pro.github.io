// Help Center → Turn finished jobs into social posts
// The demo job's photos are Worklio Pro's own lawn and tree photos from public/img/industries.
const job = async (h) => (await h.api('GET', '/api/jobs')).find((j) => j.title === 'Hedge trimming' && j.status === 'completed');
const addPhotos = async (h) => {
  const id = (await job(h)).id;
  await h.eval(async (jobId) => {
    const data = async (u) => { const b = await (await fetch(u)).blob(); return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); };
    for (const [u, type] of [['/img/industries/tree-care.jpg', 'before'], ['/img/industries/lawn-care.jpg', 'after']]) await fetch('/api/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl: await data(u), jobId, type }) });
  }, id);
  await h.wait(1500);
};
export default {
  title: 'Turn finished jobs into social posts',
  summary: 'Your team’s job photos become ready-to-post social posts, with the caption written for you.',
  side: [{ label: 'Before + after', value: '2 photos' }, { label: 'Caption', value: '✓' }, { label: 'Ready to post', value: '1', on: true, tag: 'New' }],
  intro: 'Here’s how the photos your team already takes become posts for your social media.',
  start: '/business-overview',
  scenes: [
    { say: 'When a job is marked complete and has photos, a post is made for you right away. Your team adds photos to the job as before, after and progress.',
      before: async (h) => { await addPhotos(h); await h.go('/jobs/edit?id=' + (await job(h)).id); }, point: 'main h1' },
    { say: 'Open Marketing, then Social posting. The post waits under Ready to post. Nothing goes out until you approve it.', before: async (h) => { await h.go('/social-posts'); }, point: { sel: 'main h2, main h3', text: 'Ready to post' } },
    { say: 'Tick the photos to use. The first one ticked is the cover. Untick anything that shows a face or a house number.', point: 'main [name=pic]' },
    { say: 'The caption says what was done, and names only the town, never the client or the street. Change anything you like.', point: 'main textarea' },
    { say: 'Tick where to post, and click Post now. Connect your Facebook, Instagram, Google and other accounts first, with Connect at the top.', point: { sel: 'main button', text: 'Post now' } },
    { say: 'Each post links to your booking page, and the numbers at the top show the visits and booking requests your posts bring in.', point: { sel: 'main h2, main h3', text: 'Every job markets itself' } },
  ],
};
