// A stand-in for the Claude API while filming: the demo app has no AI key, so features that ask Claude (Snap to quote) get a fixed answer
// from here instead (the app is started with ANTHROPIC_BASE_URL pointing at this server). The app's own code still builds the result.
// A script's `ai` is the JSON answer; catalog items can be named instead of given by id: { catalog: 'Hedge Trimming', qty: 2 }
// is turned into the catalog id the app sent in its request ("id | name | …" lines), so the app prices it from the price list.
import http from 'node:http';

export async function startAiStub(answer) {
  const server = http.createServer((req, res) => {
    let body = ''; req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let sys = ''; try { const j = JSON.parse(body || '{}'); sys = (Array.isArray(j.system) ? j.system.map((b) => b.text).join('\n') : String(j.system || '')); } catch { /* not JSON */ }
      const ids = {}; for (const line of sys.split('\n')) { const m = /^(\S+) \| ([^|]+) \|/.exec(line); if (m) ids[m[2].trim().toLowerCase()] = m[1]; }
      const item = (x) => (x.catalog ? { catalogId: ids[x.catalog.toLowerCase()] || '', name: x.catalog, details: x.details || '', qty: x.qty || 1 } : { catalogId: '', name: x.name, details: x.details || '', qty: x.qty || 1 });
      const out = { ...answer, sharedItems: (answer.sharedItems || []).map(item), options: (answer.options || []).map((o) => ({ ...o, items: o.items.map(item) })) };
      setTimeout(() => { // a moment, so the "Drafting…" button can be filmed
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ id: 'msg_helpvideo', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'end_turn', stop_sequence: null,
          content: [{ type: 'text', text: JSON.stringify(out) }], usage: { input_tokens: 1, output_tokens: 1 } }));
      }, 1500);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { env: { ANTHROPIC_API_KEY: 'sk-ant-helpvideo-stub', ANTHROPIC_BASE_URL: url }, close: () => server.close() };
}
