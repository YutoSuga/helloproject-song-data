import { renderCreatorGroups } from './creator-list.js';
import { mountPeriod } from './period-controls.js';
import { periodRankings } from './period-filter.js';
import { pairsWithoutCovers, rankingsWithoutCovers, readCoverScope, withoutCoverWorks } from './cover-filter.js';
import { creatorReadings } from './creator-name.js';
import { allCollaborations } from './collaborators.js';
import { pageUrl } from './site-state.js';
import { $, detailLink, element, path, restorePosition, setupArtist, state, status, tabs, update } from './common.js';
import { findCreators } from './creator-catalog-model.js';
import { selectWorks } from './song-catalog-model.js';
import { emptyData, invalidateData, loadData, loadError, loading, readPairs } from './public-data.js';
import { rankVisiblePairs } from './pair-analysis.js';
import { pairRow, rankRow, topThree } from './ranking-view.js';

const message = $('data-status');
const summary = $('summary');
const query = $('query');
const sort = $('sort-field');
const retry = $('search-retry');
const counts = $('aggregate-counts');
const cover = $('include-cover');
const isHome = path === '/';
const isSearch = path === '/search/';
const list = $('ranking') ?? $('results');
const selection = !isHome && (!isSearch || state().tab === 'creators') ? (await import('./creator-selection.js')).mountCreatorSelection({list,search:isSearch}) : null;
list?.addEventListener('click',event=>selection?.handleClick(event),true);
let request = 0;
const syncPeriod = mountPeriod(render);

function populate(list, rows, render) {
  list.replaceChildren(...(rows.length ? rows.map(render) : [element('li', emptyData)]));
}

function renderCounts(data) {
  const all = data.categories.all.entries;
  const { target_work_count, primary_song_count } = data.summary ?? {};
  if (![target_work_count, primary_song_count].every(value => Number.isSafeInteger(value) && value >= 0)) throw new Error('Invalid totals');
  counts.replaceChildren(...[['作品数', target_work_count], ['音源数', primary_song_count], ['作家数', all.length]].map(([label, value]) => {
    const cell = element('div');
    cell.append(element('dt', label), element('dd', value.toLocaleString('ja-JP')));
    return cell;
  }));
  counts.hidden = false;
}

function connectHomeDetails() {
  const current = state();
  for (const anchor of document.querySelectorAll('#dashboard a[data-detail]')) {
    anchor.dataset.standaloneHref ??= anchor.href;
    if (!matchMedia('(min-width:641px)').matches) { anchor.href = anchor.dataset.standaloneHref; continue; }
    const detail = new URL(anchor.dataset.standaloneHref);
    const route = detail.pathname === '/analysis/detail/' ? '/analysis/' : '/ranking/';
    const destination = new URL(route,location.origin); destination.searchParams.set('artist_id',current.artist_id);
    if(route === '/analysis/') destination.searchParams.set('mode',current.mode ?? 'all');
    destination.searchParams.set('detail',detail.pathname + detail.search); anchor.href = destination;
  }
}
if(isHome) matchMedia('(min-width:641px)').addEventListener('change',connectHomeDetails);

function renderHome(data, artist) {
  renderCounts(data);
  const all = data.categories.all.entries;
  populate($('top-creators'), topThree(all), row =>
    rankRow(row, detailLink('creator', row.creator_id, row.creator_name, artist), all[0].work_count));
  $('dashboard').hidden = false;
}

function renderRanking(data, { artist_id, category }) {
  renderCounts(data);
  const rows = data.categories[category].entries;
  const heading = document.querySelector('.results-pane > summary');
  if (heading) heading.textContent = ({all:'作家',lyrics:'作詞家',composition:'作曲家',lyrics_composition:'作詞作曲家',arrangement:'編曲家'})[category] + 'ランキング';
  summary.textContent = rows.length ? `絞り込み結果：${rows.length}作家 / 延べ${rows.reduce((total, row) => total + row.work_count, 0)}曲` : '';
  let method = $('ranking-method');
  if (!method) { method = element('p'); method.id = 'ranking-method'; summary.after(method); }
  method.textContent = ({all:'作家ごとの曲数の合計',lyrics:'作詞家ごとの曲数の合計',composition:'作曲家ごとの曲数の合計',lyrics_composition:'作詞・作曲の両方を担当した作家ごとの曲数の合計',arrangement:'編曲家ごとの曲数の合計'})[category];
  list.replaceChildren(...rows.map(row => rankRow(row, detailLink('creator', row.creator_id, row.creator_name, artist_id), rows[0]?.work_count)));
  selection?.connect(rows,artist_id,()=>selection.sync());selection?.decorateRanking();
  return rows.length ? '' : emptyData;
}

function renderSearch(data, { artist_id, tab, q, sort }) {
  const songs = tab === 'songs';
  const source = songs ? data.works : data.categories.all.entries;
  const rows = songs ? selectWorks(source, q, sort) : findCreators(source, q ?? '');
  summary.textContent = `${rows.length}${songs ? '作品' : '作家'}`;
  list.classList.toggle('creator-groups', !songs);
  if (!songs) {
    const redraw=()=>renderCreatorGroups(list,findCreators(source,state().q??''),artist_id,{selected:selection?.selected(),onSelect:id=>selection.choose(id)});
    selection?.connect(source,artist_id,redraw);redraw();summary.textContent = `${findCreators(source,state().q??'').length}作家`;return !rows.length ? '検索結果は0件です。' : '';
  }
  list.replaceChildren(...rows.map(row => {
    const item = element('li');
    if (songs) {
      item.append(detailLink('work', row.work_id, row.title, artist_id),
        element('small', `音源初出日：${row.first_release_date ?? '確認中'}`));
    } else item.append(detailLink('creator', row.creator_id, row.creator_name, artist_id));
    return item;
  }));
  return !source.length ? emptyData : !rows.length ? '検索結果は0件です。' : '';
}

const tablist = document.querySelector('[role=tablist]');
const syncTabs = tablist && tabs(tablist, state().tab ?? state().category, value => {
  const current = state();
  if (isSearch) {
    if (value === current.tab) return;
    // The URL owns the active tab. Inactive values belong only to this history entry.
    const cachedTabs = { ...history.state?.searchTabs, [current.tab]: { q: current.q, sort: current.sort } };
    update({ tab: value, q: cachedTabs[value]?.q, sort: cachedTabs[value]?.sort });
    history.replaceState({ ...history.state, searchTabs: cachedTabs }, '');
  } else update({ category: value });
  render();
});

async function render(restore = false, live = false) {
  const token = ++request;
  const current = state();
  const songs = isSearch && current.tab === 'songs';
  if (cover) cover.checked = current.include_cover === '1';
  const direction = current.mode === 'lyrics_composition';
  if (isHome) {
    for (const button of $('pair-mode').querySelectorAll('button')) button.setAttribute('aria-pressed', button.dataset.mode === (current.mode ?? 'all'));
    $('analyze-pairs').href = pageUrl('/analysis/', { artist_id: current.artist_id, tab: 'pairs', mode: current.mode });
  }
  syncTabs?.(current.tab ?? current.category);
  if (retry) retry.hidden = true;
  if (isSearch) {
    document.querySelector('h1').textContent = songs ? '楽曲検索' : '作家一覧・比較';
    const panel = $('tab-panel'); panel.setAttribute('aria-label', songs ? '楽曲検索結果' : '作家検索結果'); panel.removeAttribute('aria-labelledby');
    if (!live) query.value = current.q ?? '';
    $('query-label').textContent = songs ? '曲名・作家名' : '作家名・読み仮名';
    $('sort-field').hidden = !songs;
    sort.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sort === (current.sort ?? 'new'))));
    if (!live) query.disabled = sort.disabled = true;
  }
  if (!live) {
    if (counts) counts.hidden = true;
    if (isHome) $('dashboard').hidden = true;
    else {
      list.replaceChildren();
      summary.textContent = '';
    }
    status(message, loading);
  }
  try {
    const data = await loadData(songs ? 'songs' : 'rankings', current.artist_id);
    if (token !== request) return;
    let text;
    if (isHome) {
      renderHome(rankingsWithoutCovers(data), current.artist_id);
      status(message, '');
      $('top-pairs').replaceChildren(element('li', loading));
      try {
        const scope = readCoverScope(data);
        const pairs = direction ? rankVisiblePairs(pairsWithoutCovers(readPairs(data), scope), { include_self: '1' })
          : allCollaborations(withoutCoverWorks((await loadData('songs', current.artist_id)).works, scope));
        if (token !== request) return;
        const readings = creatorReadings(data);
        populate($('top-pairs'), topThree(pairs), row => pairRow(row, current.artist_id, pairs[0].work_count, readings));
      } catch {
        if (token !== request) return;
        $('top-pairs').replaceChildren(element('li', loadError));
      }
    }
    else if (isSearch) {
      query.disabled = sort.disabled = false;
      text = renderSearch(data, current);
    } else {
      const catalog = await loadData('songs', current.artist_id);
      if (token !== request) return;
      syncPeriod(catalog.works, readCoverScope(data));
      const selected = state();
      const filtered = selected.include_cover ? data : rankingsWithoutCovers(data);
      const works = selected.include_cover ? catalog.works : withoutCoverWorks(catalog.works, readCoverScope(data));
      text = renderRanking(periodRankings(filtered, works, selected), selected);
    }
    if (isHome) connectHomeDetails();
    status(message, text);
  } catch {
    if (token !== request) return;
    status(message, loadError);
    if (retry) retry.hidden = false;
  }
  if (restore) restorePosition();
}

setupArtist(render);
cover?.addEventListener('change', () => {
  update({ include_cover: cover.checked ? '1' : null }, { keepPosition: true });
  render(true);
});
$('pair-mode')?.addEventListener('click', event => {
  const mode = event.target.closest('[data-mode]')?.dataset.mode;
  if (!mode || mode === (state().mode ?? 'all')) return;
  update({ mode }, { keepPosition: true });
  render(true);
});
retry?.addEventListener('click', async () => {
  const previous = location.href;
  if (cover) { invalidateData('rankings', state().artist_id); invalidateData('songs', state().artist_id); }
  await render();
  if (location.href === previous && document.activeElement === document.body) {
    (retry.hidden ? query ?? cover : retry).focus();
  }
});
query?.addEventListener('input', () => {
  history.replaceState({...history.state,creatorListY:0},'');
  update({ q: query.value }, { replace: true });
  render(false, true);
});
sort?.addEventListener('click', event => {
  const value = event.target.closest('[data-sort]')?.dataset.sort;
  if (!value) return;
  update({ sort: value }, { keepPosition: true });
  render(false, true);
});
render(true);
