// Audio verification in Chromium: request order, AAC decode, playback start,
// and the Ogg fallback when the AAC file is unavailable.
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/athar';
const out = {};

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});

async function session({ blockAac = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  });
  await context.addInitScript(() => {
    window.__audioLog = [];
    window.__decodeErrors = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function patchedPlay(...args) {
      const el = this;
      const entry = { src: el.currentSrc ? el.currentSrc.split('/').pop() : '', duration: 0, rate: el.playbackRate, started: false };
      window.__audioLog.push(entry);
      const promise = play.apply(el, args);
      if (promise && typeof promise.then === 'function') {
        promise.then(() => { entry.started = true; entry.duration = +el.duration.toFixed(2); }).catch(() => {});
      }
      return promise;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = function patchedDecode(...args) {
      return decode.apply(this, args).catch((error) => {
        window.__decodeErrors.push(String(error));
        throw error;
      });
    };
  });
  const requests = [];
  const failed = [];
  const page = await context.newPage();
  page.on('request', (r) => { if (r.url().includes('/audio/')) requests.push(r.url().split('/').pop()); });
  page.on('requestfailed', (r) => { if (r.url().includes('/audio/')) failed.push(r.url().split('/').pop()); });
  if (blockAac) await page.route('**/*.m4a', (route) => route.abort());
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForSelector('.tap-target', { timeout: 20000 });
  await page.waitForTimeout(2200);
  return { context, page, requests, failed };
}

// --- normal path ---
{
  const { context, page, requests } = await session();
  out.decode = await page.evaluate(async () => {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctor();
    const files = [
      'subhanallah', 'alhamdulillah', 'lailahaillallah', 'allahuakbar', 'astaghfirullah',
    ].map((n) => `audio/voices/default/${n}.m4a`).concat(['audio/ambient/calm-pad.m4a']);
    const result = {};
    for (const file of files) {
      try {
        const res = await fetch(file);
        const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
        result[file.split('/').pop()] = +decoded.duration.toFixed(2);
      } catch (error) {
        result[file.split('/').pop()] = `ERROR ${error}`;
      }
    }
    await ctx.close();
    return result;
  });
  requests.length = 0;
  await page.click('.tap-target');
  await page.waitForTimeout(900);
  out.requests = requests.slice(0, 6);
  out.playback = await page.evaluate(() => window.__audioLog);
  out.decodeErrors = await page.evaluate(() => window.__decodeErrors);
  out.hint = (await page.textContent('.hint'))?.trim();
  out.counter = await page.textContent('.counter');
  // in-app audio test button
  await page.goto(`${BASE}/#/settings`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const probeButton = page.locator('button', { hasText: 'اختبر' }).first();
  await probeButton.click();
  await page.waitForTimeout(2500);
  out.inAppProbe = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.row')];
    const row = rows.find((r) => r.textContent.includes('اختبار الصوت'));
    return row?.querySelector('.row-desc')?.textContent?.trim();
  });
  await context.close();
}

// --- AAC unavailable: must fall back to Ogg ---
{
  const { context, page, requests, failed } = await session({ blockAac: true });
  await page.click('.tap-target');
  await page.waitForTimeout(1200);
  out.fallback = {
    requests: requests.slice(0, 6),
    failed: failed.slice(0, 3),
    playback: await page.evaluate(() => window.__audioLog),
    hint: (await page.textContent('.hint'))?.trim(),
  };
  await context.close();
}

await browser.close();
console.log(JSON.stringify(out, null, 2));
