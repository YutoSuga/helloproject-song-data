// Optional browser regression: start site:preview, then run with Playwright available.
// All test JSON is intercepted in memory; canonical and published files stay untouched.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.PUBLIC_SITE_URL || 'http://localhost:4173';
(async () => {
  const { japaneseLyricsTables } = await import('../test/fixtures/japanese-lyrics.js');
  const { aggregateCreatorRankings } = await import('../src/rankings.js');
  const { coverScope } = await import('../src/cover-scope.js');
  const { generateSongCatalog } = await import('../src/song-catalog.js');
  const t = japaneseLyricsTables(), data = { artists: t.artists, creators: t.creators, works: t.works,
    songs: t.songs, songArtists: t.song_artists, songCreators: t.song_creators };
  const rankings = { ...aggregateCreatorRankings(data, 'G00001'), cover_scope: coverScope(data, 'G00001') };
  const catalog = generateSongCatalog(t);
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/data/rankings/G00001.json', route => route.fulfill({ json: rankings }));
      await page.route('**/data/songs/G00001.json', route => route.fulfill({ json: catalog }));
      await page.goto(base + '/search/?artist_id=G00001');
      await page.locator('#query:enabled').waitFor();
      await page.locator('#query').fill('日本語担当');
      await page.waitForFunction(() => document.querySelector('#results').children.length === 2);
      await page.locator('#tab-creators').click();
      await page.locator('#query').fill('にほんご');
      await page.waitForFunction(() => document.querySelector('#results').children.length === 1);
      assert.match(await page.locator('#results').innerText(), /日本語担当/);
      await page.goto(base + '/songs/detail/?artist_id=G00001&work_id=W00001');
      await page.locator('#work-content:visible').waitFor();
      assert.deepEqual(await page.locator('.credit-list').first().locator('dt').allTextContents(),
        ['作詞', '作曲', '編曲', '英語詞', '日本語詞', 'ブラス編曲']);
      assert.match(await page.locator('#work-content').innerText(), /日本語担当/);
      await page.goto(base + '/creators/detail/?artist_id=G00001&creator_id=C00001');
      await page.locator('#creator-content:visible').waitFor();
      await page.locator('[data-role=other]').click();
      assert.equal(await page.locator('#creator-work-list > li').count(), 2);
      assert.match(await page.locator('#creator-work-list').innerText(), /日本語詞/);
      await page.locator('[data-role=lyrics]').click();
      assert.equal(await page.locator('#creator-work-list > li').count(), 0);
      await page.goto(base + '/analysis/?artist_id=G00001&include_cover=1');
      await page.locator('#pair-creator:enabled').waitFor();
      assert.match(await page.locator('#results').innerText(), /日本語担当/);
      await page.locator('[data-mode=lyrics_composition]').click();
      await page.waitForFunction(() => !document.querySelector('#results').innerText.includes('日本語担当'));
      await page.goto(base + '/analysis/?artist_id=G00001&include_cover=1&tab=creator&creator_id=C00001');
      await page.waitForFunction(() => document.querySelector('#results').innerText.includes('原詞担当'));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ width, result: 'PASS', checks: ['song/creator search', 'role labels/order', 'other filter', 'all collaboration', 'lyrics-composition exclusion', 'creator analysis', 'no horizontal overflow or JS errors'] }));
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
