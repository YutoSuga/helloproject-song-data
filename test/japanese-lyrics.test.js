import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { japaneseLyricsTables } from './fixtures/japanese-lyrics.js';
import { writeCanonicalTables } from './fixtures/csv-edit.js';
import { validateCanonicalTables } from '../src/canonical-validator.js';
import { loadCanonicalData } from '../src/canonical.js';
import { aggregateCreatorRankings } from '../src/rankings.js';
import { generateSongCatalog } from '../src/song-catalog.js';
import { validateSongCatalog } from '../src/song-catalog-contract.js';
import { readSongCatalog, selectWorks } from '../site/song-catalog-model.js';
import { readCreatorRankings, filterCreatorWorks, getCreatorDetail, findCreators } from '../site/creator-catalog-model.js';
import { ALL_ROLE_LABELS } from '../site/creator-roles.js';
import { allCollaborations, analyzeCollaborators } from '../site/collaborators.js';
import { creditsInRole } from '../site/collaboration-credits.js';
import { periodIndex, periodEntries } from '../site/period-filter.js';
import { coverScope } from '../src/cover-scope.js';

const ranking = t => {
  const data = { artists: t.artists, creators: t.creators, songs: t.songs,
    works: t.works, songArtists: t.song_artists, songCreators: t.song_creators };
  return { ...aggregateCreatorRankings(data, 'G00001'), cover_scope: coverScope(data, 'G00001') };
};

test('Japanese lyrics canonical validation and shared reader retain original lyrics independently; unknown roles fail', async () => {
  const t = japaneseLyricsTables();
  assert.equal(validateCanonicalTables(t).ok, true);
  const root = await mkdtemp(join(tmpdir(), 'japanese-lyrics-'));
  try {
    await writeCanonicalTables(root, t);
    const loaded = await loadCanonicalData(root);
    assert.deepEqual(loaded.songCreators, t.song_creators);
    assert(loaded.songCreators.some(c => c.role === 'lyrics'));
    assert(loaded.songCreators.some(c => c.role === 'japanese_lyrics'));
  } finally { await rm(root, { recursive: true, force: true }); }
  t.song_creators[0].role = 'unknown_lyrics';
  assert(validateCanonicalTables(t).diagnostics.some(d => d.code === 'INVALID_ENUM' && d.table === 'song_creators'));
});

test('Japanese relation contributes only to all; ordinary roles, same-song pairs and Work deduplication remain', () => {
  const data = ranking(japaneseLyricsTables());
  const entries = data.categories.all.entries;
  assert.equal(entries.find(c => c.creator_id === 'C00001').work_count, 2);
  assert.deepEqual(entries.find(c => c.creator_id === 'C00001').works[0].song_ids, ['J00001', 'J00002']);
  for (const category of ['lyrics', 'composition', 'lyrics_composition', 'arrangement'])
    assert(!data.categories[category].entries.some(c => c.creator_id === 'C00001'));
  assert(data.categories.composition.entries.some(c => c.creator_id === 'C00003'));
  assert(!data.categories.lyrics_composition.entries.some(c => c.creator_id === 'C00003'));
  assert(data.categories.lyrics_composition.entries.some(c => c.creator_id === 'C00002'));
  assert.equal(entries.find(c => c.creator_id === 'C00003').work_count, 1);
  assert(data.lyrics_composition_pairs.entries.every(p => p.lyricist_creator_id === 'C00002'));
  for (const id of ['C00004', 'C00005']) {
    assert(entries.some(c => c.creator_id === id));
    for (const cat of ['lyrics', 'composition', 'lyrics_composition', 'arrangement'])
      assert(!data.categories[cat].entries.some(c => c.creator_id === id));
  }
  assert.deepEqual(data.cover_scope.work_ids, ['W00002']);
});

test('Japanese credits pass public generation, strict contract and browser reader; searches and other-role details include them', () => {
  const t = japaneseLyricsTables(), data = ranking(t), catalog = generateSongCatalog(t);
  assert.equal(validateSongCatalog(catalog), catalog);
  assert.equal(readSongCatalog(catalog), catalog);
  readCreatorRankings(data, 'G00001');
  assert.equal(selectWorks(catalog.works, '日本語担当').length, 2);
  assert.equal(findCreators(data.categories.all.entries, 'にほんご').length, 1);
  const detail = getCreatorDetail(data, catalog, 'C00001');
  assert.equal(filterCreatorWorks(detail.works, 'other').length, 2);
  assert.equal(filterCreatorWorks(detail.works, 'lyrics').length, 0);
  assert.equal(ALL_ROLE_LABELS.japanese_lyrics, '日本語詞');
  assert.deepEqual(Object.keys(ALL_ROLE_LABELS), ['lyrics', 'composition', 'arrangement', 'english_lyrics', 'japanese_lyrics', 'brass_arrangement']);
  assert.equal(creditsInRole(catalog.works[0].songs[0].credits, 'japanese_lyrics').length, 2);
  const bad = structuredClone(catalog); bad.works[0].songs[0].credits[0].role = 'unknown';
  assert.throws(() => validateSongCatalog(bad)); assert.throws(() => readSongCatalog(bad));
});

test('Japanese credits participate in all-role collaborations and creator analysis while period and cover evidence stay scoped', () => {
  const t = japaneseLyricsTables(), data = ranking(t), { works } = generateSongCatalog(t);
  const pair = allCollaborations(works).find(p => p.first === 'C00001' && p.second === 'C00002');
  assert.equal(pair.work_count, 1); assert.deepEqual(pair.works[0].song_ids, ['J00001']);
  assert.equal(analyzeCollaborators(works, 'C00001').assigned, 2);
  assert.equal(analyzeCollaborators(works, 'C00001').entries.length, 5);
  const nonCover = works.filter(w => !data.cover_scope.work_ids.includes(w.work_id));
  assert.equal(analyzeCollaborators(nonCover, 'C00001').assigned, 1);
  const result = periodEntries(data.categories.all.entries, periodIndex(works), { year_from: 2021, year_to: 2022 });
  assert.equal(result.find(c => c.creator_id === 'C00001').work_count, 1);
  assert.deepEqual(result.find(c => c.creator_id === 'C00001').works.map(w => w.work_id), ['W00002']);
});
