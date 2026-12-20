import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
test('every public screen mounts the shared navigation before its entry', async () => {
 for (const route of ['', 'ranking/', 'search/', 'analysis/', 'more/', 'creators/detail/', 'analysis/detail/', 'songs/detail/']) {
  const html = await readFile(`site/${route}index.html`, 'utf8');
  assert.equal((html.match(/src="\/screen-shell.js"/g) ?? []).length, 1);
 }
});
test('namespaced detail IDs retain stable scoped styling hooks', async () => {
 const root = await readFile('site/detail-root.js','utf8');
 assert(root.indexOf('node.classList.add') < root.indexOf('if (!preserveIds)'));
 const css = await readFile('site/styles.css','utf8');
 assert(css.includes('.detail-body .detail-creator-work-list'));
 assert(css.includes('.detail-body .detail-collaboration-breakdown'));
});
