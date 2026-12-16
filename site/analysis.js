import { aggregationModel, creatorCollaborations } from './creator-comparison-model.js';
import { mountPeriod } from './period-controls.js';
import { periodIndex, periodEntries } from './period-filter.js';
import { readCoverScope, withoutCoverWorks } from './cover-filter.js';
import { creatorName, creatorReadings } from './creator-name.js';
import { $, restorePosition, setupArtist, state, status, tabs, update } from './common.js';
import { analyzeCollaborators, collaborationIndex } from './collaborators.js';
import { mountCreatorPicker } from './creator-picker.js';
import { collaborationLink, collaboratorRow, pairRow } from './ranking-view.js';
import { emptyData, invalidateData, loadData, loadError, loading, readPairs } from './public-data.js';

const results = $('results');
const summary = $('summary');
const message = $('data-status');
const retry = $('analysis-retry');
const flags = { include_cover: $('include-cover'), lyrics: $('pair-lyrics'), composition: $('pair-composition'), include_self: $('include-self') };
const evidenceKeys = { lyricist_id: null, composer_id: null, partner_id: null };
let request = 0;
const syncPeriod = mountPeriod(render);

function change(patch, keepPosition = true) {
  update({ ...evidenceKeys, ...patch }, { keepPosition });
  render(keepPosition);
}

function resetAnalysis() {
  update({ ...evidenceKeys, tab: null, mode: null, creator_id: null, lyrics: null,
    composition: null, include_self: null, include_cover: null }, { replace: true });
  scrollTo(0, 0);
  return render();
}

const syncTabs = tabs(document.querySelector('[role=tablist]'), state().tab, tab => {
  if (tab === state().tab) return;
  change({ tab, creator_id: null, lyrics: null, composition: null, include_self: null, mode: null }, false);
});
$('pair-mode').addEventListener('click', event => {
  const mode = event.target.closest('[data-mode]')?.dataset.mode;
  if (!mode || mode === (state().mode ?? 'all')) return;
  change({ mode });
});
const syncPicker = mountCreatorPicker(creator_id => change({
  creator_id, ...(state().tab === 'pairs' && { mode: state().mode ?? 'all' }), ...(!creator_id && { lyrics: null, composition: null })
}));
$('pair-clear').addEventListener('click', () => change({ creator_id: null, lyrics: null, composition: null }));
for (const [key, control] of Object.entries(flags)) {
  control.addEventListener('change', () => change({ [key]: control.checked ? '1' : key === 'include_self' ? '0' : null }));
}

async function render(restore = false, originalParams) {
  const token = ++request;
  let current = state();
  const raw = originalParams ?? new URLSearchParams(location.search);
  const hasEvidence = Object.keys(evidenceKeys).some(key => raw.has(key));
  retry.hidden = true;
  for (const [key, control] of Object.entries(flags)) control.checked = key === 'include_self' ? current[key] !== '0' : current[key] === '1';
  const pairs = current.tab === 'pairs';
  const directed = pairs && current.mode === 'lyrics_composition';
  if (hasEvidence) {
    const validEvidence = directed
      ? current.lyricist_id && current.composer_id && !raw.has('partner_id')
      : !pairs && current.creator_id && current.partner_id && !raw.has('lyricist_id') && !raw.has('composer_id');
    if (!validEvidence) return resetAnalysis();
  }
  syncTabs(current.tab);
  $('pair-mode').hidden = !pairs;
  for (const button of $('pair-mode').querySelectorAll('button')) button.setAttribute('aria-pressed', button.dataset.mode === (current.mode ?? 'all'));
  $('analysis-heading').textContent = directed ? '作詞 × 作曲' : pairs ? '全担当区分の組み合わせ' : '共同制作の多い作家';
  $('picker-label').textContent = pairs ? '対象作家（任意）' : '分析対象作家';
  $('pair-filters').hidden = !directed;
  $('collaboration-note').hidden = directed;
  status($('analysis-notice'), '');
  const kind = directed ? 'rankings' : 'songs';
  const source = `${kind}/${current.artist_id}/${current.tab}`;
  const filter = [current.include_cover ?? '0', current.year_from, current.year_to].join(':');
  if (results.dataset.source !== source || results.dataset.cover !== filter) {
    results.replaceChildren();
    summary.textContent = $('pair-condition').textContent = '';
    status(message, loading);
    if (results.dataset.source !== source) syncPicker(new Map());
  }
  try {
    const [data, rankings, catalog] = await Promise.all([
      loadData(kind, current.artist_id),
      directed ? null : loadData('rankings', current.artist_id)
      , loadData('songs', current.artist_id)
    ]);
    const readings = creatorReadings(directed ? data : rankings);
    if (token !== request) return;
    syncPeriod(catalog.works, readCoverScope(directed ? data : rankings));
    current = state();
    const dates = periodIndex(catalog.works);
    const published = directed ? readPairs(data) : [];
    const creators = directed ? new Map(published.flatMap(row => [
      [row.lyricist_creator_id, row.lyricist_name], [row.composer_creator_id, row.composer_name]
    ])) : collaborationIndex(data.works).creators;
    if (raw.has('creator_id') && !creators.has(current.creator_id)) {
      if (hasEvidence) return resetAnalysis();
      update({ creator_id: null, lyrics: null, composition: null }, { replace: true });
      current = state();
      status($('analysis-notice'), '指定の作家が見つかりません。');
    }
    if (directed && !current.creator_id && (current.lyrics || current.composition)) {
      update({ lyrics: null, composition: null }, { replace: true });
      current = state();
    }
    for (const [key, control] of Object.entries(flags)) control.checked = key === 'include_self' ? current[key] !== '0' : Boolean(current[key]);
    flags.lyrics.disabled = flags.composition.disabled = !current.creator_id;
    syncPicker(new Map([...creators].map(([id, name]) => [id, creatorName(id, name, readings)])), current.creator_id);
    const scope = current.include_cover ? null : readCoverScope(directed ? data : rankings);
    const works = directed ? [] : scope ? withoutCoverWorks(data.works, scope) : data.works;
    const model = aggregationModel(directed ? data : rankings, catalog, current);
    if (pairs) {
      const target = current.creator_id ? creatorCollaborations(model, current.creator_id, {
        mode: directed ? 'directed' : 'all', include_self: current.include_self !== '0',
        category: current.lyrics && current.composition ? 'lyrics_composition' : current.lyrics ? 'lyrics' : current.composition ? 'composition' : 'all'
      }) : null;
      const entries = target ? target.entries.map(row => ({ ...row, rank: row.creator_rank }))
        : (directed ? model.directed : model.all).filter(row => current.include_self !== '0' || (directed ? row.lyricist_creator_id !== row.composer_creator_id : row.first !== row.second));
      const roles = current.lyrics && current.composition ? '作詞・作曲の両方'
        : current.lyrics ? '作詞' : current.composition ? '作曲' : '作詞または作曲';
      $('pair-condition').textContent = !directed ? (current.creator_id ? `${creators.get(current.creator_id)}を含む組み合わせ` : '') : current.creator_id
        ? `${creators.get(current.creator_id)}が${roles}を担当した組み合わせ`
        : current.include_self !== '0' ? 'すべての作詞・作曲ペアを表示しています。' : '異なる作家の組み合わせを表示しています。';
      summary.textContent = `${entries.length}組 / 延べ${entries.reduce((count, row) => count + row.work_count, 0)}曲`;
      status(message, entries.length ? '' : (directed && published.length) || current.creator_id
        ? '条件に一致する組み合わせがありません。' + (current.lyrics && current.composition && current.include_self === '0'
          ? '「同一作家の組み合わせを含む」を選択すると対象を表示できます。' : '') : emptyData);
      results.replaceChildren(...entries.map(row => pairRow(row, current.artist_id, undefined, readings)));
      if (directed && hasEvidence && entries.some(row => row.lyricist_creator_id === current.lyricist_id && row.composer_creator_id === current.composer_id)) {
        location.replace(collaborationLink(current.lyricist_id, current.composer_id, current.artist_id, '').href);
        return;
      }
    } else {
      $('pair-condition').textContent = '';
      const analysis = analyzeCollaborators(works, current.creator_id);
      const entries = periodEntries(analysis.entries, dates, current);
      const ranked = periodEntries((rankings.categories.all.entries).filter(row => row.creator_id === current.creator_id).map(row => ({ ...row, works: row.works.filter(w => !scope || !scope.work_ids.includes(w.work_id)) })), dates, current);
      const assigned = ranked[0]?.work_count ?? 0;
      summary.textContent = current.creator_id ? `担当作品数：${assigned}作品 · 共同制作作家数：${entries.length}作家` : '';
      status(message, !creators.size ? emptyData : !current.creator_id ? '分析する作家を選択してください。'
        : !entries.length ? '共同制作相手が見つかりません。' : '');
      results.replaceChildren(...entries.map(row => collaboratorRow(row, current.creator_id, current.artist_id, entries[0].work_count)));
      if (hasEvidence && entries.some(row => row.creator_id === current.partner_id)) {
        location.replace(collaborationLink(current.creator_id, current.partner_id, current.artist_id, '').href);
        return;
      }
    }
    if (hasEvidence) return resetAnalysis();
    results.dataset.source = source;
    results.dataset.cover = filter;
  } catch {
    if (token !== request) return;
    status(message, loadError);
    retry.hidden = false;
    delete results.dataset.source;
    results.replaceChildren();
    summary.textContent = $('pair-condition').textContent = '';
    syncPicker(new Map());
  }
  if (restore) restorePosition();
}

const initialQuery = new URLSearchParams(location.search);
setupArtist(render);
retry.addEventListener('click', async () => {
  const current = state();
  invalidateData('rankings', current.artist_id);
  invalidateData('songs', current.artist_id);
  await render();
  if (retry.hidden && document.activeElement === document.body) flags.include_cover.focus();
});
render(true, initialQuery);
