import { periodIndex, periodEntries } from './period-filter.js';
import { buildCreatorRoleIndex, ROLE_LABELS } from "./creator-roles.js";
import { compareWorkDates } from "./song-catalog-model.js";

export const categoryIds = ["all", "lyrics", "composition", "lyrics_composition", "arrangement"];
export const publishedArtistId = "G00001";


export function readCreatorRankings(data, artistId) {
  if (data?.artist?.artist_id !== artistId || typeof data.artist.name !== "string") {
    throw new Error("Invalid ranking artist");
  }
  // Only validate the public reader contract. CSV validation stays in the build.
  for (const id of categoryIds) {
    const category = data.categories?.[id];
    if (typeof category?.label !== "string" || !Array.isArray(category.entries)) throw new Error("Invalid ranking category");
    const seenCreators = new Set();
    for (const entry of category.entries) {
      if (!entry || typeof entry.creator_name !== "string" || typeof entry.creator_id !== "string" || !entry.creator_id.trim() ||
          (entry.name_kana != null && typeof entry.name_kana !== "string") ||
          !Number.isInteger(entry.rank) || !Array.isArray(entry.works) || entry.work_count !== entry.works.length ||
          seenCreators.has(entry.creator_id) || new Set(entry.works.map(work => work?.work_id)).size !== entry.works.length ||
          entry.works.some(work => !work || typeof work.title !== "string" || typeof work.work_id !== "string" || !work.work_id.trim())) throw new Error("Invalid ranking entry");
      seenCreators.add(entry.creator_id);
    }
  }
  const roleIndex = buildCreatorRoleIndex(data.categories);
  for (const id of categoryIds) {
    for (const entry of data.categories[id].entries) {
      if (id === "all") {
        if (entry.works.some(work => !Array.isArray(work.roles) || !work.roles.length ||
            work.roles.some(role => typeof role !== "string" || !role.trim() || role === "all") ||
            !Array.isArray(work.song_ids) || !work.song_ids.length ||
            work.song_ids.some(songId => typeof songId !== "string" || !songId.trim()))) {
          throw new Error("Invalid all-role evidence");
        }
        continue;
      }
      if (entry.works.some(work => !roleIndex.get(entry.creator_id)?.has(work.work_id))) {
        throw new Error("Missing creator role evidence");
      }
    }
  }
  return data;
}

export function readListState(params) {
  const view = params.get("view");
  const category = params.get("category");
  return {
    view: ["ranking", "pairs"].includes(view) ? view : "search",
    category: categoryIds.includes(category) ? category : "all",
    q: params.get("q") ?? ""
  };
}

export function listParams({ view, category, q }) {
  const params = new URLSearchParams();
  if (view !== "search") params.set("view", view);
  if (category !== "all") params.set("category", category);
  if (q) params.set("q", q);
  return params;
}

export { searchCreators as findCreators } from "./creator-name.js";

export function getCreatorDetail(rankings, catalog, creatorId, creators = new Map()) {
  const creator = rankings.categories.all.entries.find(entry => entry.creator_id === creatorId);
  if (!creator && !creators.has(creatorId)) return null;
  const dates = new Map(catalog.works.flatMap(work => work.songs.map(song => [song.song_id, song.release_date])));
  const works = (creator?.works ?? []).map(work => ({
    ...work,
    first_release_date: work.song_ids.map(id => dates.get(id)).sort()[0] ?? null
  })).sort(compareWorkDates);
  const rows = categoryIds.map(id => {
    const { label, entries } = rankings.categories[id];
    const entry = entries.find(item => item.creator_id === creatorId);
    return { label, rank: entry?.rank ?? null, workCount: entry?.work_count ?? 0 };
  });
  const index = periodIndex(catalog.works);
  const activeYears = categoryIds.flatMap(id => (rankings.categories[id].entries.find(e => e.creator_id === creatorId)?.works ?? [])
    .map(work => Math.min(...work.song_ids.map(id => index.get(id)))));
  const years = activeYears.length ? Array.from({ length: Math.max(...activeYears) - Math.min(...activeYears) + 1 }, (_, i) => Math.min(...activeYears) + i) : [];
  const yearly = categoryIds.map(id => years.map(year => periodEntries(
    rankings.categories[id].entries.filter(e => e.creator_id === creatorId), index,
    { year_from: year, year_to: year })[0]?.work_count ?? 0));
  return { years, yearly, name: creator?.creator_name ?? creators.get(creatorId), total: creator?.work_count ?? 0, works, rows };
}

export function filterCreatorWorks(works, role) {
  if (role === "all") return works;
  return works.filter(work => role === "other"
    ? work.roles.some(value => !Object.hasOwn(ROLE_LABELS, value))
    : work.roles.includes(role));
}
