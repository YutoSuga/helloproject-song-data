import {
  pairsWithoutCovers,
  rankingsWithoutCovers,
  withoutCoverWorks,
} from '../../../../../site/cover-filter.js';
import { allCollaborations } from '../../../../../site/collaborators.js';
import { creatorReadings } from '../../../../../site/creator-name.js';
import { rankVisiblePairs } from '../../../../../site/pair-analysis.js';
import {
  pairRow,
  rankRow,
  topThree,
} from '../../../../../site/ranking-view.js';

export function renderHome(host, ranking, works, artist, directed) {
  const { categories, summary } = rankingsWithoutCovers(ranking);
  const entries = categories.all.entries;
  const counts = [
    ['作品数', summary.target_work_count],
    ['音源数', summary.primary_song_count],
    ['作家数', entries.length],
  ];
  const pairs = directed
    ? rankVisiblePairs(
        pairsWithoutCovers(
          ranking.lyrics_composition_pairs.entries,
          ranking.cover_scope,
        ),
      )
    : allCollaborations(withoutCoverWorks(works, ranking.cover_scope));

  host.querySelector('#home-counts').innerHTML = counts
    .map(
      ([label, count]) =>
        `<div><dt>${label}</dt><dd>${count.toLocaleString('ja-JP')}</dd></div>`,
    )
    .join('');
  host.querySelector('#home-artist').value = artist;
  host.querySelector('#home-status').hidden = true;
  host.querySelector('#dashboard').hidden = false;
  host.querySelectorAll('#home-pair-mode button').forEach((button) => {
    button.setAttribute(
      'aria-pressed',
      String((button.dataset.mode === 'lyrics_composition') === directed),
    );
  });

  const href = (view, extra = {}) =>
    '?' + new URLSearchParams({ view, artist_id: artist, ...extra });
  const analysisHref = href('analysis', {
    mode: directed ? 'lyrics_composition' : 'all',
  });
  const creatorLink = (link, id) => {
    link.href = href('ranking');
    link.dataset.action = 'home-creator:' + id;
    return link;
  };
  host.querySelector('[data-action="home-nav:ranking"]').href = href('ranking');
  host.querySelector('[data-action="home-nav:analysis"]').href = analysisHref;
  host.querySelector('[data-action="home-nav:search"]').href = href('search');
  host.querySelector('[data-action="home-nav:creators"]').href = href(
    'search',
    { tab: 'creators' },
  );

  const populate = (list, rows) => {
    if (rows.length) list.replaceChildren(...rows);
    else {
      const item = document.createElement('li');
      item.textContent = '表示できるデータがありません。';
      list.replaceChildren(item);
    }
  };
  populate(
    host.querySelector('#top-creators'),
    topThree(entries).map((row) => {
      const link = document.createElement('a');
      link.textContent = row.creator_name;
      return rankRow(
        row,
        creatorLink(link, row.creator_id),
        entries[0].work_count,
      );
    }),
  );
  const readings = creatorReadings(ranking);
  populate(
    host.querySelector('#top-pairs'),
    topThree(pairs).map((row) => {
      const item = pairRow(row, artist, pairs[0].work_count, readings);
      for (const link of item.querySelectorAll('strong a')) {
        creatorLink(link, new URL(link.href).searchParams.get('creator_id'));
      }
      const count = item.querySelector('a.lab-count');
      const first = row.first ?? row.lyricist_creator_id;
      const second = row.second ?? row.composer_creator_id;
      count.href = analysisHref;
      count.dataset.action = `home-pair:${first},${second}`;
      return item;
    }),
  );
}
