import { chromium } from 'playwright';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true}));});
const page = await ctx.newPage();
await page.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await page.waitForSelector('.bead-stage canvas');
await page.waitForTimeout(2200);
const box = await page.locator('.bead-stage canvas').boundingBox();
for (let i=0;i<22;i++){ await page.touchscreen.tap(box.x+box.width/2, box.y+box.height*0.62); await page.waitForTimeout(90); }
await page.waitForTimeout(700);
console.log('count', await page.locator('.medallion-count').first().innerText());
await page.screenshot({path:'screenshots/athar-progress.png'});
await browser.close();
