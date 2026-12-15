const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const route = '/docs/design/screens/mockups/reconstruction-2026/';
const mock = (process.env.MOCK_ORIGIN || 'http://127.0.0.1:3000') + route;
const prior = (process.env.PRIOR_ORIGIN || 'http://127.0.0.1:4311') + route;
const production = process.env.MAIN_ORIGIN || 'http://127.0.0.1:4313/';
const widths = [320, 390, 430, 640, 641, 1024, 1199, 1200, 1280, 1440, 1920];
const screenshot = (page, name) =>
  page.screenshot({ path: path.join(__dirname, name + '.png') });
const action = (page, command) =>
  page.locator('[data-action="' + command + '"]:visible').first();
const parent = (page, group) => page.locator('[data-group="' + group + '"]');
const current = (page) => page.locator('#title').innerText();
const active = (page) =>
  page
    .locator('.desktop .nav-children [aria-current="page"]')
    .getAttribute('data-action');

async function open(page, view = '') {
  await page.goto(mock + view);
  await page
    .locator(view ? '#list li' : '#top-creators li')
    .first()
    .waitFor();
}

function positions(page) {
  return page
    .locator(
      '#menu, .desktop > a > svg, .nav-parent > svg:first-child, .desktop > a > svg:only-of-type',
    )
    .evaluateAll((elements) =>
      elements.map((node) => {
        const { x, y } = node.getBoundingClientRect();
        return { x, y };
      }),
    );
}

async function oldPositions(page) {
  return page.locator('.desktop > a > svg, #menu').evaluateAll((elements) =>
    elements.map((node) => {
      const { x, y } = node.getBoundingClientRect();
      return { x, y };
    }),
  );
}

function spacing(page) {
  return page.locator('#home-main h1').evaluate((title) => {
    const copy = title.nextElementSibling;
    const header = title.getBoundingClientRect();
    return {
      topMargin: parseFloat(getComputedStyle(title).marginTop),
      paragraphGap: Math.round(copy.getBoundingClientRect().y - header.bottom),
      headingSize: getComputedStyle(title).fontSize,
    };
  });
}

async function sidebar(page, width) {
  const menu = page.locator('#menu');
  assert(await menu.isVisible());
  assert.equal(
    await parent(page, 'search').getAttribute('aria-expanded'),
    'true',
  );
  assert.equal(
    await parent(page, 'analysis').getAttribute('aria-expanded'),
    'true',
  );
  const expanded = await positions(page);
  if (width === 1440 || width === 641)
    await screenshot(page, 'sidebar-expanded-' + width);
  await menu.press('Enter');
  assert.equal(await menu.getAttribute('title'), 'メニューを展開する');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  const collapsed = await positions(page);
  assert.equal(expanded.length, 6);
  assert.deepEqual(
    expanded.map((p) => p.x),
    collapsed.map((p) => p.x),
  );
  assert.deepEqual(expanded.slice(0, 4), collapsed.slice(0, 4));
  if (width === 1440) await screenshot(page, 'sidebar-collapsed-1440');
  await parent(page, 'search').press('Space');
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  assert.equal(await current(page), 'ランキング');
  assert.equal(
    await parent(page, 'search').getAttribute('aria-expanded'),
    'true',
  );
  await parent(page, 'search').click();
  assert.equal(
    await parent(page, 'analysis').getAttribute('aria-expanded'),
    'true',
  );
  assert.equal(await current(page), 'ランキング');
  await parent(page, 'search').click();
  return { expanded, collapsed };
}

async function features(page, width) {
  const pc = width >= 641;
  const views = {
    search: ['楽曲検索', '作家検索'],
    analysis: ['組み合わせランキング', '作家指定分析', '作家比較'],
  };
  for (const [view, labels] of Object.entries(views)) {
    if (!pc) await action(page, 'nav:' + view).click();
    for (const [i, label] of labels.entries()) {
      const command = pc ? 'feature:' + view + ':' + i : 'tab:' + i;
      const target = action(page, command);
      await target.click();
      assert.equal(
        await current(page),
        pc ? label : view === 'search' ? '検索' : '分析',
      );
      assert(await page.locator('#tabs').isHidden());
      if (pc) {
        assert(await page.locator('#feature-tabs').isHidden());
        assert.equal(await active(page), command);
      } else {
        assert.equal(await target.getAttribute('aria-pressed'), 'true');
        const color = await target.evaluate(
          (node) => getComputedStyle(node).backgroundColor,
        );
        assert.equal(color, 'rgb(127, 22, 69)');
        const tabs = await page.locator('#feature-tabs').boundingBox();
        assert(
          tabs.y + tabs.height <=
            (await page.locator('#filters').boundingBox()).y,
        );
      }
      if (view === 'search') {
        assert(await page.locator('#query').isVisible());
        assert(await page.locator('#list-period').isHidden());
      } else {
        assert.equal(await page.locator('#list-period').isVisible(), i !== 2);
        assert.equal(await action(page, 'mode:all').isVisible(), i === 0);
      }
      const title = await page.locator('#title').boundingBox();
      assert.equal(title.height, 38);
      assert.equal(
        await page.evaluate(() =>
          Math.max(
            0,
            document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        ),
        0,
      );
    }
    if (width === 390 || width === 1440)
      await screenshot(page, view + '-' + width);
  }
  await action(page, 'nav:more').click();
  await page.locator('#site-updates .about-updates li').first().waitFor();
  assert.equal(await page.locator('#more h1').innerText(), 'その他');
  assert.equal(
    await page
      .locator('#more h1')
      .evaluate((node) => node.getBoundingClientRect().height),
    38,
  );
  assert.equal(
    await page.locator('#more a[href*="hellosongdb.com"]').count(),
    0,
  );
  if (width === 390 || width === 1440) await screenshot(page, 'more-' + width);
  await action(page, 'nav:home').click();
  assert(await page.locator('#home-main').isVisible());
}

async function preserve(page) {
  await action(page, 'nav:ranking').click();
  await page.locator('#artist').selectOption('G00005');
  await page.waitForFunction(() =>
    document.querySelector('[data-pick="C00008"]'),
  );
  await action(page, 'role:2').click();
  const rankTab = action(page, 'role:2');
  await rankTab.hover();
  assert.equal(
    await rankTab.evaluate((node) => getComputedStyle(node).backgroundColor),
    'rgb(127, 22, 69)',
  );
  await rankTab.press('Tab');
  await action(page, 'role:0').click();

  await page.locator('#list-period-year-from').fill('2024');
  await page.locator('#list-period-year-from').press('Tab');
  const picks = page.locator('[data-pick]');
  await picks.nth(0).check();
  await picks.nth(1).check();
  const detail = await page.locator('#detail-title').innerText();
  const checkState = () =>
    page
      .locator('[data-pick]:checked')
      .evaluateAll((inputs) => inputs.map((input) => input.dataset.pick));
  const chosen = await checkState();
  await page.locator('#menu').click();
  assert.equal(await current(page), 'ランキング');
  assert.equal(await page.locator('#detail-title').innerText(), detail);
  assert.equal(
    await page.locator('#list-period-year-from').inputValue(),
    '2024',
  );
  assert.deepEqual(await checkState(), chosen);
  await page.locator('#menu').click();
  await page.setViewportSize({ width: 390, height: 960 });
  assert.equal(await page.locator('#detail-title').innerText(), detail);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.waitForFunction(
    () => document.querySelectorAll('[data-pick]:checked').length === 2,
  );
  assert.deepEqual(await checkState(), chosen);
  assert.equal(await page.locator('#artist').inputValue(), 'G00005');
  await action(page, 'close').click();

  await action(page, 'feature:analysis:1').click();
  await parent(page, 'analysis').click();
  assert.equal(await current(page), '作家指定分析');
  assert(
    await parent(page, 'analysis').evaluate((node) =>
      node.classList.contains('active-icon'),
    ),
  );
  await page.locator('#menu').click();
  await parent(page, 'analysis').click();
  assert.equal(await active(page), 'feature:analysis:1');
  await page.setViewportSize({ width: 390, height: 960 });
  assert.equal(await current(page), '分析');
  assert.equal(
    await action(page, 'tab:1').getAttribute('aria-pressed'),
    'true',
  );
  await page.setViewportSize({ width: 1440, height: 960 });
  assert.equal(await current(page), '作家指定分析');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  const errors = [],
    results = [],
    home = [];
  try {
    for (const width of widths) {
      const page = await browser.newPage({
        viewport: { width, height: 960 },
        isMobile: width <= 640,
        hasTouch: width <= 640,
      });
      page.on('pageerror', (err) => errors.push(err.message));
      await open(page, '?view=ranking');
      const coordinates = width >= 641 ? await sidebar(page, width) : null;
      if (width < 641) assert(await page.locator('#menu').isHidden());
      await features(page, width);
      if (width === 390 || width === 1440) {
        const before = await browser.newPage({
          viewport: { width, height: 960 },
        });
        await before.goto(prior);
        await before.locator('#top-creators li a').first().waitFor();
        await screenshot(before, 'home-before-' + width);
        await screenshot(page, 'home-after-' + width);
        const previous = await spacing(before),
          updated = await spacing(page);
        assert(updated.topMargin < previous.topMargin);
        assert(updated.paragraphGap < previous.paragraphGap);
        assert.equal(updated.headingSize, previous.headingSize);
        home.push({ width, previous, updated });
        if (width === 1440) {
          const oldExpanded = await oldPositions(before);
          await before.locator('#menu').click();
          coordinates.before = {
            expanded: oldExpanded,
            collapsed: await oldPositions(before),
          };
          await preserve(page);
        }
        await before.goto(new URL('more/', production).href);
        await before
          .locator('#site-updates .about-updates li')
          .first()
          .waitFor();
        await action(page, 'nav:more').click();
        const normalize = (value) => value.replace(/\s+/g, ' ').trim();
        const reference = normalize(
          await before.locator('main').innerText(),
        ).replace(/^その他・サイト情報/, 'その他');
        assert.equal(
          normalize(await page.locator('#more-main').innerText()),
          reference,
        );
        await before.close();
      }
      results.push({ width, coordinates });
      await page.close();
    }
    assert.deepEqual(errors, []);
    await fs.writeFile(
      path.join(__dirname, 'results.json'),
      JSON.stringify(
        { chromium: browser.version(), home, results, errors },
        null,
        2,
      ) + '\n',
    );
    console.log('Passed UI-54–67 checks at all 11 widths.');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
