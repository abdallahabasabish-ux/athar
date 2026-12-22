import { chromium } from 'playwright';
const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const c = await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
await c.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true,sound:false}));});
const p = await c.newPage();
await p.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await p.waitForSelector('.bead-stage canvas');
await p.waitForTimeout(4200);
const box = await p.locator('.bead-stage canvas').boundingBox();
console.log('canvas', JSON.stringify(box));
const cx = box.x + box.width/2, cy = box.y + box.height*0.62;
console.log('rest', JSON.stringify(await p.evaluate(()=>window.__atharClamp)));
for (const dir of [-1, 1]) {
  await p.mouse.move(cx, cy); await p.mouse.down();
  for (let i=1;i<=20;i++){ await p.mouse.move(cx + dir*(i/20)*150, cy); await p.waitForTimeout(20); }
  await p.waitForTimeout(300);
  console.log('dir'+dir, JSON.stringify(await p.evaluate(()=>window.__atharClamp)), 'count', await p.locator('.medallion-count').first().innerText());
  await p.mouse.up();
  // settle timing: sample motion after release
  const t0 = Date.now(); const samples=[];
  for (let i=0;i<10;i++){ await p.waitForTimeout(60); samples.push(await p.evaluate(()=>{const c=window.__atharClamp;return c?+c.mx.toFixed(3):null;})); }
  console.log('settle', samples.join(','), 'ms', Date.now()-t0);
  await p.waitForTimeout(600);
}
await b.close();
