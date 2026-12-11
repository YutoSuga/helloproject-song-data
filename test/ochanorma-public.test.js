import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {publishedArtists, readState, resolveArtist, detailRequestError, isWorkId} from '../site/site-state.js';
import {rankingsWithoutCovers} from '../site/cover-filter.js';
import {allCollaborations} from '../site/collaborators.js';
import {getCreatorDetail} from '../site/creator-catalog-model.js';
import {readCoverage} from '../site/about-data-model.js';
const text=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const json=async p=>JSON.parse(await text(p));

test('OCHA publication keeps canonical IDs and both generated catalogs frozen at Phase3',async()=>{
 const sums=await json('docs/history/research/ochanorma/registration-SHA256SUMS.json');
 for(const [p,v] of Object.entries(sums)) if(p.startsWith('data/')||p.endsWith('/G00005.json')) assert.equal(createHash('sha256').update(await text(p)).digest('hex'),v.sha256,p);
});
test('OCHA works through URL, saved preference, detail access and every existing artist picker',async()=>{
 assert.equal(publishedArtists.G00005,'OCHA NORMA');
 assert.equal(resolveArtist(new URLSearchParams('artist_id=G00005'),'G00001').artist,'G00005');
 assert.equal(resolveArtist(new URLSearchParams(),'G00005').artist,'G00005');
 assert.equal(resolveArtist(new URLSearchParams(),'bad').artist,'G00001');
 assert.equal(resolveArtist(new URLSearchParams('artist_id=G00001'),'G00005').artist,'G00001');
 assert.equal(detailRequestError(new URLSearchParams('artist_id=G00005&work_id=W00110'),'work_id',isWorkId,'楽曲'),'');
 for(const p of ['index.html','ranking/index.html','search/index.html','creators/detail/index.html','analysis/index.html','analysis/detail/index.html']){
  const html=await text('site/'+p);assert.match(html,/<option value="G00005">OCHA NORMA<\/option>/);assert(!html.includes('OCHA NORMA（Coming Soon）'));
  assert(html.indexOf('BEYOOOOONDS')<html.indexOf('value="G00005"'));assert(html.indexOf('value="G00005"')<html.indexOf('value="G00004"'));
 }
 assert.equal(readState('/analysis/',new URLSearchParams('artist_id=G00005&include_cover=1&include_self=1')).artist_id,'G00005');
});
test('OCHA full-scope rankings retain Phase3 competition ranks and both collaboration definitions',async()=>{
 const rank=await json('site/data/rankings/G00005.json'),cat=await json('site/data/songs/G00005.json');
 assert.deepEqual(rank.summary,{primary_song_count:37,target_work_count:35});assert.equal(rank.categories.all.entries.length,32);
 const snapshot=await json('docs/history/research/ochanorma/aggregation-verification.json');
 for(const [key,expected] of Object.entries(snapshot.top10_including_all_rank_ties)) assert.deepEqual(rank.categories[key].entries.filter(e=>e.rank<=10).map(e=>({rank:e.rank,name:e.creator_name,works:e.work_count})),expected);
 assert.equal(rank.lyrics_composition_pairs.entries.length,30);assert.equal(allCollaborations(cat.works).length,53);
 const home=rankingsWithoutCovers(rank);assert.deepEqual(home.summary,{primary_song_count:32,target_work_count:31});assert.equal(home.categories.all.entries.length,28);
});
test('new OCHA-only creators have zero works after switching to another published artist',async()=>{
 const ranks=await Promise.all(Object.keys(publishedArtists).map(id=>json(`site/data/rankings/${id}.json`)));
 const identities=new Map(ranks.flatMap(r=>r.categories.all.entries.map(c=>[c.creator_id,c.creator_name])));
 for(const id of Object.keys(publishedArtists)){
  const rank=await json(`site/data/rankings/${id}.json`),cat=await json(`site/data/songs/${id}.json`);
  for(const [creator,name] of identities){const detail=getCreatorDetail(rank,cat,creator,identities);assert.equal(detail.name,name);assert.equal(detail.total,rank.categories.all.entries.find(c=>c.creator_id===creator)?.work_count??0);}
 }
});
test('OCHA coverage uses its canonical ID, actual range and generated count',async()=>{
 const coverage=await json('site/data/about/coverage.json'),master=await json('site/data/about/artists.json');
 const entry=readCoverage(coverage,master).find(a=>a.artist_id==='G00005');assert.equal(entry.status,'listed');assert.equal(entry.registered_audio_count,37);assert.equal(entry.covered_from,'2022-01-08');assert.equal(entry.covered_through,'2026-07-08');
 assert(!coverage.artists.some(a=>a.name==='OCHA NORMA'));
});
