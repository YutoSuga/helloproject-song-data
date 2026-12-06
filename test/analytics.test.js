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
  assert.equal(commands[1][1], 'G-LM2MVTM00Q');
  assert.equal(commands[1][2].send_page_view, false);
  assert.equal(commands.filter(x => x[1] === 'page_view').length, 1);
  assert.equal(commands[2][2].page_location, 'https://hellosongdb.com/search/');
  assert.equal(commands[2][2].page_referrer, 'https://example.com/');
  assert(!JSON.stringify(commands).includes('secret'));
  listeners.pageshow({ persisted: false });
  assert.equal(win.dataLayer.length, 3);
  listeners.pageshow({ persisted: true });
  assert.equal(win.dataLayer.length, 4);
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
