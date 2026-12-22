import { chromium } from 'playwright';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true}));localStorage.setItem('tasbeeh.session.v1',JSON.stringify({active:'subhanallah',counts:{},targets:{}}));});
const page = await ctx.newPage();
await page.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await page.waitForFunction(()=>typeof window.__atharProject==='function');
await page.waitForTimeout(2000);
const pts = await page.evaluate(()=>[0,1/36,2/36,3/36].map(u=>window.__atharProject(u)));
console.log(JSON.stringify(pts));
const d = (p,q)=>Math.hypot(p.x-q.x,p.y-q.y).toFixed(1);
console.log('d01',d(pts[0],pts[1]),'d02',d(pts[0],pts[2]));
const a=pts[0], b=pts[2];
await page.mouse.move(a.x,a.y); await page.mouse.down();
for (let i=1;i<=24;i++){await page.mouse.move(a.x+((b.x-a.x)*i)/24, a.y+((b.y-a.y)*i)/24); await page.waitForTimeout(16);}
console.log('drag state', JSON.stringify(await page.evaluate(()=>window.__atharDrag && window.__atharDrag())));
await page.mouse.up(); await page.waitForTimeout(400);
console.log('count', await page.locator('.medallion-count').first().innerText());
await browser.close();
