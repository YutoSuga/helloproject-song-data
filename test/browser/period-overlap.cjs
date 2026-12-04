const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium', args:['--no-sandbox']});
  const results = [];
  const reproduce = process.env.REPRODUCE === '1';
  for (const width of [320,390,1280]) for (const input of ['mouse','touch']) {
    const page = await browser.newPage({viewport:{width,height:900}, hasTouch:input === 'touch'});
    const cdp = await page.context().newCDPSession(page);
    const open = async (from=2019,to=2019,route='ranking/') => {
      await page.goto(`http://localhost:4173/${route}${route.includes('?')?'&':'?'}artist_id=G00001&year_from=${from}&year_to=${to}`);
      await page.waitForFunction(() => document.querySelectorAll('.period-histogram span').length > 2);
      await page.waitForFunction(() => !document.querySelector('#data-status').textContent.includes('読み込'));
      await page.locator('.period-slider').scrollIntoViewIfNeeded();
    };
    const values = () => page.locator('.period-slider input').evaluateAll(es=>es.map(e=>Number(e.value)));
    const drag = async (year, targets) => {
      const geometry = await page.locator('.period-slider').evaluate(e=>{const r=e.getBoundingClientRect(),s=e.querySelector('input');return {x:r.x,y:r.y+r.height/2,width:r.width,min:Number(s.min),max:Number(s.max)}});
      const x = year => geometry.x + Math.max(2, Math.min(geometry.width-2, (year-geometry.min)/(geometry.max-geometry.min)*geometry.width));
      const send = async (type,year) => {
        if(input==='mouse') {if(type==='start'){await page.mouse.move(x(year),geometry.y);await page.mouse.down()} else if(type==='end')await page.mouse.up();else await page.mouse.move(x(year),geometry.y,{steps:8});}
        else await cdp.send('Input.dispatchTouchEvent',{type:{start:'touchStart',move:'touchMove',end:'touchEnd'}[type],touchPoints:type==='end'?[]:[{x:x(year),y:geometry.y}]});
      };
      const url = page.url(); await send('start',year);
      for(const target of targets){await send('move',target);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
      assert.equal(page.url(),url,'no URL changes during drag');
      const preview=await values();await send('end',targets.at(-1)??year);
      await page.waitForTimeout(100);
      assert.deepEqual(await values(),preview,'committed values match preview');
      return values();
    };
    for(const direction of [-1,1]) {
      await open();const actual=await drag(2019,[2019+direction*2]);const expected=direction<0?[2017,2019]:[2019,2021];
      results.push({width,input,direction,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
      if(!reproduce)assert.deepEqual(actual,expected);
    }
    if(!reproduce){
      for(const [from,to,start,targets,expected] of [
        [2017,2021,2017,[2018],[2018,2021]], [2017,2021,2021,[2017],[2017,2017]],
        [2013,2013,2013,[2015],[2013,2015]], [2026,2026,2026,[2024],[2024,2026]],
        [2019,2019,2019,[2021,2017],[2019,2019]], [2019,2019,2019,[2017,2021],[2019,2019]],
      ]){await open(from,to);assert.deepEqual(await drag(start,targets),expected,`${width} ${input} ${from}-${to} via ${targets}`);}
      await open();const before=page.url(),length=await page.evaluate(()=>history.length);await drag(2019,[]);assert.equal(page.url(),before);assert.equal(await page.evaluate(()=>history.length),length);
      await page.locator('#year-from').fill('2018');await page.locator('#year-from').press('Tab');await page.locator('#year-to').fill('2018');await page.locator('#year-to').press('Tab');assert.deepEqual(await drag(2018,[2020]),[2018,2020]);
      assert.equal(new URL(page.url()).searchParams.get('year_to'),'2020');
      await page.locator('#period-start').focus();await page.keyboard.press('ArrowLeft');assert.deepEqual(await values(),[2017,2020]);
      await page.locator('#period-clear').click();assert.equal(await page.locator('#year-from').inputValue(),'');assert.equal(await page.locator('#year-to').inputValue(),'');
      for(const route of ['analysis/?tab=pairs&mode=lyrics_composition','analysis/?tab=creator&creator_id=C00028']){await open(2019,2019,route);assert.deepEqual(await drag(2019,[2021]),[2019,2021]);}
    }
    await page.close();
  }
  fs.mkdirSync('docs/reviews/rv129-01',{recursive:true});
  fs.writeFileSync(`docs/reviews/rv129-01/${reproduce?'before':'after'}.json`,JSON.stringify(results,null,2));
  console.log(JSON.stringify(results));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
