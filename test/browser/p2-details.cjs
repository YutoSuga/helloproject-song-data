// Run against npm run site:preview (port 4173), with the existing Playwright installation.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
 try {
  for (const width of [390, 1280]) {
   const page = await browser.newPage({ viewport: { width, height: 900 } });
   const errors = []; page.on('pageerror', e => errors.push(String(e)));
   await page.goto('http://localhost:4173/creators/detail/?artist_id=G00001&creator_id=C00028');
   await page.locator('#creator-content').waitFor({ state: 'visible' });
   assert.equal(await page.locator('h1').textContent(), 'つんく');
   for (const mode of ['表', 'グラフ']) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    assert.equal(await page.getByRole('button', { name: mode, exact: true }).getAttribute('aria-pressed'), 'true');
   }
   if (width === 390) {
    const toggle = page.locator('.detail-yearly .section-toggle');
    await toggle.click(); assert.equal(await toggle.getAttribute('aria-expanded'), 'false'); await toggle.click();
   }
   await page.selectOption('#artist-select', 'G00004');
   await page.locator('#creator-overview').filter({ hasText: '0曲' }).waitFor();
   await page.goto('http://localhost:4173/analysis/detail/?artist_id=G00001&creator_id=C00028&partner_id=C00028');
   await page.locator('#collaboration-content').waitFor({ state: 'visible' });
   await page.locator('#breakdown-help').click(); assert(await page.locator('dialog').isVisible());
   await page.keyboard.press('Escape'); assert(!(await page.locator('dialog').isVisible()));
   const workLink = page.locator('#collaboration-works a').first();
   await workLink.click(); await page.locator('#work-content').waitFor({ state: 'visible' });
   assert(await page.locator('.credit-list a').count() > 0);
   // Real DOM isolation, multiple instances, replacement, request races and event disposal.
   const result = await page.evaluate(async () => {
    const { mountCreatorDetail } = await import('/creator-detail-body.js');
    const { mountCollaborationDetail } = await import('/collaboration-detail-body.js');
    const { mountSongDetail } = await import('/song-detail-body.js');
    const outside = document.querySelector('main').innerHTML;
    const a = document.createElement('div'), b = document.createElement('div'); document.body.append(a, b);
    let changes = 0, navigations = 0;
    const c = mountCreatorDetail(a, { onChange: () => changes++, onNavigate: () => { navigations++; return true; } });
    const creator = { artist_id: 'G00001', creator_id: 'C00028', role: 'all' };
    await c.render(creator);
    const d = mountCreatorDetail(b); await d.render(creator);
    const ids = [...document.querySelectorAll('[id]')].map(n => n.id);
    const unique = ids.length === new Set(ids).size;
    await c.render({ ...creator, creator_id: 'C00009' });
    const filter = a.querySelector('[data-role="lyrics"]'); filter.click();
    a.querySelector('a').click();
    const once = changes === 1 && navigations === 1;
    const pending = c.render({ ...creator, artist_id: 'G00005' });
    const pair = mountCollaborationDetail(a);
    filter.click(); // detached old control must have no effect
    await pair.render({ artist_id: 'G00001', creator_id: 'C00002', partner_id: 'C00002' });
    await pending;
    const selfCompositionArrangement = a.textContent.includes('本人が同じ音源') && a.querySelector('[id$="collaboration-breakdown"]').textContent.includes('作曲') && a.querySelector('[id$="collaboration-breakdown"]').textContent.includes('編曲');
    const works = (await (await fetch('/data/songs/G00001.json')).json()).works;
    const multi = works.find(w => w.songs.length > 1);
    const song = mountSongDetail(a);
    await song.render({ artist_id: 'G00001', work_id: multi.work_id });
    const recordings = a.querySelectorAll('.recording').length === multi.songs.length;
    await song.render({ artist_id: 'G00001', work_id: works[0].work_id });
    const rerender = a.querySelectorAll('.credit-list').length === works[0].songs.length;
    song.destroy(); d.destroy(); c.destroy(); pair.destroy();
    const isolated = document.querySelector('main').innerHTML === outside;
    const disposed = !a.children.length && !b.children.length && changes === 1;
    a.remove(); b.remove();
    return { unique, once, selfCompositionArrangement, recordings, rerender, isolated, disposed };
   });
   for (const [key, value] of Object.entries(result)) assert(value, key);
   await page.goto('http://localhost:4173/creators/detail/?artist_id=G00001&creator_id=C00028&creator_id=C00009');
   await page.waitForURL('**/search/**');
   assert.equal(new URL(page.url()).searchParams.get('tab'), 'creators');
   assert.equal(await page.locator('#creator-content').count(), 0);
   assert.deepEqual(errors, []);
   await page.close(); console.log(`${width}: standalone + container DOM PASS`);
  }
 } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
