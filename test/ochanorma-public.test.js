import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {publishedArtists, readState, resolveArtist, detailRequestError, isWorkId} from '../site/site-state.js';
import {rankingsWithoutCovers} from '../site/cover-filter.js';
import {getCreatorDetail} from '../site/creator-catalog-model.js';
import {readCoverage} from '../site/about-data-model.js';
const text=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const json=async p=>JSON.parse(await text(p));

test('OCHA cover and anime versions share their published Work and translated lyrics stay separate',async()=>{
 const catalog=await json('site/data/songs/G00005.json');
 const ramen=catalog.works.find(w=>w.title==='ラーメン大好き小泉さんの唄');
 assert.equal(ramen.songs.length,2);assert(ramen.songs.some(s=>s.version_name==='Single Ver.'));
 const school=catalog.works.find(w=>w.title==='学校では教えてくれないこと');
 assert(school.songs.some(s=>s.title.includes('アニメサイズ')));
 const cha=catalog.works.find(w=>w.title==='cha cha SING');
 assert(cha.songs.every(s=>s.credits.some(c=>c.creator_id==='C00028'&&c.role==='japanese_lyrics')));
 assert(cha.songs.every(s=>!s.credits.some(c=>c.creator_id==='C00028'&&c.role==='lyrics')));
});
test('OCHA works through URL, saved preference, detail access and every existing artist picker',async()=>{
 assert.equal(publishedArtists.G00005,'OCHA NORMA');
 assert.equal(resolveArtist(new URLSearchParams('artist_id=G00005'),'G00001').artist,'G00005');
 assert.equal(resolveArtist(new URLSearchParams(),'G00005').artist,'G00005');
 assert.equal(resolveArtist(new URLSearchParams(),'bad').artist,'G00001');
 assert.equal(resolveArtist(new URLSearchParams('artist_id=G00001'),'G00005').artist,'G00001');
 assert.equal(detailRequestError(new URLSearchParams('artist_id=G00005&work_id=W00110'),'work_id',isWorkId,'楽曲'),'');
 for(const p of ['index.html','ranking/index.html','search/index.html','creators/detail/index.html','analysis/index.html','analysis/detail/index.html']){
  let html=await text('site/'+p);
  if(p==='creators/detail/index.html') html+=await text('site/creator-detail-body.js');
  if(p==='analysis/detail/index.html') html+=await text('site/collaboration-detail-body.js');
  assert.match(html,/<option value="G00005">OCHA NORMA<\/option>/);assert(!html.includes('OCHA NORMA（Coming Soon）'));
  assert(html.indexOf('BEYOOOOONDS')<html.indexOf('value="G00005"'));assert(html.indexOf('value="G00005"')<html.indexOf('value="G00004"'));
 }
 assert.equal(readState('/analysis/',new URLSearchParams('artist_id=G00005&include_cover=1&include_self=1')).artist_id,'G00005');
});
test('published OCHA rankings deduplicate recordings and preserve specialized lyrics roles',async()=>{
 const rank=await json('site/data/rankings/G00005.json'),cat=await json('site/data/songs/G00005.json');
 assert.equal(rank.summary.target_work_count,cat.works.length);
 assert.equal(rank.summary.primary_song_count,cat.works.reduce((n,w)=>n+w.songs.length,0));
 for(const category of Object.values(rank.categories)) for(const entry of category.entries){
  assert.equal(entry.work_count,entry.works.length);assert.equal(new Set(entry.works.map(w=>w.work_id)).size,entry.work_count);
 }
 const cha=cat.works.find(w=>w.title==='cha cha SING').work_id;
 assert(rank.categories.all.entries.find(c=>c.creator_id==='C00028').works.some(w=>w.work_id===cha));
 assert(!rank.categories.lyrics.entries.find(c=>c.creator_id==='C00028').works.some(w=>w.work_id===cha));
 assert(!rank.lyrics_composition_pairs.entries.some(p=>p.lyricist_creator_id==='C00028'&&p.works.some(w=>w.work_id===cha)));
 const home=rankingsWithoutCovers(rank);assert.equal(home.summary.target_work_count,cat.works.length-rank.cover_scope.work_ids.length);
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
 const entry=readCoverage(coverage,master).find(a=>a.artist_id==='G00005');assert.equal(entry.status,'listed');assert.equal(entry.registered_audio_count,master.find(a=>a.artist_id==='G00005').registered_audio_count);assert.equal(entry.covered_from,'2022-01-08');assert.equal(entry.covered_through,'2026-07-08');
 assert(!coverage.artists.some(a=>a.name==='OCHA NORMA'));
});
