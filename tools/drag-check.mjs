import { chromium } from 'playwright';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/athar';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await context.addInitScript(() => { try { localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true })); } catch {} });
const page = await context.newPage();
await page.goto(`${BASE}/`, { waitUntil: 'load' });
await page.waitForSelector('.single-bead');
await page.waitForTimeout(2200);
const read = () => page.textContent('.counter').then((t) => t.trim());
const box = await page.locator('.single-bead').boundingBox();
const cx = box.x + box.width / 2;
const cy = box.y + box.height / 2;

const before = await read();
// one horizontal drag across the bead
await page.mouse.move(cx - 70, cy);
await page.mouse.down();
for (let i = 1; i <= 10; i += 1) { await page.mouse.move(cx - 70 + i * 14, cy); await page.waitForTimeout(16); }
await page.mouse.up();
await page.waitForTimeout(300);
const afterDrag = await read();

// a vertical drag must not count (it belongs to page scroll)
await page.mouse.move(cx, cy - 40);
await page.mouse.down();
for (let i = 1; i <= 8; i += 1) { await page.mouse.move(cx, cy - 40 + i * 18); await page.waitForTimeout(16); }
await page.mouse.up();
await page.waitForTimeout(300);
const afterVertical = await read();

// tap
await page.mouse.click(cx, cy);
await page.waitForTimeout(300);
const afterTap = await read();

console.log(JSON.stringify({ before, afterDrag, afterVertical, afterTap, scrollWidth: await page.evaluate(() => document.documentElement.scrollWidth), clientWidth: await page.evaluate(() => document.documentElement.clientWidth) }, null, 1));
await browser.close();
