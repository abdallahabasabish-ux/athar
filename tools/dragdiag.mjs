import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await c.addInitScript(() => { try { localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true })); } catch {} });
const p = await c.newPage();
await p.goto('http://127.0.0.1:4173/athar/', { waitUntil: 'load' });
await p.waitForSelector('.single-bead');
await p.waitForTimeout(2000);
await p.evaluate(() => {
  window.__log = [];
  for (const type of ['pointerdown','pointermove','pointerup','mousedown','mousemove','mouseup']) {
    window.addEventListener(type, (e) => window.__log.push(`${type}@${Math.round(e.clientX)}`), true);
  }
});
const box = await p.locator('.single-bead').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
await p.mouse.move(cx - 60, cy);
await p.mouse.down();
for (let i = 1; i <= 8; i++) { await p.mouse.move(cx - 60 + i * 16, cy); await p.waitForTimeout(20); }
await p.mouse.up();
await p.waitForTimeout(200);
console.log(JSON.stringify(await p.evaluate(() => ({ log: window.__log.slice(0, 40), count: document.querySelector('.counter').textContent.trim() })), null, 1));
await b.close();
