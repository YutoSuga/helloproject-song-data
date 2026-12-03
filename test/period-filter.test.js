import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { periodIndex, periodEntries, periodRankings } from '../site/period-filter.js';
import { readPairs } from '../site/public-data.js';
import { allCollaborations } from '../site/collaborators.js';
import { rankingsWithoutCovers, withoutCoverWorks } from '../site/cover-filter.js';
const read = path => readFile(new URL('../site/data/' + path, import.meta.url), 'utf8').then(JSON.parse);
test('all-period regression and yearly partition for every creator/category/pair', async () => {
  for (const id of ['G00001', 'G00004']) {
    const data = await read(`rankings/${id}.json`), catalog = await read(`songs/${id}.json`);
    for (const include of [true, false]) {
      const ranked = include ? data : rankingsWithoutCovers(data);
      const works = include ? catalog.works : withoutCoverWorks(catalog.works, data.cover_scope);
      const dates = periodIndex(works);
      const actual = periodRankings(ranked, works, {});
      for (const key of Object.keys(data.categories)) {
        assert.deepEqual(actual.categories[key].entries, ranked.categories[key].entries);
      }
      const expected = id === 'G00001' ? include ? [91,118,88] : [80,105,77] : [18,19,19];
      assert.deepEqual([actual.summary.target_work_count,actual.summary.primary_song_count,actual.categories.all.entries.length], expected);
      for (const rows of [...Object.values(ranked.categories).map(c => c.entries), allCollaborations(works), readPairs(data).map(row => ({...row,works: row.works.filter(w => works.some(work => work.work_id === w.work_id))})).filter(row => row.works.length)]) {
        const totals = new Map();
        for (let y = Math.min(...dates.values()); y <= Math.max(...dates.values()); y++) {
          for (const row of periodEntries(rows, dates, {year_from:y,year_to:y})) {
            const key = row.creator_id ?? `${row.first ?? row.lyricist_creator_id}:${row.second ?? row.composer_creator_id}`;
            totals.set(key,(totals.get(key) ?? 0)+row.work_count);
          }
        }
        for (const row of rows) assert.equal(totals.get(row.creator_id ?? `${row.first ?? row.lyricist_creator_id}:${row.second ?? row.composer_creator_id}`),row.works.length);
      }
    }
  }
});
test('first qualifying song evidence, inclusive bounds, open bounds, missing dates', () => {
  const dates = new Map([['old',2015],['new',2023]]);
  const rows = [{creator_id:'a',work_count:1,works:[{work_id:'w',song_ids:['old','new']}]}, {creator_id:'b',work_count:1,works:[{work_id:'w',song_ids:['new']}]}];
  assert.deepEqual(periodEntries(rows,dates,{year_from:2023}).map(r=>r.creator_id),['b']);
  assert.deepEqual(periodEntries(rows,dates,{year_to:2015}).map(r=>r.creator_id),['a']);
  assert.equal(periodEntries(rows,dates,{year_from:2015,year_to:2023}).length,2);
  assert.throws(()=>periodIndex([{songs:[{song_id:'missing',release_date:null}]}]),/missing/);
});
