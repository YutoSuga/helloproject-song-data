// Shared, DOM-independent projections of the canonical-derived public data.
import { allCollaborations, pairKey } from './collaborators.js';
import { analyzeCreatorPairs } from './pair-analysis.js';
import { categoryIds } from './creator-catalog-model.js';
import { periodIndex, periodEntries, inPeriod } from './period-filter.js';
import { pairsWithoutCovers, rankingsWithoutCovers, withoutCoverWorks } from './cover-filter.js';

export function aggregationModel(rankings, catalog, condition = {}) {
  const dates = periodIndex(catalog.works);
  const include = condition.include_cover === true || condition.include_cover === '1';
  const source = include ? rankings : rankingsWithoutCovers(rankings);
  const works = include ? catalog.works : withoutCoverWorks(catalog.works, rankings.cover_scope);
  return {
    collaborationEvidence: allCollaborations(works),
    categoryEvidence: source.categories, dates, condition,
    categories: Object.fromEntries(categoryIds.map(id => [id, periodEntries(source.categories[id].entries, dates, condition)])),
    all: periodEntries(allCollaborations(works), dates, condition),
    directed: periodEntries(include ? rankings.lyrics_composition_pairs.entries : pairsWithoutCovers(rankings.lyrics_composition_pairs.entries, rankings.cover_scope), dates, condition)
  };
}

export function creatorCollaborations(model, creatorId, { mode = 'all', category = 'all', include_self = true } = {}) {
  let source = mode === 'all' ? model.all : model.directed;
  if (mode === 'all' && category !== 'all') {
    // Category evidence already encodes the existing same-Song AND rules.
    // Filter full-history pair evidence before determining its first qualifying year.
    const songs = new Set((model.categoryEvidence[category].entries.find(row => row.creator_id === creatorId)?.works ?? []).flatMap(work => work.song_ids));
    const globals = new Map(model.all.map(row => [pairKey(row.first, row.second), row.rank]));
    const candidates = model.collaborationEvidence.filter(row => row.first === creatorId || row.second === creatorId).map(row => ({
      ...row, works: row.works.map(work => ({ ...work, song_ids: work.song_ids.filter(id => songs.has(id)) })).filter(work => work.song_ids.length)
    }));
    source = periodEntries(candidates, model.dates, model.condition).map(row => ({
      ...row, global_rank: globals.get(pairKey(row.first, row.second)) ?? null
    }));
  }
  const ranked = mode === 'all' ? source.filter(row => row.first === creatorId || row.second === creatorId)
    : analyzeCreatorPairs(source.map(row => ({ ...row, global_rank: row.rank })), creatorId, ['lyrics', 'lyrics_composition'].includes(category), ['composition', 'lyrics_composition'].includes(category)).entries;
  let rank;
  const entries = ranked.map((row, i) => {
    if (row.work_count !== ranked[i - 1]?.work_count) rank = i + 1;
    const partner_id = mode === 'all' ? (row.first === creatorId ? row.second : row.first)
      : (row.lyricist_creator_id === creatorId ? row.composer_creator_id : row.lyricist_creator_id);
    return { ...row, global_rank: Object.hasOwn(row, 'global_rank') ? row.global_rank : row.rank, creator_rank: rank, partner_id };
  }).filter(row => include_self !== false && include_self !== '0' || row.partner_id !== creatorId);
  return {
    entries,
    assigned: model.categories[category].find(row => row.creator_id === creatorId)?.work_count ?? 0,
    partner_ids: [...new Set(entries.map(row => row.partner_id))],
    pair_count: entries.length,
    total_work_count: entries.reduce((n, row) => n + row.work_count, 0)
  };
}

export const topThree = (entries, ties = false) => ties ? entries.filter(row => (row.creator_rank ?? row.rank) <= 3) : entries.slice(0, 3);
const metric = row => ({ rank: row?.rank ?? null, work_count: row?.work_count ?? 0, works: row?.works ?? [] });
export function coverDifference(excluded, included) {
  const without = metric(excluded), withCover = metric(included);
  return { excluded: without, included: withCover, additional_cover_count: withCover.work_count - without.work_count };
}

export function yearlyCreator(rankings, catalog, creatorId, condition = {}, years) {
  const dates = periodIndex(catalog.works);
  const allYears = [...dates.values()];
  const axis = years ?? (allYears.length ? Array.from({ length: Math.max(...allYears) - Math.min(...allYears) + 1 }, (_, i) => Math.min(...allYears) + i) : []);
  const excluded = rankingsWithoutCovers(rankings);
  return { years: axis, categories: Object.fromEntries(categoryIds.map(id => {
    const entries = rankings.categories[id].entries.filter(row => row.creator_id === creatorId);
    const without = excluded.categories[id].entries.filter(row => row.creator_id === creatorId);
    const cells = axis.map(year => {
      if (!inPeriod(year, condition)) return { year, in_period: false, included: null, excluded: null, additional_cover_count: null };
      const state = { year_from: year, year_to: year };
      const included = periodEntries(entries, dates, state)[0]?.work_count ?? 0;
      const excluded = periodEntries(without, dates, state)[0]?.work_count ?? 0;
      return { year, in_period: true, included, excluded, additional_cover_count: included - excluded };
    });
    return [id, { cells, included_total: cells.reduce((n, c) => n + (c.included ?? 0), 0), excluded_total: cells.reduce((n, c) => n + (c.excluded ?? 0), 0) }];
  })) };
}

export function creatorDetailMetrics(rankings, catalog, creatorId) {
  const excluded = aggregationModel(rankings, catalog);
  const included = aggregationModel(rankings, catalog, { include_cover: true });
  const partners = creatorCollaborations(excluded, creatorId).entries;
  const withPartners = creatorCollaborations(included, creatorId).entries;
  return {
    categories: Object.fromEntries(categoryIds.map(id => [id, coverDifference(excluded.categories[id].find(r => r.creator_id === creatorId), included.categories[id].find(r => r.creator_id === creatorId))])),
    yearly: yearlyCreator(rankings, catalog, creatorId),
    top3: topThree(partners, true).map(row => ({ ...row, ...coverDifference({ ...row, rank: row.creator_rank }, withPartners.map(r => ({ ...r, rank: r.creator_rank })).find(r => r.partner_id === row.partner_id)) }))
  };
}

export function collaborationDetailMetrics(rankings, catalog, first, second) {
  const excluded = aggregationModel(rankings, catalog), included = aggregationModel(rankings, catalog, { include_cover: true });
  const allPair = model => model.all.find(row => pairKey(row.first, row.second) === pairKey(first, second));
  const direction = (model, a, b) => model.directed.find(row => row.lyricist_creator_id === a && row.composer_creator_id === b);
  return {
    all: coverDifference(allPair(excluded), allPair(included)),
    directed: (first === second ? [[first, second]] : [[first, second], [second, first]]).map(([a, b]) => ({ lyricist_id: a, composer_id: b, ...coverDifference(direction(excluded, a, b), direction(included, a, b)) })),
    creators: [...new Set([first, second])].map(id => {
      const find = model => { const row = creatorCollaborations(model, id).entries.find(r => r.partner_id === (id === first ? second : first)); return row && { ...row, rank: row.creator_rank }; };
      return { creator_id: id, ...coverDifference(find(excluded), find(included)) };
    })
  };
}

export function compareCreators(rankings, catalog, first, second, condition = {}) {
  if (first === second) throw new Error('Comparison requires distinct creators');
  const model = aggregationModel(rankings, catalog, condition);
  const creators = [first, second].map(id => {
    const collaborations = creatorCollaborations(model, id);
    return { creator_id: id, categories: Object.fromEntries(categoryIds.map(category => [category, metric(model.categories[category].find(row => row.creator_id === id))])),
      yearly: yearlyCreator(rankings, catalog, id, condition), collaborations, top3: topThree(collaborations.entries, true) };
  });
  const [a, b] = creators.map(row => row.categories.all.works);
  const aIds = new Set(a.map(w => w.work_id)), bIds = new Set(b.map(w => w.work_id));
  const bPartners = new Set(creators[1].collaborations.partner_ids);
  return { creators, common_partner_ids: creators[0].collaborations.partner_ids.filter(id => bPartners.has(id)),
    collaboration: model.all.find(row => pairKey(row.first, row.second) === pairKey(first, second)) ?? null,
    works: { first_only: a.filter(w => !bIds.has(w.work_id)), common: a.filter(w => bIds.has(w.work_id)), second_only: b.filter(w => !aIds.has(w.work_id)) } };
}
