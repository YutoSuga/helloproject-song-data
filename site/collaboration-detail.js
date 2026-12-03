import { appendWorkMetadata } from './detail-work-metadata.js';
import { readCoverScope } from './cover-filter.js';
import { compareWorkDates } from './song-catalog-model.js';
import { compareCreatorNames, creatorName, creatorReadings } from './creator-name.js';
import { collaborationRecordings, groupRecordings, roleBreakdown, creditName, creditsInRole } from './collaboration-credits.js';
import { $, detailLink, element, restorePosition, setupDetail, setupDetailArtist, state, status, update } from './common.js';
import { collaborationIndex, pairKey, selfCollaboration } from './collaborators.js';
import { ALL_ROLE_LABELS } from './creator-roles.js';
import { loadData, loadError, readPairs, loadPublishedCreators } from './public-data.js';
import { detailRequestError, isCreatorId } from './site-state.js';

setupDetail($('detail-back'), 'pairs');
let artist, first, second;
let covered = new Set();
const message = $('data-status');
const help = $('breakdown-help');
const dialog = $('breakdown-dialog');

help.addEventListener('click', () => {
  help.focus({ preventScroll: true });
  dialog.showModal();
});
dialog.addEventListener('close', () => help.focus({ preventScroll: true }));

function isBackdrop(event) {
  if (event.target !== dialog) return false;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}

let startedOnBackdrop = false;
dialog.addEventListener('pointerdown', event => {
  startedOnBackdrop = isBackdrop(event);
});
dialog.addEventListener('click', event => {
  if (startedOnBackdrop && isBackdrop(event)) dialog.close();
  startedOnBackdrop = false;
});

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
  $('artist-select').focus();
  render();
});
let generation = 0;
async function render() {
  const request = ++generation;
  retry.hidden = true;
  ({ artist_id: artist, creator_id: first, partner_id: second } = state());
  $('collaboration-content').hidden = true;
  const params = new URLSearchParams(location.search);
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
      const works = self ? selfCollaboration(readPairs(ranking), catalog.works, first)
        : pairs.get(pairKey(first, second))?.works ?? [];

      const readings = creatorReadings(ranking);
      const authors = [...new Set([first, second])].map(id => creatorName(id, creators.get(id), readings)).sort(compareCreatorNames);
      const heading = $('collaboration-creators');
      heading.replaceChildren();
      for (const [index, author] of authors.entries()) {
        if (index) heading.append(' × ');
        heading.append(detailLink('creator', author.creator_id, author.creator_name, artist));
      }
      $('collaboration-total').textContent = self
        ? `本人が同じ音源で作詞・作曲を両方担当した作品：${works.length}曲`
        : `共同制作曲数（全担当区分）：${works.length}曲`;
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
      restorePosition();
    }
  } catch {
    if (request === generation) {
      status(message, loadError);
      retry.hidden = false;
    }
  }
}

setupDetailArtist(render);
await render();
