import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {overallPairs, forCreator} from '../collaboration-model.js';
import {analyzeCollaborators} from '../../../../../../site/collaborators.js';
import {periodIndex,periodEntries} from '../../../../../../site/period-filter.js';
import {withoutCoverWorks} from '../../../../../../site/cover-filter.js';

const output = {};
for (const artist of ['G00001','G00004','G00005']) {
  const read = type => JSON.parse(readFileSync(new URL(`../../../../../../site/data/${type}/${artist}.json`, import.meta.url)));
  const raw = read('rankings'), {works} = read('songs'), dates = periodIndex(works);
  const result = output[artist] = {checks:0, legacy:0, empty:0, ties:0, gaps:0, self:0};
  const year_from = String(Math.max(...dates.values()));
  for (const state of [{}, {year_from}, {include_cover:true}, {year_from,include_cover:true}]) {
    const scope = state.include_cover ? works : withoutCoverWorks(works,raw.cover_scope);
    for (const [directed,includeSelf] of [[false,false],[true,false],[true,true]]) {
      const opts = {raw,works,dates,state,directed,includeSelf};
      const all = overallPairs(opts);
      assert.deepEqual(forCreator(all,opts).rows,all);
      all.forEach((r,i) => {
        assert.equal(r.rank,all.findIndex(x=>x.work_count===r.work_count)+1);
        if (r.rank!==i+1) result.ties++;
        if (r.first===r.second) { assert.ok(directed && includeSelf); result.self++; }
      });
      for (const entry of raw.categories.all.entries) {
        const target = entry.creator_id;
        for (const flags of directed ? [0,1,2,3] : [0]) {
          const {rows,assigned,partners} = forCreator(all,{...opts,target,lyricist:flags&1,composer:flags&2});
          const expected = all.filter(r=>[r.first,r.second].includes(target) &&
            (!(flags&1)||r.first===target) && (!(flags&2)||r.second===target));
          assert.deepEqual(rows.map(r=>[r.rank,r.work_count]),expected.map(r=>[r.rank,r.work_count]));
          assert.equal(partners,new Set(rows.flatMap(r=>[r.first,r.second]).filter(id=>id!==target)).size);
          if (rows.some((r,i)=>r.rank>(rows[i-1]?.rank??0)+1)) result.gaps++;
          if (!rows.length && assigned) result.empty++;
          result.checks++;
          if (!directed) {
            const old = periodEntries(analyzeCollaborators(scope,target).entries,dates,state);
            const evidence = entry.works.filter(w=>state.include_cover||!raw.cover_scope.work_ids.includes(w.work_id));
            assert.equal(assigned,periodEntries([{...entry,works:evidence}],dates,state)[0]?.work_count??0);
            assert.equal(partners,old.length);
            for (const r of rows) assert.equal(r.work_count,old.find(x=>[r.first,r.second].includes(x.creator_id)).work_count);
            result.legacy++;
            if (entry.creator_name==='板垣祐介' && !state.year_from && !state.include_cover)
              result.example={assigned,partners,rows:rows.map(r=>[raw.categories.all.entries.find(e=>e.creator_id===(r.first===target?r.second:r.first))?.creator_name,r.rank,r.work_count])};
          }
        }
      }
    }
  }
}
console.log(JSON.stringify(output,null,2));
