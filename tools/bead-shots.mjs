import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/athar';
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function shoot(width, height, mobile, name, clicks) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: mobile,
    hasTouch: mobile,
    userAgent: mobile
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
      : undefined,
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true }));
    } catch {}
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  await page.waitForSelector('.single-bead', { timeout: 20000 });
  await page.waitForTimeout(2200);
  await page.evaluate(() => {
    const dismiss = [...document.querySelectorAll('.install-banner .btn')].find((b) => b.textContent.includes('لاحقًا'));
    dismiss?.click();
  });
  await page.waitForTimeout(300);
  for (let i = 0; i < clicks; i += 1) {
    await page.click('.single-bead');
    await page.waitForTimeout(140);
  }
  await page.waitForTimeout(500);
  const state = await page.evaluate(() => ({
    counter: document.querySelector('.counter')?.textContent?.trim(),
    label: document.querySelector('.single-bead')?.getAttribute('aria-label'),
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  await page.screenshot({ path: `screenshots/${name}.png`, fullPage: false });
  await context.close();
  return state;
}

const a = await shoot(390, 844, true, 'mobile-home', 3);
const b = await shoot(390, 844, true, 'mobile-bead-silver', 10);
const c = await shoot(1440, 900, false, 'desktop-home', 3);
console.log(JSON.stringify({ mobile: a, silver: b, desktop: c }, null, 1));
await browser.close();
