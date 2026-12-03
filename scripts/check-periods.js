// Independent canonical oracle: build first-year maps directly from CSV credits.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { readValidatedCanonical } from '../src/canonical-reader.js';
import { periodRankings, periodEntries, periodIndex } from '../site/period-filter.js';
import { rankingsWithoutCovers, withoutCoverWorks } from '../site/cover-filter.js';
import { allCollaborations } from '../site/collaborators.js';
import { readPairs } from '../site/public-data.js';
const {tables:t}=await readValidatedCanonical();
const report=[];
for(const artist of ['G00001','G00004']) {
 const data=JSON.parse(await readFile(`site/data/rankings/${artist}.json`)), catalog=JSON.parse(await readFile(`site/data/songs/${artist}.json`));
 const primary=new Set(t.song_artists.filter(a=>a.artist_id===artist&&a.role==='primary').map(a=>a.song_id));
 const names=new Map(t.creators.map(c=>[c.creator_id,c.name]));
 for(const include of [true,false]) {
  const covered=new Set(include?[]:data.cover_scope.work_ids);
  const songs=t.songs.filter(s=>primary.has(s.song_id)&&!covered.has(s.work_id));
  const facts=new Map(), workYears=new Map();
  const put=(kind,key,work,year)=>{const k=JSON.stringify([kind,key,work]);facts.set(k,Math.min(facts.get(k)??Infinity,year));};
  for(const s of songs) {
   assert.match(s.release_date,/^\d{4}-\d{2}-\d{2}$/);
   const y=+s.release_date.slice(0,4), cs=t.song_creators.filter(c=>c.song_id===s.song_id);
   workYears.set(s.work_id,Math.min(workYears.get(s.work_id)??Infinity,y));
   for(const c of cs) {
    put('all',c.creator_id,s.work_id,y);
    if(['lyrics','composition','arrangement'].includes(c.role)) put(c.role,c.creator_id,s.work_id,y);
    if(c.role==='lyrics'&&cs.some(d=>d.creator_id===c.creator_id&&d.role==='composition')) put('lyrics_composition',c.creator_id,s.work_id,y);
   }
   const ids=[...new Set(cs.map(c=>c.creator_id))].sort();
   ids.forEach((a,i)=>ids.slice(i+1).forEach(b=>put('pairs',a+':'+b,s.work_id,y)));
   for(const l of cs.filter(c=>c.role==='lyrics')) for(const c of cs.filter(c=>c.role==='composition')) put('directed',l.creator_id+':'+c.creator_id,s.work_id,y);
  }
  const works=include?catalog.works:withoutCoverWorks(catalog.works,data.cover_scope), dates=periodIndex(works);
  for(const [from,to] of [[null,null],[2013,2015],[2016,2020],[2021,2026],[2024,2026],[2025,2025]]) {
   const state={year_from:from,year_to:to}, inRange=y=>(!from||y>=from)&&(!to||y<=to);
   const expected={};
   for(const [encoded,y] of facts) {if(!inRange(y))continue; const [kind,key]=JSON.parse(encoded);expected[kind]??={};expected[kind][key]=(expected[kind][key]??0)+1;}
   const actual=periodRankings(include?data:rankingsWithoutCovers(data),works,state);
   const counts=[ [...workYears.values()].filter(inRange).length,songs.filter(s=>inRange(+s.release_date.slice(0,4))).length,Object.keys(expected.all??{}).length];
   assert.deepEqual([actual.summary.target_work_count,actual.summary.primary_song_count,actual.categories.all.entries.length],counts);
   const top={};
   for(const [kind,c] of Object.entries(actual.categories)) {
    assert.deepEqual(Object.fromEntries(c.entries.map(r=>[r.creator_id,r.work_count])),expected[kind]??{});
    top[kind]=c.entries.filter(r=>r.rank<=3).map(r=>`${r.rank}. ${r.creator_name} ${r.work_count}`);
   }
   for(const [kind,rows,key] of [['pairs',allCollaborations(works),r=>r.first+':'+r.second],['directed',include?readPairs(data):readPairs(data).map(r=>({...r,works:r.works.filter(w=>!covered.has(w.work_id))})),r=>r.lyricist_creator_id+':'+r.composer_creator_id]]) {
    const filtered=periodEntries(rows,dates,state);
    assert.deepEqual(Object.fromEntries(filtered.map(r=>[key(r),r.work_count])),expected[kind]??{});
    top[kind]=filtered.filter(r=>r.rank<=3).map(r=>`${r.rank}. ${key(r).split(':').map(id=>names.get(id)).join(' × ')} ${r.work_count}`);
   }
   report.push({artist,include_cover:include,from,to,counts,top});
  }
 }
}
await writeFile('docs/period-results.json',JSON.stringify(report,null,2)+'\n');
console.log('Canonical oracle: all categories and both pair modes match for 24 artist/cover/period cases.');
