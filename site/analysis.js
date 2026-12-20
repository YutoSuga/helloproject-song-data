import { mountInfoDialog } from './info-dialog.js';
import { renderCollaborations } from './collaboration-list.js';
import { aggregationModel, creatorCollaborations } from './creator-comparison-model.js';
import { mountPeriod } from './period-controls.js';
import { readCoverScope } from './cover-filter.js';
import { creatorName, creatorReadings } from './creator-name.js';
import { $, restorePosition, setupArtist, state, status, update } from './common.js';
import { mountCreatorPicker } from './creator-picker.js';
import { collaborationLink } from './ranking-view.js';
import { emptyData, invalidateData, loadData, loadError, loading, readPairs } from './public-data.js';

// Retire the old creator-analysis tab before normal controls start writing state.
if (state().tab === 'creator') update({tab:'pairs',mode:'all'},{replace:true});

const help = document.createElement('button'); help.type='button'; help.textContent='ⓘ';help.className='aggregation-help';
const helpText = $('collaboration-note').textContent;
$('collaboration-note').remove();
const resultHeading = document.querySelector('.results-pane > summary');
function setResultHeading(text) { resultHeading.replaceChildren(document.createTextNode(text+' '),help); }
help.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();});
mountInfoDialog(help,'共同制作の集計方法について',helpText);
setResultHeading('全担当区分の組み合わせ');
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

$('pair-mode').addEventListener('click', event => {
  const mode = event.target.closest('[data-mode]')?.dataset.mode;
  if (!mode || mode === (state().mode ?? 'all')) return;
  change({ mode, category: null, lyrics: null, composition: null });
});
$('target-role').addEventListener('change', () => { const role = $('target-role').value; change({category:role,lyrics:['lyrics','lyrics_composition'].includes(role)?'1':null,composition:['composition','lyrics_composition'].includes(role)?'1':null}); });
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
  const pairs = true;
  const directed = pairs && current.mode === 'lyrics_composition';
  $('target-role').querySelector('[value=arrangement]').hidden = directed;
  if (directed && current.category === 'arrangement') { update({category:null},{replace:true}); current = state(); }
  if (hasEvidence) {
    const validEvidence = directed
      ? current.lyricist_id && current.composer_id && !raw.has('partner_id')
      : !pairs && current.creator_id && current.partner_id && !raw.has('lyricist_id') && !raw.has('composer_id');
    if (!validEvidence) return resetAnalysis();
  }

  $('pair-mode').hidden = !pairs;
  for (const button of $('pair-mode').querySelectorAll('button')) button.setAttribute('aria-pressed', button.dataset.mode === (current.mode ?? 'all'));
  $('analysis-heading').textContent = directed ? '作詞 × 作曲' : pairs ? '全担当区分の組み合わせ' : '共同制作の多い作家';
  $('picker-label').textContent = pairs ? '対象作家（任意）' : '分析対象作家';
  $('pair-filters').hidden = false;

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
    const published = directed ? readPairs(data) : [];
    const creators = new Map((directed ? data : rankings).categories.all.entries.map(row => [row.creator_id,row.creator_name]));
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
    const model = aggregationModel(directed ? data : rankings, catalog, current);
    const category = $('target-role').value = current.category ?? (current.lyrics && current.composition ? 'lyrics_composition' : current.lyrics ? 'lyrics' : current.composition ? 'composition' : 'all');
    $('target-role').disabled = !current.creator_id;
    $('target-role').parentElement.hidden = !current.creator_id;
    const target = current.creator_id ? creatorCollaborations(model,current.creator_id,{mode:directed?'directed':'all',category,include_self:current.include_self !== '0'}) : null;
    const entries = target ? target.entries : (directed ? model.directed : model.all).filter(row => current.include_self !== '0' || (directed ? row.lyricist_creator_id !== row.composer_creator_id : row.first !== row.second));
    const label = current.creator_id ? creators.get(current.creator_id) : '';
    const role = {all:'',lyrics:'作詞',composition:'作曲',lyrics_composition:'作詞・作曲の両方',arrangement:'編曲'}[category];
    const description = label ? role ? `${label}が${role}を担当した組み合わせ` : `${label}の共同制作の組み合わせ` : directed ? '作詞と作曲の組み合わせ' : '全担当区分の組み合わせ';
    $('analysis-heading').textContent = description;
    setResultHeading(description);
    $('analysis-heading').hidden = true;
    $('pair-condition').textContent = target ? `${label}の提供曲数：${target.assigned}曲 · 共同制作作家数：${target.partner_ids.length}人` : '';
    summary.textContent = `絞り込み結果：${entries.length}組 / 延べ${entries.reduce((n,row)=>n+row.work_count,0)}曲`;
    status(message,entries.length ? '' : '条件に一致する組み合わせがありません。');
    renderCollaborations(results, entries, {creators,target,directed,artist:current.artist_id,targetId:current.creator_id,readings});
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
