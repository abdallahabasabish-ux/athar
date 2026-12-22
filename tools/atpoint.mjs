import { chromium } from 'playwright';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx = await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
await ctx.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true}));});
const page = await ctx.newPage();
await page.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await page.waitForTimeout(2500);
console.log(await page.evaluate(()=>{
  const out=[];
  for (const [x,y] of [[1100,500],[1040,470],[900,470]]) {
    const els=document.elementsFromPoint(x,y).slice(0,3).map(e=>e.tagName+'.'+(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className));
    out.push([x,y,els]);
  }
  return JSON.stringify(out);
}));
await browser.close();
