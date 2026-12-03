// Resolve dates from full artist data before filtering any evidence.
export function periodIndex(works) {
  const dates = new Map();
  for (const work of works) for (const song of work.songs) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(song.release_date ?? '')) throw new Error(`Missing release date: ${song.song_id}`);
    dates.set(song.song_id, Number(song.release_date.slice(0, 4)));
  }
  return dates;
}
export const inPeriod = (year, state) => (!state.year_from || year >= Number(state.year_from)) && (!state.year_to || year <= Number(state.year_to));
export function periodEntries(entries, dates, state) {
  const rows = entries.flatMap(row => {
    const works = row.works.filter(work => inPeriod(Math.min(...work.song_ids.map(id => {
      if (!dates.has(id)) throw new Error(`Missing song: ${id}`);
      return dates.get(id);
    })), state));
    return works.length ? [{ ...row, works, work_count: works.length }] : [];
  }).sort((a, b) => b.work_count - a.work_count); // stable: retain existing ID tie order
  let rank;
  return rows.map((row, i) => {
    if (row.work_count !== rows[i - 1]?.work_count) rank = i + 1;
    return { ...row, rank };
  });
}
export function periodRankings(data, works, state) {
  const dates = periodIndex(works);
  return { ...data, categories: Object.fromEntries(Object.entries(data.categories).map(([key, category]) =>
    [key, { ...category, entries: periodEntries(category.entries, dates, state) }])),
  summary: {
    target_work_count: works.filter(w => inPeriod(Math.min(...w.songs.map(s => dates.get(s.song_id))), state)).length,
    primary_song_count: works.flatMap(w => w.songs).filter(s => inPeriod(dates.get(s.song_id), state)).length
  } };
}
