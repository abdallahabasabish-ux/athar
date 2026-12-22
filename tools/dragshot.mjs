import { chromium } from 'playwright';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true}));});
const page = await ctx.newPage();
await page.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await page.waitForSelector('.bead-stage canvas');
await page.waitForTimeout(4600);
await page.screenshot({path:'screenshots/athar-clean.png'});
const box = await page.locator('.bead-stage canvas').boundingBox();
const x = box.x + box.width*0.55, y = box.y + box.height*0.6;
await page.mouse.move(x,y); await page.mouse.down();
for (let i=1;i<=14;i++){ await page.mouse.move(x - i*3.2, y + i*0.6); await page.waitForTimeout(20); }
await page.waitForTimeout(120);
await page.screenshot({path:'screenshots/athar-drag.png'});
await page.mouse.up();
console.log('ok', await page.locator('.medallion-count').first().innerText());
await browser.close();
