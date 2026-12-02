import assert from 'node:assert/strict';
import test from 'node:test';
import { coverScope } from '../src/cover-scope.js';
import { aggregateCreatorRankings } from '../src/rankings.js';
import { pairsWithoutCovers, rankingsWithoutCovers, withoutCoverWorks } from '../site/cover-filter.js';
import { analyzeCollaborators } from '../site/collaborators.js';
import { rankVisiblePairs } from '../site/pair-analysis.js';
import { readState, safeFrom } from '../site/site-state.js';

const [originalArtist, coverArtist] = ['G00001', 'G00004'];
const [shared, native] = ['W00001', 'W00002'];
const [writer, arranger, coverOnly] = ['C00001', 'C00002', 'C00003'];
const songs = [
  ['M00001', shared, 'original', originalArtist, [[writer, 'lyrics'], [writer, 'composition']]],
  ['M00002', shared, 'cover', coverArtist, [[writer, 'lyrics'], [coverOnly, 'composition']]],
  ['M00003', shared, 're_recording', coverArtist, [[writer, 'lyrics'], [coverOnly, 'composition']]],
  ['M00004', native, 'original', coverArtist, [[writer, 'lyrics'], [writer, 'composition']]],
  ['M00005', native, 'new_vocal', coverArtist, [[writer, 'lyrics']]],
  ['M00006', native, 're_recording', coverArtist, [[writer, 'lyrics'], [arranger, 'arrangement']]],
  ['M00007', native, 'other', coverArtist, [[arranger, 'composition']]],
  ['M00008', native, 'cover', originalArtist, [[writer, 'lyrics']]]
];
const data = {
  artists: [originalArtist, coverArtist].map(artist_id => ({ artist_id, name: artist_id })),
  creators: [writer, arranger, coverOnly].map(creator_id => ({ creator_id, name: creator_id })),
  works: [shared, native].map(work_id => ({ work_id, title: work_id })),
  songs: songs.map(([song_id, work_id, version_type]) => ({ song_id, work_id, version_type })),
  songArtists: [
    ...songs.map(([song_id, , , artist_id]) => ({ song_id, artist_id, role: 'primary' })),
    { song_id: 'M00008', artist_id: coverArtist, role: 'featured' }
  ],
  songCreators: songs.flatMap(([song_id, , , , credits]) =>
    credits.map(([creator_id, role]) => ({ song_id, creator_id, role })))
};

test('cover exclusion is scoped to primary artists and removes all their recordings of a covered work', () => {
  const cover_scope = coverScope(data, coverArtist);
  assert.deepEqual(cover_scope, { work_ids: [shared], song_count: 2 });
  assert.deepEqual(coverScope(data, originalArtist), { work_ids: [native], song_count: 1 });
  const full = aggregateCreatorRankings(data, coverArtist);
  const filtered = rankingsWithoutCovers({ ...full, cover_scope });
  assert.deepEqual(full.summary, { target_work_count: 2, primary_song_count: 6 });
  assert.deepEqual(filtered.summary, { target_work_count: 1, primary_song_count: 4 });
  assert.deepEqual(filtered.categories.all.entries.map(row => [row.creator_id, row.rank, row.work_count]),
    [[writer, 1, 1], [arranger, 1, 1]]);
  assert.deepEqual(filtered.categories.all.entries[0].works[0].song_ids, ['M00004', 'M00005', 'M00006']);
  assert.deepEqual(filtered.categories.lyrics_composition.entries.map(row => row.creator_id), [writer]);
  assert.deepEqual(filtered.categories.arrangement.entries[0].works[0].song_ids, ['M00006']);
  assert.deepEqual(filtered.categories.composition.entries.map(row => row.creator_id), [writer, arranger]);

  const pairs = full.lyrics_composition_pairs.entries;
  assert.deepEqual([pairs, pairsWithoutCovers(pairs, cover_scope)].map(rows =>
    [undefined, '1'].map(include_self => rankVisiblePairs(rows, { include_self }).length)), [[1, 2], [0, 1]]);
  const works = data.works.map(work => ({ ...work, songs: songs
    .filter(([, id, , artist]) => id === work.work_id && artist === coverArtist)
    .map(([song_id, , , , credits]) => ({ song_id, credits: credits.map(([creator_id, role]) =>
      ({ creator_id, role, creator_name: creator_id })) })) }));
  assert.equal(analyzeCollaborators(works, coverOnly).assigned, 1);
  assert.deepEqual(analyzeCollaborators(withoutCoverWorks(works, cover_scope), coverOnly), { assigned: 0, entries: [] });
  assert.equal(analyzeCollaborators(withoutCoverWorks(works, cover_scope), writer).assigned, 1);
});

test('mixed original and cover versions for the same artist require canonical clarification', () => {
  assert.throws(() => coverScope({ ...data, songArtists: [
    ...data.songArtists, { song_id: 'M00001', artist_id: coverArtist, role: 'primary' }
  ] }, coverArtist), /G00004: W00001\/M00001/);
});

test('cover selection is URL state only on ranking and analysis, including detail return links', () => {
  const params = new URLSearchParams('include_cover=1');
  for (const path of ['/ranking/', '/analysis/']) assert.equal(readState(path, params).include_cover, '1');
  for (const path of ['/', '/search/', '/creators/detail/', '/analysis/detail/']) {
    assert.equal(readState(path, params).include_cover, undefined);
  }
  for (const query of ['include_cover=0', 'include_cover=1&include_cover=1']) {
    assert.equal(readState('/ranking/', new URLSearchParams(query)).include_cover, undefined);
  }
  assert.match(safeFrom('/analysis/?tab=creator&include_cover=1', 'https://hellosongdb.com'), /include_cover=1/);
});
