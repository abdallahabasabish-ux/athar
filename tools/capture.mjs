import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';

const OUT = 'screenshots/frames';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
});
await context.addInitScript(() => {
  localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true, sound: false }));
});
const page = await context.newPage();
await page.goto('http://localhost:4173/athar/?debug&manual', { waitUntil: 'networkidle' });
await page.waitForFunction(() => typeof window.__atharStep === 'function' && typeof window.__atharProject === 'function', null, { timeout: 25000 });
await page.waitForTimeout(800);

const at = (u) => page.evaluate((x) => window.__atharProject(x), u);
let frame = 0;
const raf = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

async function step() {
  await page.evaluate(() => window.__atharStep());
  await raf();
  frame += 1;
  await page.screenshot({ path: `${OUT}/${String(frame).padStart(4, '0')}.png` });
}
async function steps(n) {
  for (let i = 0; i < n; i += 1) await step();
}

// 1. idle
await steps(18);

// 2. grab a bead and pull it three beads along the string
const start = await at(0.035);
await page.mouse.move(start.x, start.y);
await page.mouse.down();
await step();
const dragFrames = 44;
for (let i = 1; i <= dragFrames; i += 1) {
  const u = 0.035 + (3.2 / 36) * (i / dragFrames);
  const p = await at(u);
  await page.mouse.move(p.x, p.y);
  await step();
}
// 3. hold at the end of the drag
await steps(10);
// 4. release: spring back
await page.mouse.up();
await steps(34);

// 5. a second drag the other way
const b = await at(0.56);
await page.mouse.move(b.x, b.y);
await page.mouse.down();
await step();
for (let i = 1; i <= 26; i += 1) {
  const u = 0.56 - (2.1 / 36) * (i / 26);
  const p = await at(u);
  await page.mouse.move(p.x, p.y);
  await step();
}
await steps(6);
await page.mouse.up();
await steps(30);

// 6. a tap: press, release, glow and pulse
const c = await at(0.25);
await page.mouse.move(c.x, c.y);
await page.mouse.down();
await steps(3);
await page.mouse.up();
await steps(30);

console.log('frames', frame);
await context.close();
await browser.close();
