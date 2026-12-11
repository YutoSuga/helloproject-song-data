import { byClass, clean, firstClass, hasClass, parseHtml } from "./html.js";

const audioMedia = new Set(["CD", "STREAMING", "DIGITAL", "ANALOG", "MD"]);
const videoMedia = new Set(["BD", "BLU-RAY", "DVD", "VHS"]);
const instrumental = /[（(]\s*(?:instrumental|inst\.?|カラオケ)\s*[)）]\s*$/i;
export const isInstrumental = (title) => instrumental.test(title);
const dateValue = (value) => {
  const match = value.match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})$/);
  if (!match) throw new Error(`Invalid release date: ${value}`);
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
};
function creditsFor(item) {
  const credits = Object.fromEntries(["lyrics", "composition", "arrangement", "performer"].map((key) => [key, { raw: null, names: [] }]));
  const add = (key, raw, name) => {
    credits[key] ??= { raw: null, names: [] };
    credits[key].raw = credits[key].raw ? `${credits[key].raw} / ${raw}` : raw;
    if (name) credits[key].names.push(name);
  };
  for (const span of byClass(firstClass(item, "TrackListItem__notes") ?? item, "pr-[1em]")) {
    const raw = clean(span);
    const match = raw.match(/^(日本語詞|英語詞|作詞|作曲|編曲|歌|出演)\s*[：:]\s*(.+)$/);
    if (!match) continue;
    const key = { 作詞: "lyrics", 日本語詞: "japanese_lyrics", 英語詞: "english_lyrics", 作曲: "composition", 編曲: "arrangement", 歌: "performer", 出演: "performer" }[match[1]];
    // Only an explicit translated-lyrics label delimits a role. A/B remains one
    // observed name, not two inferred people. Preserve the entire lyrics raw.
    const labels = ["lyrics", "japanese_lyrics", "english_lyrics"].includes(key)
      ? [...match[2].matchAll(/(?:^|[/／、,;；]\s*|\s+)(日本語詞|英語詞)\s*[：:]\s*/g)] : [];
    add(key, raw, labels.length ? match[2].slice(0, labels[0].index).trim() : match[2]);
    for (const [index, label] of labels.entries()) {
      const start = label.index + label[0].length;
      const end = labels[index + 1]?.index ?? match[2].length;
      const name = match[2].slice(start, end).trim();
      const translatedRaw = match[2].slice(label.index + label[0].indexOf(label[1]), end).trim();
      add(label[1] === "日本語詞" ? "japanese_lyrics" : "english_lyrics", translatedRaw, name);
    }
  }
  return credits;
}
export function parseReleaseDetail(html, release, config) {
  const root = parseHtml(html);
  const head = firstClass(root, "ReleaseHead");
  const title = clean(firstClass(head, "ReleaseHead__mainName"));
  const type = clean(firstClass(head, "StatusLabel--category"));
  const artistNodes = firstClass(head, "ReleaseHead__mainTitle")?.children?.filter?.((n) => n?.attrs?.class === "paragraph-sm") ?? [];
  const artist = clean(artistNodes.at(-1));
  const details = firstClass(head, "ReleaseHead__mainDetails");
  const date = byClass(head, "ReleaseHead__mainDetails").flatMap((n) => {
    const dls = n.children.filter((x) => x?.tag === "dl");
    return dls.filter((dl) => clean(dl.children.find((x) => x?.tag === "dt")).startsWith("発売日"))
      .map((dl) => clean(dl.children.find((x) => x?.tag === "dd")));
  })[0];
  if (!title || !type || !artist || !date || !details || type !== release.type) throw new Error(`Release detail missing or changed: ${release.url}`);
  const editions = byClass(root, "ReleaseEdition");
  if (!editions.length) throw new Error(`No release editions: ${release.url}`);
  const tracks = [];
  const counts = { audioTracks: 0, instrumentalExcluded: 0, videoExcluded: 0 };
  let emptyAudioSections = 0;
  let audioSections = 0;
  for (const [editionIndex, edition] of editions.entries()) {
    const editionName = clean(firstClass(edition, "ReleaseEdition__name")) || `edition-${editionIndex}`;
    const discs = byClass(edition, "TrackList").flatMap((list) => byClass(list, "TrackList__inner"));
    if (!discs.length) throw new Error(`No media sections: ${release.url}`);
    for (const [discIndex, disc] of discs.entries()) {
      const headline = firstClass(disc, "ReleaseEdition__headline");
      const mediaType = clean(firstClass(headline, "ReleaseEdition__mediaType")).toUpperCase();
      if (!audioMedia.has(mediaType) && !videoMedia.has(mediaType)) throw new Error(`Unknown media section ${mediaType}: ${release.url}`);
      if (audioMedia.has(mediaType)) audioSections += 1;
      const productNumber = clean(headline?.children?.find?.((n) => typeof n !== "string" &&
        (n.attrs?.class ?? "").includes("font-figtree") && !/^＜Disc\d+＞$/.test(clean(n)))) || null;
      const items = byClass(disc, "TrackListItem");
      if (!items.length && audioMedia.has(mediaType)) {
        const empty = byClass(disc, "TrackList__content--empty");
        if (empty.length !== 1 || !hasClass(empty[0], "TrackList__content--empty--singleDisc") ||
          !hasClass(empty[0].parent, "toggleTarget") || empty[0].parent.parent !== disc ||
          byClass(disc, "TrackList__group").length || byClass(disc, "TrackList__content").length ||
          clean(empty[0]) !== "収録内容未定") {
          throw new Error(`Audio section has no tracks or verified empty state: ${release.url}`);
        }
        emptyAudioSections += 1;
        continue;
      }
      for (const item of items) {
        if (videoMedia.has(mediaType)) { counts.videoExcluded += 1; continue; }
        counts.audioTracks += 1;
        const trackNumber = Number.parseInt(clean(firstClass(item, "TrackListItem__index")), 10);
        const trackTitle = clean(firstClass(item, "TrackListItem__title"));
        if (!Number.isInteger(trackNumber) || !trackTitle) throw new Error(`Invalid track: ${release.url}`);
        if (isInstrumental(trackTitle)) { counts.instrumentalExcluded += 1; continue; }
        tracks.push({ title: trackTitle, trackNumber, mediaType, editionName, editionIndex, discIndex, productNumber, credits: creditsFor(item) });
      }
    }
  }
  if (!counts.audioTracks && (!audioSections || emptyAudioSections !== audioSections)) {
    throw new Error(`No audio tracks: ${release.url}`);
  }
  return { title, type, artist, date: dateValue(date), tracks, counts,
    officialEmptyAudioRelease: !counts.audioTracks };
}
