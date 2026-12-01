// Run with Playwright, Chromium, and npm run site:preview.
// BASE_URL=http://localhost:4173 CHROMIUM_PATH=/usr/bin/chromium node test/browser/detail-help.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.BASE_URL || 'http://localhost:4173';
const title = '共同制作の内訳について';
const description = '同じ楽曲でも音源によって担当構成が異なる場合があるため、内訳の合計は共同制作曲数と一致しないことがあります。';

for (const width of [320, 390, 430, 1440]) {
  test(`collaboration help and aggregation method at ${width}px`, async () => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
      args: ['--no-sandbox']
    });
    try {
      const hasTouch = width !== 1440;
      const page = await browser.newPage({ viewport: { width, height: hasTouch ? 650 : 900 }, hasTouch });
      const errors = [];
      const dataRequests = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('request', request => {
        if (new URL(request.url()).pathname.startsWith('/data/')) dataRequests.push(request.url());
      });
      const noOverflow = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const pair = '/analysis/detail/?artist_id=G00001&creator_id=C00001&partner_id=C00076';
      await page.goto(base + pair);
      const help = page.getByRole('button', { name: title });
      const dialog = page.getByRole('dialog', { name: title });
      await help.waitFor();
      assert(await dialog.isHidden());
      assert.equal(await page.getByText(description, { exact: true }).count(), 1);
      assert(await page.getByText(description, { exact: true }).isHidden());
      assert(await help.isEnabled());
      const bounds = await help.boundingBox();
      assert(bounds.width >= 44 && bounds.height >= 44);

      await page.evaluate(() => scrollTo(0, 120));
      await help.focus();
      const snapshot = () => page.evaluate(() => ({
        url: location.href, length: history.length, state: history.state,
        scroll: scrollY, artist: document.querySelector('#artist-select').value,
        authors: document.querySelector('#collaboration-creators').textContent
      }));
      const before = await snapshot();
      if (hasTouch) assert(before.scroll > 0);
      const requestCount = dataRequests.length;
      const press = node => hasTouch ? node.tap() : node.click();
      const checkClosed = async expected => {
        await dialog.waitFor({ state: 'hidden' });
        await page.waitForFunction(() => document.activeElement.id === 'breakdown-help');
        assert.deepEqual(await snapshot(), expected);
      };

      await press(help);
      await dialog.waitFor();
      assert.equal(await dialog.getByRole('heading').textContent(), title);
      assert.equal(await dialog.locator('p').textContent(), description);
      const closeIcon = dialog.getByText('×', { exact: true });
      assert(await closeIcon.evaluate(node => node === document.activeElement));
      await page.keyboard.press('Tab');
      assert(await dialog.getByText('閉じる', { exact: true }).evaluate(node => node === document.activeElement));
      await press(dialog.locator('p'));
      assert(await dialog.isVisible());
      await press(closeIcon);
      await checkClosed(before);

      await page.keyboard.press('Enter');
      await press(dialog.getByText('閉じる', { exact: true }));
      await checkClosed(before);

      await page.keyboard.press('Space');
      await dialog.waitFor();
      await page.keyboard.press('Escape');
      await checkClosed(before);

      await press(help);
      await dialog.waitFor();
      if (hasTouch) await page.touchscreen.tap(3, 3);
      else await page.mouse.click(3, 3);
      await checkClosed(before);
      assert.equal(dataRequests.length, requestCount);
      await noOverflow();

      await page.selectOption('#artist-select', 'G00004');
      await page.getByText('共同制作実績はありません。', { exact: true }).waitFor();
      assert(await help.isEnabled());
      const zero = await snapshot();
      await press(help);
      await dialog.waitFor();
      await page.keyboard.press('Escape');
      await checkClosed(zero);
      await noOverflow();

      await page.selectOption('#artist-select', 'G00001');
      await page.waitForFunction(() => document.querySelector('#collaboration-total').textContent.endsWith('：2曲'));
      await press(page.locator('#collaboration-works > li > a').first());
      await page.waitForURL('**/songs/detail/**');
      await page.locator('#work-content').waitFor();

      await page.goto(base + '/more/');
      const method = page.locator('#aggregation-method');
      assert.equal(await method.getByRole('heading', { name: title }).count(), 1);
      assert.equal(await page.getByText(description, { exact: true }).count(), 1);
      assert(await method.getByText(description, { exact: true }).isVisible());
      await noOverflow();
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}
