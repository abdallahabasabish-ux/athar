import { chromium } from 'playwright';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx = await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
await ctx.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true}));});
const page = await ctx.newPage();
await page.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await page.waitForTimeout(3000);
console.log(await page.evaluate(()=>{
  const r=(s)=>{const e=document.querySelector(s); if(!e) return null; const b=e.getBoundingClientRect(); return [s,Math.round(b.x),Math.round(b.width)];};
  return JSON.stringify([r('.hero'),r('.stage'),r('.stage-glow'),r('.pills'),r('.home'),r('.hero.night .stage')]);
}));
await browser.close();
