import { chromium } from 'playwright';
import { renameSync, mkdirSync } from 'node:fs';

mkdirSync('screenshots/video', { recursive: true });
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  recordVideo: { dir: 'screenshots/video', size: { width: 390, height: 844 } },
});
await context.addInitScript(() => {
  localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true, sound: false, autoQuality: false }));
  localStorage.setItem('tasbeeh.session.v1', JSON.stringify({ active: 'subhanallah', counts: { subhanallah: 4 }, targets: { subhanallah: 33 } }));
});
const page = await context.newPage();
await page.goto('http://localhost:4173/athar/?debug', { waitUntil: 'networkidle' });
await page.waitForSelector('.bead-stage canvas', { timeout: 25000 });
await page.waitForTimeout(3000);

const box = await page.locator('.bead-stage canvas').boundingBox();
const cx = box.x + box.width / 2;
const cy = box.y + box.height * 0.62;

await page.waitForTimeout(700);
// drag right through two beads
await page.mouse.move(cx, cy);
await page.mouse.down();
for (let i = 1; i <= 34; i += 1) {
  await page.mouse.move(cx + (i / 34) * 125, cy);
  await page.waitForTimeout(28);
}
await page.waitForTimeout(600);
await page.mouse.up();
await page.waitForTimeout(1500);

// drag left through two beads
await page.mouse.move(cx, cy);
await page.mouse.down();
for (let i = 1; i <= 34; i += 1) {
  await page.mouse.move(cx - (i / 34) * 125, cy);
  await page.waitForTimeout(28);
}
await page.waitForTimeout(500);
await page.mouse.up();
await page.waitForTimeout(1500);

// tap
await page.mouse.move(cx, cy);
await page.mouse.down();
await page.waitForTimeout(90);
await page.mouse.up();
await page.waitForTimeout(2000);

const video = page.video();
await context.close();
await browser.close();
renameSync(await video.path(), 'screenshots/focus-motion.webm');
console.log('ok');
