// Run from the repository root with Playwright, Chromium, and site:preview running.
// BASE_URL=http://localhost:4173 CHROMIUM_PATH=/usr/bin/chromium node test/browser/detail-artist-r01.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.BASE_URL || 'http://localhost:4173';
const screens = [
  { name: 'creator', path: '/creators/detail/?creator_id=C00001', content: '#creator-content', status: '#creator-status', total: '#creator-overview', counts: ['提供楽曲 11曲', '提供楽曲 3曲'] },
  { name: 'pair', path: '/analysis/detail/?creator_id=C00001&partner_id=C00076', content: '#collaboration-content', status: '#data-status', total: '#collaboration-total', counts: ['共同制作曲数（全担当区分）：2曲', '共同制作曲数（全担当区分）：0曲'] }
];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
for (const width of [1440, 390]) for (const screen of screens) {
  test(`${screen.name} ${width}: loading, failure, retry, focus, races, history and direct URLs`, async () => {
    const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 1000 } });
    const exceptions = [];
    page.on('pageerror', error => exceptions.push(error.message));
    const picker = page.locator('#artist-select');
    const retry = page.locator('#detail-retry');
    const url = artist => `${base}${screen.path}&artist_id=${artist}`;
    const visiblePicker = async () => {
      assert(await picker.isVisible(), 'artist select must remain visible');
      assert(await picker.isEnabled(), 'artist select must remain enabled');
    };
    const focus = async () => assert(await picker.evaluate(node => node === document.activeElement), 'select must retain keyboard focus');
    const ready = async artist => {
      await page.waitForFunction(({ selector, text, content }) => !document.querySelector(content).hidden && document.querySelector(selector).textContent === text,
        { selector: screen.total, text: screen.counts[artist === 'G00001' ? 0 : 1], content: screen.content });
      assert.equal(await picker.inputValue(), artist);
      assert.equal(new URL(page.url()).searchParams.get('artist_id'), artist);
      assert.equal(new URL(page.url()).searchParams.get('creator_id'), 'C00001');
      if (screen.name === 'pair') assert.equal(new URL(page.url()).searchParams.get('partner_id'), 'C00076');
      const hrefs = await page.locator(`${screen.content} a`).evaluateAll(nodes => nodes.map(node => node.href));
      assert(hrefs.every(href => new URL(href).searchParams.get('artist_id') === artist));
      await visiblePicker();
    };
    // Gate a real request, then release it in the order required by the scenario.
    const gateB = async outcome => {
      let release, entered, removed = false;
      const gate = new Promise(resolve => { release = resolve; });
      const hit = new Promise(resolve => { entered = resolve; });
      const handler = async route => {
        entered();
        await gate;
        if (removed) return; // Navigation tests deliberately detach the old handler.
        if (outcome === 'failure') await route.fulfill({ status: 503, body: 'unavailable' });
        else await route.continue();
      };
      await page.route('**/data/songs/G00004.json', handler);
      return { hit, release, remove: async () => { removed = true; await page.unroute('**/data/songs/G00004.json', handler); } };
    };
    try {
      // A -> B -> A with a delayed success, then a delayed failure. No synthetic change events.
      for (const outcome of ['success', 'failure']) {
        await page.goto(url('G00001'));
        await ready('G00001');
        const delayed = await gateB(outcome);
        await picker.focus();
        await page.keyboard.press('ArrowDown');
        await delayed.hit;
        await visiblePicker();
        await focus();
        assert.match(await page.locator(screen.status).innerText(), /読み込/);
        await picker.selectOption('G00001');
        await ready('G00001');
        const oldResponse = page.waitForResponse(response => response.url().endsWith('/data/songs/G00004.json'));
        delayed.release();
        await (await oldResponse).finished();
        await wait(20);
        await ready('G00001');
        assert(await page.locator(screen.status).isHidden(), 'old error must not overwrite A');
        await focus();
        await delayed.remove();
      }
      // Failure -> another artist, and failure -> same artist retry.
      await page.goto(url('G00001'));
      await ready('G00001');
      let delayed = await gateB('failure');
      await picker.focus();
      await page.keyboard.press('ArrowDown');
      await delayed.hit;
      delayed.release();
      await retry.waitFor();
      assert.match(await page.locator(screen.status).innerText(), /再読み込み/);
      await visiblePicker();
      await focus();
      await picker.selectOption('G00001');
      await ready('G00001');
      await picker.selectOption('G00004');
      await retry.waitFor();
      await delayed.remove();
      const successful = await gateB('success');
      await retry.click();
      await successful.hit;
      await visiblePicker();
      await focus();
      successful.release();
      await ready('G00004');
      await focus();
      await successful.remove();
      assert(await retry.isHidden());
      // Browser back/forward during an outstanding request.
      await page.goto(url('G00001'));
      await ready('G00001');
      delayed = await gateB('success');
      await picker.selectOption('G00004');
      await delayed.hit;
      await page.goBack();
      await ready('G00001');
      await page.goForward();
      await visiblePicker();
      delayed.release();
      await ready('G00004');
      await delayed.remove();
      // Reload while B is loading, and direct navigation away while it is loading.
      for (const target of ['reload', 'direct']) {
        await page.goto(url('G00001'));
        await ready('G00001');
        delayed = await gateB('failure');
        await picker.selectOption('G00004');
        await delayed.hit;
        await visiblePicker();
        await delayed.remove();
        if (target === 'reload') await page.reload({ waitUntil: 'domcontentloaded' });
        else await page.goto(url('G00001'), { waitUntil: 'domcontentloaded' });
        delayed.release();
        await ready(target === 'reload' ? 'G00004' : 'G00001');
      }
      await page.goto(url('G00004'));
      await ready('G00004');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(exceptions, []);
    } finally { await browser.close(); }
  });
}
