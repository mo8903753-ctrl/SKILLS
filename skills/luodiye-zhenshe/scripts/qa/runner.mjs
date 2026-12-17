import {openChromePage} from '../lib/chrome-cdp.mjs';
export const views=[['desktop',1440,900],['mobile',390,844],['narrow',320,720],['wide',2000,1050]];
export async function eachView(run){
  const url=new URL(process.argv[2]||process.env.QA_URL||'http://127.0.0.1:8796/preview/index.html');
  if(!['http:','https:'].includes(url.protocol)) throw Error('HTTP URL required');
  const {page,close}=await openChromePage({headless:process.env.CHROME_HEADLESS!=='0',cdpUrl:''});
  try{
    for(const [tag,width,height] of views){
      await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
      await page.goto(url.href);
      await page.evaluate(async()=>{await document.fonts.ready; window.scrollTo(0,0)});
      await page.waitForTimeout(500);
      await run(page,tag,height);
    }
  }finally{await close()}
}
export async function scroll(page,y,ms=450){
  await page.evaluate(top=>{
    window.__swLenis?.scrollTo(top,{immediate:true,force:true});
    window.scrollTo({top,behavior:'instant'});
  },y);
  await page.waitForTimeout(ms);
}
