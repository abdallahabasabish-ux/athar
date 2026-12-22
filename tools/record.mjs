// Records five taps as an mp4 (headless Chrome frames -> ffmpeg).
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/athar';
const PORT = 9334;
const FRAMES = '/tmp/tasbeeh-frames';
const OUT = 'screenshots/tasbeeh-taps.mp4';
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });
mkdirSync('screenshots', { recursive: true });

const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/chrome-tasbeeh-rec', 'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wsUrl() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('no devtools');
}

const ws = new WebSocket(await wsUrl());
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});
let id = 1;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id);
    pending.delete(m.id);
    m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
  }
});
const send = (method, params = {}) => {
  const n = id++;
  ws.send(JSON.stringify({ id: n, method, params }));
  return new Promise((resolve, reject) => pending.set(n, { resolve, reject }));
};
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 300, height: 560, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: BASE });
await sleep(800);
await evaluate(`(async () => { localStorage.clear(); indexedDB.deleteDatabase('tasbeeh-noor'); return true; })()`);
await send('Page.reload', { ignoreCache: false });
await sleep(1500);
for (let i = 0; i < 80; i += 1) {
  const ready = await evaluate(`(() => { const s=document.querySelector('.splash'); return !!document.querySelector('.tap-target') && (!s || s.classList.contains('hide')); })()`);
  if (ready) break;
  await sleep(150);
}
await sleep(1200);
await evaluate(`(() => { const b=[...document.querySelectorAll('.install-banner .btn')].find(x=>x.textContent.includes('لاحقًا')); b?.click(); return true; })()`);
await sleep(400);

const rect = await evaluate(`(() => { const r=document.querySelector('.stage').getBoundingClientRect(); return {x:r.x-30,y:r.y-20,width:r.width+60,height:r.height+120}; })()`);
const clip = { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height), scale: 1 };

// Real-time capture via CDP screencast (captureScreenshot is ~1 fps here).
let frame = 0;
const stamps = [];
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.method === 'Page.screencastFrame') {
    const { data, sessionId, metadata } = msg.params;
    writeFileSync(`${FRAMES}/f${String(frame).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64'));
    stamps.push(metadata.timestamp);
    frame += 1;
    send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  }
});

await send('Page.startScreencast', { format: 'jpeg', quality: 78, maxWidth: 300, maxHeight: 560, everyNthFrame: 1 });

const clickAt = [600, 1300, 2000, 2700, 3400];
const start = Date.now();
for (const at of clickAt) {
  const wait = at - (Date.now() - start);
  if (wait > 0) await sleep(wait);
  await evaluate(`document.querySelector('.tap-target').click()`);
}
await sleep(1200);
await send('Page.stopScreencast');

const duration = stamps.length > 1 ? stamps[stamps.length - 1] - stamps[0] : 5;
const fps = Math.min(30, Math.max(4, frame / Math.max(duration, 0.5)));
const count = await evaluate(`document.querySelector('.counter').textContent.trim()`);
console.log(JSON.stringify({ frames: frame, seconds: +duration.toFixed(2), fps: +fps.toFixed(1), count }));

const probe = spawnSync('ffprobe', ['-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0', `${FRAMES}/f0000.jpg`]);
const [capturedW, capturedH] = String(probe.stdout).trim().split(',').map(Number);
const sx = capturedW / 300;
const sy = capturedH / 560;
const cropW = Math.min(capturedW, Math.round((rect.width + 60) * sx));
const cropH = Math.min(capturedH, Math.round((rect.height + 120) * sy));
const cropX = Math.max(0, Math.min(capturedW - cropW, Math.round(rect.x * sx)));
const cropY = Math.max(0, Math.min(capturedH - cropH, Math.round(rect.y * sy)));

const ff = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-framerate', String(Math.round(fps)), '-i', `${FRAMES}/f%04d.jpg`,
  '-vf', `crop=trunc(${cropW}/2)*2:trunc(${cropH}/2)*2:${cropX}:${cropY},scale=iw*2:ih*2:flags=lanczos`,
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', OUT,
]);
if (ff.status !== 0) console.error(ff.stderr.toString());
console.log('video:', OUT);

ws.close();
chrome.kill('SIGKILL');
process.exit(0);
