// Run against npm run site:preview with Playwright and Chromium available.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium } = require('playwright');
const ranking = require('../../site/data/rankings/G00001.json');
const catalog = require('../../site/data/songs/G00001.json');
const base = process.env.BASE_URL || 'http://localhost:4173';
const juice = 'artist_id=G00001';
const rosie = 'G00004';
const total = page => page.locator('#aggregate-counts dd').allTextContents();
const go = (page, path) => page.goto(base + path);

async function withPage(run) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox']
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

test('ranking controls, counts, ties, return navigation and responsive layout', async () => withPage(async page => {
  const cover = page.locator('#include-cover');
  const cards = page.locator('#aggregate-counts');
  for (const width of [320, 389, 390, 430, 480, 481, 1023, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await go(page, '/ranking/?' + juice);
    await cards.waitFor();
    assert.equal(await cover.isChecked(), false);
    assert.deepEqual(await total(page), ['80', '105', '77']);
    const label = cover.locator('..');
    assert((await label.boundingBox()).height >= 44);
    for (const include of [false, true]) {
      if (include) await cover.check();
      await cards.waitFor();
      assert.deepEqual(await total(page), include ? ['91', '118', '88'] : ['80', '105', '77']);
      assert(await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#aggregate-counts > div')];
        return cards.length === 3 && cards.every(card => card.offsetTop === cards[0].offsetTop &&
          card.scrollWidth <= card.clientWidth) && document.documentElement.scrollWidth === innerWidth;
      }), `card layout at ${width}px, cover=${include}`);
      if (process.env.COVER_SCREENSHOTS && [390, 1440].includes(width)) {
        await page.screenshot({ type: 'jpeg', quality: 82,
          path: resolve(process.env.COVER_SCREENSHOTS, `ranking-${width}-${include ? 'on' : 'off'}.jpg`) });
      }
    }
  }
  await cover.uncheck();
  await cards.waitFor();
  const ranks = await page.locator('#ranking .lab-rank-number').allTextContents();
  assert.deepEqual(ranks.slice(0, 4).map(value => parseInt(value, 10)), [1, 2, 3, 3]);
  await cover.check();
  await page.locator('#category-arrangement').click();
  await cards.waitFor();
  assert.deepEqual(await total(page), ['91', '118', '88']);
  assert(await cover.isChecked());
  await page.locator('#ranking a').first().click();
  await page.locator('#creator-content').waitFor();
  await page.locator('#creator-back').click();
  await cards.waitFor();
  assert(await cover.isChecked());
  assert.equal(await page.locator('#category-arrangement').getAttribute('aria-selected'), 'true');
  await page.locator('#artist-select').selectOption(rosie);
  await cards.waitFor();
  assert.deepEqual(await total(page), ['18', '19', '19']);
  assert(await cover.isChecked());
  await page.goBack();
  await cards.waitFor();
  assert.deepEqual(await total(page), ['91', '118', '88']);
  await go(page, '/?' + juice + '&include_cover=1');
  await page.locator('#top-pairs a').first().waitFor();
  assert.deepEqual(await total(page), ['80', '105', '77']);
  assert.equal(await cover.count(), 0);
  await page.getByText('※カバー曲を除く').waitFor();
  await page.getByRole('link', { name: 'ランキング全体を見る' }).click();
  await cards.waitFor();
  assert.equal(await cover.isChecked(), false);
}));

test('analysis filters are independent and preserve a cover-only creator at zero', async () => withPage(async page => {
  const { rankVisiblePairs } = await import('../../site/pair-analysis.js');
  const covers = new Set(catalog.works.filter(work => work.songs.some(song => song.version_type === 'cover')).map(work => work.work_id));
  const coverOnly = ranking.categories.all.entries.find(entry => entry.works.every(work => covers.has(work.work_id)));
  const offEntries = ranking.lyrics_composition_pairs.entries.flatMap(row => {
    const works = row.works.filter(work => !covers.has(work.work_id));
    return works.length ? [{ ...row, work_count: works.length }] : [];
  }).sort((a, b) => b.work_count - a.work_count ||
    a.lyricist_creator_id.localeCompare(b.lyricist_creator_id) || a.composer_creator_id.localeCompare(b.composer_creator_id));
  const cover = page.locator('#include-cover');
  const self = page.locator('#include-self');
  await go(page, '/analysis/?' + juice + '&mode=lyrics_composition');
  for (const include of [false, true]) {
    await cover.setChecked(include);
    for (const includeSelf of [false, true]) {
      await self.setChecked(includeSelf);
      await page.locator('#results li').first().waitFor();
      const rows = rankVisiblePairs(include ? ranking.lyrics_composition_pairs.entries : offEntries,
        { include_self: includeSelf ? '1' : undefined });
      assert.deepEqual(await page.locator('#results .lab-count').allTextContents(),
        rows.map(row => `${row.work_count}曲 ›`));
    }
  }
  await page.locator('#tab-creator').click();
  assert(await cover.isChecked());
  await go(page, '/analysis/?' + juice + '&tab=creator&include_cover=1&creator_id=' + coverOnly.creator_id);
  await page.getByText(new RegExp(`担当作品数：${coverOnly.work_count}作品`)).waitFor();
  await cover.uncheck();
  await page.getByText('担当作品数：0作品 · 共同制作作家数：0作家').waitFor();
  assert.equal(await page.locator('#pair-creator').inputValue(), coverOnly.creator_name);
  await page.goBack();
  await page.getByText(new RegExp(`担当作品数：${coverOnly.work_count}作品`)).waitFor();
  assert(await cover.isChecked());
  const coverWork = catalog.works.find(work => covers.has(work.work_id));
  await go(page, '/search/?' + juice + '&q=' + encodeURIComponent(coverWork.title));
  await page.locator('#results').getByRole('link', { name: coverWork.title, exact: true }).click();
  await page.locator('#work-content').waitFor();
  await go(page, '/creators/detail/?' + juice + '&creator_id=' + coverOnly.creator_id);
  await page.locator('#creator-work-list a').first().waitFor();
  assert.equal(await page.locator('#creator-work-list li').count(), coverOnly.work_count);
}));

test('loading, request failure, retry and stale artist responses', async () => withPage(async page => {
  for (const [path, retryId] of [['/ranking/', '#search-retry'], ['/analysis/', '#analysis-retry']]) {
    let release;
    const held = new Promise(done => { release = done; });
    const pattern = '**/data/rankings/G00001.json';
    await page.route(pattern, async route => {
      await held;
      await route.fulfill({ status: 503 }).catch(() => {});
    });
    await page.goto(base + path + '?' + juice, { waitUntil: 'domcontentloaded' });
    const artist = page.locator('#artist-select');
    const cover = page.locator('#include-cover');
    const status = page.locator('#data-status');
    await status.getByText('データを読み込んでいます。').waitFor();
    assert(await artist.isEnabled() && await cover.isEnabled());
    assert(await page.locator('#aggregate-counts').isHidden());
    release();
    await status.getByText(/データを表示できません/).waitFor();
    assert(await artist.isEnabled() && await cover.isEnabled());
    assert(await page.locator('#aggregate-counts').isHidden());
    await page.unroute(pattern);
    await page.locator(retryId).click();
    await page.locator(path.includes('ranking') ? '#ranking li' : '#results li').first().waitFor();
  }

  let releaseJuice;
  const holdJuice = new Promise(done => { releaseJuice = done; });
  await page.route('**/data/rankings/G00001.json', async route => {
    await holdJuice;
    await route.fulfill({ json: ranking }).catch(() => {});
  });
  await page.goto(base + '/ranking/?' + juice, { waitUntil: 'domcontentloaded' });
  await page.locator('#include-cover').check();
  await page.locator('#artist-select').selectOption(rosie);
  await page.locator('#aggregate-counts').waitFor();
  const response = page.waitForResponse('**/data/rankings/G00001.json');
  releaseJuice();
  await (await response).finished();
  assert.deepEqual(await total(page), ['18', '19', '19']);
  assert(await page.locator('#include-cover').isChecked());
}));
