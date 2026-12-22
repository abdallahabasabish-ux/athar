import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const URL = process.env.URL ?? 'http://localhost:4173/athar/?debug';
const out = {};

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-lcd-text'],
});

async function shoot(name, width, height, mobile) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
  });
  await context.addInitScript(() => {
    localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true }));
    localStorage.setItem('tasbeeh.session.v1', JSON.stringify({ active: 'subhanallah', counts: {}, targets: {} }));
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.bead-stage canvas', { timeout: 20000 });
  await page.waitForFunction(() => typeof window.__atharProject === 'function', null, { timeout: 20000 });
  await page.waitForTimeout(2200);

  const counter = async () => Number((await page.locator('.medallion-count').first().innerText()).trim());

  if (mobile) await page.screenshot({ path: 'screenshots/necklace-mobile-clean.png' });

  if (mobile) {
    // single tap on a bead
    const before = await counter();
    const box = await page.locator('.bead-stage canvas').boundingBox();
    const p = { x: box.x + box.width / 2, y: box.y + box.height * 0.62 };
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForTimeout(400);
    out.tapDelta = (await counter()) - before;

    // drag along the loop, should advance exactly two beads
    const pitch = await page.evaluate(() => window.__atharClamp?.pxPerBead ?? 60);
    const dragPx = pitch * 2;
    const a = { x: box.x + box.width / 2, y: box.y + box.height * 0.5 };
    const before2 = await counter();
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (let i = 1; i <= 24; i += 1) {
      await page.mouse.move(a.x - (dragPx * i) / 24, a.y);
      await page.waitForTimeout(16);
    }
    await page.mouse.up();
    await page.waitForTimeout(500);
    out.dragDelta = (await counter()) - before2;

    // five rapid taps
    const before3 = await counter();
    const q = { x: box.x + box.width / 2, y: box.y + box.height * 0.66 };
    for (let i = 0; i < 5; i += 1) {
      await page.touchscreen.tap(q.x, q.y);
      await page.waitForTimeout(70);
    }
    await page.waitForTimeout(500);
    out.rapidDelta = (await counter()) - before3;

    // fps over 3 s, measured inside the running scene
    out.mobileFps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let frames = 0;
          const t0 = performance.now();
          const tick = () => {
            frames += 1;
            if (performance.now() - t0 < 3000) requestAnimationFrame(tick);
            else resolve(Math.round((frames * 1000) / (performance.now() - t0)));
          };
          requestAnimationFrame(tick);
        }),
    );
    out.mobileInfo = await page.evaluate(() => {
      const gl = window.__atharGL;
      if (!gl) return null;
      return {
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        programs: gl.info.programs?.length ?? 0,
        textures: gl.info.memory.textures,
        geometries: gl.info.memory.geometries,
        dpr: gl.getPixelRatio(),
      };
    });

    // reset to a clean count for the still
    await page.evaluate(() => localStorage.setItem('tasbeeh.session.v1', JSON.stringify({ active: 'subhanallah', counts: { subhanallah: 7 }, targets: { subhanallah: 33 } })));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.__atharProject === 'function', null, { timeout: 20000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'screenshots/necklace-mobile.png' });

    const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    out.mobileOverflow = overflow;
  } else {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'screenshots/necklace-desktop.png' });
    out.desktopFps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let frames = 0;
          const t0 = performance.now();
          const tick = () => {
            frames += 1;
            if (performance.now() - t0 < 3000) requestAnimationFrame(tick);
            else resolve(Math.round((frames * 1000) / (performance.now() - t0)));
          };
          requestAnimationFrame(tick);
        }),
    );
    const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    out.desktopOverflow = overflow;
  }

  out[`errors_${mobile ? 'mobile' : 'desktop'}`] = errors;
  await context.close();
}

await shoot('mobile', 390, 844, true);
if (!process.env.MOBILE_ONLY) await shoot('desktop', 1440, 900, false);

writeFileSync('screenshots/necklace-report.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
await browser.close();
