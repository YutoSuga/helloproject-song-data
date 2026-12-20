const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});const base=process.env.P6_BASE||'http://localhost:4173';const p=await b.newPage({viewport:{width:1280,height:900}});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
try{
 for(const query of ['creator_id=C00001','creator_id=C00001&partner_id=C00001','creator_id=C99999&partner_id=C00028','creator_id=C00001&creator_id=C00028&partner_id=C00002']){
  await p.goto(base+'/compare/?artist_id=G00001&'+query);await p.waitForURL(/\/search\//);assert.equal(new URL(p.url()).searchParams.get('tab'),'creators');
 }
 await p.goto(base+'/search/?tab=creators&artist_id=G00001');await p.locator('.creator-grid button').first().waitFor();
 for(const name of ['山崎あおい','つんく'])await p.locator('.creator-grid button').filter({hasText:new RegExp('^'+name+'$')}).click();
 await p.locator('.compare-ranks').waitFor();
 const pane=p.locator('.detail-pane');await pane.locator('input[aria-label="開始年"]').fill('2023');await pane.locator('input[aria-label="開始年"]').press('Tab');await pane.locator('.compare-ranks').waitFor();
 await pane.locator('[data-region=first_only]').click();await pane.locator('.creator-work-list a').first().click();await pane.locator('.detail-work-content').waitFor({state:'visible'});
 await pane.locator('a[href*="/creators/detail/"]').first().click();await pane.locator('.detail-creator-content').waitFor({state:'visible'});
 await p.getByRole('button',{name:'前の詳細へ戻る',exact:true}).click();await pane.locator('.detail-work-content').waitFor({state:'visible'});
 await p.getByRole('button',{name:'前の詳細へ戻る',exact:true}).click();await pane.locator('.compare-ranks').waitFor();assert.equal(await pane.locator('input[aria-label="開始年"]').inputValue(),'2023');
 await pane.locator('a[href*="/creators/detail/"]').first().click();await pane.locator('.detail-creator-content').waitFor({state:'visible'});
 await p.locator('.creator-grid button').filter({hasText:/^平田祥一郎$/}).click();await pane.locator('.compare-ranks').waitFor();assert.equal(await pane.locator('input[aria-label="開始年"]').inputValue(),'2023');
 await p.getByRole('button',{name:'詳細を閉じる',exact:true}).click();await p.goBack();await p.goForward();assert(!await pane.isVisible());
 // Explicit containers, disjoint ARIA IDs and invalidated old events.
 await p.evaluate(async()=>{const {renderCreatorGroups}=await import('/creator-list.js');const hosts=[document.createElement('ul'),document.createElement('ul')];hosts.forEach(h=>document.body.append(h));let count=0;const rows=[{creator_id:'C00001',creator_name:'山崎あおい',name_kana:'やまざきあおい'}];const first=renderCreatorGroups(hosts[0],rows,'G00001',{onSelect:()=>count++}),second=renderCreatorGroups(hosts[1],rows,'G00001',{onSelect:()=>count++});const button=hosts[0].querySelector('button');button.click();first.destroy();button.click();if(count!==1)throw Error('old handler survived destroy');const ids=[...document.querySelectorAll('.kana-index button[aria-controls]')].map(n=>n.getAttribute('aria-controls'));if(new Set(ids).size!==ids.length)throw Error('duplicate ARIA target');second.destroy();hosts.forEach(h=>h.remove());});
 for(const fail of [false,true]){
  const test=await b.newPage({viewport:{width:1280,height:900}});test.on('pageerror',e=>errors.push(String(e)));let release,entered;const gate=new Promise(r=>release=r),seen=new Promise(r=>entered=r);
  await test.route('**/creator-compare-body.js',async route=>{entered();await gate;try{fail?await route.abort():await route.continue();}catch{}});
  await test.goto(base+'/ranking/?artist_id=G00001');await test.locator('.compare-checkbox').first().waitFor();await test.locator('.compare-checkbox').nth(0).check();await test.locator('.compare-checkbox').nth(1).check();await seen;
  await test.getByRole('button',{name:'詳細を閉じる',exact:true}).click();const completed=test.waitForEvent(fail?'requestfailed':'requestfinished',{predicate:r=>r.url().endsWith('/creator-compare-body.js')});release();await completed;await test.evaluate(async()=>{try{await import('/creator-compare-body.js');}catch{} });assert(!await test.locator('.detail-pane').isVisible());assert.equal(await test.locator('.pane-detail-body').innerHTML(),'');await test.close();
 }
 await p.setViewportSize({width:320,height:844});await p.goto(base+'/search/?tab=creators&artist_id=G00001');await p.locator('dialog[open]').waitFor();assert.equal(await p.locator('.picker-finish').textContent(),'閉じる');await p.locator('.picker-toolbar button').click();await p.waitForFunction(()=>document.querySelector('.sp-comparison-body').textContent.includes('選択してください'));
 await p.locator('.sp-comparison-parent > button').click();await p.locator('.creator-grid button').filter({hasText:/^山崎あおい$/}).click();assert.equal(await p.locator('.picker-finish').textContent(),'作家詳細を表示');await p.keyboard.press('Escape');await p.locator('.sp-comparison-body .detail-creator-content').waitFor({state:'visible'});
 await p.locator('.sp-comparison-parent > button').click();await p.locator('.creator-grid button').filter({hasText:/^つんく$/}).click();await p.locator('.creator-grid button').filter({hasText:/^平田祥一郎$/}).click();assert.equal(new URL(p.url()).searchParams.get('selected'),'C00001,C00009');await p.locator('.picker-finish').click();await p.locator('.compare-ranks').waitFor();
 await p.locator('[data-region=first_only]').click();await p.locator('.sp-comparison-body .creator-work-list a').first().click();await p.locator('#work-content').waitFor({state:'visible'});await p.locator('#detail-back').click();await p.locator('.sp-comparison-body .compare-ranks').waitFor();
 await p.setViewportSize({width:641,height:900});await p.locator('.detail-pane .compare-ranks').waitFor();await p.setViewportSize({width:640,height:844});await p.locator('.sp-comparison-body .compare-ranks').waitFor();
 assert.deepEqual(errors,[]);console.log('P6 history, URLs, modal 0/1/2/replacement, containers/destroy, delayed success/failure closed, 640/641 PASS');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
