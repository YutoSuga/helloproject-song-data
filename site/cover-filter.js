const byId = (left, right) => left.localeCompare(right, 'en');

export function withoutCoverWorks(works, scope) {
  const covered = new Set(scope.work_ids);
  return works.filter(work => !covered.has(work.work_id));
}

function filterEntries(entries, scope, compareIds) {
  const covered = new Set(scope.work_ids);
  const filtered = entries.flatMap(row => {
    const works = row.works.filter(work => !covered.has(work.work_id));
    return works.length ? [{ ...row, works, work_count: works.length }] : [];
  }).sort((left, right) => right.work_count - left.work_count || compareIds(left, right));
  let rank = 0;
  return filtered.map((row, index) => {
    if (row.work_count !== filtered[index - 1]?.work_count) rank = index + 1;
    return { ...row, rank };
  });
}

export function readCoverScope(data) {
  const scope = data.cover_scope;
  const totals = data.summary;
  const validCount = value => Number.isSafeInteger(value) && value >= 0;
  if (!Array.isArray(scope?.work_ids) || new Set(scope.work_ids).size !== scope.work_ids.length ||
      scope.work_ids.some(id => !/^W\d{5}$/.test(id)) ||
      !validCount(scope.song_count) || !validCount(totals?.primary_song_count) ||
      !validCount(totals?.target_work_count) || scope.song_count < scope.work_ids.length ||
      scope.song_count > totals.primary_song_count || scope.work_ids.length > totals.target_work_count) {
    throw new Error('Invalid cover scope');
  }
  return scope;
}

export function pairsWithoutCovers(entries, scope) {
  return filterEntries(entries, scope, (left, right) =>
    byId(left.lyricist_creator_id, right.lyricist_creator_id) ||
    byId(left.composer_creator_id, right.composer_creator_id));
}

export function rankingsWithoutCovers(data) {
  const scope = readCoverScope(data);
  return {
    ...data,
    summary: {
      primary_song_count: data.summary.primary_song_count - scope.song_count,
      target_work_count: data.summary.target_work_count - scope.work_ids.length
    },
    categories: Object.fromEntries(Object.entries(data.categories).map(([key, category]) => [
      key, { ...category, entries: filterEntries(category.entries, scope, (left, right) => byId(left.creator_id, right.creator_id)) }
    ]))
  };
}
