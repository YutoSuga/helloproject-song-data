import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compareCreators,topThree} from '../site/creator-comparison-model.js';
const metrics=JSON.parse(fs.readFileSync('docs/reviews/reconstruction-2026-p6-metrics.json'));
test('UI124 selects all competitive ranks through third, including self and empty boundaries',()=>{
 for(const [ranks,count] of [[[1,2,3,4],3],[[1,2,3,3],4],[[1,2,2,4],3],[[1,1,1,1],4],[[1,1,3,3],4],[[1,2],2],[[],0]]){
  const entries=ranks.map((creator_rank,i)=>({creator_rank,partner_id:i?'other'+i:'self'}));
  const actual=topThree(entries,true);assert.equal(actual.length,count);if(count)assert.equal(actual[0].partner_id,'self');
 }
});
test('P6 compares canonical-independent CSV expectations across artists, periods and covers',()=>{
 for(const c of metrics.cases){
  const r=JSON.parse(fs.readFileSync(`site/data/rankings/${c.artist_id}.json`)),s=JSON.parse(fs.readFileSync(`site/data/songs/${c.artist_id}.json`));
  const actual=compareCreators(r,s,...c.ids,c.condition);
  for(let i=0;i<2;i++){
   const a=actual.creators[i],expected=c.creators[i];
   for(const [cat,m] of Object.entries(expected.categories)){
    assert.equal(a.categories[cat].rank,m.rank);assert.equal(a.categories[cat].work_count,m.work_count);
    assert.deepEqual(a.categories[cat].works.map(w=>w.work_id).sort(),m.works);
    for(const cell of a.yearly.categories[cat].cells)if(cell.in_period)assert.equal(cell[c.condition.include_cover?'included':'excluded'],m.yearly[cell.year]);
   }
   assert.deepEqual(a.top3.map(x=>({partner_id:x.partner_id,work_count:x.work_count,rank:x.creator_rank})).sort((a,b)=>a.partner_id.localeCompare(b.partner_id)),[...expected.top3].sort((a,b)=>a.partner_id.localeCompare(b.partner_id)));
  }
  assert.deepEqual([...actual.common_partner_ids].sort(),c.common_partner_ids);assert.equal(actual.collaboration?.work_count??0,c.collaboration);
  for(const key of Object.keys(c.works))assert.deepEqual(actual.works[key].map(w=>w.work_id).sort(),c.works[key]);
 }
});
