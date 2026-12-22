import { chromium } from 'playwright';
const configs = [
  { name: 'swiftshader-aa', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] },
  { name: 'swiftshader-noaa', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-accelerated-2d-canvas'] },
  { name: 'egl', args: ['--use-gl=egl','--enable-unsafe-swiftshader'] },
  { name: 'default', args: [] },
];
for (const cfg of configs) {
  try {
    const b = await chromium.launch({ args: cfg.args });
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await c.addInitScript(() => localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true, sound: false })));
    const p = await c.newPage();
    await p.goto('http://localhost:4173/athar/?debug', { waitUntil: 'networkidle' });
    await p.waitForFunction(() => typeof window.__atharProject === 'function', null, { timeout: 25000 });
    await p.waitForTimeout(1500);
    const fps = await p.evaluate(() => new Promise((res) => { let f = 0; const t0 = performance.now(); const tick = () => { f++; if (performance.now() - t0 < 2000) requestAnimationFrame(tick); else res(Math.round(f * 1000 / (performance.now() - t0))); }; requestAnimationFrame(tick); }));
    const renderer = await p.evaluate(() => { const gl = window.__atharGL; if (!gl) return 'no-gl'; const d = gl.getContext().getExtension('WEBGL_debug_renderer_info'); return d ? gl.getContext().getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
    console.log(cfg.name, fps, 'fps |', renderer);
    await b.close();
  } catch (e) { console.log(cfg.name, 'failed', String(e).slice(0, 120)); }
}
