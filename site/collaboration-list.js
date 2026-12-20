import { creatorName, compareCreatorNames } from './creator-name.js';
import { collaborationLink } from './ranking-view.js';

export function renderCollaborations(results, entries, { creators, target, directed, artist, targetId, readings = new Map() }) {
  results.replaceChildren(...entries.map(row => {
      const first = row.first ?? row.lyricist_creator_id, second = row.second ?? row.composer_creator_id;
      const item = document.createElement('li');
      let text = directed ? `${creators.get(first)}（作詞） × ${creators.get(second)}（作曲）` : [first,second].map(id=>creatorName(id,creators.get(id),readings)).sort(compareCreatorNames).map(row=>row.creator_name).join(' × ');
      const anchor = collaborationLink(first,second,artist,''); anchor.className = 'collaboration-row';
      if(target) text = `${creators.get(row.partner_id)}${directed ? first === targetId ? '（対象作家：作詞／相手：作曲）' : '（対象作家：作曲／相手：作詞）' : ''}`;
      const rank = document.createElement('span'); rank.textContent = `${target ? row.creator_rank : row.rank}位`;
      const name = document.createElement('span'); name.textContent = text;
      const count = document.createElement('strong'); count.textContent = `${row.work_count}曲`;
      anchor.append(rank,name,count);
      if(target) { const global = document.createElement('small'); global.textContent = `全体順位：${row.global_rank == null ? '－' : row.global_rank+'位'}`; anchor.append(global); }
      item.append(anchor); return item;
    }));
}
