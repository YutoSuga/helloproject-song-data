const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const errors=[]; const results=[]; const base=process.env.P5_BASE || 'http://localhost:4173';
 fs.mkdirSync('/workspace/p5-screenshots',{recursive:true});
 try {
 const page=await browser.newPage({viewport:{width:1280,height:1000}}); page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(base+'/creators/detail/?artist_id=G00001&creator_id=C00028');
 await page.locator('#creator-content').waitFor({state:'visible'});
 // Mount the actual shared bodies and compare every public creator and pair with P1.
 const data=await page.evaluate(async()=>{
  const {creatorDetailMetrics,collaborationDetailMetrics}=await import('/creator-comparison-model.js');
  const {mountCreatorDetail}=await import('/creator-detail-body.js');
  const {mountCollaborationDetail}=await import('/collaboration-detail-body.js');
  const {getCreatorDetail,categoryIds}=await import('/creator-catalog-model.js');
  const {metricRank,metricCount}=await import('/detail-metric-format.js');
  const {loadPublishedCreators}=await import('/public-data.js');
  const creators=await loadPublishedCreators(); const host=document.createElement('div'); document.body.append(host);
  const result=[];
  const check=(v,message)=>{if(!v)throw Error(message)};
  for(const artist_id of ['G00001','G00004','G00005']) {
   const [ranking,catalog]=await Promise.all(['rankings','songs'].map(type=>fetch(`/data/${type}/${artist_id}.json`).then(r=>r.json())));
   const creator=mountCreatorDetail(host);
   for(const creator_id of creators.keys()) {
    await creator.render({artist_id,creator_id});
    const metric=creatorDetailMetrics(ranking,catalog,creator_id), detail=getCreatorDetail(ranking,catalog,creator_id,creators);
    const rows=[...host.querySelectorAll('.creator-ranks tbody tr')]; check(rows.length===5,'five rows');
    rows.forEach((row,i)=>{const m=metric.categories[categoryIds[i]];check(row.cells[1].textContent===metricRank(m),'creator rank');check(row.cells[2].textContent===metricCount(m),'creator count')});
    check(host.querySelectorAll('.detail-creator-work-list > li').length===detail.works.length,'all provided works');
    check(host.querySelectorAll('.self-label').length===(metric.top3.some(r=>r.partner_id===creator_id)?1:0),'self label');
    const top=[...host.querySelectorAll('.detail-creator-collaborators > li')];check(top.length===metric.top3.length,'top3 length');
    top.forEach((row,i)=>check(row.querySelector('.lab-count').textContent===`${metricCount(metric.top3[i])} ›`,'top3 count'));
    const tables=[...host.querySelectorAll('.yearly-mobile-table tbody tr')];
    if(detail.years.length) {
     detail.rows.forEach((_,i)=>{
      const cells=metric.yearly.categories[categoryIds[i]].cells.filter(c=>detail.years.includes(c.year));
      check(cells.reduce((n,c)=>n+c.excluded,0)===metric.categories[categoryIds[i]].excluded.work_count,'annual excluded sum');
      check(cells.reduce((n,c)=>n+c.included,0)===metric.categories[categoryIds[i]].included.work_count,'annual included sum');
      cells.forEach((cell,j)=>{const text=`${cell.excluded}${cell.additional_cover_count?`（+${cell.additional_cover_count}）`:''}`;check(tables[j].cells[i+1].textContent===text,'mobile annual');check(host.querySelectorAll('.yearly-desktop-table tbody tr')[i].cells[j+1].textContent===text,'desktop annual')});
     });
     for(const mode of ['表','グラフ']) { [...host.querySelectorAll('.yearly-controls button')].find(b=>b.textContent===mode).click();check(host.querySelector('.yearly-graph').hidden===(mode==='表'),'table graph toggle'); }
     host.querySelectorAll('.yearly-role-tabs button').forEach((button,i)=>{button.click();[...host.querySelectorAll('.yearly-bar-item')].forEach((bar,j)=>{const cell=metric.yearly.categories[categoryIds[i]].cells.find(c=>c.year===detail.years[j]);check(+bar.dataset.total===cell.included,'graph total');check(+bar.dataset.excluded===cell.excluded,'graph excluded');check(+bar.dataset.additional===cell.additional_cover_count,'graph cover');check(+bar.querySelector('.yearly-bar').style.getPropertyValue('--original-share')===(cell.included?cell.excluded/cell.included:0),'graph original share');check(+bar.querySelector('.yearly-bar').style.getPropertyValue('--cover-share')===(cell.included?cell.additional_cover_count/cell.included:0),'graph cover share');check(+bar.querySelector('.yearly-value').textContent===cell.included,'graph label')})});
    }
    result.push({artist_id,creator_id,categories:metric.categories,years:detail.years,top3:metric.top3.map(r=>({id:r.partner_id,count:r.excluded.work_count,additional:r.additional_cover_count}))});
   }
   creator.destroy();
   const collaboration=mountCollaborationDetail(host);
   const {allCollaborations}=await import('/collaborators.js');
   const pairs=allCollaborations(catalog.works);
   for(const pair of [...pairs,{first:'C00028',second:'C00028'}]) {
    await collaboration.render({artist_id,creator_id:pair.first,partner_id:pair.second});
    const metrics=collaborationDetailMetrics(ranking,catalog,pair.first,pair.second);
    const expected=[metrics.all,...metrics.directed,...metrics.creators];
    const rows=[...host.querySelectorAll('.collaboration-metrics tbody tr')];check(rows.length===expected.length,'pair metric rows');
    rows.forEach((row,i)=>{check(row.cells[1].textContent===metricRank(expected[i]),'pair rank');check(row.cells[2].textContent===metricCount(expected[i]),'pair count')});
    check(host.querySelectorAll('.detail-collaboration-works > li').length===metrics.all.included.work_count,'pair works');
   }
   collaboration.destroy();
  }
  host.remove();return result;
 });
 results.push({creatorCases:data.length});fs.writeFileSync('/workspace/p5-dom-metrics.json',JSON.stringify(data,null,2));
 for(const width of [320,390,430,640,641,768,1024,1199,1200,1280,1440,1920]) {
  await page.setViewportSize({width,height:1000});await page.goto(base+'/creators/detail/?artist_id=G00001&creator_id=C00028');await page.locator('#creator-content').waitFor({state:'visible'});
  for(const mode of ['表','グラフ']) {
   await page.getByRole('button',{name:mode,exact:true}).click();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width} ${mode}`);
   if([320,390,1280].includes(width))await page.screenshot({path:`/workspace/p5-screenshots/creator-${width}-${mode==='表'?'table':'graph'}.png`,fullPage:true});
  }
 }
 for(const [first,second,artist] of [['C00028','C00028','G00001'],['C00009','C00028','G00001'],['C00028','C00028','G00004']]) {
  await page.goto(`${base}/analysis/detail/?artist_id=${artist}&creator_id=${first}&partner_id=${second}`);await page.locator('#collaboration-content').waitFor({state:'visible'});
  await page.screenshot({path:`/workspace/p5-screenshots/pair-${artist}-${first}-${second}.png`,fullPage:true});
 }
 assert.deepEqual(errors,[]); console.log(JSON.stringify({results,errors}));
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
