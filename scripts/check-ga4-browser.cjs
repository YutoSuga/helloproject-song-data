const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('fs'); const assert = require('assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']}); const results=[];
 for(const width of [1440,390]) for(const blocked of [false,true]) {
 const context=await browser.newContext({viewport:{width,height:900}});let tags=0;const errors=[];
 await context.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(u.hostname==='www.googletagmanager.com'){tags++;return blocked?route.abort():route.fulfill({contentType:'text/javascript',body:'/* mocked Google tag; no real network */'});}
 if(u.hostname!=='hellosongdb.com')return route.abort();
 const p=require('path').resolve(__dirname, '../site')+u.pathname+(u.pathname.endsWith('/')?'index.html':'');
 const ext=p.split('.').pop();try{return route.fulfill({body:fs.readFileSync(p),contentType:({html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',png:'image/png'})[ext]||'application/octet-stream'});}catch{return route.fulfill({status:404,body:''});}
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 for(const path of ['/','/ranking/','/search/?q=secret','/analysis/','/more/','/creators/detail/?creator_id=C00001','/songs/detail/?work_id=W00001','/analysis/detail/?creator_id=C00002&partner_id=C00001','/videos/']){
 await page.goto('https://hellosongdb.com'+path);await page.waitForTimeout(250);
 assert.equal(await page.locator('h1').count(),1);
 const commands=await page.evaluate(()=>dataLayer.map(x=>[...x]));
 assert.equal(commands.filter(x=>x[1]==='page_view').length,1);
 assert(!JSON.stringify(commands).includes('secret'));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 await page.goto('https://hellosongdb.com/search/'); await page.waitForTimeout(200);
 const inputs=await page.locator('input').evaluateAll(nodes=>nodes.map(n=>({id:n.id,type:n.type})));
 const countViews = () => page.evaluate(() => dataLayer.filter(x => x[1] === 'page_view').length);
 const assertConditionChange = async (action, parameter, value) => {
   await action();
   await page.waitForURL(url => url.searchParams.get(parameter) === value);
   assert.equal(await countViews(), 1);
 };
 await assertConditionChange(() => page.selectOption('#artist-select', 'G00004'), 'artist_id', 'G00004');
 await assertConditionChange(() => page.click('#tab-creators'), 'tab', 'creators');
 await assertConditionChange(() => page.fill('#query', 'テスト'), 'q', 'テスト');
 await page.reload();
 assert.equal(await countViews(), 1);
 assert.deepEqual(errors,[]);results.push({width,blocked,tags,errors,inputs});await context.close();
 }
 await browser.close();fs.writeFileSync('/tmp/ga4-browser-results.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exit(1)});
