import { chromium } from 'playwright';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{
  localStorage.setItem('tasbeeh.settings.v1', JSON.stringify({ installDismissed: true }));
  localStorage.setItem('tasbeeh.session.v1', JSON.stringify({ active: 'subhanallah', counts: {}, targets: {} }));
});
const page = await ctx.newPage();
page.on('pageerror',e=>console.log('PAGEERROR',String(e).slice(0,500)));
page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,300));});
await page.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await page.waitForTimeout(3000);
console.log('count els', await page.locator('.medallion-count').count());
console.log('body start', (await page.locator('body').innerText()).slice(0,120).replace(/\n/g,' | '));
await browser.close();
