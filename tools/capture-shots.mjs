// Capture WHITEOUT screenshots deterministically: each shot rendered 3x, sha must match.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require('/home/hatch/workspace/cdp-tools/node_modules/puppeteer-core');
const repo = resolve(new URL('..', import.meta.url).pathname);
const port = 8917;
const shots = JSON.parse(readFileSync(join(repo, 'shots.json'), 'utf8'));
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
  for (const shot of shots) {
    const shas = [];
    for (let rep = 0; rep < 3; rep++) {
      const page = await browser.newPage();
      page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`${shot.name}: ${msg.text()}`); });
      page.on('pageerror', (err) => errors.push(`${shot.name}: ${err.message}`));
      await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
      await page.goto(`http://127.0.0.1:${port}/${shot.query}`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction('window.__whiteoutReady === true', { timeout: 30000 });
      const path = join(repo, 'screenshots', shot.name);
      await page.screenshot({ type: 'jpeg', quality: 80, path });
      const bytes = readFileSync(path);
      shas.push(createHash('sha256').update(bytes).digest('hex'));
      if (rep === 2) console.log(`${shot.name} ${bytes.length}B sha256=${shas[2]}`);
      await page.close();
    }
    if (!(shas[0] === shas[1] && shas[1] === shas[2])) throw new Error(`${shot.name} not deterministic: ${shas.join(', ')}`);
  }
} finally {
  await browser.close(); server.kill();
}
if (errors.length) throw new Error(`console errors:\n${errors.join('\n')}`);
console.log('capture: 4 shots x3 deterministic, 0 console errors');
