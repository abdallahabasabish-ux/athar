import { chromium } from 'playwright';
const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const c = await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
await c.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true,sound:false}));});
const p = await c.newPage();
await p.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await p.waitForSelector('.bead-stage canvas');
await p.waitForTimeout(4500);
const box = await p.locator('.bead-stage canvas').boundingBox();
const r = await p.evaluate(() => {
  const out = {};
  const canvas = document.querySelector('.bead-stage canvas');
  out.rect = canvas.getBoundingClientRect().toJSON();
  out.clamp = window.__atharClamp;
  out.innerW = window.innerWidth;
  return out;
});
console.log(JSON.stringify(r));
// screen-space sampling of the rendered canvas: find bright bead pixels on the strand row
await p.screenshot({path:'screenshots/probe-x.png'});
await b.close();
