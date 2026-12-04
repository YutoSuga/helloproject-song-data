const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');

// Also invoked by post-release-ui.cjs so the original UI suite catches RV130-01.
async function checkDialogReopen(browser) {
  const phase = process.env.REPRODUCE === '1' ? 'before' : 'after';
  const out = 'docs/screenshots/ui-21-23/rv130-01';
  fs.mkdirSync(out, { recursive: true });
  const results = [];
  for (const width of [390, 1280]) for (const pointer of ['mouse', 'touch']) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: true });
    await page.goto('http://localhost:4173/analysis/detail/?artist_id=G00001&creator_id=C00001&partner_id=C00076');
    const help = page.locator('#breakdown-help');
    const dialog = page.locator('#breakdown-dialog');
    const title = page.locator('#breakdown-dialog-title');
    const bottomClose = dialog.getByRole('button', { name: '閉じる', exact: true }).last();
    const pointerOpen = () => pointer === 'mouse' ? help.click() : help.tap();
    const geometry = () => page.evaluate(() => ({
      scroll: scrollY, width: document.documentElement.clientWidth,
      helpX: document.querySelector('#breakdown-help').getBoundingClientRect().x,
      overflow: getComputedStyle(document.documentElement).overflowY
    }));
    await help.scrollIntoViewIfNeeded();
    const normal = await geometry();
    const close = async method => {
      if (method === 'Escape') await page.keyboard.press('Escape');
      else await bottomClose.click();
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await help.evaluate(e => e === document.activeElement), true, 'focus restored');
      assert.deepEqual(await geometry(), normal, 'layout and scroll restored');
    };
    for (const [scenario, end] of [['first', 'Escape'], ['reopen-after-escape', 'button'], ['reopen-after-button', 'Escape'], ['repeat', 'Escape'], ['keyboard', 'Escape']]) {
      if (scenario === 'keyboard') { await help.focus(); await page.keyboard.press('Enter'); }
      else await pointerOpen();
      await dialog.waitFor();
      const result = await title.evaluate(e => {
        const s = getComputedStyle(e);
        return { active: e === document.activeElement, focusVisible: e.matches(':focus-visible'), outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth };
      });
      assert(result.active, 'heading remains the initial focus');
      const opened = await geometry();
      assert.equal(opened.overflow, 'hidden', 'background scroll locked');
      assert.equal(opened.width, normal.width, 'no width shift');
      assert.equal(opened.scroll, normal.scroll, 'no scroll shift');
      await page.mouse.wheel(0, 200);
      await page.waitForTimeout(50);
      assert.equal((await geometry()).scroll, normal.scroll, 'wheel cannot scroll background');
      const pass = result.outlineStyle === 'none' || result.outlineWidth === '0px';
      results.push({ width, pointer, scenario, ...result, pass, restoredAfterClose: true });
      if (scenario === 'reopen-after-escape') await page.screenshot({ path: `${out}/${phase}-${width}-${pointer}-reopen.png` });
      await page.keyboard.press('Tab');
      assert(await bottomClose.evaluate(e => e === document.activeElement), 'Tab reaches bottom close');
      const ring = await bottomClose.evaluate(e => ({ visible: e.matches(':focus-visible'), style: getComputedStyle(e).outlineStyle, width: getComputedStyle(e).outlineWidth }));
      assert(ring.visible && ring.style !== 'none' && ring.width !== '0px', 'interactive keyboard focus remains visible');
      if (scenario === 'keyboard') await page.screenshot({ path: `${out}/${phase}-${width}-${pointer}-keyboard.png` });
      await page.keyboard.press('Shift+Tab');
      assert(await dialog.locator('.dialog-close').evaluate(e => e === document.activeElement), 'Shift+Tab reaches icon close');
      assert(await dialog.locator('.dialog-close').evaluate(e => e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none'), 'icon close keeps its keyboard ring');
      // Cycle in both directions: focus may visit the native modal root/body, never a background control.
      for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        assert(await page.evaluate(() => document.activeElement === document.body || document.querySelector('#breakdown-dialog').contains(document.activeElement)), 'modal focus stays isolated');
      }
      await close(end);
    }
    await page.close();
  }
  fs.writeFileSync(`${out}/${phase}.json`, JSON.stringify(results, null, 2));
  if (phase === 'before') assert(results.some(r => !r.pass && r.scenario === 'reopen-after-escape'), 'must reproduce RV130-01');
  else assert(results.every(r => r.pass), 'static heading must never draw an outline');
  console.log(`RV130-01 ${phase}: ${results.filter(r => r.pass).length}/${results.length} heading outline checks; interaction checks passed`);
}
module.exports = { checkDialogReopen };
if (require.main === module) (async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try { await checkDialogReopen(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
