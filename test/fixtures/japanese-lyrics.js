import { CANONICAL_TABLES } from '../../src/canonical-schema.js';
import { completeRow } from './csv-edit.js';

// Synthetic canonical data; never written to the repository's data/ or staging/.
export function japaneseLyricsTables() {
  const tables = Object.fromEntries(CANONICAL_TABLES.map(t => [t.name, []]));
  const row = completeRow;
  tables.artists = [row('artists', { artist_id: 'G00001', name: '訳詞テスト', type: 'group' })];
  tables.works = [1, 2].map(i => row('works', { work_id: `W0000${i}`, title: `訳詞作品${i}` }));
  tables.creators = ['日本語担当', '原詞担当', '兼任担当', '英語担当', 'ブラス担当', '編曲担当'].map((name, i) =>
    row('creators', { creator_id: `C0000${i + 1}`, name, name_kana: i === 0 ? 'にほんごたんとう' : '' }));
  tables.songs = [1, 2, 3].map((i) => row('songs', {
    song_id: `J0000${i}`, work_id: i === 3 ? 'W00002' : 'W00001', title: `訳詞音源${i}`,
    version_type: i === 3 ? 'cover' : i === 2 ? 'other' : 'original', release_date: `${2019 + i}-01-01`
  }));
  tables.song_artists = tables.songs.map(s => row('song_artists', { song_id: s.song_id, artist_id: 'G00001', role: 'primary', credit_order: '1' }));
  const credit = (song, creator, role, order = '1') => row('song_creators', {
    song_id: `J0000${song}`, creator_id: `C0000${creator}`, role,
    credit_name: tables.creators[creator - 1].name, credit_order: order
  });
  tables.song_creators = [credit(1, 1, 'japanese_lyrics'), credit(2, 1, 'japanese_lyrics'), credit(3, 1, 'japanese_lyrics'),
    credit(1, 2, 'lyrics'), credit(1, 2, 'composition'), credit(1, 3, 'composition', '2'), credit(1, 3, 'japanese_lyrics', '2'),
    credit(1, 4, 'english_lyrics'), credit(1, 5, 'brass_arrangement'), credit(1, 6, 'arrangement')];
  return tables;
}
