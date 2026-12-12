const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');
const baseline = require('../comparison-regression.json');

const origin = process.env.MOCK_ORIGIN || 'http://127.0.0.1:3000';
const route =
  origin + '/docs/design/screens/mockups/reconstruction-2026/?view=ranking';
const evidence = process.env.EVIDENCE_DIR ?? __dirname;
const widths = [320, 390, 430, 640, 641, 1024, 1199, 1200, 1280, 1440, 1920];
const names = {
  C00009: '平田祥一郎',
  C00030: '大久保薫',
  C00035: '鈴木俊介',
  C00002: 'KOUGA',
};
const first = 'C00009',
  second = 'C00030',
  third = 'C00035',
  fourth = 'C00002';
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
const title = (page) => page.locator('#detail-title').innerText();
const checked = (page) =>
  page
    .locator('[data-pick]:checked')
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.pick).sort());
const image = (page, name) =>
  page.screenshot({ path: path.join(evidence, name + '.png') });

async function open(page) {
  await page.goto(route);
  await page.locator('#list li[data-creator]').first().waitFor();
}

async function setYear(page, prefix, side, value) {
  const field = page.locator(`#${prefix}-period-year-${side}`);
  await field.fill(value);
  await field.press('Tab');
  return field.inputValue();
}

async function dragYear(page, prefix, from, to, touch = false) {
  const surface = page.locator(`#${prefix}-period .period-slider`);
  await surface.scrollIntoViewIfNeeded();
  const box = await surface.boundingBox();
  const x = (fraction) => Math.round(box.x + box.width * fraction);
  const y = Math.round(box.y + box.height / 2);
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    try {
      for (const [type, points] of [
        ['touchStart', [{ x: x(from), y }]],
        ['touchMove', [{ x: x((from + to) / 2), y }]],
        ['touchMove', [{ x: x(to), y }]],
        ['touchEnd', []],
      ])
        await cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: points,
        });
    } finally {
      await cdp.detach();
    }
  } else {
    await page.mouse.move(x(from), y);
    await page.mouse.down();
    await page.mouse.move(x(to), y, { steps: 8 });
    await page.mouse.up();
  }
}

async function period(page, prefix, touch = false) {
  const host = page.locator('#' + prefix + '-period');
  const start = host.getByRole('slider', { name: '開始年スライダー' });
  const end = host.getByRole('slider', { name: '終了年スライダー' });
  const min = Number(await start.getAttribute('min'));
  const max = Number(await end.getAttribute('max'));
  const year = min + Math.floor((max - min) / 2);
  await dragYear(page, prefix, 0.01, 0.28, touch);
  assert(Number(await start.inputValue()) > min, 'start moves');
  await dragYear(page, prefix, 0.99, 0.72, touch);
  assert(Number(await end.inputValue()) < max, 'end moves');
  assert.equal(await host.locator('input:focus-visible').count(), 0);
  assert.equal(await setYear(page, prefix, 'to', String(min)), String(min));
  assert.equal(
    await start.inputValue(),
    String(min),
    'reverse range clamps the other side',
  );
  await setYear(page, prefix, 'from', String(year));
  assert.equal(await end.inputValue(), String(year), 'same year allowed');
  assert.equal(
    await setYear(page, prefix, 'from', '2100'),
    String(year),
    'out-of-range year rejected',
  );
  const common = (year - min) / (max - min);
  const position = await host
    .locator(`[data-year="${year}"]`)
    .evaluate((node) => node.style.left);
  assert(
    Math.abs(
      parseFloat(
        await host.evaluate((node) => node.style.getPropertyValue('--from')),
      ) - parseFloat(position),
    ) < 0.001,
  );
  await dragYear(page, prefix, common, common - 0.24, touch);
  assert(
    Number(await start.inputValue()) < year &&
      Number(await end.inputValue()) === year,
  );
  await setYear(page, prefix, 'from', String(year));
  await dragYear(page, prefix, common, common + 0.24, touch);
  assert(
    Number(await end.inputValue()) > year &&
      Number(await start.inputValue()) === year,
  );
  await host.getByRole('button', { name: 'クリア' }).click();
  assert.equal(
    await host.getByRole('textbox', { name: '開始年' }).inputValue(),
    '',
  );
  assert.equal(
    await host.getByRole('textbox', { name: '終了年' }).inputValue(),
    '',
  );
  if (!touch) {
    await start.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await start.inputValue(), String(min + 1));
    assert(await start.evaluate((node) => node.matches(':focus-visible')));
    await host.getByRole('button', { name: 'クリア' }).click();
  }
}

async function dimensions(page, expectDetail) {
  return page.evaluate((expected) => {
    const { clientWidth, scrollWidth } = document.documentElement;
    const prior = document.querySelector('.workspace');
    const detail = document.querySelector('#detail');
    const main = document.querySelector('#main');
    return {
      pageWidth: clientWidth,
      overflow: Math.max(0, scrollWidth - clientWidth),
      workspaceOverflow: prior.scrollWidth - prior.clientWidth,
      detailWidth: detail.hidden
        ? 0
        : Math.round(detail.getBoundingClientRect().width),
      sourceVisible: main.getBoundingClientRect().width > 0,
      expected,
    };
  }, expectDetail);
}

async function desktop(page) {
  await open(page);
  for (const label of ['ホーム', 'ランキング', '検索', '分析', 'その他'])
    assert(
      await page
        .locator('.desktop')
        .locator('[title="' + label + '"]')
        .isVisible(),
    );
  await page.locator('#menu').click();
  assert.equal(
    await page.locator('#menu').getAttribute('aria-expanded'),
    'false',
  );
  await page.locator('#menu').click();
  assert(await page.locator('#query').isHidden());
  assert(
    await page
      .locator('#summary')
      .innerText()
      .then((text) => /^77作家/.test(text)),
  );
  await image(page, 'pc-ranking');
  await period(page, 'list');
  const rowY = () =>
    page
      .locator('#list')
      .evaluate(
        (list) =>
          list.getBoundingClientRect().y +
          document.querySelector('#main').scrollTop,
      );
  const y = await rowY();
  await pick(page, first).check();
  assert.equal(await title(page), names[first]);
  assert.deepEqual(await checked(page), [first]);
  assert.equal(await rowY(), y);
  await image(page, 'pc-one-selected');
  await page
    .locator('.yearly-controls button')
    .filter({ hasText: /^表$/ })
    .waitFor();
  assert.equal(
    await page
      .locator('.yearly-controls button')
      .filter({ hasText: /^表$/ })
      .getAttribute('aria-pressed'),
    'true',
  );
  await page.locator('#detail-yearly').scrollIntoViewIfNeeded();
  await image(page, 'pc-creator-table');
  await page
    .locator('.yearly-controls button')
    .filter({ hasText: 'グラフ' })
    .click();
  assert(await page.locator('#detail-yearly .yearly-graph').isVisible());
  await image(page, 'pc-creator-graph');
  await pick(page, second).check();
  assert.equal(await title(page), names[first] + ' × ' + names[second]);
  assert.equal(await rowY(), y);
  assert.equal(
    await page.locator('#compare-period-year-from').inputValue(),
    '',
  );
  assert(await page.locator('#ccover').isChecked());
  await page.locator('#main').evaluate((node) => {
    node.scrollTop = 0;
  });
  await image(page, 'pc-two-selected');
  await period(page, 'compare');
  await setYear(page, 'compare', 'from', '2020');
  await pick(page, third).check();
  assert.deepEqual(await checked(page), [first, third].sort());
  assert.equal(await title(page), names[first] + ' × ' + names[third]);
  assert.equal(
    await page.locator('#compare-period-year-from').inputValue(),
    '2020',
  );
  assert.equal(await rowY(), y);
  await page.locator('#main').evaluate((node) => {
    node.scrollTop = 0;
  });
  await image(page, 'pc-third-replaces-second');
  await pick(page, fourth).check();
  assert.deepEqual(await checked(page), [first, fourth].sort());
  assert.equal(await title(page), names[first] + ' × ' + names[fourth]);
  const side = page.locator('#detail');
  const main = page.locator('#main');
  await main.evaluate((node) => {
    node.scrollTop = 160;
  });
  await side.evaluate((node) => {
    node.scrollTop = 600;
  });
  assert.equal(await main.evaluate((node) => node.scrollTop), 160);
  const separator = page.locator('#divider');
  const previousWidth = (await side.boundingBox()).width;
  await separator.press('ArrowLeft');
  assert((await side.boundingBox()).width > previousWidth);
  const box = await separator.boundingBox();
  await page.mouse.move(box.x + box.width / 2, 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 35, 300, { steps: 6 });
  await page.mouse.up();
  assert((await side.boundingBox()).width < previousWidth + 20);
  assert.equal(await main.evaluate((node) => node.scrollTop), 160);
  await page
    .locator('#comparison [data-action="creator:' + first + '"]')
    .first()
    .click();
  assert.equal(await title(page), names[first]);
  assert.deepEqual(await checked(page), [first, fourth].sort());
  await action(page, 'back').click();
  assert.equal(await title(page), names[first] + ' × ' + names[fourth]);
  assert((await side.evaluate((node) => node.scrollTop)) > 0);
  await page.locator('#comparison [data-action^="song:"]').first().click();
  assert(
    await side.getByRole('heading', { name: '音源・バージョン' }).isVisible(),
  );
  await action(page, 'back').click();
  await page.locator('#cover').check();
  assert.deepEqual(await checked(page), [first, fourth].sort());
  assert.equal(
    await page.locator('#compare-period-year-from').inputValue(),
    '2020',
  );
  await pick(page, first).uncheck();
  assert.equal(await title(page), names[fourth]);
  await pick(page, third).check();
  assert.equal(await title(page), names[fourth] + ' × ' + names[third]);
  assert.equal(
    await page.locator('#compare-period-year-from').inputValue(),
    '',
  );
  await pick(page, third).uncheck();
  await pick(page, fourth).uncheck();
  assert(await side.isHidden());
  await pick(page, first).check();
  await pick(page, second).check();
  await action(page, 'close').click();
  assert.deepEqual(await checked(page), []);
  assert(await side.isHidden());
}

async function secondary(page, mobile) {
  const mode = mobile ? 'sp' : 'pc';
  await selectFeature(page, 'analysis');
  assert(
    (await page.locator('#list-period').isVisible()) &&
      (await page.locator('#query').isHidden()),
  );
  assert.equal(
    await page.locator('.pair-row .lab-rank-number').first().innerText(),
    '1位',
  );
  await page.locator('#include-self').check();
  assert.equal(
    await page.locator('.pair-row .lab-rank-number').first().innerText(),
    '1位',
  );
  await page.locator('#include-self').uncheck();
  await image(page, mode + '-analysis');
  const link = page.locator('#list [data-action^="pair:"]').first();
  const count = await link.innerText();
  await link.click();
  assert.equal(await page.locator('#pair-total').innerText(), count);
  assert.equal(
    await page.locator('#detail [data-work]').count(),
    Number(count.replace('曲', '')),
  );
  await image(page, mode + '-collaboration');
  await action(page, 'help').click();
  assert(await page.locator('dialog').isVisible());
  await page.locator('dialog button').click();
  await page.locator('#pair-artist').selectOption('G00004');
  await page.waitForFunction(
    () =>
      document.querySelector('#pair-artist').value === 'G00004' &&
      !document.querySelector('#pair-artist').disabled,
  );
  await page.locator('#pair-artist').selectOption('G00001');
  assert.equal(await page.locator('#pair-total').innerText(), count);
  await action(page, mobile ? 'back' : 'close').click();
  await selectFeature(page, 'analysis', 1);
  await page.locator('#pair-creator').fill('やまざき');
  await page.getByRole('option', { name: '山崎あおい', exact: true }).click();
  assert.match(await page.locator('#summary').innerText(), /担当作品数/);
  await page.locator('#list [data-action^="pair:"]').first().click();
  if (!mobile) {
    await setYear(page, 'list', 'from', '2025');
    if (await page.locator('#detail').isVisible()) {
      assert.equal(
        await page.locator('#detail [data-work]').count(),
        Number(
          (await page.locator('#pair-total').innerText()).replace('曲', ''),
        ),
      );
    }
  }
  await selectFeature(page, 'search');
  assert(
    (await page.locator('#list-period').isHidden()) &&
      (await page.locator('#cover').isHidden()),
  );
  await page.locator('#query').fill('微炭酸 KOUGA');
  assert.equal(
    await page.locator('#list li').first().locator('a').innerText(),
    '微炭酸',
  );
  await page.locator('#query').fill('');
  await action(page, 'sort:old').click();
  assert.equal(
    await action(page, 'sort:old').getAttribute('aria-pressed'),
    'true',
  );
  await image(page, mode + '-search');
  if (mobile) await page.evaluate(() => scrollTo(0, 800));
  const savedY = await page.evaluate(() => scrollY);
  const song = page.locator('#list [data-action^="song:"]').nth(mobile ? 9 : 0);
  if (mobile) await song.scrollIntoViewIfNeeded();
  const openY = await page.evaluate(() => scrollY);
  await song.click();
  assert(await page.locator('#detail .credit-list').first().isVisible());
  await image(page, mode + '-song');
  await action(page, mobile ? 'back' : 'close').click();
  if (mobile) assert.equal(await page.evaluate(() => scrollY), openY || savedY);
  await selectFeature(page, 'search', 1);
  await page.locator('#query').fill('ひらた');
  assert.equal(
    await page.locator('#list li').first().locator('a').innerText(),
    names[first],
  );
  await page.locator('#query').fill('');
  assert.equal(await page.locator('#list [data-creator]').count(), 88);
  if (!mobile) {
    await pick(page, first).check();
    await pick(page, second).check();
    assert.equal(await title(page), names[first] + ' × ' + names[second]);
    await action(page, 'close').click();
    await page.locator('#list [data-action="creator:' + first + '"]').click();
  } else {
    await page.locator('#list [data-action="creator:' + first + '"]').click();
  }
  await action(page, 'from:' + first).click();
  assert(await pick(page, first, 'pending').isChecked());
  await pick(page, second, 'pending').check();
  await action(page, 'start').click();
  assert.equal(await title(page), names[first] + ' × ' + names[second]);
  await action(page, 'close').click();
  await selectFeature(page, 'analysis');
  await selectFeature(page, 'analysis', 2);
  await pick(page, first, 'pending').check();
  await pick(page, second, 'pending').check();
  await action(page, 'start').click();
  assert.equal(await title(page), names[first] + ' × ' + names[second]);
}

async function compareBaseline(page) {
  await open(page);
  await selectFeature(page, 'search');
  await selectFeature(page, 'search', 1);
  let cases = 0;
  for (const example of baseline.conditions) {
    if (example.from === '2100') continue;
    await pick(page, example.a).check();
    await pick(page, example.b).check();
    const period = page.locator('#compare-period');
    if (example.from) await setYear(page, 'compare', 'from', example.from);
    await page.locator('#ccover').setChecked(example.cover);
    const metrics = await page
      .locator('#comparison section')
      .first()
      .locator('tbody tr')
      .evaluateAll((rows) =>
        rows.map((row) =>
          [...row.cells].slice(1).map((cell) => {
            const numbers = cell.textContent.match(/\d+/g).map(Number);
            return numbers.length === 2 ? numbers : [null, numbers[0]];
          }),
        ),
      );
    assert.deepEqual(metrics, Object.values(example.metrics));
    const groups = await Promise.all(
      [0, 1, 2].map((i) =>
        page
          .locator('#g' + i + ' [data-work]')
          .evaluateAll((nodes) =>
            nodes.map((node) => node.dataset.work).sort(),
          ),
      ),
    );
    assert.deepEqual(
      groups,
      example.groups.map((group) => [...group].sort()),
    );
    assert.equal(
      await period.getByRole('textbox', { name: '開始年' }).inputValue(),
      example.from,
    );
    await action(page, 'close').click();
    cases++;
  }
  assert.equal(await page.locator('#list [data-creator]').count(), 88);
  return cases;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  const errors = [];
  const setup = async (width, touch = false) => {
    const page = await browser.newPage({
      viewport: { width, height: 960 },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: 1,
    });
    page.on('pageerror', (error) => errors.push(error.message));
    return page;
  };
  try {
    const pc = await setup(1440);
    await desktop(pc);
    await secondary(pc, false);
    const comparisonCases = await compareBaseline(pc);
    const sp = await setup(390, true);
    await open(sp);
    assert(
      (await sp.locator('.sp-brand').isVisible()) &&
        (await sp.locator('.mobile').isVisible()),
    );
    assert(await sp.locator('#menu').isHidden());
    assert.equal(await sp.locator('[data-pick]').count(), 0);
    await image(sp, 'sp-ranking');
    await period(sp, 'list', true);
    await sp.locator('#list [data-action="creator:' + first + '"]').click();
    assert.equal(
      await sp
        .locator('.yearly-controls button')
        .filter({ hasText: 'グラフ' })
        .getAttribute('aria-pressed'),
      'true',
    );
    await image(sp, 'sp-creator');
    await action(sp, 'back').click();
    await action(sp, 'choose').click();
    await pick(sp, first, 'pending').check();
    await pick(sp, second, 'pending').check();
    await action(sp, 'start').click();
    await period(sp, 'compare', true);
    await sp.locator('.venn').scrollIntoViewIfNeeded();
    await image(sp, 'sp-comparison-venn');
    await action(sp, 'group:1').click();
    await action(sp, 'back').click();
    await secondary(sp, true);
    await image(sp, 'sp-comparison');
    const viewports = [];
    for (const width of widths) {
      const page = await setup(width, width <= 640);
      await open(page);
      const initial = await dimensions(page, false);
      assert.equal(initial.overflow, 0, 'initial body overflow at ' + width);
      assert.equal(
        initial.workspaceOverflow,
        0,
        'initial workspace overflow at ' + width,
      );
      if (width >= 1024) {
        await pick(page, first).check();
        await pick(page, second).check();
      } else {
        await action(page, 'choose').click();
        await pick(page, first, 'pending').check();
        await pick(page, second, 'pending').check();
        await action(page, 'start').click();
      }
      const comparison = await dimensions(page, true);
      assert.equal(comparison.overflow, 0, 'comparison overflow at ' + width);
      assert.equal(
        comparison.workspaceOverflow,
        0,
        'comparison workspace overflow at ' + width,
      );
      assert(comparison.detailWidth > 0, 'comparison visible at ' + width);
      assert.equal(
        comparison.sourceVisible,
        width >= 1024,
        'expected list layout at ' + width,
      );
      const graph = action(page, 'year-mode:graph');
      await graph.click();
      assert(await page.locator('.comparison-chart').isVisible());
      await action(page, 'group:1').click();
      assert.equal(
        (await dimensions(page, true)).overflow,
        0,
        'Venn overflow at ' + width,
      );
      await action(page, 'close').click();
      await page.locator('#list [data-action="creator:' + first + '"]').click();
      const creator = await dimensions(page, true);
      await selectFeature(page, 'analysis');
      await action(page, 'pair:0').click();
      const collaboration = await dimensions(page, true);
      await selectFeature(page, 'search');
      await page.locator('#list [data-action^="song:"]').first().click();
      const song = await dimensions(page, true);
      for (const [type, size] of Object.entries({
        creator,
        collaboration,
        song,
      })) {
        assert.equal(size.overflow, 0, type + ' page overflow at ' + width);
        assert.equal(
          size.workspaceOverflow,
          0,
          type + ' workspace overflow at ' + width,
        );
        assert(size.detailWidth > 0, type + ' detail missing at ' + width);
      }
      viewports.push({
        width,
        initial,
        comparison,
        creator,
        collaboration,
        song,
      });
      await page.close();
    }
    assert.deepEqual(errors, []);
    await fs.writeFile(
      path.join(evidence, 'results.json'),
      JSON.stringify(
        {
          chromium: browser.version(),
          comparisonCases,
          viewports,
          pageErrors: errors,
        },
        null,
        2,
      ) + '\n',
    );
    console.log(
      `Passed PC and SP interactions, ${comparisonCases} saved comparison cases, and ${viewports.length} viewports.`,
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
