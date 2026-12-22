// Finds horizontal overflow at real phone widths.
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/athar';
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const sizes = [
  { w: 390, h: 844, name: 'iPhone 14/15' },
  { w: 375, h: 812, name: 'iPhone X/11 Pro' },
  { w: 360, h: 800, name: 'small Android' },
  { w: 430, h: 932, name: 'iPhone Pro Max' },
];

for (const size of sizes) {
  const context = await browser.newContext({
    viewport: { width: size.w, height: size.h },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForSelector('.tap-target', { timeout: 20000 });
  await page.waitForTimeout(2200);
  const info = await page.evaluate(() => {
    const doc = document.documentElement;
    const vw = window.innerWidth;
    const offenders = [];
    document.querySelectorAll('*').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      if (r.right > vw + 0.5 || r.left < -0.5) {
        offenders.push({
          tag: el.tagName.toLowerCase(),
          cls: el.className && typeof el.className === 'string' ? el.className.slice(0, 60) : '',
          left: +r.left.toFixed(1),
          right: +r.right.toFixed(1),
          width: +r.width.toFixed(1),
        });
      }
    });
    return {
      innerWidth: vw,
      docScrollWidth: doc.scrollWidth,
      docClientWidth: doc.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      scrollX: window.scrollX,
      stage: (() => { const s = document.querySelector('.stage').getBoundingClientRect(); return { left: +s.left.toFixed(1), right: +s.right.toFixed(1), width: +s.width.toFixed(1) }; })(),
      offenders: offenders.slice(0, 12),
    };
  });
  console.log(size.w + 'x' + size.h, size.name, JSON.stringify(info, null, 1));
  await context.close();
}

await browser.close();
