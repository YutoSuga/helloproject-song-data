const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{const {aggregationModel,creatorCollaborations}=await import('../../site/creator-comparison-model.js');const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});const p=await b.newPage({viewport:{width:1280,height:900}});const errors=[];p.on('pageerror',e=>errors.push(String(e)));const captures='/workspace/p4-screenshots';fs.mkdirSync(captures,{recursive:true});
async function visit(route){await p.goto('http://localhost:4173'+route);await p.waitForFunction(()=>!document.querySelector('#data-status')?.textContent.includes('読み込んで'));}
try{
for(const [artist,id] of [['G00001','C00028'],['G00001','C00009'],['G00004','C00008'],['G00005','C00001']]){
 const rankings=JSON.parse(fs.readFileSync(`site/data/rankings/${artist}.json`));const catalog=JSON.parse(fs.readFileSync(`site/data/songs/${artist}.json`));
 for(const mode of ['all','lyrics_composition'])for(const self of ['1','0'])for(const category of ['all','lyrics','composition','lyrics_composition']){
  await visit(`/analysis/?artist_id=${artist}&creator_id=${id}&mode=${mode}&include_self=${self}&category=${category}`);
  const expected=creatorCollaborations(aggregationModel(rankings,catalog),id,{mode:mode==='all'?'all':'directed',include_self:self,category});
  assert.equal(await p.locator('#results > li').count(),expected.entries.length);
  assert.match(await p.locator('#pair-condition').textContent(),new RegExp(`提供曲数：${expected.assigned}曲.*共同制作作家数：${expected.partner_ids.length}人`));
  const texts=await p.locator('#results > li').allTextContents();expected.entries.forEach((r,i)=>{assert(texts[i].startsWith(r.creator_rank+'位'));assert(texts[i].includes(r.work_count+'曲'));assert(texts[i].includes('全体順位：'+(r.global_rank==null?'－':r.global_rank+'位')));});
 }
}
await visit('/analysis/?artist_id=G00001&tab=creator&creator_id=C00028');assert.equal(new URL(p.url()).searchParams.get('tab'),'pairs');await p.locator('[data-mode=lyrics_composition]').click();assert.equal(new URL(p.url()).searchParams.get('mode'),'lyrics_composition');
for(const condition of [{year_from:'2019',year_to:'2022'},{include_cover:'1'},{include_cover:'1',year_from:'2020'}]){
 const rankings=JSON.parse(fs.readFileSync('site/data/rankings/G00001.json')),catalog=JSON.parse(fs.readFileSync('site/data/songs/G00001.json'));
 for(const mode of ['all','lyrics_composition']){
  const params=new URLSearchParams({artist_id:'G00001',creator_id:'C00028',mode,...condition});await visit('/analysis/?'+params);
  const expected=creatorCollaborations(aggregationModel(rankings,catalog,condition),'C00028',{mode:mode==='all'?'all':'directed'});
  assert.equal(await p.locator('#results > li').count(),expected.entries.length);assert.match(await p.locator('#pair-condition').textContent(),new RegExp(`提供曲数：${expected.assigned}曲`));
 }
}
await visit('/ranking/?artist_id=G00001');
const cards=await p.locator('#aggregate-counts').textContent();
for(const category of ['all','lyrics','composition','lyrics_composition','arrangement']){
 await p.locator(`[data-value=${category}]`).click();await p.waitForFunction(()=>!document.querySelector('#data-status').textContent.includes('読み込んで'));
 assert.equal(await p.locator('#aggregate-counts').textContent(),cards);
 const widths=await p.locator('#ranking .lab-bar').evaluateAll(nodes=>nodes.map(n=>parseFloat(n.style.width)));if(widths.length)assert.equal(widths[0],100);
}
await visit('/search/?tab=creators&artist_id=G00001');
const creatorScroll = () => p.locator(".results-pane").evaluate(pane => ({
  outer: pane.scrollHeight - pane.clientHeight,
  fixed: [...pane.querySelectorAll("summary, #summary, .comparison-hint, #kana-index")].map(el => el.getBoundingClientRect().top),
  page: window.scrollY
}));
const initial = await creatorScroll();
assert.equal(initial.outer, 0);
await p.locator('#kana-index button').filter({hasText:/^や$/}).click();assert(await p.locator('#results').evaluate(n=>n.scrollTop)>0);
assert.deepEqual(await creatorScroll(), initial);
await p.locator('#query').fill('やまざき');await p.waitForFunction(()=>document.querySelector('#results').textContent.includes('山崎'));assert((await p.locator('#results').textContent()).includes('山崎あおい'));
await visit('/search/?tab=songs&artist_id=G00001');for(const sort of ['old','title','new']){await p.locator(`[data-sort=${sort}]`).click();assert.equal(new URL(p.url()).searchParams.get('sort') ?? 'new',sort);}
await visit('/');assert.match(await p.locator('#top-pairs').textContent(),/19曲/);assert.match(await p.locator('#top-pairs').textContent(),/11曲/);assert.match(await p.locator('#top-pairs').textContent(),/5曲/);
assert(new URL(await p.locator('#top-creators a').first().getAttribute('href'),'http://localhost:4173').searchParams.has('detail'));
// A null global rank is a valid projection from P1; exercise the production DOM renderer directly.
await p.evaluate(async()=>{const {renderCollaborations}=await import('/collaboration-list.js');const host=document.createElement('ol');host.id='null-rank-fixture';document.body.append(host);renderCollaborations(host,[{first:'C00001',second:'C00002',partner_id:'C00002',creator_rank:1,global_rank:null,work_count:1}],{creators:new Map([['C00001','対象'],['C00002','相手']]),target:true,targetId:'C00001',directed:false,artist:'G00001'});});
assert.match(await p.locator('#null-rank-fixture').textContent(),/全体順位：－/);await p.locator('#null-rank-fixture').evaluate(n=>n.remove());
await p.setViewportSize({width:390,height:900});await visit('/search/?tab=creators&artist_id=G00001');
// UI119/P6: the picker body owns SP scrolling, and selection opens a parent detail.
await p.locator('dialog[open] #results button').last().scrollIntoViewIfNeeded();
assert.equal(await p.locator('#results').evaluate(n=>getComputedStyle(n).overflowY),'visible');
const modalY=await p.locator('.picker-body').evaluate(n=>n.scrollTop);assert(modalY>0);
await p.locator('#results button').last().click();await p.locator('.picker-finish').click();
await p.locator('.sp-comparison-body .detail-creator-content').waitFor({state:'visible'});
await p.locator('.sp-comparison-parent > button').click();assert.equal(await p.locator('.selected-creator').count(),1);
assert(Math.abs(await p.locator('.picker-body').evaluate(n=>n.scrollTop)-modalY)<2);await p.keyboard.press('Escape');
for(const width of [320,390,430,640,641,768,1024,1199,1200,1280,1440,1920]){await p.setViewportSize({width,height:900});await visit('/ranking/');assert.equal(await p.locator('nav.mobile a').count(),6);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
for(const width of [390,1280]){await p.setViewportSize({width,height:900});for(const [name,route] of [['home','/'],['ranking','/ranking/'],['creators','/search/?tab=creators'],['pairs','/analysis/'],['target','/analysis/?creator_id=C00028&mode=all'],['songs','/search/?tab=songs'],['more','/more/']]){await visit(route);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:`${captures}/${name}-${width}.png`,fullPage:true});}}
assert.deepEqual(errors,[]);console.log('P4 model/DOM 70 target cases, 12 widths, 14 captures PASS');
}finally{await b.close();}})();
