// Starts and stops the local demo app (this repo's server.js) on port 3100 with its own data folder, outside iCloud.
//   PRISTINE: the seeded demo business (made by `node seed.mjs`); every recording starts from a fresh copy of it, so takes don't pile up.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const here = path.dirname(new URL(import.meta.url).pathname);
export const CACHE = path.join(os.homedir(), 'Library/Caches/worklio-help-video');
export const PRISTINE = path.join(CACHE, 'pristine');
export const PORT = Number(process.env.HV_PORT || 3100); // HV_PORT=3102 node record.mjs … runs a second take alongside another
export const RUN = path.join(CACHE, 'run-' + PORT);

const portBusy = async () => { try { await fetch(`http://localhost:${PORT}/login`); return true; } catch { return false; } };
export async function startApp(dataDir, extraEnv = {}) {
  const repo = path.resolve(here, '../..');
  // a server left over from another take would answer with its own (old) data: wait for the port to be free
  for (let i = 0; i < 20 && await portBusy(); i++) await new Promise((r) => setTimeout(r, 500));
  if (await portBusy()) throw new Error(`port ${PORT} is still in use by another demo app: stop it, or use HV_PORT`);
  const log = fs.openSync(path.join(CACHE, 'server.log'), 'w');
  const child = spawn(process.execPath, ['server.js'], { cwd: repo, env: { ...process.env, NODE_PATH: path.join(here, 'node_modules') /* the app's one npm package (the Anthropic SDK, for ai-stub.mjs) */, ...extraEnv, DATA_DIR: dataDir, PORT: String(PORT), STRIPE_SECRET_KEY: 'sk_test_helpvideo_demo' /* made up: shows card payments as set up; never reaches a real account */ }, stdio: ['ignore', log, log] });
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://localhost:${PORT}/login`); if (r.status < 500) return child; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill(); throw new Error('the demo app didn’t start: see ' + path.join(CACHE, 'server.log'));
}
export async function stopApp(child) {
  if (!child || child.exitCode !== null) return;
  await new Promise((r) => { child.once('exit', r); child.kill(); setTimeout(() => { child.kill('SIGKILL'); setTimeout(r, 500); }, 3000); });
}
// a fresh copy of the demo business to record in
export function freshRun() {
  if (!fs.existsSync(path.join(PRISTINE, 'db.json'))) throw new Error('no demo business yet: run `node seed.mjs` first');
  fs.rmSync(RUN, { recursive: true, force: true }); fs.cpSync(PRISTINE, RUN, { recursive: true });
  return RUN;
}
