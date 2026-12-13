import { renderHome } from './home.js';
import { mountPeriod } from './period-controls.js';
import {
  periodRankings,
  periodIndex,
  periodEntries,
} from '../../../../../site/period-filter.js';
import {
  rankingsWithoutCovers,
  withoutCoverWorks,
} from '../../../../../site/cover-filter.js';
import {
  analyzeCollaborators,
  allCollaborations,
  collaborationIndex,
  pairKey,
  selfCollaboration,
} from '../../../../../site/collaborators.js';
import { mountCreatorPicker } from '../../../../../site/creator-picker.js';
import { overallPairs, forCreator } from './collaboration-model.js';
import {
  selectWorks,
  selectSongs,
  compareWorkDates,
} from '../../../../../site/song-catalog-model.js';
import {
  searchCreators,
  creatorName,
  creatorReadings,
} from '../../../../../site/creator-name.js';
import {
  filterCreatorWorks,
  getCreatorDetail,
} from '../../../../../site/creator-catalog-model.js';
import { ALL_ROLE_LABELS } from '../../../../../site/creator-roles.js';
import {
  collaborationRecordings,
  roleBreakdown,
  groupRecordings,
  creditName,
  creditsInRole,
} from '../../../../../site/collaboration-credits.js';
import { renderYearly } from '../../../../../site/detail-yearly.js';
import { topThree } from '../../../../../site/ranking-view.js';

const $ = (selector) => document.querySelector(selector);
const cats = [
  'all',
  'lyrics',
  'composition',
  'lyrics_composition',
  'arrangement',
];
const labels = ['すべて', '作詞', '作曲', '作詞 & 作曲', '編曲'];
const desktop = matchMedia('(min-width: 641px)');
const mobileGraph = matchMedia('(max-width: 640px)');
const initialParams = new URLSearchParams(location.search);
const initialPage = initialParams.get('view');
let page = ['ranking', 'search', 'analysis', 'more'].includes(initialPage)
  ? initialPage
  : 'home';
const features = {
  search: ['楽曲検索', '作家一覧・比較'],
  analysis: ['共同制作分析', '作家一覧・比較'],
};
const featureKeys = {
  search: ['songs', 'creators'],
  analysis: ['pairs', 'compare'],
};
let tab = Math.max(
    0,
    featureKeys[page]?.indexOf(initialParams.get('tab')) ?? 0,
  ),
  role = 0,
  artist = 'G00001',
  raw,
  works,
  dates,
  creators,
  workIndex,
  covered;
let current = null,
  stack = [],
  selected = [];
let listScroll = 0,
  documentScroll = 0,
  request = 0;
let query = ['', ''],
  sort = 'new';
let target,
  directed = initialParams.get('mode') !== 'all',
  includeSelf = false,
  lyricist = false,
  composer = false,
  pairRows = [];
if (page === 'search' && tab === 1) { page = 'analysis'; tab = 1; }
let homeDirected = false;
const listConditions = { ranking: {}, analysis: {} };
const defaultComparison = () => ({ include_cover: true });
const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;');
const name = (id) => creators.get(id)?.creator_name ?? '作家';
const btn = (label, action, pressed, cls = '') =>
  `<button type="button" data-action="${action}" class="${cls}" ${pressed == null ? '' : `aria-pressed="${pressed}"`}>${esc(label)}</button>`;
const link = (label, action) =>
  `<a href="#${action}" data-action="${action}">${esc(label)}</a>`;
const creditLink = (id, label = name(id)) => link(label, 'creator:' + id);
const workLink = (work) => link(work.title, 'song:' + work.work_id);
const sourceHasChecks = () =>
  desktop.matches && page === 'ranking';
const inComparisonPicker = () => page === 'analysis' && tab === 1;
const listState = () => listConditions[page];
const check = (id, label) =>
  `<label class="lab-cover"><input id="${id}" type="checkbox"> ${label}</label>`;
const tabs = (values, action, active) =>
  values
    .map((label, index) =>
      btn(label, action + ':' + index, index === active, 'tab'),
    )
    .join('');

$('#listconditions').innerHTML =
  '<div id="list-period" class="period-field" aria-label="集計期間"></div>' +
  check('cover', 'カバー曲を含める');
const syncPeriod = mountPeriod($('#list-period'), {
  state: listState,
  update: (patch) => Object.assign(listState(), patch),
  render: () => conditionsChanged(),
});
const syncPicker = mountCreatorPicker((id) => {
  target = id;
  if (!id) lyricist = composer = false;
  conditionsChanged();
});

async function load(nextArtist) {
  const token = ++request;
  $('#artist').value = $('#home-artist').value = nextArtist;
  try {
    const [ranking, catalog] = await Promise.all(
      ['rankings', 'songs'].map(async (kind) => {
        const response = await fetch(
          `../../../../../site/data/${kind}/${nextArtist}.json`,
        );
        if (!response.ok) throw new Error(response.statusText);
        return response.json();
      }),
    );
    if (token !== request) return;
    artist = nextArtist;
    raw = ranking;
    rankingKey = undefined;
    works = catalog.works;
    workIndex = new Map(works.map((work) => [work.work_id, work]));
    dates = periodIndex(works);
    covered = new Set(raw.cover_scope.work_ids);
    const readings = creatorReadings(raw);
    creators = new Map(
      [...collaborationIndex(works).creators].map(([id, label]) => [
        id,
        creatorName(id, label, readings),
      ]),
    );
    for (const row of raw.categories.all.entries)
      creators.set(row.creator_id, row);
    listConditions.ranking = {};
    listConditions.analysis = {};
    target = undefined;
    lyricist = composer = includeSelf = false;
    const retained = selected.filter(id => raw.categories.all.entries.some(row => row.creator_id === id));
    query[1] = '';
    selected = [];
    listScroll = documentScroll = 0;
    closeDetail();
    $('#main').scrollTop = 0;
    retained.forEach(id => selectCreator(id, true));
    renderSource({syncControls:true});
    return true;
  } catch (error) {
    if (token !== request) return;
    $('#artist').value = $('#home-artist').value = artist;
    const status = page === 'home' ? $('#home-status') : $('#summary');
    status.hidden = false;
    status.textContent = 'データを読み込めませんでした。';
    console.error(error);
    return false;
  }
}

function renderControls() {
  const searching = page === 'search';
  const analyzing = page === 'analysis' && tab !== 1;
  $('#listconditions').hidden = searching || inComparisonPicker();
  $('#searchconditions').hidden = !searching && !inComparisonPicker();
  $('#analysisconditions').hidden = !analyzing;
  $('#query-label').textContent = inComparisonPicker() || tab ? '作家名（部分一致検索）' : '曲名・作家名';
  $('#query').value = query[inComparisonPicker() ? 1 : tab] ?? '';
  if (!$('#listconditions').hidden) {
    $('#cover').checked = Boolean(listState().include_cover);
    syncPeriod(works, raw.cover_scope);
  }
  if (!analyzing) return;
  $('#analysisMode').hidden = tab !== 0;
  $('#analysisMode').innerHTML =
    btn('すべて', 'mode:all', !directed, 'tab') +
    btn('作詞 × 作曲', 'mode:directed', directed, 'tab');
  $('#picker-label').textContent = '対象作家';
  $('#pair-filters').hidden = tab !== 0 || !directed;
  $('#pair-lyrics').disabled = $('#pair-composition').disabled = !target;
  $('#pair-lyrics').checked = lyricist;
  $('#pair-composition').checked = composer;
  $('#include-self').checked = includeSelf;
  const options =
    tab === 0 && directed
      ? new Map(
          raw.lyrics_composition_pairs.entries
            .flatMap((row) => [
              row.lyricist_creator_id,
              row.composer_creator_id,
            ])
            .map((id) => [id, creators.get(id)]),
        )
      : creators;
  if (target && !options.has(target)) {
    target = undefined;
    lyricist = composer = false;
    $('#pair-lyrics').disabled = $('#pair-composition').disabled = true;
    $('#pair-lyrics').checked = $('#pair-composition').checked = false;
  }
  syncPicker(options, target);
}

function creatorRow(
  row,
  { ranked = false, max = 1, checks = false } = {},
) {
  const id = row.creator_id;
  const checked = selected.includes(id);
  const control =
    checks
      ? `<label class="pick"><input type="checkbox" aria-label="${esc(name(id))}を選択" data-pick="${id}" ${checked ? 'checked' : ''}></label>`
      : '';
  return `<li data-creator="${id}"><div class="selectable-row ${ranked ? 'ranked' : ''} ${checks ? 'has-pick' : ''}">${control}
    ${ranked ? `<span class="lab-rank-number">${row.rank}位</span>` : ''}
    ${link(name(id), 'select:' + id)}
    ${ranked ? `<span class="lab-count">${row.work_count}曲</span><span class="lab-bar" aria-hidden="true" style="--bar:${(row.work_count / max) * 100}%"></span>` : ''}
  </div></li>`;
}

let rankingKey, rankedPairs;
function renderAnalysis() {
  const state = listState();
  const options = { raw, works, dates, state, directed, includeSelf, target, lyricist, composer };
  const key = JSON.stringify([artist, state.year_from, state.year_to, !!state.include_cover, directed, directed && includeSelf]);
  if (key !== rankingKey) {
    rankedPairs = overallPairs(options);
    rankingKey = key;
  }
  const { rows, assigned, partners } = forCreator(rankedPairs, options);
  pairRows = rows.map(row => ({
    ...row, direction: directed, includeCover: Boolean(state.include_cover), fromList: true,
  }));
  function pairLabel({ first, second }) {
    if (!target) return name(first) + ' × ' + name(second);
    if (first === second) return '本人（作詞・作曲）';
    const other = first === target ? second : first;
    return name(other) + (directed ? (first === target ? '（作曲）' : '（作詞）') : '');
  }
  setHeading('#results-heading', target ? name(target) + 'の共同制作実績' : '共同制作分析');
  if (target) {
    $('#notes').textContent = 'ⓘ 順位は対象作家で絞り込む前の全体順位です。' +
      (directed ? '担当作品数は全担当区分、人数は本人を除く実人数です。' : '');
  }
  return {
    condition: target ? `担当作品数：${assigned}作品　共同制作作家数：${partners}作家` : '',
    total: `絞り込み結果：${rows.length}組 / 延べ${rows.reduce((sum, row) => sum + row.work_count, 0)}曲`,
    rows: rows.map((row, index) => `<li><div class="pair-row">
      <span class="lab-rank-number">${row.rank}位</span>
      <a class="pair-link" href="#pair:${index}" data-action="pair:${index}"><span>${esc(pairLabel(row))}</span><span class="lab-count">${row.work_count}曲 〉</span></a>
    </div></li>`).join('') || '<li>該当する共同制作実績がありません。</li>',
  };
}

const rankNames = ['作家', '作詞家', '作曲家', '作詞作曲家', '編曲家'];
const authors = $('#authors');
const mobilePicker = () => !desktop.matches && inComparisonPicker();
function placePicker() {
  const modal = mobilePicker();
  document.body.classList.toggle('choosing', modal);
  $('#change-creators').hidden = !modal;
  if (modal && !authors.contains($('#filters'))) {
    $('#apply-authors').before($('#filters'), $('#main'));
    authors.showModal();
  } else if (!modal && authors.contains($('#filters'))) {
    authors.close();
    $('#source').append($('#filters'), $('#main'));
  }
}
function applyAuthors() {
  authors.close();
  $('#change-creators button').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
authors.oncancel = event => {
  event.preventDefault();
  applyAuthors();
};



// Keep the disclosure button mounted so restoring scroll does not shift the list.
function setHeading(selector, text) {
  $(selector).firstChild.textContent = text;
}

function renderSource({ syncControls = false, keepFocus } = {}) {
  const main = $('#main');
  const scroll = main.scrollTop;
  const ranking = page === 'ranking';
  const search = page === 'search';
  const songs = search && tab === 0;
  const analysis = page === 'analysis';
  const picker = inComparisonPicker();
  renderNavigation();
  if (page === 'home') {
    renderHome($('#home'), raw, works, artist, homeDirected);
    return;
  }
  if (page === 'more') return;
  $('#title').textContent =
    desktop.matches && features[page]
      ? features[page][tab]
      : { ranking: 'ランキング', search: '検索', analysis: '分析' }[page];
  const sectionName = { ranking: '集計', search: '検索', analysis: '分析' }[
    page
  ];
  setHeading('#filters-heading', sectionName + '条件');
  setHeading('#results-heading', sectionName + '結果');
  $('#tabs').hidden = !ranking;
  $('#feature-tabs').hidden = desktop.matches || page !== 'analysis';
  const tabHost = ranking ? $('#tabs') : $('#feature-tabs');
  const tabMarkup = ranking
    ? tabs(labels, 'role', role)
    : tabs(features[page], 'tab', tab);
  if (tabHost.dataset.markup !== tabMarkup) {
    tabHost.innerHTML = tabMarkup;
    tabHost.dataset.markup = tabMarkup;
  }
  if (syncControls) renderControls();
  $('#selection').innerHTML = '';
  $('#selected-creators').hidden = !inComparisonPicker();
  $('#selected-creators').innerHTML = '<h3>選択中の作家</h3>' + (selected.map((id,i) => `<div class="chosen c${i}">● ${esc(name(id))} <button class="icon" data-action="select:${id}" aria-label="${esc(name(id))}の選択解除" title="選択解除">×</button></div>`).join('') || '<small>未選択</small>');
  $('#list').classList.toggle('creator-grid', picker);
  $('#sort').hidden = !songs;
  if (songs)
    $('#sort').innerHTML =
      '<span>発売日</span>' +
      Object.entries({ new: '新しい順', old: '古い順', title: '曲名順' })
        .map(([key, label]) => btn(label, 'sort:' + key, sort === key, 'tab'))
        .join('');
  let rows, total, condition;
  let counts;
  const indexBar = $('.kana-index');
  indexBar.hidden = !picker;
  $('#main').classList.toggle('directory', picker);
  $('#notes').textContent = '';
  if (picker) {
    $('#apply-authors').textContent = ['閉じる', '作家詳細を表示', '比較結果を表示'][selected.length];
    const entries = searchCreators(raw.categories.all.entries, query[1]);
    const groups = ['あ','か','さ','た','な','は','ま','や','ら','わ','英字等'];
    const groupOf = row => {
      const kana = (row.name_kana || '').normalize('NFKC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
      const sets = ['あいうえお','かきくけこがぎぐげご','さしすせそざじずぜぞ','たちつてとだぢづでど','なにぬねの','はひふへほばびぶべぼぱぴぷぺぽ','まみむめも','やゆよ','らりるれろ','わをん'];
      const index = sets.findIndex(set => kana && set.includes(kana[0]));
      return index < 0 ? '英字等' : groups[index];
    };
    const grouped = new Map(groups.map(g => [g, []]));
    for (const row of entries) grouped.get(groupOf(row)).push(row.creator_id);
    indexBar.innerHTML = groups.map(g =>
      `<button data-action="kana:${g}" ${grouped.get(g).length ? '' : 'disabled'}>${g}</button>`).join('');
    rows = [...grouped].filter(([, ids]) => ids.length).map(([g, ids]) =>
      `<li id="group-${g}"><h3>${g}</h3><div class="name-grid">${ids.map(id =>
        `<button data-action="select:${id}" aria-pressed="${selected.includes(id)}" class="creator-cell c${selected.indexOf(id)}">${esc(name(id))}</button>`
      ).join('')}</div></li>`).join('');
    total = `${entries.length}作家`;
    if (desktop.matches) $('#notes').textContent = '2名の作家を選択すると、提供実績を比較できます。';
  } else if (ranking) {
    const state = listState();
    const data = periodRankings(
      state.include_cover ? raw : rankingsWithoutCovers(raw),
      state.include_cover ? works : withoutCoverWorks(works, raw.cover_scope),
      state,
    );
    counts = [
      ['作品数', data.summary.target_work_count],
      ['音源数', data.summary.primary_song_count],
      ['作家数', data.categories.all.entries.length],
    ];
    const entries = data.categories[cats[role]].entries;
    rows = entries
      .map((row) =>
        creatorRow(row, {
          ranked: true,
          max: entries[0].work_count,
          checks: sourceHasChecks(),
        }),
      )
      .join('');
    total = `絞り込み結果：${entries.length}作家 / 延べ${entries.reduce((sum, row) => sum + row.work_count, 0)}曲`;
    setHeading('#results-heading', rankNames[role] + 'ランキング');
    const subject = role === 3 ? '作詞・作曲の両方を担当した作家' : rankNames[role];
    $('#notes').innerHTML = `集計方法：${subject}ごとの曲数の合計` +
      (desktop.matches ? '<div>ⓘ 2名の作家を選択すると、提供実績を比較できます。</div>' : '');
  } else if (analysis) {
    ({ rows, total, condition } = renderAnalysis());
  } else if (songs) {
    const entries = selectWorks(works, query[0], sort);
    rows = entries
      .map(
        (work) =>
          `<li>${workLink(work)}<small>音源初出日：${esc(work.first_release_date ?? '確認中')}</small></li>`,
      )
      .join('');
    total = `${entries.length}作品`;
  } else {
    const entries = searchCreators(raw.categories.all.entries, query[1]);
    rows = entries
      .map((row) => creatorRow(row, { checks: sourceHasChecks() }))
      .join('');
    total = `${entries.length}作家`;
  }
  const countsHost = $('#aggregate-counts');
  countsHost.hidden = !counts;
  countsHost.innerHTML =
    counts
      ?.map(
        ([label, count]) =>
          `<div><dt>${label}</dt><dd>${count.toLocaleString('ja-JP')}</dd></div>`,
      )
      .join('') ?? '';
  $('#condition').hidden = !condition;
  $('#condition').textContent = condition ?? '';
  $('#summary').textContent = total;
  $('#list').innerHTML = rows || '<li>該当する結果がありません。</li>';
  if (!main.hidden) main.scrollTop = scroll;
  if (keepFocus) ($(keepFocus) ?? (authors.open ? $('#query') : null))?.focus({ preventScroll: true });
}

function roleBadges(roles) {
  return `<span class="role-badges">${Object.entries(ALL_ROLE_LABELS)
    .filter(([role]) => roles.includes(role))
    .map(
      ([role, label]) =>
        `<span class="role-badge" data-role="${role}">${label}</span>`,
    )
    .join('')}</span>`;
}

function metadata(date, isCover, badges = '') {
  return `${isCover ? '<span class="role-badge detail-cover">カバー</span>' : ''}
    <div class="work-meta">${date ? `<time class="detail-release-date" datetime="${esc(date)}">${esc(date.replaceAll('-', '/'))}</time>` : ''}${badges}</div>`;
}

function workList(rows, id = '') {
  return rows.length
    ? `<ul class="lab-list" ${id ? `id="${id}"` : ''}>${rows
        .map((work) => {
          const published = workIndex.get(work.work_id);
          const date = work.first_release_date ?? published?.first_release_date;
          return `<li data-work="${work.work_id}">${workLink(work)}${metadata(date, covered.has(work.work_id), roleBadges(work.roles ?? []))}</li>`;
        })
        .join('')}</ul>`
    : '<p>該当する楽曲はありません。</p>';
}

function drawCreator(id) {
  const creator = getCreatorDetail(
    raw,
    { works },
    id,
    new Map([[id, name(id)]]),
  );
  const listRoles = { all: 'すべて', ...ALL_ROLE_LABELS, other: 'その他' };
  const section = (title, body) =>
    `<section><h2>${title}</h2>${body}</section>`;
  const collaborators = analyzeCollaborators(works, id).entries;
  const rows = topThree(collaborators)
    .map(
      (row) => `<li class="pair-row">
    ${creditLink(row.creator_id)}<span class="lab-count">${link(row.work_count + '曲', 'collaborator:' + row.creator_id)}</span></li>`,
    )
    .join('');
  $('#body').innerHTML =
    `<p>提供楽曲 ${creator.total}曲</p>${btn('他の作家と比較する', 'from:' + id)}
    ${section('順位と提供曲数', `<table class="creator-ranks"><tbody>${creator.rows.map((row) => `<tr><th scope="row">${esc(row.label)}</th><td>${row.rank == null ? '―' : row.rank + '位'}</td><td>${row.workCount}曲</td></tr>`).join('')}</tbody></table>`)}
    ${section('共同制作作家 TOP3', rows ? `<ol class="lab-list">${rows}</ol>` : '<p>共同制作実績はありません。</p>')}
    ${section(
      '提供楽曲一覧',
      `<div class="category-tabs creator-work-filters" aria-label="担当区分">${Object.entries(
        listRoles,
      )
        .map(([key, label]) =>
          btn(
            label,
            'work-role:' + key,
            key === (current.workRole ?? 'all'),
            'tab',
          ),
        )
        .join('')}</div><div id="provided"></div>`,
    )}`;
  const drawWorks = () => {
    const rows = filterCreatorWorks(creator.works, current.workRole ?? 'all');
    $('#provided').innerHTML =
      `<p>${rows.length}曲</p>${workList(rows, 'creator-work-list')}`;
  };
  drawWorks();
  renderYearly(creator);
  if (mobileGraph.matches) {
    // Keep the current public site's collapsible sections on narrow screens.
    $('#body')
      .querySelectorAll('section')
      .forEach((section, index) => {
        const heading = section.querySelector('h2');
        const disclosure = document.createElement('details');
        disclosure.open = current.sections?.[index] ?? true;
        const summary = document.createElement('summary');
        summary.append(heading);
        section.firstElementChild?.before(disclosure);
        disclosure.append(summary);
        const source =
          section.id === 'detail-yearly' ? section.lastElementChild : section;
        for (const node of [...source.childNodes])
          if (node !== disclosure) disclosure.append(node);
        disclosure.ontoggle = () => {
          if (!section.isConnected) return;
          (current.sections ??= {})[index] = disclosure.open;
        };
      });
  }
  const yearly = $('#detail-yearly');
  if (!yearly) return;
  const modes = [...yearly.querySelectorAll('.yearly-controls button')];
  if (current.yearMode) modes[current.yearMode === 'graph' ? 1 : 0]?.click();
  const roles = [...yearly.querySelectorAll('.yearly-role-tabs button')];
  if (current.yearRole != null) roles[current.yearRole]?.click();
  modes.forEach((button, index) =>
    button.addEventListener('click', () => {
      current.yearMode = index ? 'graph' : 'table';
    }),
  );
  roles.forEach((button, index) =>
    button.addEventListener('click', () => {
      current.yearRole = index;
    }),
  );
}

function drawSong(id) {
  const work = workIndex.get(id);
  if (!work) {
    $('#body').textContent = '指定された楽曲が見つかりません。';
    return;
  }
  const versions = {
    original: 'オリジナル',
    new_vocal: '新歌唱',
    re_recording: '再録',
    cover: 'カバー',
    other: 'その他',
  };
  $('#body').innerHTML = `<p>${esc(raw.artist.name)}</p>
    <p>音源初出日：${esc(work.first_release_date ?? '確認中')}${work.date_incomplete && work.first_release_date ? '（一部音源の日付は未確認）' : ''}
    · ${work.songs.length}音源 · ${new Set(work.songs.flatMap((song) => song.credits.map((credit) => credit.creator_id))).size}作家</p>
    <h2>音源・バージョン</h2>
    ${selectSongs(work.songs)
      .map(
        (song) => `<section class="recording"><h3>${esc(song.title)}</h3>
      <p>${[song.version_name, versions[song.version_type]].filter(Boolean).map(esc).join(' · ')} · 発売日：${esc(song.release_date ?? '確認中')}</p>
      <dl class="credit-list">${Object.entries(ALL_ROLE_LABELS)
        .map(([role, label]) => {
          const credits = creditsInRole(song.credits, role);
          if (
            !credits.length &&
            !['lyrics', 'composition', 'arrangement'].includes(role)
          )
            return '';
          return `<dt>${label}</dt><dd>${credits.map((credit) => creditLink(credit.creator_id, creditName(credit))).join('') || '未確認'}</dd>`;
        })
        .join('')}</dl></section>`,
      )
      .join('')}
    <section><h2>収録商品</h2><p>モックでは収録商品情報は未接続です。</p></section>`;
}

function recordingName(song) {
  return song.version_name && !song.title.includes(song.version_name)
    ? `${song.title}（${song.version_name}）`
    : song.title;
}

function creditBadges(credits) {
  return Object.entries(ALL_ROLE_LABELS)
    .map(([role, label]) => {
      const assigned = creditsInRole(credits, role);
      return assigned.length
        ? `<span class="role-badge" data-role="${role}">${label}：${assigned.map((credit) => esc(creditName(credit))).join('、')}</span>`
        : '';
    })
    .join('');
}

function drawPair(pair) {
  const data = current.pairData ?? { works, raw, artist };
  const coverIds = new Set(data.raw.cover_scope.work_ids);
  const [first, second] = [pair.first, pair.second];
  const authorIds = [...new Set([first, second])];
  const artistControl = $('#artist').cloneNode(true);
  artistControl.id = 'pair-artist';
  const recordings = collaborationRecordings(data.works, pair.works)
    .map((work) => ({
      ...work,
      first_release_date: work.songs[0]?.release_date ?? null,
    }))
    .sort(compareWorkDates);
  const patterns = roleBreakdown(recordings, authorIds);
  const title = pair.direction
    ? '共同制作曲数（作詞 × 作曲）'
    : first === second
      ? '同じ音源で作詞・作曲を両方担当した作品'
      : '共同制作曲数（全担当区分）';
  const authorLink = (id) =>
    data.artist === artist
      ? creditLink(id)
      : `<a href="https://hellosongdb.com/creators/detail/?artist_id=${data.artist}&amp;creator_id=${id}">${esc(name(id))}</a>`;
  $('#body').innerHTML = `<p>${authorIds.map(authorLink).join(' × ')}</p>
    <label class="field">アーティスト${artistControl.outerHTML}</label>
    <p>${title}：<strong id="pair-total">${recordings.length}曲</strong></p>
    ${pair.fromList ? '<p>分析一覧で集計した楽曲を表示しています。</p>' : ''}
    <section><div class="breakdown-header"><h2>共同制作の内訳</h2>${btn('ⓘ', 'help')}</div>
      <ul class="lab-list" id="collaboration-breakdown">${
        patterns
          .map(
            (pattern) => `<li class="pair-row"><span>${pattern.credits
              .map(
                (credit) =>
                  `<span class="collaboration-credit-part">${ALL_ROLE_LABELS[credit.role]}：${esc(name(credit.creator_id))}</span>`,
              )
              .join(' × ')}</span>
        <span class="lab-count">${pattern.count}曲</span></li>`,
          )
          .join('') || '<li>共同制作実績はありません。</li>'
      }</ul>
    </section>
    <section><h2>共同制作楽曲一覧</h2><ul class="lab-list" id="collaboration-works">${
      recordings
        .map(
          (work) => `<li data-work="${work.work_id}">
      ${data.artist === artist ? workLink(work) : `<a href="https://hellosongdb.com/songs/detail/?artist_id=${data.artist}&amp;work_id=${work.work_id}">${esc(work.title)}</a>`}
      ${metadata(work.first_release_date, coverIds.has(work.work_id))}
      ${work.totalSongs > 1 ? `<small>${work.songs.length === work.totalSongs ? work.totalSongs + '音源' : '該当' + work.songs.length + '音源／全' + work.totalSongs + '音源'}</small>` : ''}
      <div class="collaboration-role-lines">${groupRecordings(work.songs)
        .map(
          (group) => `<div class="collaboration-song-group">
        ${work.totalSongs > 1 ? `<ul class="collaboration-song-names">${group.songs.map((song) => `<li>${esc(recordingName(song))}</li>`).join('')}</ul>` : ''}
        <p class="collaboration-credits">${creditBadges(group.credits)}</p></div>`,
        )
        .join('')}</div></li>`,
        )
        .join('') || '<li>共同制作実績はありません。</li>'
    }</ul></section>`;
  $('#pair-artist').value = data.artist;
  const help = $('[data-action="help"]');
  help.setAttribute('aria-label', '共同制作の内訳について');
  help.setAttribute('aria-haspopup', 'dialog');
  help.setAttribute('aria-controls', 'breakdown-dialog');
}

async function changePairArtist(next) {
  const detail = current;
  if (next === artist) {
    delete detail.pairData;
    drawPair(detail.pair);
    return;
  }
  const control = $('#pair-artist');
  control.disabled = true;
  try {
    const [ranking, catalog] = await Promise.all(
      ['rankings', 'songs'].map(async (kind) => {
        const response = await fetch(
          `../../../../../site/data/${kind}/${next}.json`,
        );
        if (!response.ok) throw new Error(response.statusText);
        return response.json();
      }),
    );
    if (detail !== current || control !== $('#pair-artist')) return;
    const { first, second } = detail.pair;
    const entries = ranking.lyrics_composition_pairs.entries;
    const evidence =
      first === second
        ? selfCollaboration(entries, catalog.works, first)
        : (collaborationIndex(catalog.works).pairs.get(pairKey(first, second))
            ?.works ?? []);
    detail.pairData = {
      raw: ranking,
      works: catalog.works,
      artist: next,
      pair: { first, second, works: evidence },
    };
    drawPair(detail.pairData.pair);
  } catch (error) {
    if (detail !== current || control !== $('#pair-artist')) return;
    control.disabled = false;
    control.value = detail.pairData?.artist ?? artist;
    console.error(error);
  }
}

function comparisonTable(label, ids, rows, total = '') {
  return `<table class="comparison-table">
    <colgroup><col class="comparison-key"><col span="2"></colgroup>
    <thead><tr><th scope="col">${label}</th>${ids
      .map(
        (id, i) =>
          `<th scope="col" class="comparison-author ${i ? 'second' : ''}">${creditLink(id)}</th>`,
      )
      .join('')}</tr></thead>
    <tbody>${rows}</tbody>${total ? `<tfoot>${total}</tfoot>` : ''}
  </table>`;
}

function comparisonWorkList(rows, byCreator) {
  if (!rows.length) return '<p>該当する楽曲はありません。</p>';
  return `<ul class="lab-list comparison-works">${rows
    .map((work) => {
      const published = workIndex.get(work.work_id);
      const songs = selectSongs(published.songs).flatMap((song) => {
        const credits = song.credits.filter((credit) =>
          byCreator
            .get(credit.creator_id)
            ?.get(work.work_id)
            ?.has(song.song_id),
        );
        return credits.length ? [{ ...song, credits }] : [];
      });
      return `<li data-work="${work.work_id}">${workLink(work)}
      ${metadata(published.first_release_date, covered.has(work.work_id))}
      ${groupRecordings(songs)
        .map(
          (group) => `<div class="comparison-recording">
        ${
          published.songs.length > 1
            ? `<ul class="collaboration-song-names">${group.songs
                .map(
                  (song) =>
                    `<li>${esc(recordingName(song))} · ${esc(song.release_date.replaceAll('-', '/'))}</li>`,
                )
                .join('')}</ul>`
            : ''
        }
        <p class="role-badges">${creditBadges(group.credits)}</p>
      </div>`,
        )
        .join('')}
    </li>`;
    })
    .join('')}</ul>`;
}

function comparisonYearly(data, ids) {
  const series = ids.map((id) => {
    const row = data.categories[cats[current.yearRole ?? 0]].entries.find(
      (entry) => entry.creator_id === id,
    );
    const counts = new Map();
    for (const work of row?.works ?? []) {
      const year = Math.min(...work.song_ids.map((id) => dates.get(id)));
      counts.set(year, (counts.get(year) ?? 0) + 1);
    }
    return counts;
  });
  const first = Math.min(...dates.values()),
    last = Math.max(...dates.values());
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const max = Math.max(1, ...series.flatMap((counts) => [...counts.values()]));
  const table =
    (current.yearMode ?? (mobileGraph.matches ? 'graph' : 'table')) === 'table';
  return `<div class="yearly-controls">${btn('表', 'year-mode:table', table)}${btn('グラフ', 'year-mode:graph', !table)}</div>
    <div class="category-tabs yearly-role-tabs" aria-label="担当区分">${tabs(labels, 'year-role', current.yearRole ?? 0)}</div>
    ${
      table
        ? comparisonTable(
            '年',
            ids,
            years
              .map(
                (year) =>
                  `<tr><th scope="row">${year}年</th>${series
                    .map((counts) => {
                      const count = counts.get(year) ?? 0;
                      return `<td${count === 0 ? ' class="zero"' : ''}>${count}</td>`;
                    })
                    .join('')}</tr>`,
              )
              .join(''),
            `<tr><th scope="row">合計</th>${series
              .map(
                (counts) =>
                  `<td>${[...counts.values()].reduce((sum, count) => sum + count, 0)}</td>`,
              )
              .join('')}</tr>`,
          )
        : `<div class="comparison-legend">${ids.map((id, i) => `<span class="${i ? 'second' : ''}">${esc(name(id))}</span>`).join('')}</div>
      <div class="comparison-chart" style="--year-count:${years.length}">
        ${years
          .map(
            (year) => `<div class="comparison-year"><span>${year}年</span>
          <div class="comparison-bars">${series
            .map((counts, i) => {
              const count = counts.get(year) ?? 0;
              const label = name(ids[i]) + ' ' + year + '年 ' + count + '曲';
              return `<div class="comparison-bar ${i ? 'second' : ''}" style="--value:${count / max}" title="${esc(label)}" aria-label="${esc(label)}"><span>${count}</span></div>`;
            })
            .join('')}</div></div>`,
          )
          .join('')}
      </div>`
    }`;
}

let syncComparison;
function drawComparison() {
  const { ids, conditions } = current;
  const data = periodRankings(
    conditions.include_cover ? raw : rankingsWithoutCovers(raw),
    works,
    conditions,
  );
  const sets = ids.map(
    (id) =>
      data.categories.all.entries.find((row) => row.creator_id === id)?.works ??
      [],
  );
  const byCreator = new Map(
    ids.map((id, index) => [
      id,
      new Map(
        sets[index].map((work) => [work.work_id, new Set(work.song_ids)]),
      ),
    ]),
  );
  const has = (index, work) =>
    sets[index].some((row) => row.work_id === work.work_id);
  const groups = [
    sets[0].filter((work) => !has(1, work)),
    sets[0].filter((work) => has(1, work)),
    sets[1].filter((work) => !has(0, work)),
  ];
  const groupNames = [name(ids[0]) + '（単独）', '共通', name(ids[1]) + '（単独）'];
  const scope = conditions.include_cover
    ? works
    : withoutCoverWorks(works, raw.cover_scope);
  const collaborators = ids.map(
    (id) => analyzeCollaborators(scope, id).entries,
  );
  const common = collaborators[0].filter(
    (row) =>
      !ids.includes(row.creator_id) &&
      collaborators[1].some((other) => other.creator_id === row.creator_id),
  );
  const together =
    allCollaborations(scope).find(
      (row) => ids.includes(row.first) && ids.includes(row.second),
    )?.work_count ?? 0;
  const details = [...$('#comparison').querySelectorAll('details')];
  $('#comparison').innerHTML = `<section><h2>順位と提供曲数</h2>
    ${comparisonTable(
      '担当区分',
      ids,
      cats
        .map(
          (category, i) =>
            `<tr><th scope="row">${labels[i]}</th>${ids
              .map((id) => {
                const row = data.categories[category].entries.find(
                  (entry) => entry.creator_id === id,
                );
                return `<td>${row ? row.rank + '位・' + row.work_count + '曲' : '―・0曲'}</td>`;
              })
              .join('')}</tr>`,
        )
        .join(''),
    )}</section>
    <section><h2>年別提供楽曲数</h2>${comparisonYearly(data, ids)}</section>
    <section><h2>共同制作作家の比較</h2><p>全期間の集計です。カバー条件を反映しています。</p>
      <div class="comparison-top3">${collaborators
        .map(
          (rows, i) =>
            `<div class="comparison-top3-column">
          <h3 class="comparison-author ${i ? 'second' : ''}">${esc(name(ids[i]))} TOP3</h3>
          <ol class="lab-list">${
            rows
              .slice(0, 3)
              .map(
                (row) =>
                  `<li><span class="lab-rank-number">${row.rank}位</span>${creditLink(row.creator_id)}<span class="lab-count">${row.work_count}曲</span></li>`,
              )
              .join('') || '<li>該当なし</li>'
          }</ol>
        </div>`,
        )
        .join('')}</div>
      <h3>共通の共同制作作家</h3><p>${common.map((row) => creditLink(row.creator_id)).join('、') || 'なし'}</p>
      <p>${esc(name(ids[0]))} × ${esc(name(ids[1]))}の共同制作：${together}曲（同一音源）</p></section>
    <section><h2>提供楽曲の比較</h2>
      <p>すべての担当を対象に作品単位で集計。共通には、2作家が別々の音源を担当した作品も含みます。図の面積は件数に比例しません。</p>
      <div class="venn-names">${ids.map((id,i) => `<strong class="c${i}">${esc(name(id))}</strong>`).join('')}</div>
      <div class="venn">${groups.map((rows, i) =>
        `<button data-action="group:${i}" aria-label="${esc(groupNames[i])} ${rows.length}曲">${i === 1 ? '共通' : '単独'}<strong>${rows.length}曲</strong></button>`
      ).join('')}</div>
      ${[1, 0, 2]
        .map(
          (
            i,
            index,
          ) => `<details id="g${i}" ${details[index]?.open === false ? '' : 'open'}><summary>${esc(groupNames[i])} ${groups[i].length}曲</summary>
        ${comparisonWorkList(groups[i], byCreator)}</details>`,
        )
        .join('')}</section>`;
}

function detailTitle(detail) {
  if (detail.type === 'compare') return detail.ids.map(name).join(' × ');
  if (detail.type === 'pair')
    return [...new Set([detail.pair.first, detail.pair.second])]
      .map(name)
      .join(' × ');
  if (detail.type === 'song')
    return workIndex.get(detail.id)?.title ?? '楽曲詳細';
  return name(detail.id);
}

function drawDetail() {
  $('#detail-title').textContent = detailTitle(current);
  if (current.type === 'compare') $('#detail-title').innerHTML = current.ids.map((id,i) => `<span class="c${i}">${esc(name(id))}</span>`).join(' × ');
  $('[data-action="back"]').hidden =
    !stack.length && (mobilePicker() || !document.body.classList.contains('single'));
  if (current.type === 'creator') drawCreator(current.id);
  if (current.type === 'song') drawSong(current.id);
  if (current.type === 'pair') drawPair(current.pairData?.pair ?? current.pair);
  if (current.type === 'compare') {
    $('#body').innerHTML = `<div id="comparefilters">
      <div id="compare-period" class="period-field" aria-label="比較の集計期間"></div>
      ${check('ccover', 'カバー曲を含める')}</div><div id="comparison"></div>`;
    $('#ccover').checked = current.conditions.include_cover;
    syncComparison = mountPeriod($('#compare-period'), {
      state: () => current.conditions,
      update: (patch) => Object.assign(current.conditions, patch),
      render: () => {
        syncComparison(works, raw.cover_scope);
        drawComparison();
      },
    });
    syncComparison(works, raw.cover_scope);
    drawComparison();
  }
}

function updateLayout() {
  const body = document.body;
  placePicker();
  const home = page === 'home';
  const more = page === 'more';
  body.classList.toggle('home-view', home);
  body.classList.toggle('more-view', more);
  $('#home').hidden = !home;
  $('#more').hidden = !more;
  $('.workspace').hidden = home || more;
  const content = mobilePicker() ? '#edit-selection'
    : !desktop.matches && current ? '#detail-title' : '#main';
  $('.skip').href = home ? '#home-main' : more ? '#more-main' : content;
  if (home || more) {
    body.classList.remove('open', 'single');
    return;
  }
  const available =
    $('.workspace').clientWidth -
    (desktop.matches ? parseFloat(getComputedStyle(body).getPropertyValue('--mock-filters')) : 0);
  const single = !desktop.matches || available < 638;
  const wasSingle = body.classList.contains('single');
  if (current && single && !wasSingle && $('#main').offsetWidth) {
    listScroll = $('#main').scrollTop;
  }
  body.classList.toggle('single', single);
  body.classList.toggle('open', Boolean(current));
  $('#detail').hidden = !current;
  $('#divider').hidden = !current || single;
  if (!single)
    resizeDetail(
      parseFloat(body.style.getPropertyValue('--detail')) || available * 0.48,
    );
  if (current && !single && wasSingle) $('#main').scrollTop = listScroll;
  $('[data-action="back"]').hidden = !stack.length && (mobilePicker() || !single);
}

function resizeDetail(width) {
  const available =
    $('.workspace').clientWidth -
    $('#filters').getBoundingClientRect().width -
    8;
  const min = 340,
    max = available - 290;
  if (max < min) return;
  const value = Math.max(min, Math.min(width, max));
  document.body.style.setProperty('--detail', value + 'px');
  const divider = $('#divider');
  divider.setAttribute('aria-valuemin', min);
  divider.setAttribute('aria-valuemax', max);
  divider.setAttribute('aria-valuenow', Math.round(value));
}

function openDetail(detail, { nested = false, focus = true } = {}) {
  if (nested && current) {
    if (current.type === 'compare') {
      current.disclosures = [...document.querySelectorAll('#comparison details')].map(node => node.open);
    }
    stack.push({
      detail: current,
      scroll: $('#detail').scrollTop,
      windowScroll: window.scrollY,
      focus: document.activeElement?.dataset.action,
    });
  } else {
    if (!current || !document.body.classList.contains('single')) {
      listScroll = $('#main').scrollTop;
      documentScroll = window.scrollY;
    }
    stack = [];
  }
  current = detail;
  updateLayout();
  drawDetail();
  $('#detail').scrollTop = 0;
  if (!desktop.matches && !authors.open) window.scrollTo(0, 0);
  if (focus) $('#detail-title').focus({ preventScroll: true });
}

function closeDetail({ focus = false } = {}) {
  if (current && !document.body.classList.contains('single'))
    listScroll = $('#main').scrollTop;
  current = null;
  stack = [];
  selected = [];
  updateLayout();
  if (raw) renderSource({ syncControls: true });
  $('#main').scrollTop = listScroll;

  if (focus && !desktop.matches) window.scrollTo(0, documentScroll);
  if (focus) $('#main').focus({ preventScroll: true });
}

function back() {
  if (current.homeScroll !== undefined) {
    const position = current.homeScroll;
    navigate('home', 0);
    window.scrollTo(0, position);
    $('#home-main').focus({ preventScroll: true });
    return;
  }
  const previous = stack.pop();
  if (!previous) return closeDetail({ focus: true });
  current = previous.detail;
  updateLayout();
  drawDetail();
  if (current.disclosures) {
    document.querySelectorAll('#comparison details').forEach((node, i) => node.open = current.disclosures[i]);
  }
  $('#detail').scrollTop = previous.scroll;
  if (!desktop.matches) window.scrollTo(0, previous.windowScroll);
  const trigger =
    previous.focus &&
    $('#detail').querySelector(`[data-action="${CSS.escape(previous.focus)}"]`);
  (trigger || $('#detail-title')).focus({ preventScroll: true });
}

function syncChecks() {
  document.querySelectorAll('[data-pick]').forEach((input) => {
    input.checked = selected.includes(input.dataset.pick);
  });
}

function selectCreator(id, checked) {
  const comparison =
    current?.type === 'compare'
      ? current
      : stack.find((entry) => entry.detail.type === 'compare')?.detail;
  const conditions = comparison?.conditions ?? defaultComparison();
  if (!checked) selected = selected.filter((item) => item !== id);
  else selected = selected.length === 2 ? [selected[0], id] : [...selected, id];
  if (!selected.length) {
    if (current && !document.body.classList.contains('single'))
      listScroll = $('#main').scrollTop;
    current = null;
    stack = [];
    updateLayout();
    $('#main').scrollTop = listScroll;
  } else {
    const detail =
      selected.length === 1
        ? { type: 'creator', id: selected[0] }
        : { type: 'compare', ids: [...selected], conditions };
    openDetail(detail, { focus: false });
  }
  const action = document.activeElement?.dataset.action;
  syncChecks();
  renderSource({ keepFocus: inComparisonPicker() ? `.creator-cell[data-action="select:${id}"]` : action === 'select:' + id ? `[data-action="select:${id}"]` : `[data-pick="${id}"]` });
}

function conditionsChanged() {
  renderSource({ syncControls: true });
  if (
    current?.type !== 'pair' ||
    !current.pair.fromList ||
    page !== 'analysis' ||
    tab === 1
  )
    return;
  const { first, second } = current.pair;
  const next = pairRows.find(
    (row) => row.first === first && row.second === second,
  );
  if (!next) closeDetail();
  else {
    current.pair = next;
    delete current.pairData;
    drawDetail();
  }
}

function navigate(nextPage, nextTab) {
  if (page === 'home' && nextPage === 'ranking') {
    listConditions.ranking = {};
    role = 0;
  }
  if (page === 'home' && nextPage === 'analysis') {
    listConditions.analysis = {};
    directed = homeDirected;
    target = undefined;
    lyricist = composer = includeSelf = false;
  }
  if (nextPage === 'search' && nextTab === 1) { nextPage = 'analysis'; nextTab = 1; }
  if (page !== nextPage || tab !== nextTab) {
    for (const pane of [$('#filters'), $('#main')]) {
      pane.classList.remove('pane-collapsed');
      const toggle = pane.querySelector('.pane-toggle');
      if (toggle) toggle.textContent = '⌃';
    }
  }
  page = nextPage;
  tab = nextTab;
  if (features[page]) expandedGroups.add(page);
  closeDetail();
  listScroll = documentScroll = 0;
  $('#main').scrollTop = 0;
  window.scrollTo(0, 0);
}

document.addEventListener('click', (event) => {
  const element = event.target.closest('[data-action]');
  if (
    !element ||
    !raw ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  const [command, value, feature] = element.dataset.action.split(':');
  const nested = Boolean(element.closest('#detail'));
  const homeScroll = page === 'home' && !desktop.matches ? window.scrollY : undefined;
  switch (command) {
    case 'nav':
      navigate(value, value === 'analysis' ? 1 : 0);
      break;
    case 'feature':
      if (value !== page || Number(feature) !== tab)
        navigate(value, Number(feature));
      break;
    case 'home-nav':
      navigate(
        value === 'creators' ? 'search' : value,
        value === 'creators' ? 1 : 0,
      );
      break;
    case 'home-creator':
      navigate('ranking', 0);
      openDetail({ type: 'creator', id: value, homeScroll });
      break;
    case 'home-pair': {
      const [first, second] = value.split(',');
      navigate('analysis', 0);
      // The home count link opens the public detail's full collaboration scope.
      const evidence =
        collaborationIndex(works).pairs.get(pairKey(first, second))?.works ??
        [];
      openDetail({ type: 'pair', homeScroll, pair: { first, second, works: evidence } });
      break;
    }
    case 'tab':
      if (Number(value) !== tab) navigate(page, Number(value));
      break;
    case 'role':
      role = Number(value);
      renderSource({ keepFocus: `[data-action="role:${value}"]` });
      break;
    case 'sort':
      sort = value;
      renderSource({ keepFocus: `[data-action="sort:${value}"]` });
      break;
    case 'mode':
      directed = value === 'directed';
      conditionsChanged();
      break;
    case 'clear-picker':
      target = undefined;
      lyricist = composer = false;
      conditionsChanged();
      break;
    case 'choose':
    case 'from':
      navigate('analysis', 1);
      if (value) selectCreator(value, true);
      if (mobilePicker() && !authors.open) authors.showModal();
      break;
    case 'select':
      if (!desktop.matches && page === 'ranking') openDetail({ type: 'creator', id: value });
      else selectCreator(value, !selected.includes(value));
      break;
    case 'kana':
      $('#list').scrollTop = $('#group-' + value).offsetTop;
      $('#group-' + value + ' button').focus({ preventScroll: true });
      break;
    case 'pick-authors':
      authors.showModal();
      break;
    case 'apply-authors':
      applyAuthors();
      break;
    case 'creator':
    case 'song':
    case 'pair': {
      if (!nested) {
        selected = [];
        syncChecks();
      }
      openDetail(
        {
          type: command,
          id: value,
          pair: command === 'pair' ? pairRows[Number(value)] : null,
        },
        { nested },
      );
      break;
    }
    case 'collaborator': {
      const first = current.id;
      const row = analyzeCollaborators(works, first).entries.find(
        (row) => row.creator_id === value,
      );
      openDetail(
        { type: 'pair', pair: { ...row, first, second: value } },
        { nested: true },
      );
      break;
    }
    case 'work-role':
      current.workRole = value;
      drawCreator(current.id);
      $(`[data-action="work-role:${value}"]`).focus({ preventScroll: true });
      break;
    case 'year-mode':
    case 'year-role':
      if (command === 'year-mode') current.yearMode = value;
      else current.yearRole = Number(value);
      drawComparison();
      $(`[data-action="${element.dataset.action}"]`)?.focus({
        preventScroll: true,
      });
      break;
    case 'group': {
      const group = $('#g' + value);
      group.open = true;
      group.scrollIntoView({ block: 'start' });
      group.querySelector('summary').focus({ preventScroll: true });
      break;
    }
    case 'help':
      $('#breakdown-dialog').showModal();
      break;
    case 'close':
      closeDetail({ focus: true });
      break;
    case 'back':
      back();
      break;
  }
});

document.addEventListener('change', (event) => {
  const input = event.target;
  if (input.dataset.pick) selectCreator(input.dataset.pick, input.checked);
  if (['artist', 'home-artist'].includes(input.id)) load(input.value);
  if (input.id === 'pair-artist') changePairArtist(input.value);
  if (input.id === 'cover') {
    listState().include_cover = input.checked;
    conditionsChanged();
  }
  if (input.id === 'ccover') {
    current.conditions.include_cover = input.checked;
    syncComparison(works, raw.cover_scope);
    drawComparison();
  }
  if (input.id === 'include-self') {
    includeSelf = input.checked;
    conditionsChanged();
  }
  if (input.id === 'pair-lyrics') {
    lyricist = input.checked;
    conditionsChanged();
  }
  if (input.id === 'pair-composition') {
    composer = input.checked;
    conditionsChanged();
  }
});

$('#home-pair-mode').addEventListener('click', (event) => {
  const mode = event.target.closest('[data-mode]')?.dataset.mode;
  if (!mode || !raw) return;
  homeDirected = mode === 'lyrics_composition';
  renderHome($('#home'), raw, works, artist, homeDirected);
});

$('#query').addEventListener('input', (event) => {
  query[inComparisonPicker() ? 1 : tab] = event.target.value;
  $('#list').scrollTop = 0;
  renderSource();
});

const expandedGroups = new Set(['search', 'analysis']);

function renderNavigation() {
  const collapsed = document.body.classList.contains('collapsed');
  document.querySelectorAll('nav a[data-action]').forEach((link) => {
    const active =
      link.dataset.action === 'nav:' + page ||
      link.dataset.action === `feature:${page}:${tab}`;
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-group]').forEach((button) => {
    const group = button.dataset.group;
    const expanded = !collapsed && expandedGroups.has(group);
    button.setAttribute('aria-expanded', String(expanded));
    button.classList.toggle('active-group', page === group);
    button.classList.toggle('active-icon', page === group && !expanded);
    document.getElementById(button.getAttribute('aria-controls')).hidden =
      !expanded;
  });
}

function setSidebar(collapsed) {
  document.body.classList.toggle('collapsed', collapsed);
  const menu = $('#menu');
  const name = collapsed ? 'メニューを展開する' : 'メニューを折りたたむ';
  menu.setAttribute('aria-expanded', String(!collapsed));
  menu.setAttribute('aria-label', name);
  menu.title = name;
  updateLayout();
  renderNavigation();
}

$('#menu').onclick = () =>
  setSidebar(!document.body.classList.contains('collapsed'));
document.querySelectorAll('.desktop > a').forEach((anchor) => {
  anchor.title = anchor.textContent.trim();
  anchor.setAttribute('aria-label', anchor.title);
});
document.querySelectorAll('[data-group]').forEach((button) => {
  button.setAttribute('aria-label', button.title);
  button.onclick = () => {
    const group = button.dataset.group;
    if (document.body.classList.contains('collapsed')) {
      expandedGroups.add(group);
      setSidebar(false);
    } else {
      if (expandedGroups.has(group)) expandedGroups.delete(group);
      else expandedGroups.add(group);
      renderNavigation();
    }
  };
});
const divider = $('#divider');
divider.onpointerdown = (event) => divider.setPointerCapture(event.pointerId);
divider.onpointermove = (event) => {
  if (divider.hasPointerCapture(event.pointerId))
    resizeDetail(innerWidth - event.clientX - 4);
};
divider.onkeydown = (event) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const width = $('#detail').clientWidth;
  resizeDetail(
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? Infinity
        : width + (event.key === 'ArrowLeft' ? 20 : -20),
  );
};
$('#main').addEventListener('scroll', (event) => {
  if (event.target.offsetWidth) listScroll = event.target.scrollTop;
});
window.addEventListener('resize', () => {
  const hadChecks = Boolean($('#list [data-pick]'));
  updateLayout();
  if (raw && hadChecks !== sourceHasChecks()) renderSource();
});
desktop.addEventListener('change', () => {
  updateLayout();
  if (raw) renderSource();
});
updateLayout();
const requestedArtist = initialParams.get('artist_id');
await load(
  [...$('#artist').options].some(
    (option) => !option.disabled && option.value === requestedArtist,
  )
    ? requestedArtist
    : artist,
);
