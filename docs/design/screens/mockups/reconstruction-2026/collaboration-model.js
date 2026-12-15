import { periodEntries } from '../../../../../site/period-filter.js';
import { pairsWithoutCovers, withoutCoverWorks } from '../../../../../site/cover-filter.js';
import { allCollaborations } from '../../../../../site/collaborators.js';
import { rankVisiblePairs } from '../../../../../site/pair-analysis.js';

export function overallPairs({ raw, works, dates, state, directed, includeSelf }) {
  if (!directed) {
    const scope = state.include_cover ? works : withoutCoverWorks(works, raw.cover_scope);
    return periodEntries(allCollaborations(scope), dates, state);
  }
  const published = raw.lyrics_composition_pairs.entries;
  const scope = state.include_cover ? published : pairsWithoutCovers(published, raw.cover_scope);
  // Only the self-pair switch affects the population used for ranking.
  return rankVisiblePairs(periodEntries(scope, dates, state), {
    include_self: includeSelf ? '1' : null,
  }).map(row => ({
    ...row, first: row.lyricist_creator_id, second: row.composer_creator_id,
  }));
}

export function forCreator(overall, { target, directed, lyricist, composer, raw, dates, state }) {
  if (!target) return { rows: overall };
  const rows = overall.filter(({ first, second }) =>
    (first === target || second === target) &&
    (!directed || ((!lyricist || first === target) && (!composer || second === target))));
  // Keep the original all-role first participation year independent of pair evidence.
  const entry = raw.categories.all.entries.find(row => row.creator_id === target);
  const evidence = entry ? [{ ...entry, works: entry.works.filter(work =>
    state.include_cover || !raw.cover_scope.work_ids.includes(work.work_id)) }] : [];
  const assigned = periodEntries(evidence, dates, state)[0]?.work_count ?? 0;
  const partners = new Set(rows.map(row => row.first === target ? row.second : row.first));
  partners.delete(target);
  return { rows, assigned, partners: partners.size };
}
