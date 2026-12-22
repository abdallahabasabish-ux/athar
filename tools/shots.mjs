// Headless Chrome driver over the DevTools protocol (no external deps).
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/athar';
const PORT = 9333;
const OUT = 'screenshots';
mkdirSync(OUT, { recursive: true });

const profile = '/tmp/chrome-tasbeeh-profile';
rmSync(profile, { recursive: true, force: true });

const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--hide-scrollbars',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--force-device-scale-factor=1',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('chrome devtools not reachable');
}

const wsUrl = await getWsUrl();
const ws = new WebSocket(wsUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let nextId = 1;
const pending = new Map();
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
});

function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ' ' + JSON.stringify(result.exceptionDetails.exception?.description || ''));
  return result.result.value;
}

async function waitFor(expression, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await evaluate(expression)) return true;
    } catch {}
    await sleep(150);
  }
  return false;
}

async function viewport(width, height, mobile) {
  await send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 2, mobile,
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
}

async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(data, 'base64'));
  return `${OUT}/${name}.png`;
}

async function navigate(hash = '') {
  await send('Page.navigate', { url: `${BASE}/${hash}` });
  await sleep(600);
  await waitFor(`!!document.querySelector('.app')`);
  await waitFor(`(() => { const s = document.querySelector('.splash'); return !s || s.classList.contains('hide'); })()`, 20000);
  await sleep(1600); // three.js warm-up
}

const report = { shots: [], checks: {} };

await send('Page.enable');
await send('Runtime.enable');

// ---------- mobile ----------
await viewport(390, 844, true);
await navigate('');
await evaluate(`(() => { const b=[...document.querySelectorAll('.install-banner .btn')].find(x=>x.textContent.includes('لاحقًا')); b?.click(); return true; })()`);
await sleep(400);
report.shots.push(await shot('mobile-home'));

const before = await evaluate(`document.querySelector('.counter')?.textContent?.trim()`);
await evaluate(`(() => { const el = document.querySelector('.tap-target'); for (let i=0;i<12;i++) el.click(); return true; })()`);
await sleep(500);
const after12 = await evaluate(`document.querySelector('.counter')?.textContent?.trim()`);
report.checks.taps12 = { before, after12 };

await evaluate(`(() => { const el = document.querySelector('.tap-target'); for (let i=0;i<21;i++) el.click(); return true; })()`);
await sleep(700);
report.checks.completionVisible = await evaluate(`!!document.querySelector('.completion')`);
report.shots.push(await shot('mobile-completion'));

await evaluate(`(() => { const btns=[...document.querySelectorAll('.completion .btn')]; const cont=btns.find(b=>b.textContent.includes('متابعة')); cont?.click(); return true; })()`);
await sleep(500);

// keyboard: Space on the focused tap target
await evaluate(`document.querySelector('.tap-target').focus()`);
const beforeKey = await evaluate(`document.querySelector('.counter')?.textContent?.trim()`);
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32, text: ' ' });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32 });
await sleep(400);
const afterKey = await evaluate(`document.querySelector('.counter')?.textContent?.trim()`);
report.checks.keyboard = { beforeKey, afterKey };

// undo
await evaluate(`(() => { const b=[...document.querySelectorAll('.icon-btn')].find(x=>x.textContent.includes('تراجع')); b?.click(); return true; })()`);
await sleep(400);
report.checks.undo = await evaluate(`document.querySelector('.counter')?.textContent?.trim()`);

await navigate('#/dhikr');
report.shots.push(await shot('mobile-dhikr'));

await navigate('#/stats');
await sleep(500);
report.shots.push(await shot('mobile-stats'));

await navigate('#/settings');
report.shots.push(await shot('mobile-settings'));

await navigate('#/history');
report.shots.push(await shot('mobile-history'));

// persistence across reload
await navigate('');
report.checks.persistedCount = await evaluate(`document.querySelector('.counter')?.textContent?.trim()`);

// offline after first load
await send('Network.enable');
await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
await send('Page.reload', { ignoreCache: false });
await sleep(2500);
report.checks.offlineLoaded = await evaluate(`!!document.querySelector('.app') && !!document.querySelector('.tap-target')`);
report.checks.offlineCount = await evaluate(`document.querySelector('.counter')?.textContent?.trim()`);
report.shots.push(await shot('mobile-offline'));
await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

// ---------- desktop ----------
await viewport(1440, 900, false);
await navigate('');
report.shots.push(await shot('desktop-home'));
await navigate('#/stats');
await sleep(600);
report.shots.push(await shot('desktop-stats'));
await navigate('#/settings');
report.shots.push(await shot('desktop-settings'));
await navigate('#/dhikr');
report.shots.push(await shot('desktop-dhikr'));

// light theme check
await navigate('#/settings');
await evaluate(`(() => { const segs=[...document.querySelectorAll('.seg')]; segs.find(s=>s.textContent.trim()==='فاتح')?.click(); return true; })()`);
await sleep(600);
await navigate('');
report.shots.push(await shot('desktop-home-light'));
report.checks.lightTheme = await evaluate(`document.documentElement.dataset.theme`);

const errors = await evaluate(`window.__errs ? window.__errs.length : 0`);
report.checks.pageErrors = errors;

writeFileSync('screenshots/report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
chrome.kill('SIGKILL');
process.exit(0);
