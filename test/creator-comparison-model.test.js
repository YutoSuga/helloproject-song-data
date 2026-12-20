import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregationModel, creatorCollaborations, compareCreators, yearlyCreator, collaborationDetailMetrics, topThree } from '../site/creator-comparison-model.js';
import { allCollaborations } from '../site/collaborators.js';
const credit = (creator_id, role) => ({ creator_id, creator_name: creator_id, role });
const song = (song_id, year, ...credits) => ({ song_id, release_date: `${year}-01-01`, credits });
const work = (work_id, ...songs) => ({ work_id, title: work_id, songs });
const a = credit('A', 'lyrics'), ac = credit('A', 'composition'), ar = credit('A', 'arrangement'), b = credit('B', 'lyrics');
test('self evidence requires distinct roles on one Song, deduplicates Work and retains first year', () => {
 const works = [work('W00001', song('S1', 2000, a, ac, ar, a), song('S2', 2010, a, ac)), work('W00002', song('S3', 2001, a, a)), work('W00003', song('S4', 2002, a), song('S5', 2010, ac))];
 assert.deepEqual(allCollaborations(works).map(r => [r.first,r.second,r.work_count,r.works[0].song_ids]), [['A','A',1,['S1','S2']]]);
});
const catalog = { works: [work('W00001',song('S1',2000,a,ac,b)),work('W00002',song('S2',2001,a),song('S3',2002,b)),work('W00003',song('S4',2003,a,ac))] };
const evidence = (id, ids) => ({work_id:id,title:id,song_ids:ids});
const entry = (id, works, rank=1) => ({creator_id:id, creator_name:id,works,work_count:works.length,rank});
const aw = [evidence('W00001',['S1']),evidence('W00002',['S2']),evidence('W00003',['S4'])], bw=[evidence('W00001',['S1']),evidence('W00002',['S3'])];
const rankings = {summary:{target_work_count:3,primary_song_count:4},cover_scope:{work_ids:['W00003'],song_count:1},categories:Object.fromEntries(['all','lyrics','composition','lyrics_composition','arrangement'].map(id => [id,{label:id,entries:id==='all'||id==='lyrics'?[entry('A',aw),entry('B',bw,2)]:id==='arrangement'?[]:[entry('A',[aw[0],aw[2]])]}])),lyrics_composition_pairs:{entries:[{lyricist_creator_id:'A',composer_creator_id:'A',rank:1,works:[aw[0],aw[2]],work_count:2},{lyricist_creator_id:'B',composer_creator_id:'A',rank:2,works:[aw[0]],work_count:1}]}};
test('global and creator ranks precede self hiding; assigned Works and distinct partners are independent', () => {
 const m=aggregationModel(rankings,catalog,{include_cover:true});
 const on=creatorCollaborations(m,'A'), off=creatorCollaborations(m,'A',{include_self:false});
 assert.deepEqual(on.entries.map(r=>[r.partner_id,r.global_rank,r.creator_rank,r.work_count]),[['A',1,1,2],['B',2,2,1]]);
 assert.deepEqual(off.entries.map(r=>[r.global_rank,r.creator_rank]),[[2,2]]);
 assert.equal(off.assigned,3); assert.deepEqual(on.partner_ids,['A','B']); assert.deepEqual(off.partner_ids,['B']);
 assert.equal(creatorCollaborations(m,'A',{mode:'directed',category:'composition'}).assigned,2);
});
test('common Work includes different Songs; collaborator intersection uses actual whole candidate sets', () => {
 const result=compareCreators(rankings,catalog,'A','B',{include_cover:true});
 assert.deepEqual(result.works.common.map(w=>w.work_id),['W00001','W00002']);
 assert.deepEqual(result.works.first_only.map(w=>w.work_id),['W00003']); assert.deepEqual(result.works.second_only,[]);
 assert.deepEqual(result.common_partner_ids,['A']); assert.equal(result.collaboration.work_count,1);
 assert.deepEqual(compareCreators(rankings,catalog,'A','B',{year_from:2001,include_cover:true}).common_partner_ids,[]);
});
test('yearly cells distinguish zero and outside period and ignore later rerecordings', () => {
 const y=yearlyCreator(rankings,catalog,'A',{year_from:2001,year_to:2002},[2000,2001,2002,2003]).categories.all;
 assert.deepEqual(y.cells.map(c=>c.included),[null,1,0,null]); assert.equal(y.included_total,1);
 const m=aggregationModel(rankings,catalog,{year_from:2001,include_cover:true}); assert.equal(m.all.find(r=>r.first==='A'&&r.second==='B'),undefined);
});
test('detail keeps separate A/B/C metrics and cover deltas; UI124 tie selection retains detail behavior and comparison selection', () => {
 const d=collaborationDetailMetrics(rankings,catalog,'A','A');
 assert.equal(d.all.additional_cover_count,1);assert.equal(d.directed.length,1);assert.equal(d.creators.length,1);assert.equal(d.all.excluded.work_count,1);
 assert.deepEqual(topThree([{rank:1},{rank:2},{rank:3},{rank:3}],true).map(r=>r.rank),[1,2,3,3]);assert.equal(topThree([{rank:1},{rank:2},{rank:3},{rank:3}],true).length,4);
});
test('common partners include candidates outside TOP3, and reverse directions count one partner', () => {
 const rows = [['A','X',9],['A','Y',8],['A','Z',7],['A','Q',1],['B','U',9],['B','V',8],['B','W',7],['B','Q',1]].map(([first,second,work_count],i)=>({first,second,work_count,rank:i+1,works:[]}));
 const m={all:rows,directed:[{lyricist_creator_id:'A',composer_creator_id:'B',work_count:2,rank:1},{lyricist_creator_id:'B',composer_creator_id:'A',work_count:1,rank:2}],categories:{all:[]}};
 const a=creatorCollaborations(m,'A'),b=creatorCollaborations(m,'B');
 assert.deepEqual(a.partner_ids.filter(id=>b.partner_ids.includes(id)),['Q']);
 assert(!topThree(a.entries).some(r=>r.partner_id==='Q'));
 assert.deepEqual(creatorCollaborations(m,'A',{mode:'directed'}).partner_ids,['B']);
});
test('cover-only and zero additional cover details retain null ranks and zero counts', () => {
 const d=collaborationDetailMetrics(rankings,catalog,'B','B');
 assert.equal(d.all.excluded.rank,null);assert.equal(d.all.included.rank,null);assert.equal(d.all.additional_cover_count,0);
 const only={...rankings,cover_scope:{work_ids:['W00001','W00003'],song_count:2}};
 const self=collaborationDetailMetrics(only,catalog,'A','A');
 assert.equal(self.all.excluded.rank,null); assert.equal(self.all.excluded.work_count,0);assert.equal(self.all.included.work_count,2);assert.equal(self.all.additional_cover_count,2);
});
test('all published artists agree with independent same-Song pair oracle', async () => {
 const { readdir, readFile }=await import('node:fs/promises');
 for(const file of await readdir('site/data/songs')) {
  if(!file.endsWith('.json')) continue;
  const c=JSON.parse(await readFile(`site/data/songs/${file}`));
  const r=JSON.parse(await readFile(`site/data/rankings/${file}`));
  const expected=new Map();
  for(const w of c.works) for(const s of w.songs) {
   const ids=[...new Set(s.credits.map(x=>x.creator_id))].sort();
   for(let i=0;i<ids.length;i++) for(let j=i;j<ids.length;j++) {
    if(i===j && new Set(s.credits.filter(x=>x.creator_id===ids[i]).map(x=>x.role)).size<2) continue;
    const key=ids[i]+':'+ids[j]; if(!expected.has(key))expected.set(key,new Set());expected.get(key).add(w.work_id);
   }
  }
  const actual=aggregationModel(r,c,{include_cover:true});
  assert.equal(actual.all.length,expected.size,file);
  for(const row of actual.all) assert.deepEqual(new Set(row.works.map(w=>w.work_id)),expected.get(row.first+':'+row.second),file);
  const ids=r.categories.all.entries.slice(0,2).map(x=>x.creator_id);
  const cmp=compareCreators(r,c,...ids,{include_cover:true});
  assert.equal(new Set([...cmp.works.first_only,...cmp.works.common,...cmp.works.second_only].map(w=>w.work_id)).size,cmp.works.first_only.length+cmp.works.common.length+cmp.works.second_only.length);
  for(const row of actual.all.slice(0,10)) {
   const d=collaborationDetailMetrics(r,c,row.first,row.second);
   assert.equal(d.all.included.rank,row.rank);assert.equal(d.all.included.work_count,row.work_count);
  }
 }
});
test('RV-P1-001: category evidence filters Songs before Work deduplication and period; global population stays fixed', () => {
 const c={works:[
  work('W00001',song('p',1999,a,b),song('q',2010,ac,b),song('r',2011,ac,b)),
  work('W00002',song('s',1999,ac),song('t',2010,ac,b)),
  work('W00003',song('u',1999,ac,b),song('v',2010,ac,b)),
  work('W00004',song('x',2010,a),song('y',2010,ac,b)),
  work('W00005',song('z',2010,a,ac,ar,b)),
  work('W00006',song('h',2010,ar),song('i',2010,a,b))]};
 const by={all:[['W00001',['p','q','r']],['W00002',['s','t']],['W00003',['u','v']],['W00004',['x','y']],['W00005',['z']],['W00006',['h','i']]],lyrics:[['W00001',['p']],['W00004',['x']],['W00005',['z']],['W00006',['i']]],composition:[['W00001',['q','r']],['W00002',['s','t']],['W00003',['u','v']],['W00004',['y']],['W00005',['z']]],lyrics_composition:[['W00005',['z']]],arrangement:[['W00005',['z']],['W00006',['h']]]};
 const r={...rankings,cover_scope:{work_ids:['W00005'],song_count:1},categories:Object.fromEntries(Object.entries(by).map(([id,ws])=>[id,{entries:[entry('A',ws.map(([id,ids])=>evidence(id,ids)))]}])),lyrics_composition_pairs:{entries:[]}};
 const m=aggregationModel(r,c,{include_cover:true,year_from:2010});
 const all=creatorCollaborations(m,'A');
 const composition=creatorCollaborations(m,'A',{category:'composition'});
 assert.deepEqual(composition.entries.map(x=>[x.partner_id,x.work_count,x.global_rank,x.creator_rank]),[['B',4,1,1],['A',1,2,2]]);
 assert.deepEqual(composition.entries[0].works.map(w=>[w.work_id,w.song_ids]),[['W00001',['q','r']],['W00002',['t']],['W00004',['y']],['W00005',['z']]]);
 assert.equal(composition.assigned,3); // W2 first assignment predates its first collaboration
 assert.equal(all.entries[0].work_count,4);
 const both=creatorCollaborations(m,'A',{category:'lyrics_composition'});
 assert.deepEqual(both.entries.map(x=>[x.partner_id,x.work_count,x.creator_rank]),[['B',1,1],['A',1,1]]);
 const off=creatorCollaborations(m,'A',{category:'lyrics_composition',include_self:false});
 assert.deepEqual(off.entries.map(x=>[x.global_rank,x.creator_rank]),[[1,1]]);assert.deepEqual(off.partner_ids,['B']);
 assert.equal(off.total_work_count,1);assert.equal(off.pair_count,1);
 const arrangement=creatorCollaborations(m,'A',{category:'arrangement'});
 assert.equal(arrangement.pair_count,2);assert(!arrangement.entries.some(x=>x.works.some(w=>w.work_id==='W00006')));
 assert.equal(creatorCollaborations(aggregationModel(r,c), 'A',{category:'lyrics_composition'}).pair_count,0);
 const onlyEarlier={...r,categories:Object.fromEntries(Object.entries(by).map(([id,ws])=>[id,{entries:[entry('A',ws.filter(([id])=>id==='W00002').map(([id,ids])=>evidence(id,ids)))]}]))};
 const independent=creatorCollaborations(aggregationModel(onlyEarlier,c,{include_cover:true,year_from:2010}),'A',{category:'composition'});
 assert.equal(independent.assigned,0);assert.equal(independent.entries[0].work_count,1);
 // Pair absent from the period's global population still has qualifying later evidence.
 const late=creatorCollaborations(aggregationModel({...r,categories:Object.fromEntries(Object.entries(by).map(([id,ws])=>[id,{entries:[entry('A',ws.filter(([id])=>id==='W00001').map(([id,ids])=>evidence(id,ids)))]}]))},{works:[c.works[0]]},{include_cover:true,year_from:2010}),'A',{category:'composition'});
 assert.equal(late.assigned,1);assert.equal(late.entries[0].global_rank,null);assert.equal(late.entries[0].work_count,1);
});
test('RV-P1-001: C00009 real-data no-role regression and unconditioned published totals', async () => {
 const {readFile}=await import('node:fs/promises');
 const expected={'G00001':[173,74,190,78],'G00004':[32,13,32,13],'G00005':[55,26,67,30]};
 for(const [id,counts] of Object.entries(expected)){
  const c=JSON.parse(await readFile(`site/data/songs/${id}.json`)),r=JSON.parse(await readFile(`site/data/rankings/${id}.json`));
  const m=aggregationModel(r,c),inc=aggregationModel(r,c,{include_cover:true});
  assert.deepEqual([m.all.length,m.directed.length,inc.all.length,inc.directed.length],counts);
  if(id==='G00001') for(const category of ['all','lyrics','composition','lyrics_composition','arrangement']){
   const x=creatorCollaborations(m,'C00009',{category});const zero=['lyrics','composition','lyrics_composition'].includes(category);
   assert.equal(x.assigned,zero?0:17);assert.equal(x.pair_count,zero?0:7);assert.equal(x.total_work_count,zero?0:20);assert.equal(x.partner_ids.length,zero?0:7);
  }
 }
});
