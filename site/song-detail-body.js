import { createDetailRoot } from './detail-root.js';
import { creditName, creditsInRole } from './collaboration-credits.js';
import { detailRequestError, isWorkId } from './site-state.js';
import { detailLink, element, status } from './common.js';
import { ALL_ROLE_LABELS } from './creator-roles.js';
import { loadData, loadError } from './public-data.js';
import { selectSongs } from './song-catalog-model.js';

// URL, document title and history are owned by the host.
export function mountSongDetail(container, options = {}) {
 const { root, find: $, dispose, onDispose, signal } = createDetailRoot(container, `

<h1 id="work-title">楽曲詳細</h1>
<p id="data-status" role="status">データを読み込んでいます。</p>
<div id="work-content" hidden></div>
`, options);
 let cleanSections = () => {};
 let values = {};
 let requestParams;
 let destroyed = false;
 const state = () => values;
 const { onTitle = () => {}, onRendered = () => {} } = options;

let generation = 0;
const versions = { original: 'オリジナル', new_vocal: '新歌唱', re_recording: '再録', cover: 'カバー', other: 'その他' };
let current;
const message = $('data-status');

function creditsFor(song) {
  const list = element('dl', null, 'credit-list');
  for (const [role, label] of Object.entries(ALL_ROLE_LABELS)) {
    const credits = creditsInRole(song.credits, role);
    if (!credits.length && !['lyrics', 'composition', 'arrangement'].includes(role)) continue;
    const item = element('dd', credits.length ? null : '未確認');
    for (const credit of credits) {
      const text = creditName(credit);
      const anchor = detailLink('creator', credit.creator_id, text, current.artist_id);
      anchor.dataset.restore += `-${song.song_id}-${role}`;
      item.append(anchor);
    }
    list.append(element('dt', label), item);
  }
  return list;
}

function renderWork(work, artist) {
  const content = $('work-content');
  const creators = new Set(work.songs.flatMap(song => song.credits.map(credit => credit.creator_id)));
  $('work-title').textContent = work.title;
  onTitle(work.title);
  const date = work.first_release_date ?? '確認中';
  const partial = work.date_incomplete && work.first_release_date ? '（一部音源の日付は未確認）' : '';
  content.append(element('p', artist), element('p', `音源初出日：${date}${partial} · ${work.songs.length}音源 · ${creators.size}作家`));
  const multiple = work.songs.length > 1;
  if (multiple) content.append(element('h2', '音源・バージョン'));
  for (const song of selectSongs(work.songs)) {
    const section = element('section', null, multiple ? 'recording' : undefined);
    section.id = options.preserveIds ? `song-${song.song_id}` : `${$('work-content').id}-song-${song.song_id}`;
    if (multiple || song.title !== work.title) section.append(element(multiple ? 'h3' : 'h2', song.title));
    const version = [song.version_name, versions[song.version_type]].filter(Boolean).join(' · ');
    section.append(element('p', `${version} · 発売日：${song.release_date ?? '確認中'}`));
    if (!multiple) section.append(element('h2', '担当作家'));
    section.append(creditsFor(song));
    content.append(section);
  }
  content.hidden = false;
  status(message, '');
  onRendered();
}

async function render() {
 const request = ++generation;
 current = state();
 $("work-content").replaceChildren();
 $("work-content").hidden = true;
 status(message, 'データを読み込んでいます。');
const requestError = detailRequestError(requestParams, 'work_id', isWorkId, '楽曲');
if (requestError) {
  status(message, requestError);
} else {
  try {
    const data = await loadData('songs', current.artist_id);
    const work = data.works.find(row => row.work_id === current.work_id);
    if (request !== generation) return;
    if (work) renderWork(work, data.artist.name);
    else status(message, '指定された楽曲が見つかりません。');
  } catch {
    if (request === generation) status(message, loadError);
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
