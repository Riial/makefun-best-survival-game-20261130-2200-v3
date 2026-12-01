// Browser play-test: real keyboard input through title -> move -> gather -> craft -> lose.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require('/home/hatch/workspace/cdp-tools/node_modules/puppeteer-core');
const repo = resolve(new URL('..', import.meta.url).pathname);
const port = 8918;
const chrome = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const server = spawn('node', ['serve.ts', '--port', String(port)], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('server did not start')), 15000);
  server.stdout.on('data', () => { clearTimeout(t); res(); });
  server.stderr.on('data', (d) => process.stderr.write(d));
});
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'] });
const errors = [];
try {
  const page = await browser.newPage();
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction('window.__whiteout && window.__whiteout.state.mode === "title"', { timeout: 30000 });
  await page.keyboard.press('Enter');
  await page.waitForFunction('window.__whiteout.state.mode === "play"', { timeout: 5000 });
  const x0 = await page.evaluate('window.__whiteout.state.player.x');
  await page.keyboard.down('KeyD'); await new Promise((r) => setTimeout(r, 650)); await page.keyboard.up('KeyD');
  const x1 = await page.evaluate('window.__whiteout.state.player.x');
  if (!(x1 > x0 + 40)) throw new Error(`movement failed ${x0} -> ${x1}`);
  await page.evaluate(() => { const s = window.__whiteout.state; const n = s.nodes[0]; s.player.x = n.x; s.player.y = n.y; });
  await page.keyboard.press('KeyE'); await new Promise((r) => setTimeout(r, 1100));
  const gathered = await page.evaluate('window.__whiteout.state.stats.gathered');
  if (!(gathered > 0)) throw new Error('gather failed');
  await page.keyboard.press('KeyQ');
  const craftOpen = await page.evaluate('window.__whiteout.state.craftOpen');
  if (!craftOpen) throw new Error('craft panel failed');
  await page.keyboard.press('KeyQ');
  await page.evaluate(() => { const s = window.__whiteout.state; s.player.hunger = 0; s.player.health = 1; });
  await page.waitForFunction('window.__whiteout.state.mode === "lose"', { timeout: 5000 });
  const cause = await page.evaluate('window.__whiteout.state.cause');
  console.log(`browser play-test: move ${Math.round(x0)}->${Math.round(x1)}, gathered ${gathered}, craft open, lose="${cause}"`);
} finally {
  await browser.close(); server.kill();
}
if (errors.length) throw new Error(`console errors:\n${errors.join('\n')}`);
console.log('browser play-test: PASS, 0 console errors');
