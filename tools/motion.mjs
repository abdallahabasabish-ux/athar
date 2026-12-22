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
  localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true, sound: false }));
});
const page = await context.newPage();
await page.goto('http://localhost:4173/athar/?debug', { waitUntil: 'networkidle' });
await page.waitForFunction(() => typeof window.__atharProject === 'function', null, { timeout: 25000 });
await page.waitForTimeout(2500);

const at = (u) => page.evaluate((x) => window.__atharProject(x), u);
const fps = await page.evaluate(
  () =>
    new Promise((resolve) => {
      let frames = 0;
      const t0 = performance.now();
      const tick = () => {
        frames += 1;
        if (performance.now() - t0 < 2000) requestAnimationFrame(tick);
        else resolve(Math.round((frames * 1000) / (performance.now() - t0)));
      };
      requestAnimationFrame(tick);
    }),
);
console.log('fps at dpr1:', fps);

async function glide(from, to, ms, steps = 40) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = from.u + (to.u - from.u) * t;
    const p = await at(u);
    await page.mouse.move(p.x, p.y);
    await page.waitForTimeout(ms / steps);
  }
}

const a = { ...(await at(0.03)), u: 0.03 };
await page.waitForTimeout(900);
await glide(a, { u: 0.03 + 3 / 36 }, 2200);
await page.waitForTimeout(700);        // held at the end of the drag
await page.mouse.up();
await page.waitForTimeout(1500);       // spring back

const b = { ...(await at(0.55)), u: 0.55 };
await page.waitForTimeout(400);
await glide(b, { u: 0.55 - 2 / 36 }, 1600);
await page.waitForTimeout(500);
await page.mouse.up();
await page.waitForTimeout(1400);

// tap
const c = await at(0.25);
await page.mouse.move(c.x, c.y);
await page.mouse.down();
await page.waitForTimeout(90);
await page.mouse.up();
await page.waitForTimeout(1800);

const video = page.video();
await context.close();
await browser.close();
const path = await video.path();
renameSync(path, 'screenshots/necklace-motion.webm');
console.log('saved', path);
