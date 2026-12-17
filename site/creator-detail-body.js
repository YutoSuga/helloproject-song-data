import { createDetailRoot } from './detail-root.js';
import { mountSections } from './detail-sections.js';
import { renderYearly } from './detail-yearly.js';
import { appendWorkMetadata } from './detail-work-metadata.js';
import { readCoverScope } from './cover-filter.js';
import { analyzeCollaborators } from './collaborators.js';
import { collaboratorRow, topThree } from './ranking-view.js';
import { filterCreatorWorks, getCreatorDetail } from './creator-catalog-model.js';
import { ALL_ROLE_LABELS } from './creator-roles.js';
import { detailLink, status } from './common.js';
import { loadData, loadError, loadPublishedCreators } from './public-data.js';
import { detailRequestError, isCreatorId, pageUrl } from './site-state.js';

// URL, document title and history are owned by the host.
export function mountCreatorDetail(container, options = {}) {
 const { root, find: $, dispose, onDispose, signal } = createDetailRoot(container, `

  <h1 id="creator-heading">作家詳細</h1>
  <label class="field">アーティスト<select id="artist-select"><option disabled>モーニング娘。’26（Coming Soon）</option><option disabled>アンジュルム（Coming Soon）</option><option value="G00001" selected>Juice=Juice</option><option disabled>つばきファクトリー（Coming Soon）</option><option disabled>BEYOOOOONDS（Coming Soon）</option><option value="G00005">OCHA NORMA</option><option value="G00004">ロージークロニクル</option><option disabled>ハロプロ研修生（Coming Soon）</option></select></label>
  <p id="creator-status" role="status">読み込み中…</p>
  <button id="detail-retry" type="button" hidden>再試行</button>
  <div id="creator-content" hidden>
    <p id="creator-overview"></p>
    <div class="creator-overview-grid">
      <section aria-labelledby="creator-ranks-heading">
      <h2 id="creator-ranks-heading">順位と提供曲数</h2>
      <table class="creator-ranks" aria-labelledby="creator-ranks-heading">
        <thead><tr><th scope="col">カテゴリ</th><th scope="col">順位</th><th scope="col">曲数</th></tr></thead>
        <tbody id="creator-ranks"></tbody>
      </table>
    </section>
      <section aria-labelledby="collaborators-heading">
        <h2 id="collaborators-heading">共同制作作家 TOP3</h2>
        <ol id="creator-collaborators" class="lab-list"></ol>
        <p id="collaborators-empty" hidden>共同制作実績はありません。</p>
        <p><a id="creator-analyze" href="/analysis/?tab=creator">この作家を分析する ›</a></p>
      </section>
    </div>
    <section aria-labelledby="creator-works-heading">
      <h2 id="creator-works-heading">提供楽曲一覧</h2>
      <div class="category-tabs creator-work-filters" role="group" aria-label="担当役割で絞り込み">
        <button class="tab" type="button" data-role="all" aria-pressed="true">すべて</button>
        <button class="tab" type="button" data-role="lyrics" aria-pressed="false">作詞</button>
        <button class="tab" type="button" data-role="composition" aria-pressed="false">作曲</button>
        <button class="tab" type="button" data-role="arrangement" aria-pressed="false">編曲</button>
        <button class="tab" type="button" data-role="other" aria-pressed="false">その他</button>
      </div>
      <p id="creator-work-status" class="summary" role="status"></p>
      <ol id="creator-work-list" class="creator-work-list"></ol>
    </section>
  </div>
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
let creatorId, artistId;

function renderDetail(detail, songs, rankings) {
  const covered = new Set(readCoverScope(rankings).work_ids);
  find("creator-heading").textContent = detail.name;
  onTitle(detail.name);
  find("creator-overview").textContent = `提供楽曲 ${detail.total}曲`;

  find('creator-analyze').href = pageUrl('/analysis/', { artist_id: artistId, tab: 'creator', creator_id: creatorId });
  const rankTable = find("creator-ranks");
  rankTable.replaceChildren();
  for (const { label, rank, workCount } of detail.rows) {
    const row = rankTable.insertRow();
    const category = document.createElement("th");
    category.scope = "row";
    category.textContent = label;
    row.append(category);
    row.insertCell().textContent = rank === null ? "―" : `${rank}位`;
    row.insertCell().textContent = `${workCount}曲`;
  }

  cleanSections();
  renderYearly(detail, root);
  cleanSections = mountSections(root);

  const filters = [...root.querySelectorAll(".creator-work-filters button")];
  const workList = find("creator-work-list");
  const { entries } = analyzeCollaborators(songs.works, creatorId);
  function showWorks(role) {
    find('creator-collaborators').replaceChildren(...topThree(entries).map(row =>
      collaboratorRow(row, creatorId, artistId, entries[0].work_count)));
    find('collaborators-empty').hidden = entries.length > 0;

    for (const button of filters) {
      button.setAttribute("aria-pressed", String(button.dataset.role === role));
    }
    const works = filterCreatorWorks(detail.works, role);
    find("creator-work-status").textContent = works.length
      ? `${works.length}曲` : detail.total === 0 ? "このアーティストへの提供楽曲はありません。" : "該当する提供楽曲はありません。";
    workList.replaceChildren(...works.map(work => {
      const item = document.createElement("li");
      const title = detailLink("work", work.work_id, work.title, artistId);
      const badges = document.createElement("span");
      badges.className = "role-badges";
      const orderedRoles = [
        ...Object.keys(ALL_ROLE_LABELS).filter(value => work.roles.includes(value)),
        ...work.roles.filter(value => !Object.hasOwn(ALL_ROLE_LABELS, value))
      ];
      for (const value of new Set(orderedRoles)) {
        const badge = document.createElement("span");
        badge.className = "role-badge";
        badge.dataset.role = value;
        badge.textContent = Object.hasOwn(ALL_ROLE_LABELS, value) ? ALL_ROLE_LABELS[value] : value;
        badges.append(badge);
      }
      item.append(title);
      appendWorkMetadata(item, work.first_release_date, covered.has(work.work_id));
      const meta = document.createElement('div'); meta.className = 'work-meta';
      const date = item.querySelector('time'); if (date) meta.append(date);
      meta.append(badges); item.append(meta);
      return item;
    }));
  }
  filters.forEach(button => { button.onclick = () => {
    update({ role: button.dataset.role }, { keepPosition: true });
    showWorks(state().role);
  }; });
  showWorks(state().role);
  find("creator-status").hidden = true;
  find("creator-content").hidden = false;
}

const message = find('creator-status');
const retry = find('detail-retry');
retry.addEventListener('click', () => {
  find('artist-select')?.focus();
  render();
}, { signal });
let generation = 0;
async function render() {
  const request = ++generation;
  retry.hidden = true;
  ({ creator_id: creatorId, artist_id: artistId } = state());
  find('creator-content').hidden = true;
  const requestError = detailRequestError(requestParams, 'creator_id', isCreatorId, '作家');
  if (requestError) return status(message, requestError);
  status(message, 'データを読み込んでいます。');
  try {
    const [rankings, songs, creators] = await Promise.all([loadData('rankings', artistId), loadData('songs', artistId), loadPublishedCreators()]);
    if (request !== generation) return;
    const detail = getCreatorDetail(rankings, songs, creatorId, creators);
    if (detail) {
      const workIds = new Set(songs.works.map(work => work.work_id));
      if (detail.works.some(work => !workIds.has(work.work_id))) throw new Error('Missing catalog evidence');
      renderDetail(detail, songs, rankings);
      onRendered();
    } else status(message, '指定された作家が見つかりません。');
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
   values = { role: 'all', ...next };
   requestParams = params;
   if ($('artist-select')) $('artist-select').value = values.artist_id;
   return render();
  },
  destroy() { dispose(); }
 };
}
