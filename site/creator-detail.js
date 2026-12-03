import { mountSections } from './detail-sections.js';
import { renderYearly } from './detail-yearly.js';
import { appendWorkMetadata } from './detail-work-metadata.js';
import { readCoverScope } from './cover-filter.js';
import { analyzeCollaborators } from './collaborators.js';
import { collaboratorRow, topThree } from './ranking-view.js';
import { filterCreatorWorks, getCreatorDetail } from './creator-catalog-model.js';
import { ALL_ROLE_LABELS } from './creator-roles.js';
import { $, detailLink, restorePosition, setupDetail, setupDetailArtist, state, status, update } from './common.js';
import { loadData, loadError, loadPublishedCreators } from './public-data.js';
import { detailRequestError, isCreatorId, pageUrl } from './site-state.js';

const find = $;
setupDetail(find('creator-back'), 'creators');
let creatorId, artistId;

function renderDetail(detail, songs, rankings) {
  const covered = new Set(readCoverScope(rankings).work_ids);
  find("creator-heading").textContent = detail.name;
  document.title = `${detail.name} | ハロプロ作家研究所`;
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

  renderYearly(detail);
  mountSections();

  const filters = [...document.querySelectorAll(".creator-work-filters button")];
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
  find('artist-select').focus();
  render();
});
let generation = 0;
async function render() {
  const request = ++generation;
  retry.hidden = true;
  ({ creator_id: creatorId, artist_id: artistId } = state());
  find('creator-content').hidden = true;
  const requestError = detailRequestError(new URLSearchParams(location.search), 'creator_id', isCreatorId, '作家');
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
      restorePosition();
    } else status(message, '指定された作家が見つかりません。');
  } catch {
    if (request === generation) {
      status(message, loadError);
      retry.hidden = false;
    }
  }
}
setupDetailArtist(render);
await render();
