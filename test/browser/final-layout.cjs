const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
for (const width of [320,390,430,640,641,1280]) {
 const page = await browser.newPage({viewport:{width,height:900}});
 for (const [port,stage] of [[4174,'before'],[4173,'after']]) {
  for (const [name,url,ready] of [
   ['creator','/creators/detail/?artist_id=G00001&creator_id=C00028','#creator-content'],
   ['home','/?artist_id=G00001','#dashboard'],
   ['search','/search/?artist_id=G00001','#results li'],
   ['ranking','/ranking/?artist_id=G00001&year_from=2013&year_to=2021&include_cover=1','#ranking li'],
   ['analysis','/analysis/?artist_id=G00001','#results li']]) {
   await page.goto(`http://localhost:${port}${url}`); await page.locator(ready).first().waitFor();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${name} ${width}`);
   await page.screenshot({path:`docs/screenshots/final-layout/${stage}-${name}-${width}.png`,fullPage:true});
   if(stage==='after' && name==='creator') {
    assert.equal(await page.locator('.section-toggle[aria-expanded=true]').count(),4);
    await page.getByRole('button',{name:'表',exact:true}).click();
    await page.screenshot({path:`docs/screenshots/final-layout/after-table-${width}.png`,fullPage:true});
    await page.getByRole('button',{name:'グラフ',exact:true}).click();
    await page.locator('.yearly-role-tabs button').last().click();
    await page.screenshot({path:`docs/screenshots/final-layout/after-graph-${width}.png`,fullPage:true});
    if(width<=640) {
     await page.locator('#detail-yearly .section-toggle').click();
     await page.screenshot({path:`docs/screenshots/final-layout/after-year-collapsed-${width}.png`,fullPage:true});
     while(await page.locator('.section-toggle[aria-expanded=true]').count()) await page.locator('.section-toggle[aria-expanded=true]').first().click();
     await page.screenshot({path:`docs/screenshots/final-layout/after-all-collapsed-${width}.png`,fullPage:true});
     await page.setViewportSize({width:1280,height:900});
     await page.waitForFunction(() => !document.querySelector('.detail-section-content[hidden]'));
     await page.setViewportSize({width,height:900});
    }
   }
  }
 }
 await page.close(); console.log(width,'PASS');
}
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
