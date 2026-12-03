const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try {
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 for(const useLink of [false,true]) {
  await page.goto('http://localhost:4173/ranking/?artist_id=G00001&category=composition&year_from=2013&year_to=2021&include_cover=1');
  await page.locator('#ranking li').first().waitFor();
  await page.locator('#ranking a').last().scrollIntoViewIfNeeded();
  const before=await page.evaluate(()=>({y:scrollY,query:location.search}));
  await page.locator('#ranking a').last().click(); await page.locator('#creator-content').waitFor();
  if(useLink) await page.locator('#creator-back').click(); else await page.goBack();
  await page.locator('#ranking li').first().waitFor();
  await page.waitForFunction(y=>Math.abs(scrollY-y)<2,before.y);
  assert.equal(await page.evaluate(()=>location.search),before.query);
 }
 await page.goto('http://localhost:4173/creators/detail/?artist_id=G00001&creator_id=C00028'); await page.locator('#creator-content').waitFor();
 await page.getByRole('button',{name:'グラフ',exact:true}).click();
 const geometry=await page.evaluate(()=>{
  const track=document.querySelector('.yearly-track').getBoundingClientRect();
  const ticks=[...document.querySelectorAll('.yearly-axis span')].map(t=>({ratio:Number(t.style.getPropertyValue('--tick')),y:t.getBoundingClientRect().top+t.getBoundingClientRect().height/2}));
  return {baseline:track.bottom-1,ticks};
 });
 for(const tick of geometry.ticks) assert(Math.abs(tick.y-(geometry.baseline-160*tick.ratio))<1.1,JSON.stringify(geometry));
 await page.screenshot({path:'docs/screenshots/final-layout/after-axis-1280.png',fullPage:true});
 await page.goto('http://localhost:4173/search/?artist_id=G00001'); await page.locator('#results li').first().waitFor();
 for(const sort of ['old','title','new']) {
  await page.locator(`[data-sort=${sort}]`).click();
  assert.equal(await page.locator(`[data-sort=${sort}]`).getAttribute('aria-pressed'),'true');
  const first=await page.locator('#results a').first().textContent();
  await page.locator('#results a').first().click(); await page.locator('#work-content').waitFor(); await page.goBack(); await page.locator('#results a').first().waitFor();
  assert.equal(await page.locator('#results a').first().textContent(),first);
 }
 console.log('ranking browser/link back, axis geometry, search sort/history PASS');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
