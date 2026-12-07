import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeAnalytics } from '../site/analytics.js';
function fixture(href = 'https://hellosongdb.com/search/?q=secret#private') {
  const scripts = [], listeners = {};
  const win = { location: new URL(href), addEventListener: (name, cb) => { listeners[name] = cb; } };
  const doc = { referrer: 'https://example.com/private?q=secret', createElement: () => ({}), head: { append: s => scripts.push(s) } };
  return { win, doc, scripts, listeners };
}
test('production loads once with the correct ID and one sanitized manual view', () => {
  const { win, doc, scripts, listeners } = fixture();
  initializeAnalytics(win, doc); initializeAnalytics(win, doc);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-LM2MVTM00Q');
  const commands = win.dataLayer.map(args => [...args]);
  const page = {
    page_location: 'https://hellosongdb.com/search/',
    page_referrer: 'https://example.com/',
    page_title: '検索 | ハロプロ作家研究所'
  };
  const settings = {
    ...page, send_page_view: false,
    allow_google_signals: false, allow_ad_personalization_signals: false
  };
  const view = ['event', 'page_view', { ...page, send_to: 'G-LM2MVTM00Q' }];
  assert.deepEqual(commands, [
    ['set', settings],
    ['js', commands[1][1]],
    ['config', 'G-LM2MVTM00Q', settings],
    view
  ]);
  assert(commands[1][1] instanceof Date);
  assert(!JSON.stringify(commands).includes('secret'));
  listeners.pageshow({ persisted: false });
  assert.equal(win.dataLayer.length, 4);
  listeners.pageshow({ persisted: true });
  assert.equal(win.dataLayer.length, 5);
  assert.deepEqual([...win.dataLayer[4]], view);
  assert.equal(listeners.popstate, undefined);
});
for (const url of ['http://localhost/', 'https://localhost/', 'http://127.0.0.1/', 'file:///tmp/index.html', 'https://yutosuga.github.io/', 'https://preview.example/', 'http://hellosongdb.com/', 'https://www.hellosongdb.com/', 'https://hellosongdb.com.evil.test/', 'https://hellosongdb.com/creators/', 'https://hellosongdb.com/songs/']) {
  test(`no script or analytics state: ${url}`, () => {
    const { win, doc, scripts } = fixture(url);
    initializeAnalytics(win, doc);
    assert.equal(scripts.length, 0);
    assert.equal(win.dataLayer, undefined);
    assert.equal(win.gtag, undefined);
  });
}
test('initialization and script failures do not throw', () => {
  const { win, doc } = fixture();
  doc.head.append = () => { throw new Error('blocked'); };
  assert.doesNotThrow(() => initializeAnalytics(win, doc));
  assert.doesNotThrow(() => initializeAnalytics({ get location() { throw Error('failure'); } }, doc));
});


test('startup settings exclude detail identifiers and retain a blank direct referrer', () => {
  const { win, doc } = fixture('https://hellosongdb.com/creators/detail/index.html?creator_id=C00001#private');
  doc.referrer = '';
  initializeAnalytics(win, doc);
  const settings = win.dataLayer[0][1];
  assert.equal(settings.page_location, 'https://hellosongdb.com/creators/detail/');
  assert.equal(settings.page_title, '作家詳細 | ハロプロ作家研究所');
  assert.equal(settings.page_referrer, '');
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /C00001|private|index\.html/);
});

test('queued views survive a delayed tag and tag failure does not retry', () => {
  const { win, doc, scripts, listeners } = fixture();
  initializeAnalytics(win, doc);
  assert.equal(scripts[0].async, true);
  listeners.pageshow({ persisted: true });
  assert.equal(win.dataLayer.filter(command => command[1] === 'page_view').length, 2);
  assert.doesNotThrow(() => scripts[0].onerror());
  initializeAnalytics(win, doc);
  assert.equal(scripts.length, 1);
  assert.equal(win.dataLayer.length, 5);
});
