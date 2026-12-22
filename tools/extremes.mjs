import { chromium } from 'playwright';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true,sound:false}));});
const page = await ctx.newPage();
await page.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await page.waitForSelector('.bead-stage canvas');
await page.waitForTimeout(4200);
const box = await page.locator('.bead-stage canvas').boundingBox();
const cx = box.x + box.width/2, cy = box.y + box.height*0.62;
async function far(dir, name){
  await page.mouse.move(cx, cy); await page.mouse.down();
  for (let i=1;i<=30;i++){ await page.mouse.move(cx + dir*(i/30)*260, cy); await page.waitForTimeout(18); }
  await page.waitForTimeout(500);
  await page.screenshot({path:'screenshots/'+name});
  await page.mouse.up(); await page.waitForTimeout(1200);
}
await far(-1,'athar-drag-left.png');
await far(1,'athar-drag-right.png');
console.log('count', await page.locator('.medallion-count').first().innerText());
await browser.close();
