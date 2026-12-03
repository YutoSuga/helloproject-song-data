import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCanonicalData } from '../src/canonical.js';
import { getCreatorDetail, categoryIds } from '../site/creator-catalog-model.js';
import { readPairs } from '../site/public-data.js';
import { collaborationIndex, selfCollaboration } from '../site/collaborators.js';
import { collaborationRecordings } from '../site/collaboration-credits.js';
const read = async p => JSON.parse(await readFile(new URL('../site/data/'+p, import.meta.url)));
test('independent canonical first-credit dates and annual partitions for all published creators and pairs', async () => {
  const data = await loadCanonicalData(new URL('..',import.meta.url).pathname);
  for (const artist of ['G00001','G00004']) {
    const ranking = await read(`rankings/${artist}.json`), catalog = await read(`songs/${artist}.json`);
    const primary = new Set(data.songArtists.filter(a=>a.artist_id===artist && a.role==='primary').map(a=>a.song_id));
    const songs = data.songs.filter(s=>primary.has(s.song_id));
    const credits = id => data.songCreators.filter(c=>c.song_id===id);
    for (const creator of data.creators) {
      const detail = getCreatorDetail(ranking,catalog,creator.creator_id,new Map([[creator.creator_id,creator.name]]));
      const allYears = [];
      categoryIds.forEach((category,i) => {
        const dates = new Map();
        for (const song of songs) {
          const roles = new Set(credits(song.song_id).filter(c=>c.creator_id===creator.creator_id).map(c=>c.role));
          const match = category==='all' ? roles.size>0 : category==='lyrics_composition' ? roles.has('lyrics')&&roles.has('composition') : roles.has(category);
          if (match && (!dates.has(song.work_id) || song.release_date<dates.get(song.work_id))) dates.set(song.work_id,song.release_date);
        }
        assert.equal(detail.rows[i].workCount,dates.size);
        for (const date of dates.values()) allYears.push(Number(date.slice(0,4)));
        assert.deepEqual(detail.yearly[i],detail.years.map(y=>[...dates.values()].filter(d=>Number(d.slice(0,4))===y).length));
        assert.equal(detail.yearly[i].reduce((a,b)=>a+b,0),dates.size);
        if (category==='all') for (const work of detail.works) assert.equal(work.first_release_date,dates.get(work.work_id));
      });
      if (allYears.length) {
        assert.equal(detail.years[0],Math.min(...allYears)); assert.equal(detail.years.at(-1),Math.max(...allYears));
      } else assert.deepEqual(detail.years,[]);
      assert.deepEqual(detail.works.map(w=>w.first_release_date),detail.works.map(w=>w.first_release_date).sort());
    }
    for (const pair of collaborationIndex(catalog.works).pairs.values()) {
      for (const work of collaborationRecordings(catalog.works,pair.works)) {
        const eligible = songs.filter(s=>s.work_id===work.work_id && [pair.first,pair.second].every(id=>credits(s.song_id).some(c=>c.creator_id===id)));
        assert.deepEqual([...work.song_ids].sort(),eligible.map(s=>s.song_id).sort());
        const expected = eligible.map(s=>s.release_date).sort()[0];
        assert.equal(work.songs.map(s=>s.release_date).sort()[0],expected);
      }
    }
    for (const creator of data.creators) {
      for (const work of selfCollaboration(readPairs(ranking),catalog.works,creator.creator_id)) {
        const eligible = songs.filter(s=>s.work_id===work.work_id && ['lyrics','composition'].every(role=>credits(s.song_id).some(c=>c.creator_id===creator.creator_id && c.role===role)));
        assert.deepEqual([...work.song_ids].sort(),eligible.map(s=>s.song_id).sort());
      }
    }
    assert.equal(songs.filter(s=>!/^\d{4}-\d{2}-\d{2}$/.test(s.release_date)).length,0);
  }
});
