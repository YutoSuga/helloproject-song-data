const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
 const browser = await chromium.launch({ executablePath:'/usr/bin/chromium', args:['--no-sandbox'] });
 const captures = process.env.P3_SCREENSHOTS || '/workspace/p3-screenshots'; fs.mkdirSync(captures,{recursive:true});
 const page = await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[]; page.on('pageerror', e=>errors.push(String(e)));
 const base='http://localhost:4173';
 async function ranking(){await page.goto(base+'/ranking/?artist_id=G00001');await page.locator('#ranking a').first().waitFor();}
 async function ready(){await page.locator('.detail-pane .detail-creator-content, .detail-pane .detail-work-content, .detail-pane .detail-collaboration-content').filter({visible:true}).first().waitFor();}
 try {
 for(const width of [320,390,640,641,1024,1199,1200,1280,1440]) {
  await page.setViewportSize({width,height:900}); await ranking();
  assert.equal(await page.locator('nav.mobile a').count(),6);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`);
 }
 await page.setViewportSize({width:1280,height:900});await ranking();
 await page.screenshot({path:captures+'/pc-list.png'});
 const x=await page.locator('.desktop .nav-icon').first().evaluate(n=>n.getBoundingClientRect().x);
 const menuY = await page.locator('.desktop').evaluate(n=>n.getBoundingClientRect().y);
 await page.locator('.sidebar-toggle').click();
 assert.equal(await page.locator('.desktop').evaluate(n=>n.getBoundingClientRect().y),menuY);
 assert.equal(await page.locator('.desktop .nav-icon').first().evaluate(n=>n.getBoundingClientRect().x),x);
 await page.screenshot({path:captures+'/pc-collapsed.png'});
 await page.locator('.sidebar-toggle').click();
 await page.locator('#ranking a').first().click();await ready();
 assert(new URL(page.url()).searchParams.has('detail'));
 await page.screenshot({path:captures+'/pc-detail.png'});
 await page.locator('.results-pane').evaluate(n=>n.scrollTop=100);
 const y=await page.locator('.results-pane').evaluate(n=>n.scrollTop);
 await page.locator('.detail-pane').evaluate(n=>n.scrollTop=180);
 let dy;
 const work=page.locator('.detail-pane .detail-creator-work-list a').first();await work.scrollIntoViewIfNeeded();dy=await page.locator('.detail-pane').evaluate(n=>n.scrollTop);await work.click();await ready();
 assert(await page.locator('.detail-pane .credit-list a').count()>0);
 await page.getByRole('button',{name:'前の詳細へ戻る',exact:true}).click();await ready();
 assert.equal(await page.locator('.detail-pane').evaluate(n=>n.scrollTop),dy);
 assert.equal(await page.locator('.results-pane').evaluate(n=>n.scrollTop),y);
 await page.locator('.pane-divider').focus();await page.keyboard.press('ArrowLeft');
 const boundary = await page.locator('.pane-divider').boundingBox();
 const beforeWidth = await page.locator('.detail-pane').evaluate(n=>n.clientWidth);
 await page.mouse.move(boundary.x+2,boundary.y+100);await page.mouse.down();
 await page.mouse.move(boundary.x-30,boundary.y+100);await page.mouse.up();
 assert((await page.locator('.detail-pane').evaluate(n=>n.clientWidth)) > beforeWidth);
 await page.screenshot({path:captures+'/pc-resized.png'});
 await page.reload();await ready();
 await page.getByRole('button',{name:'詳細を閉じる',exact:true}).click();
 assert(!(await page.locator('.detail-pane').isVisible()));
 assert.equal(await page.locator('.pane-detail-body').innerHTML(),'');
 await page.locator('#ranking a').nth(1).click();await ready();
 assert(await page.getByRole('button',{name:'前の詳細へ戻る',exact:true}).isDisabled());
 await page.goto(base+'/analysis/?artist_id=G00001');await page.locator('#results a[data-detail]').first().click();await ready();
 // A fresh document has no cached songs; a failed fetch must recover via existing retry.
 await ranking();
 await page.route('**/data/songs/*.json', route=>route.abort());
 await page.evaluate(async()=>{const {invalidateData}=await import('/public-data.js');invalidateData('songs','G00001');});
 await page.locator('#ranking a').first().click();
 await page.locator('.detail-pane .detail-detail-retry').waitFor({state:'visible'});
 await page.unroute('**/data/songs/*.json');
 await page.locator('.detail-pane .detail-detail-retry').click();await ready();
 await page.setViewportSize({width:390,height:900});await page.waitForURL('**/creators/detail/**');await page.locator('#creator-content').waitFor({state:'visible'});await ranking();
 await page.screenshot({path:captures+'/sp-list.png'});
 await page.locator('#ranking a').first().click();await page.locator('#creator-content').waitFor({state:'visible'});
 assert(new URL(page.url()).pathname==='/creators/detail/');
 await page.screenshot({path:captures+'/sp-detail.png'});
 await page.locator('#creator-back').click();await page.locator('#ranking a').first().waitFor();
 assert(new URL(page.url()).pathname==='/ranking/');
 await page.goto(base+'/ranking/?artist_id=G00001&detail='+encodeURIComponent('https://example.com/creators/detail/?artist_id=G00001&creator_id=C00028'));
 await page.locator('#ranking a').first().waitFor();assert.equal(new URL(page.url()).origin,base);assert(!new URL(page.url()).searchParams.has('detail'));
 assert.deepEqual(errors,[]);console.log('P3 viewport/navigation/history/scroll/resize/DOM PASS');
 } finally {await browser.close();}
})();
