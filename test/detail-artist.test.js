import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getCreatorDetail } from '../site/creator-catalog-model.js';
import { readState } from '../site/site-state.js';
const load = async (kind, id) => JSON.parse(await readFile(new URL(`../site/data/${kind}/${id}.json`, import.meta.url)));
test('published identities distinguish zero works from unknown creators in both directions', async () => {
  const ids = ['G00001', 'G00004'];
  const rankings = await Promise.all(ids.map(id => load('rankings', id)));
  const creators = new Map(rankings.flatMap(r => r.categories.all.entries.map(e => [e.creator_id, e.creator_name])));
  for (let i = 0; i < ids.length; i++) {
    const catalog = await load('songs', ids[i]);
    for (const [id, name] of creators) {
      const detail = getCreatorDetail(rankings[i], catalog, id, creators);
      assert.equal(detail.name, name);
      const entry = rankings[i].categories.all.entries.find(e => e.creator_id === id);
      assert.equal(detail.total, entry?.work_count ?? 0);
      if (!entry) {
        assert.deepEqual(detail.works, []);
        assert(detail.rows.every(row => row.rank === null && row.workCount === 0));
      }
    }
    assert.equal(getCreatorDetail(rankings[i], catalog, 'C99999', creators), null);
  }
});
test('artist changes retain normalized pairs and self pairs without introducing direction parameters', () => {
  for (const artist of ['G00001','G00004']) {
    assert.deepEqual(readState('/analysis/detail/', new URLSearchParams(`artist_id=${artist}&creator_id=C00002&partner_id=C00001`)), {artist_id:artist, creator_id:'C00001',partner_id:'C00002'});
    assert.equal(readState('/analysis/detail/', new URLSearchParams(`artist_id=${artist}&creator_id=C00001&partner_id=C00001`)).partner_id, 'C00001');
  }
});

test('published identity loading propagates failures and can retry without inventing zero records', async () => {
  const { loadPublishedCreators } = await import('../site/public-data.js');
  const original = globalThis.fetch;
  let failing = true;
  globalThis.fetch = async url => {
    const id = String(url).match(/(G[0-9]{5})\.json$/)[1];
    if (id === 'G00004' && failing) return { ok: false, status: 503 };
    return { ok: true, json: () => load('rankings', id) };
  };
  try {
    await assert.rejects(loadPublishedCreators(), /HTTP 503/);
    failing = false;
    const creators = await loadPublishedCreators();
    assert(creators.has('C00001'));
    assert(creators.has('C00097'));
    assert(!creators.has('C99999'));
  } finally { globalThis.fetch = original; }
});
