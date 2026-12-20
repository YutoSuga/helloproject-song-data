import { collaborationDetailMetrics } from './creator-comparison-model.js';
import { metricRank, metricCount, detailMetricNote } from './detail-metric-format.js';
import { createDetailRoot } from './detail-root.js';
import { appendWorkMetadata } from './detail-work-metadata.js';
import { readCoverScope } from './cover-filter.js';
import { compareWorkDates } from './song-catalog-model.js';
import { compareCreatorNames, creatorName, creatorReadings } from './creator-name.js';
import { collaborationRecordings, groupRecordings, roleBreakdown, creditName, creditsInRole } from './collaboration-credits.js';
import { detailLink, element, status } from './common.js';
import { collaborationIndex, pairKey } from './collaborators.js';
import { ALL_ROLE_LABELS } from './creator-roles.js';
import { loadData, loadError, loadPublishedCreators } from './public-data.js';
import { detailRequestError, isCreatorId, pageUrl } from './site-state.js';

// URL, document title and history are owned by the host.
export function mountCollaborationDetail(container, options = {}) {
 const { root, find: $, dispose, onDispose, signal } = createDetailRoot(container, `

<div class="pair-heading"><div><h1 id="collaboration-creators"></h1><p class="pair-kind">共同制作楽曲</p></div><a id="compare-link" class="pair-switch" hidden>作家比較</a></div>
<label class="field">アーティスト<select id="artist-select"><option disabled>モーニング娘。’26（Coming Soon）</option><option disabled>アンジュルム（Coming Soon）</option><option value="G00001" selected>Juice=Juice</option><option disabled>つばきファクトリー（Coming Soon）</option><option disabled>BEYOOOOONDS（Coming Soon）</option><option value="G00005">OCHA NORMA</option><option value="G00004">ロージークロニクル</option><option disabled>ハロプロ研修生（Coming Soon）</option></select></label>
<p id="data-status" role="status">データを読み込んでいます。</p>
<button id="detail-retry" type="button" hidden>再試行</button>
<div id="collaboration-content" hidden>
  <p id="collaboration-total"></p>
  <div id="collaboration-metrics"></div>
  <section aria-labelledby="breakdown-heading">
    <div class="breakdown-header">
      <h2 id="breakdown-heading">共同制作の内訳</h2>
      <button id="breakdown-help" type="button" aria-label="共同制作の内訳について" aria-haspopup="dialog" aria-controls="breakdown-dialog"><span aria-hidden="true">ⓘ</span></button>
    </div>
    <ul id="collaboration-breakdown" class="lab-list"></ul>
  </section>
  <section aria-labelledby="works-heading">
    <h2 id="works-heading">共同制作楽曲一覧</h2>
    <p id="collaboration-empty" hidden>このアーティストへの共同提供楽曲はありません。</p>
    <ul id="collaboration-works" class="lab-list"></ul>
  </section>
</div>
<dialog id="breakdown-dialog" aria-labelledby="breakdown-dialog-title" aria-describedby="breakdown-description">
  <form method="dialog">
    <button class="dialog-close" type="submit" aria-label="閉じる">×</button>
    <h2 id="breakdown-dialog-title" tabindex="-1" autofocus>共同制作の内訳について</h2>
    <p id="breakdown-description">同じ楽曲でも音源によって担当構成が異なる場合があるため、内訳の合計は共同制作曲数と一致しないことがあります。</p>
    <button type="submit">閉じる</button>
  </form>
</dialog>
`, options);
 const find = $;
 let cleanSections = () => {};
 let values = {};
 let requestParams;
 let destroyed = false;
 const state = () => values;
 const { onTitle = () => {}, onRendered = () => {}, onChange = () => {} } = options;
 const update = (patch, settings) => { Object.assign(values, patch); onChange(patch, settings); };

if (!options.preserveIds) $('artist-select').addEventListener('change', () => {
  update({ artist_id: $('artist-select').value });
  render();
 }, { signal });
let artist, first, second;
let covered = new Set();
const message = $('data-status');
const help = $('breakdown-help');
const dialog = $('breakdown-dialog');

help.addEventListener('click', () => {
  help.focus({ preventScroll: true });
  dialog.showModal();
}, { signal });
dialog.addEventListener('close', () => help.focus({ preventScroll: true }), { signal });

function isBackdrop(event) {
  if (event.target !== dialog) return false;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}

let startedOnBackdrop = false;
dialog.addEventListener('pointerdown', event => {
  startedOnBackdrop = isBackdrop(event);
}, { signal });
dialog.addEventListener('click', event => {
  if (startedOnBackdrop && isBackdrop(event)) dialog.close();
  startedOnBackdrop = false;
}, { signal });

function workRow(work) {
  const row = element('li');
  row.append(detailLink('work', work.work_id, work.title, artist));
  appendWorkMetadata(row, work.first_release_date, covered.has(work.work_id));
  if (work.totalSongs > 1) {
    const count = work.songs.length === work.totalSongs ? `${work.totalSongs}音源`
      : `該当${work.songs.length}音源／全${work.totalSongs}音源`;
    row.append(element('span', count, 'collaboration-song-count'));
  }
  const meta = element('div', null, 'work-meta');
  const date = row.querySelector('time'); if (date) meta.append(date);
  const creditsArea = element('div', null, 'collaboration-role-lines');
  meta.append(creditsArea); row.append(meta);
  for (const group of groupRecordings(work.songs)) {
    const section = element('div', null, 'collaboration-song-group');
    if (work.totalSongs > 1) {
      const names = element('ul', null, 'collaboration-song-names');
      for (const song of group.songs) {
        const name = song.version_name && !song.title.includes(song.version_name)
          ? `${song.title}（${song.version_name}）` : song.title;
        names.append(element('li', name));
      }
      section.append(names);
    }
    const line = element('p', null, 'collaboration-credits');
    for (const [role, label] of Object.entries(ALL_ROLE_LABELS)) {
      const credits = creditsInRole(group.credits, role);
      if (!credits.length) continue;
      const badge = element('span', `${label}：${credits.map(creditName).join('、')}`, 'role-badge');
      badge.dataset.role = role; line.append(badge);
    }
    section.append(line); creditsArea.append(section);
  }
  return row;
}

const retry = $('detail-retry');
retry.addEventListener('click', () => {
  $('artist-select')?.focus();
  render();
}, { signal });
let generation = 0;
async function render() {
  const request = ++generation;
  retry.hidden = true;
  ({ artist_id: artist, creator_id: first, partner_id: second } = state());
  $('collaboration-content').hidden = true;
  $('compare-link').hidden = true;
  const params = requestParams;
  const error = detailRequestError(params, 'creator_id', isCreatorId, '共同制作楽曲')
    || detailRequestError(params, 'partner_id', isCreatorId, '共同制作楽曲');
  if (error) return status(message, error);
  status(message, 'データを読み込んでいます。');
  try {
    const self = first === second;
    const rankings = loadData('rankings', artist);
    const [catalog, ranking, creators] = await Promise.all([
      loadData('songs', artist), rankings, loadPublishedCreators()
    ]);
    if (request !== generation) return;
    const { pairs } = collaborationIndex(catalog.works);
    if (!creators.has(first) || !creators.has(second)) status(message, '指定された作家が見つかりません。');
    else {
      update({}, { replace: true });
      const works = pairs.get(pairKey(first, second))?.works ?? [];

      const readings = creatorReadings(ranking);
      const authors = [...new Set([first, second])].map(id => creatorName(id, creators.get(id), readings)).sort(compareCreatorNames);
      const heading = $('collaboration-creators');
      heading.replaceChildren();
      for (const [index, author] of authors.entries()) {
        if (index) heading.append(' × ');
        heading.append(detailLink('creator', author.creator_id, author.creator_name, artist));
      }
      onTitle(authors.map(author => author.creator_name).join(' × '));
      $('compare-link').hidden = self;
      $('compare-link').href = pageUrl('/compare/', {artist_id: artist, creator_id: authors[0].creator_id, partner_id: authors[1]?.creator_id, include_cover: '1'});
      $('collaboration-total').textContent = self
        ? `本人が同じ音源で異なる担当区分を担当した作品：${works.length}曲`
        : `共同制作曲数（全担当区分）：${works.length}曲`;
      const metrics = collaborationDetailMetrics(ranking, catalog, first, second);
      const metricArea = $('collaboration-metrics');
      metricArea.replaceChildren(element('p', detailMetricNote, 'detail-metric-note'));
      const addMetric = (label, rows) => {
        const section = element('section'); section.append(element('h2', label));
        const table = element('table', null, 'collaboration-metrics');
        const header = table.createTHead().insertRow();
        for (const title of ['対象', '順位', '曲数']) header.append(element('th', title));
        const body = table.createTBody();
        for (const [target, metric] of rows) {
          const row = body.insertRow(); row.append(element('th', target));
          row.insertCell().textContent = metricRank(metric);
          row.insertCell().textContent = metricCount(metric);
        }
        section.append(table); metricArea.append(section);
      };
      addMetric('共同制作ランキング', [['全担当区分', metrics.all]]);
      addMetric('作詞×作曲ペアランキング', metrics.directed.map(row =>
        [`作詞：${creators.get(row.lyricist_id)} × 作曲：${creators.get(row.composer_id)}`, row]));
      for (const row of metrics.creators) addMetric(`${creators.get(row.creator_id)}の共同制作相手`,
        [[creators.get(row.creator_id === first ? second : first), row]]);
      covered = new Set(readCoverScope(ranking).work_ids);
      const recordings = collaborationRecordings(catalog.works, works).map(work => ({ ...work, first_release_date: work.songs.map(song => song.release_date).sort()[0] })).sort(compareWorkDates);
      const patterns = roleBreakdown(recordings, [first, second]);
      $('collaboration-breakdown').replaceChildren(...patterns.map(({ credits, count }) => {
        const row = element('li');
        const label = element('span');
        for (const [index, credit] of credits.entries()) {
          if (index) label.append(' × ');
          label.append(element('span', `${ALL_ROLE_LABELS[credit.role]}：${creators.get(credit.creator_id)}`, 'collaboration-credit-part'));
        }
        row.append(label, element('span', `${count}曲`, 'lab-count'));
        return row;
      }));
      if (!works.length) $('collaboration-breakdown').append(element('li', '共同制作実績はありません。'));
      $('collaboration-works').replaceChildren(...recordings.map(workRow));
      $('collaboration-empty').hidden = works.length > 0;
      $('collaboration-content').hidden = false;
      status(message, '');
      onRendered();
    }
  } catch {
    if (request === generation) {
      status(message, loadError);
      retry.hidden = false;
    }
  }
}


 onDispose(() => { destroyed = true; ++generation; cleanSections(); });
 return {
  render(next, params = new URLSearchParams(next)) {
   if (destroyed) return Promise.resolve();
   values = { ...next };
   requestParams = params;
   if ($('artist-select')) $('artist-select').value = values.artist_id;
   return render();
  },
  destroy() { dispose(); }
 };
}
