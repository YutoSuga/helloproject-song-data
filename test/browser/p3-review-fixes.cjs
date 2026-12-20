const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1280,height:900}});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const base=process.env.P3_BASE||'http://localhost:4173';
 const ready=()=>p.locator('.detail-pane .detail-creator-content,.detail-pane .detail-work-content,.detail-pane .detail-collaboration-content,.detail-pane .compare-ranks').filter({visible:true}).first().waitFor();
 const ranking=async()=>{await p.goto(base+'/ranking/?artist_id=G00001');await p.locator('#ranking a').first().waitFor()};
 const empty=async()=>{assert(!new URL(p.url()).searchParams.has('detail'));assert(!await p.locator('.detail-pane').isVisible());assert.equal(await p.locator('.pane-detail-body').innerHTML(),'')};
 const close=async()=>{await p.getByRole('button',{name:'詳細を閉じる',exact:true}).click();await empty()};
 const internal=async()=>{await p.locator('.detail-pane a[data-detail]').first().click();await ready()};
 try{
 for(const width of [320,390,640,641,768,1024,1199,1200,1280,1440]){
  await p.setViewportSize({width,height:900});await ranking();
  assert.equal(await p.locator('.sidebar').isVisible(),width>640);
  assert.equal(await p.locator('nav.mobile').isVisible(),width<=640);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(width>640){
   for(let i=0;i<2;i++){await p.locator('.sidebar-toggle').click();assert.equal(await p.locator('.content').evaluate(n=>Math.round(n.getBoundingClientRect().left)),i? (width<1200?176:240):68)}
   await p.locator('#ranking a').first().click();await ready();assert(await p.getByRole('button',{name:'詳細を閉じる',exact:true}).isVisible());
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await close();
  }
  if(width===641)await p.screenshot({path:'/workspace/p3-641-after.png'});
 }
 await p.setViewportSize({width:1280,height:900});
 for(const [route,selector] of [['ranking/','#ranking a'],['analysis/','#results a[data-detail]'],['search/?tab=songs&','#songs a[data-detail]']]){
  await p.goto(base+'/'+route+(route.includes('?')?'':'?')+'artist_id=G00001');
  let links=p.locator(selector);if(!await links.count())links=p.locator('.results-pane a[data-detail]');await links.first().click();await ready();await internal();
  await p.selectOption('#artist-select','G00004');await empty();assert.equal(new URL(p.url()).searchParams.get('artist_id'),'G00004');
  await p.goBack();await empty();await p.goForward();await empty();await p.reload();await empty();
 }
 for(const depth of [1,2,3]){
  await ranking();await p.locator('#ranking a').first().click();await ready();for(let i=0;i<depth;i++)await internal();
  if(depth===3){await p.getByRole('button',{name:'前の詳細へ戻る',exact:true}).click();await ready();await internal()}
  await close();await p.goBack();await empty();await p.goForward();await empty();
  await p.locator('#ranking a').nth(1).click();await ready();assert(await p.getByRole('button',{name:'前の詳細へ戻る',exact:true}).isDisabled());await p.reload();await ready();await close();
 }
 await ranking();await p.locator('#ranking a').first().click();await ready();await internal();await p.locator('#ranking a').nth(1).click();await ready();assert(await p.getByRole('button',{name:'前の詳細へ戻る',exact:true}).isDisabled());
 await p.selectOption('.detail-pane select','G00004');await p.waitForFunction(()=>new URLSearchParams(new URLSearchParams(location.search).get('detail').split('?')[1]).get('artist_id')==='G00004');assert.equal(new URL(p.url()).searchParams.get('artist_id'),'G00001');await close();
 await ranking();await p.route('**/data/songs/*.json',async r=>{await new Promise(resolve=>setTimeout(resolve,500));await r.continue().catch(()=>{})});
 await p.locator('#ranking a').first().click();await p.selectOption('#artist-select','G00004');await p.selectOption('#artist-select','G00005');await empty();await p.waitForTimeout(700);await empty();await p.unroute('**/data/songs/*.json');
 assert.deepEqual(errors,[]);console.log('RV-P3-001/002/003 browser PASS');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
