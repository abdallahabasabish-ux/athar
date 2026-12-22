import { chromium } from 'playwright';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx = await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
await ctx.addInitScript(()=>{localStorage.setItem('tasbeeh.settings.v1',JSON.stringify({installDismissed:true}));});
const page = await ctx.newPage();
await page.goto('http://localhost:4173/athar/?debug',{waitUntil:'networkidle'});
await page.waitForTimeout(2500);
console.log(await page.evaluate(()=>{
  const s=document.querySelector('.splash');
  const cs=s?getComputedStyle(s):null;
  const glow=document.querySelector('.stage-glow');
  const gb=glow?glow.getBoundingClientRect():null;
  return JSON.stringify({splash: cs?{op:cs.opacity,vis:cs.visibility,cls:s.className,bg:cs.background.slice(0,80)}:null, glow: gb?{x:gb.x,y:gb.y,w:gb.width,h:gb.height}:null});
}));
await browser.close();
