import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('static creator search mock exposes the creator state and navigation to both search examples', async()=>{
 const root='docs/design/screens/mockups/';
 const html=await readFile(root+'creator-search.html','utf8');
 assert.match(html,/id="tab-creators"[^>]*aria-selected="true"/);
 assert.match(html,/id="query-label">作家名・読み仮名/);
 assert.match(html,/id="query" type="search"/);
 assert.match(html,/id="artist-select"/);
 assert.match(html,/id="summary"[^>]*>\d+作家/);
 assert.match(html,/id="results"[\s\S]*href="creator-detail.html/);
 for(const name of ['songs','creator-search']){
  const page=await readFile(root+name+'.html','utf8');
  for(const target of ['songs.html','creator-search.html']) assert(page.includes(`location.href='${target}'`));
 }
 assert((await readFile(root+'README.md','utf8')).includes('[作家検索](creator-search.html)'));
});
