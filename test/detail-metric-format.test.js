import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metricRank, metricCount } from '../site/detail-metric-format.js';
test('detail notation distinguishes included ranks and additional Work counts', () => {
 for (const [a,b,n,d,rank,count] of [[2,3,9,2,'2位（3位）','9曲（+2曲）'],[1,1,5,0,'1位（1位）','5曲'],[null,5,0,3,'－（5位）','0曲（+3曲）'],[null,null,0,0,'－','0曲']]) {
  const metric = {excluded:{rank:a,work_count:n},included:{rank:b},additional_cover_count:d};
  assert.equal(metricRank(metric),rank); assert.equal(metricCount(metric),count);
 }
});
