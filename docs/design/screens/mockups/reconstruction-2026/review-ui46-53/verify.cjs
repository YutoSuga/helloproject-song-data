const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const mock =
  (process.env.MOCK_ORIGIN ?? 'http://127.0.0.1:3000') +
  '/docs/design/screens/mockups/reconstruction-2026/';
const production = process.env.MAIN_ORIGIN ?? 'http://127.0.0.1:4173/';
const widths = [320, 390, 430, 640, 641, 1024, 1199, 1200, 1280, 1440, 1920];
const action = (page, name) =>
  page.locator(`[data-action="${name}"]:visible`).first();
async function selectFeature(page, view, index = 0) {
  const parent = page.locator('[data-group="' + view + '"]');
  if (await parent.isVisible()) {
    if ((await parent.getAttribute('aria-expanded')) === 'false')
      await parent.click();
    await action(page, 'feature:' + view + ':' + index).click();
  } else {
    if (
      (await page
        .locator('.mobile [data-action="nav:' + view + '"][aria-current]')
        .count()) === 0
    )
      await action(page, 'nav:' + view).click();
    if (
      index !== 0 ||
      (await action(page, 'tab:0').getAttribute('aria-pressed')) !== 'true'
    )
      await action(page, 'tab:' + index).click();
  }
}
const pick = (page, id, kind = 'pick') =>
  page.locator(`[data-${kind}="${id}"]`);
const image = (page, label) =>
  page.screenshot({
    path: path.join(process.env.EVIDENCE_DIR ?? __dirname, label + '.png'),
  });
const go = async (page, view = '') => {
  await page.goto(mock + view);
  await page
    .locator(view ? '#list li' : '#top-creators li')
    .first()
    .waitFor();
};

async function widthCheck(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const horizontalOverflow = Math.max(0, root.scrollWidth - root.clientWidth);
    const detail = document.querySelector('#detail');
    const detailOverflow = detail.hidden
      ? 0
      : detail.scrollWidth - detail.clientWidth;
    return { horizontalOverflow, detailOverflow };
  });
}

async function compare(page, first, second) {
  const pc = page.viewportSize().width >= 1024;
  if (!pc) await action(page, 'choose').click();
  await pick(page, first, pc ? 'pick' : 'pending').check();
  await pick(page, second, pc ? 'pick' : 'pending').check();
  if (!pc) await action(page, 'start').click();
}

async function visibleTables(page) {
  await action(page, 'year-mode:table').click();
  const tables = await page.locator('.comparison-table').evaluateAll((nodes) =>
    nodes.map((table) => {
      const header = [...table.tHead.rows[0].cells].map((cell) =>
        cell.getBoundingClientRect(),
      );
      const cells = [...table.tBodies[0].rows].flatMap((row) =>
        [...row.cells].map((cell, i) => {
          const rect = cell.getBoundingClientRect();
          return (
            Math.abs(rect.left - header[i].left) < 0.5 &&
            Math.abs(rect.width - header[i].width) < 0.5 &&
            getComputedStyle(cell).textAlign === 'center'
          );
        }),
      );
      return {
        delta: Math.abs(header[1].width - header[2].width),
        aligned: cells.every(Boolean),
        scroll: table.scrollWidth - table.clientWidth,
      };
    }),
  );
  assert.equal(tables.length, 2);
  for (const table of tables)
    assert(
      table.delta < 1 && table.aligned && table.scroll === 0,
      JSON.stringify(table),
    );
  return tables;
}

async function verifyHome(browser, page, width) {
  const before = await browser.newPage({ viewport: { width, height: 960 } });
  await before.goto(production);
  await before.locator('#top-pairs li a').first().waitFor();
  await go(page);
  const normalize = (text) => text.replace(/\s+/g, ' ').trim();
  assert.equal(
    normalize(await page.locator('#home-main').innerText()),
    normalize(await before.locator('main').innerText()).replace(
      '組み合わせを分析する',
      '組み合わせランキングを見る',
    ),
  );
  assert.equal(
    await page.locator('#home footer').innerText(),
    await before.locator('footer').innerText(),
  );
  await image(before, 'main-home-' + width);
  await before.close();
  await image(page, 'mock-home-' + width);
  assert(await page.locator('#list-period').isHidden());
  assert.equal(await page.locator('#home [data-pick]').count(), 0);
  await page.locator('#home-artist').selectOption('G00005');
  await page.waitForFunction(() =>
    document
      .querySelector('[data-action="home-nav:ranking"]')
      ?.href.includes('G00005'),
  );
  assert.equal(await page.locator('#home-counts dd').first().innerText(), '31');
  await action(page, 'home-nav:ranking').click();
  assert.equal(await page.locator('#artist').inputValue(), 'G00005');
  assert(!(await page.locator('#cover').isChecked()));
  assert.equal(await page.locator('#list-period-year-from').inputValue(), '');
  await action(page, 'nav:home').click();
  const name = await page.locator('#top-creators a').first().innerText();
  await page.locator('#top-creators a').first().click();
  assert.equal(await page.locator('#detail-title').innerText(), name);
  assert.equal(await page.locator('[data-pick]:checked').count(), 0);
  await image(page, 'home-to-creator-' + width);
  await action(page, width >= 1024 ? 'close' : 'back').click();
  assert.equal(await page.locator('#title').innerText(), 'ランキング');
  await action(page, 'nav:home').click();
  await action(page, 'home-nav:analysis').click();
  assert.equal(
    await action(page, 'mode:all').getAttribute('aria-pressed'),
    'true',
  );
  await action(page, 'nav:home').click();
  await page
    .locator('#home-pair-mode [data-mode="lyrics_composition"]')
    .click();
  await action(page, 'home-nav:analysis').click();
  assert.equal(
    await page
      .locator('[data-action="mode:directed"]')
      .getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(await page.locator('#artist').inputValue(), 'G00005');
  await action(page, 'nav:home').click();
  const author = await page.locator('#top-pairs strong a').first().innerText();
  await page.locator('#top-pairs strong a').first().click();
  assert.equal(await page.locator('#detail-title').innerText(), author);
  assert.equal(await page.locator('#title').innerText(), 'ランキング');
  await action(page, 'nav:home').click();
  await page.locator('#top-pairs a.lab-count').first().click();
  assert.match(await page.locator('#detail-title').innerText(), /×/);
  assert.equal(await page.locator('#pair-artist').inputValue(), 'G00005');
  assert.equal(
    await page
      .locator('[data-action="mode:directed"]')
      .getAttribute('aria-pressed'),
    'true',
  );
  assert(!(await page.locator('#cover').isChecked()));
  await image(page, 'home-to-pair-' + width);
  await action(page, width >= 1024 ? 'close' : 'back').click();
  assert.equal(
    await page.locator('#title').innerText(),
    width >= 641 ? '組み合わせランキング' : '分析',
  );
  await action(page, 'nav:home').click();
  await action(page, 'home-nav:creators').click();
  assert.equal(
    await page.locator('#query-label').innerText(),
    '作家名・読み仮名',
  );
  assert.equal(await page.locator('#artist').inputValue(), 'G00005');
  await action(page, 'nav:home').click();
  await selectFeature(page, 'search');
  assert.equal(
    await page.locator('#title').innerText(),
    width >= 641 ? '楽曲検索' : '検索',
  );
  await action(page, 'nav:home').click();
  assert.equal(await page.locator('#home-artist').inputValue(), 'G00005');
}

async function inspectComparison(page, width) {
  const pc = width >= 1024;
  await go(page, '?view=ranking');
  const header = await page.locator('#source-heading').boundingBox();
  const condition = await page.locator('#filters').boundingBox();
  assert(header.y < condition.y);
  await compare(page, 'C00028', 'C00009');
  if (pc) {
    const after = await page.locator('#source-heading').boundingBox();
    const filterAfter = await page.locator('#filters').boundingBox();
    assert.deepEqual(
      [header.x, header.y, header.height],
      [after.x, after.y, after.height],
    );
    assert.equal(condition.x, filterAfter.x);
    assert.equal(condition.y, filterAfter.y);
    assert.equal(
      after.x + after.width,
      (await page.locator('#main').boundingBox()).x +
        (await page.locator('#main').boundingBox()).width,
    );
  }
  const tables = await visibleTables(page);
  const totals = async () => {
    const rank = page.locator('.comparison-table').first();
    const year = page.locator('.comparison-table').nth(1);
    const match = async (role) => {
      const expected = (
        await rank.locator('tbody tr').nth(role).locator('td').allTextContents()
      ).map((label) => Number(label.match(/(\d+)曲/)[1]));
      const values = (await year.locator('tfoot td').allTextContents()).map(
        Number,
      );
      assert.deepEqual(values, expected);
    };
    await match(0);
    await action(page, 'year-role:2').click();
    await match(2);
    if (width === 390 || width === 1440) {
      const axis = await year.locator('tbody th').allTextContents();
      const start = page.locator('#compare-period-year-from');
      await start.fill('2020');
      await start.press('Tab');
      assert.deepEqual(await year.locator('tbody th').allTextContents(), axis);
      const rows = await year
        .locator('tbody tr')
        .evaluateAll((items) =>
          items.map((item) => [...item.cells].map((cell) => cell.textContent)),
        );
      assert(
        rows
          .filter(([label]) => parseInt(label, 10) < 2020)
          .every(([, first, second]) => first === '0' && second === '0'),
      );
      await match(2);
      await page.locator('#compare-period-period-clear').click();
    }
  };
  await totals();
  const top = await page
    .locator('.comparison-top3-column')
    .evaluateAll((columns) =>
      columns.map((column) =>
        ['h3', 'ol'].flatMap((selector) => {
          const box = column.querySelector(selector).getBoundingClientRect();
          return [box.x, box.y];
        }),
      ),
    );
  if (pc) {
    assert(top[0][0] < top[1][0]);
    assert.equal(top[0][1], top[1][1]);
    assert.equal(top[0][3], top[1][3]);
  } else assert(top[0][1] < top[1][1]);
  assert(
    await page
      .locator('#comparison h3')
      .filter({ hasText: '共通の共同制作作家' })
      .isVisible(),
  );
  const overflow = await widthCheck(page);
  assert.deepEqual(overflow, { horizontalOverflow: 0, detailOverflow: 0 });
  if (width === 1440 || width === 390) {
    if (pc)
      await page.locator('#main').evaluate((node) => {
        node.scrollTop = 0;
      });
    await image(page, 'rank-comparison-' + width);
    await page.locator('.comparison-table').nth(1).scrollIntoViewIfNeeded();
    await image(page, 'year-comparison-' + width);
    await page.locator('.comparison-top3').scrollIntoViewIfNeeded();
    await image(page, 'top3-comparison-' + width);
    await action(page, 'year-mode:graph').click();
    assert(await page.locator('.comparison-chart').isVisible());
    await action(page, 'close').click();
    await compare(page, 'C00049', 'C00013');
    assert.equal(await action(page, 'group:1').innerText(), '共通 1曲');
    const work = page.locator('#g1 [data-work="W00010"]');
    const groups = work.locator('.comparison-recording');
    assert.equal(await groups.count(), 2);
    assert(
      await groups.nth(0).locator('.collaboration-song-names').isVisible(),
    );
    assert(
      await groups.nth(1).locator('.collaboration-song-names').isVisible(),
    );
    const songData = await page.request.get(
      new URL('../../../../../site/data/songs/G00001.json', mock).href,
    );
    const { works } = await songData.json();
    const evidence = works.find((row) => row.work_id === 'W00010').songs;
    const expected = evidence.map((song) =>
      song.credits
        .filter((credit) => ['C00049', 'C00013'].includes(credit.creator_id))
        .map((credit) => credit.creator_name),
    );
    assert.deepEqual(await groups.locator('.role-badge').allTextContents(), [
      '編曲：HASSE',
      '編曲：上杉洋史',
    ]);
    for (const [index, names] of expected.entries()) {
      const label = await groups.nth(index).locator('.role-badge').innerText();
      assert(names.every((name) => label.includes(name)));
      assert(expected[1 - index].every((name) => !label.includes(name)));
    }
    await work.scrollIntoViewIfNeeded();
    await image(page, 'recording-credits-' + width);
  }
  await action(page, 'close').click();
  if (pc)
    assert(
      (await page.locator('#source-heading').boundingBox()).width >=
        header.width,
    );
  for (const [view, label] of [
    ['search', '検索'],
    ['analysis', '分析'],
  ]) {
    await selectFeature(page, view);
    assert.equal(
      await page.locator('#title').innerText(),
      width < 641
        ? label
        : view === 'search'
          ? '楽曲検索'
          : '組み合わせランキング',
    );
    assert.equal(
      await page.locator('#filters-heading').innerText(),
      label + '条件',
    );
    assert.equal(
      await page.locator('#results-heading').innerText(),
      label + '結果',
    );
    assert.equal((await widthCheck(page)).horizontalOverflow, 0);
  }
  return { width, tables, top3: pc ? 'side-by-side' : 'stacked', ...overflow };
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  const errors = [],
    results = [];
  try {
    for (const width of widths) {
      const page = await browser.newPage({
        viewport: { width, height: 960 },
        hasTouch: width <= 640,
        isMobile: width <= 640,
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await go(page);
      assert.equal((await widthCheck(page)).horizontalOverflow, 0);
      if (width === 390 || width === 1440)
        await verifyHome(browser, page, width);
      results.push(await inspectComparison(page, width));
      await page.close();
    }
    assert.deepEqual(errors, []);
    await fs.writeFile(
      path.join(process.env.EVIDENCE_DIR ?? __dirname, 'results.json'),
      JSON.stringify(
        { chromium: browser.version(), results, errors },
        null,
        2,
      ) + '\n',
    );
    console.log('Passed UI-46–53 checks at all 11 widths.');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
