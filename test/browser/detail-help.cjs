// Run with Playwright, Chromium, and npm run site:preview.
// BASE_URL=http://localhost:4173 CHROMIUM_PATH=/usr/bin/chromium node test/browser/detail-help.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.BASE_URL || 'http://localhost:4173';
const pair = '/analysis/detail/?artist_id=G00001&creator_id=C00001&partner_id=C00076';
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
      const overflow = () => page.evaluate(() => getComputedStyle(document.documentElement).overflowY);
      const normalOverflow = await overflow();
      if (hasTouch) assert(before.scroll > 0);
      const requestCount = dataRequests.length;
      const press = node => hasTouch ? node.tap() : node.click();
      const checkClosed = async expected => {
        await dialog.waitFor({ state: 'hidden' });
        await page.waitForFunction(() => document.activeElement.id === 'breakdown-help');
        assert.deepEqual(await snapshot(), expected);
        assert.equal(await overflow(), normalOverflow, 'closing must release the document scroll lock');
      };

      await press(help);
      await dialog.waitFor();
      assert.equal(await dialog.getByRole('heading').textContent(), title);
      assert.equal(await dialog.locator('p').textContent(), description);
      const closeIcon = dialog.getByText('×', { exact: true });
      assert(await dialog.getByRole('heading').evaluate(node => node === document.activeElement));
      await page.keyboard.press('Tab');
      assert(await dialog.getByText('閉じる', { exact: true }).evaluate(node => node === document.activeElement));
      await press(dialog.locator('p'));
      assert(await dialog.isVisible());
      const modal = await dialog.boundingBox();
      const inside = { x: modal.x + 4, y: modal.y + 4 };
      const outside = { x: 3, y: 3 };
      for (const [start, end] of [[inside, outside], [outside, inside]]) {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await page.mouse.move(end.x, end.y, { steps: 4 });
        await page.mouse.up();
        assert(await dialog.isVisible(), 'dragging across the dialog edge must not dismiss it');
      }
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
      await help.scrollIntoViewIfNeeded();
      await help.focus();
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
      assert.equal(await method.getByText(description, { exact: true }).count(), 1);
      assert(await method.getByText(description, { exact: true }).isVisible());
      await noOverflow();
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

for (const { width, height, touch, zero } of [
  { width: 390, height: 650 },
  { width: 390, height: 650, touch: true },
  { width: 390, height: 350 },
  { width: 390, height: 350, touch: true },
  { width: 1440, height: 600 },
  { width: 390, height: 350, touch: true, zero: true }
]) {
  test(`modal scroll isolation at ${width}×${height} with ${touch ? 'touch' : 'wheel'}${zero ? ', zero works' : ''}`, async () => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
      args: ['--no-sandbox'],
      ignoreDefaultArgs: ['--hide-scrollbars']
    });
    try {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: Boolean(touch) });
      await page.goto(base + (zero ? pair.replace('G00001', 'G00004') : pair));
      const help = page.getByRole('button', { name: title });
      const dialog = page.getByRole('dialog', { name: title });
      await help.waitFor();
      if (zero) assert(await page.getByText('共同制作実績はありません。').isVisible());
      const start = height === 350 ? 110 : 30;
      await page.evaluate(y => scrollTo(0, y), start);
      const position = () => page.evaluate(() => scrollY);
      const layout = () => page.locator('.content').evaluate(node => {
        const { x, width } = node.getBoundingClientRect();
        return { x, width };
      });
      await help.scrollIntoViewIfNeeded();
      await help.focus();
      const before = await position();
      const beforeLayout = await layout();
      assert(before > 0, 'page has scrolled to the actual opener');
      const openerInView = () => help.evaluate(node => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button') === node;
      });
      assert(await openerInView(), 'opener must be within the visible viewport');

      const cdp = touch ? await page.context().newCDPSession(page) : null;
      const scroll = async (x, y) => {
        if (cdp) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          for (let distance = 20; distance <= 120; distance += 20) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - distance }] });
          }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else {
          await page.mouse.move(x, y);
          await page.mouse.wheel(0, 300);
        }
      };

      if (touch) await help.tap();
      else await help.click();
      await dialog.waitFor();
      const visibleAtOpen = await position();
      await scroll(5, height - 20);
      // Wheel and swipe scrolling are asynchronous compositor operations.
      await page.waitForTimeout(250);
      const during = await position();
      assert(await dialog.isVisible(), 'scrolling the backdrop must not dismiss the dialog');
      assert.deepEqual(await layout(), beforeLayout, 'opening must not change the page width or alignment');

      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await page.waitForFunction(() => document.activeElement.id === 'breakdown-help');
      const after = await position();
      console.log(`  Page scrollY (before / opened / gesture / closed): ${before} / ${visibleAtOpen} / ${during} / ${after}`);
      assert.deepEqual([visibleAtOpen, during, after], [before, before, before]);
      assert(await openerInView(), 'restored focus must be visible');
      await scroll(5, height - 20);
      await page.waitForFunction(y => scrollY > y, after);
      assert.deepEqual(await layout(), beforeLayout, 'closing must preserve the page width and alignment');

      await page.evaluate(y => scrollTo(0, y), before);
      await help.click();
      await dialog.locator('p').evaluate(node => {
        node.append(' ダイアログ内のスクロール検証。'.repeat(200));
      });
      const modal = await dialog.boundingBox();
      const bodyScroll = await position();
      const innerBefore = await dialog.evaluate(node => node.scrollTop);
      await scroll(modal.x + modal.width / 2, modal.y + modal.height - 35);
      await page.waitForFunction(y => document.querySelector('dialog[open]').scrollTop > y, innerBefore);
      assert.equal(await position(), bodyScroll, 'internal scrolling must leave the page position unchanged');
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
    } finally {
      await browser.close();
    }
  });
}
