const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
(async()=>{
 const base=process.env.P6_BASE||'http://localhost:4173',browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:1000}}),errors=[],ga=[],requests=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{requests.push(r.url());if(/google-analytics|googletagmanager/.test(r.url()))ga.push(r.url());});
 fs.mkdirSync('/workspace/p6-screenshots',{recursive:true});
 try{
 await page.goto(base+'/');await page.locator('#dashboard').waitFor({state:'visible'});assert(!requests.some(x=>/creator-compare-body/.test(x)));
 await page.goto(base+'/ranking/?artist_id=G00001&year_from=2024');await page.locator('.compare-checkbox').first().waitFor();
 const ids=await page.locator('#ranking a[data-creator-id]').evaluateAll(nodes=>nodes.slice(0,3).map(n=>n.dataset.creatorId));
 await page.locator('.compare-checkbox').nth(0).check();await page.locator('.detail-pane .detail-creator-content').waitFor({state:'visible'});
 await page.locator('#ranking a[data-creator-id]').nth(1).click();await page.locator('.detail-pane .compare-ranks').waitFor();
 assert.equal(new URL(new URL(page.url()).searchParams.get('detail'),base).searchParams.get('year_from'),null);
 assert.equal(await page.locator('#ranking > li[data-slot="0"] .lab-bar').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(150, 48, 91)');
 assert.equal(await page.locator('#ranking > li[data-slot="1"] .lab-bar').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(36, 92, 128)');
 await page.screenshot({path:'/workspace/p6-screenshots/ranking-pane-1280.png',fullPage:true});
 const pane=page.locator('.detail-pane');await pane.locator('input[aria-label="開始年"]').fill('2023');await pane.locator('input[aria-label="開始年"]').press('Tab');await pane.locator('.compare-ranks').waitFor();
 await page.locator('.compare-checkbox').nth(2).check();await pane.locator('.compare-ranks').waitFor();
 assert.equal(new URL(page.url()).searchParams.get('selected'),ids[0]+','+ids[2]);assert.equal(new URL(new URL(page.url()).searchParams.get('detail'),base).searchParams.get('year_from'),'2023');
 await page.locator('.compare-checkbox').nth(0).uncheck();await pane.locator('.detail-creator-content').waitFor({state:'visible'});assert.equal(new URL(page.url()).searchParams.get('selected'),ids[2]);
 await page.locator('.detail-toolbar button[title="詳細を閉じる"]').click();assert.equal(new URL(page.url()).searchParams.get('selected'),null);
 // Actual DOM vs independently generated canonical expectations, PC and SP.
 const cases=JSON.parse(fs.readFileSync('docs/reviews/reconstruction-2026-p6-metrics.json')).cases;
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:1000});
  await page.goto(base+'/compare/?artist_id=G00001&creator_id=C00001&partner_id=C00028&include_cover=1');await page.locator('.compare-ranks').waitFor();
  const count=await page.evaluate(async cases=>{
   const {mountCreatorComparison}=await import('/creator-compare-body.js');
   const host=document.createElement('div');document.querySelector('main').append(host);const api=mountCreatorComparison(host);
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   for(const c of cases){
    await api.render({artist_id:c.artist_id,creator_id:c.ids[0],partner_id:c.ids[1],...c.condition});
    const table=host.querySelector('.compare-ranks');check(!!table,'rank table');
    Object.keys(c.creators[0].categories).forEach((cat,j)=>c.creators.forEach((creator,i)=>{const m=creator.categories[cat];check(table.tBodies[0].rows[j].cells[i+1].textContent===`${m.rank==null?'－':m.rank+'位'} / ${m.work_count}曲`,'rank/count '+c.artist_id+' '+JSON.stringify(c.condition)+' '+cat+' '+i+' '+table.tBodies[0].rows[j].cells[i+1].textContent);}));
    const tops=host.querySelectorAll('.compare-top3');c.creators.forEach((creator,i)=>{check(tops[i].children.length===creator.top3.length,'UI124 length');creator.top3.forEach(x=>check([...tops[i].querySelectorAll('a[data-detail]')].some(a=>new URL(a.href).searchParams.get('creator_id')===x.partner_id),'top3 ID'));});
    if(!host.querySelector('.compare-year-table'))host.querySelector('[data-view=table]').click();
    for(const cat of Object.keys(c.creators[0].categories)) {
     host.querySelector(`[data-category=${cat}]`).click();
     const rows=[...host.querySelector('.compare-year-table').tBodies[0].rows];
     rows.slice(0,-1).forEach(row=>{c.creators.forEach((creator,i)=>{const expected=creator.categories[cat].yearly[row.cells[0].textContent];check(row.cells[i+1].textContent===(expected===undefined?'－':String(expected)),'year cell');});});
     const total=rows.at(-1);c.creators.forEach((creator,i)=>check(Number(total.cells[i+1].textContent)===creator.categories[cat].work_count,'year total'));
    }
    for(const region of Object.keys(c.works)){
     const button=host.querySelector(`[data-region=${region}]`);check(Number(button.querySelector('strong').textContent)===c.works[region].length,'Venn count');button.click();
     const actual=[...host.querySelectorAll('.creator-work-list a')].map(a=>new URL(a.href).searchParams.get('work_id')).sort();check(JSON.stringify(actual)===JSON.stringify(c.works[region]),'Venn works');
    }
   }
   api.destroy();host.remove();return cases.length;
  },cases);assert.equal(count,40);
 }
 // Twelve widths, responsive defaults and actual image artifacts.
 for(const width of [320,390,430,640,641,768,1024,1199,1200,1280,1440,1920]){
  await page.setViewportSize({width,height:1000});await page.goto(base+'/compare/?artist_id=G00001&creator_id=C00001&partner_id=C00028&include_cover=1');await page.locator('.compare-ranks').waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`);
  assert.equal(await page.locator('.compare-year-table').count(),width>640?1:0);
  await page.screenshot({path:`/workspace/p6-screenshots/compare-${width}.png`,fullPage:true});
  if(width===1280){await page.locator('[data-view=graph]').click();await page.screenshot({path:'/workspace/p6-screenshots/graph-1280.png',fullPage:true});}
 }
 for(const width of [320,390,430,640]){
  await page.setViewportSize({width,height:844});await page.goto(base+'/search/?tab=creators&artist_id=G00001');await page.locator('dialog[open] .creator-grid button').first().waitFor();
  assert(await page.locator('#results').evaluate(n=>getComputedStyle(n).overflowY==='visible'));
  await page.locator('#query').fill('やまざき');await page.locator('.creator-grid button').filter({hasText:'山崎あおい'}).click();
  await page.locator('#query').fill('つんく');await page.locator('.creator-grid button').filter({hasText:/^つんく$/}).click();
  await page.locator('.picker-finish').click();await page.locator('.sp-comparison-body .compare-ranks').waitFor();
  await page.locator('.sp-comparison-parent > button').click();await page.keyboard.press('Escape');await page.locator('.compare-ranks').waitFor();
  await page.locator('.sp-comparison-parent > button').click();await page.screenshot({path:`/workspace/p6-screenshots/picker-${width}.png`,fullPage:true});
  await page.locator('.picker-toolbar button').click();await page.locator('.compare-ranks').waitFor();await page.screenshot({path:`/workspace/p6-screenshots/parent-${width}.png`,fullPage:true});
 }
 await page.setViewportSize({width:1280,height:1000});await page.goto(base+'/search/?tab=creators&artist_id=G00001');await page.locator('.creator-grid button').first().waitFor();
 await page.locator('.creator-grid button').filter({hasText:/^星部ショウ$/}).click();await page.locator('.creator-grid button').filter({hasText:/^山崎あおい$/}).click();await page.locator('.compare-ranks').waitFor();
 await page.locator('#query').fill('つんく');await page.locator('.creator-grid button').filter({hasText:/^つんく$/}).waitFor();assert.equal(await page.locator('.selected-creator').count(),2);
 await page.locator('#artist-select').selectOption('G00004');await page.locator('.compare-ranks').waitFor();assert.equal(await page.locator('#query').inputValue(),'');assert.equal(await page.locator('.selected-creator').count(),2);await page.screenshot({path:'/workspace/p6-screenshots/creator-list-pane-1280.png',fullPage:true});
 // New and existing native dialogs are distinct and reusable.
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:900});await page.goto(base+'/analysis/?artist_id=G00001');await page.locator('.aggregation-help').waitFor();
  for(let n=0;n<2;n++){await page.locator('.aggregation-help').click();await page.locator('dialog[open]').waitFor();assert((await page.locator('dialog[open]').innerText()).includes('共同制作の集計方法について'));await page.keyboard.press('Escape');}
  await page.goto(base+'/analysis/detail/?artist_id=G00001&creator_id=C00028&partner_id=C00028');await page.locator('#breakdown-help').waitFor();await page.locator('#breakdown-help').click();assert((await page.locator('dialog[open]').innerText()).includes('共同制作の内訳について'));await page.keyboard.press('Escape');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(ga,[]);console.log(JSON.stringify({canonical_dom_cases:80,widths:12,errors,ga,screenshots:'/workspace/p6-screenshots'}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
