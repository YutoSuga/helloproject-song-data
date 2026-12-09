import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseReleaseDetail } from '../src/collector/parse-release-detail.js';
import { artists } from '../src/collector/artists.js';
import { makeCandidate, mergeCandidates } from '../src/collector/merge-candidates.js';
const html = await readFile(new URL('fixtures/release-detail.html', import.meta.url), 'utf8');
const release = { url: 'https://helloproject.com/rosychronicle/release/7611/', type: 'CDシングル' };
const parse = credit => parseReleaseDetail(html.replace('作詞：星部ショウ', credit), release, artists.rosychronicle);

test('standalone Japanese and English labels are optional observed credits without inventing ordinary lyricists', () => {
  for (const [label, key] of [['日本語詞', 'japanese_lyrics'], ['英語詞', 'english_lyrics']]) {
    const credits = parse(`${label}：A/B`).tracks[0].credits;
    assert.deepEqual(credits[key], { raw: `${label}：A/B`, names: ['A/B'] });
    assert.deepEqual(credits.lyrics, { raw: null, names: [] });
    assert.deepEqual(credits.composition.names, ['星部ショウ']);
    assert.deepEqual(credits.arrangement.names, ['大久保薫']);
    assert.deepEqual(credits.performer.names, ['ロージークロニクル']);
  }
  assert(!Object.hasOwn(parse('作詞：A/B').tracks[0].credits, 'japanese_lyrics'));
  assert.deepEqual(parse('作詞：A/B').tracks[0].credits.lyrics.names, ['A/B']);
});

test('explicit embedded translated labels split roles, preserve complete lyrics raw and do not split joint names', () => {
  for (const [raw, original, japanese, english] of [
    ['作詞：Mook Ake Chongmankhong/日本語詞：つんく', 'Mook Ake Chongmankhong', 'つんく', null],
    ['作詞：A/B / 英語詞: C/D', 'A/B', null, 'C/D'],
    ['作詞：A／日本語詞：B/C／英語詞：D/E', 'A', 'B/C', 'D/E'],
    ['作詞：A 日本語詞：B、英語詞：C', 'A', 'B', 'C'],
    ['作詞：A, 日本語詞：B; 英語詞：C', 'A', 'B', 'C']
  ]) {
    const c = parse(raw).tracks[0].credits;
    assert.equal(c.lyrics.raw, raw); assert.deepEqual(c.lyrics.names, [original]);
    if (japanese) assert.deepEqual(c.japanese_lyrics.names, [japanese]);
    if (english) assert.deepEqual(c.english_lyrics.names, [english]);
  }
  const c = parse('作詞：A/日本語詞：B/英語詞：C').tracks[0].credits;
  assert.equal(c.japanese_lyrics.raw, '日本語詞：B'); assert.equal(c.english_lyrics.raw, '英語詞：C');
  const only = parse('作詞：日本語詞：B').tracks[0].credits;
  assert.deepEqual(only.lyrics, { raw: '作詞：日本語詞：B', names: [] });
  assert.deepEqual(only.japanese_lyrics, { raw: '日本語詞：B', names: ['B'] });
});

test('unsupported special labels are not converted and ordinary credits/performer labels remain unchanged', () => {
  for (const label of ['訳詞', '日本語作詞', 'ブラスアレンジ']) {
    const c = parse(`${label}：A`).tracks[0].credits;
    assert.deepEqual(c.lyrics, { raw: null, names: [] });
    assert(!Object.hasOwn(c, 'japanese_lyrics')); assert(!Object.hasOwn(c, 'english_lyrics'));
  }
  assert.deepEqual(parse('作詞：A/訳詞：B').tracks[0].credits.lyrics,
    { raw: '作詞：A/訳詞：B', names: ['A/訳詞：B'] });
  const changed = html.replace('歌：ロージークロニクル', '出演：ロージークロニクル');
  assert.deepEqual(parseReleaseDetail(changed, release, artists.rosychronicle).tracks[0].credits.performer.names, ['ロージークロニクル']);
});

test('optional translation observations merge with legacy candidates without changing identity or administrative confirmations', () => {
  const config = artists.rosychronicle, before = parse('作詞：A/日本語詞：B'), oldDetail = structuredClone(before);
  delete oldDetail.tracks[0].credits.japanese_lyrics;
  oldDetail.tracks[0].credits.lyrics.names = ['A/日本語詞：B'];
  const match = { state: 'no_match', song_ids: [], work_ids: [], confirmed_song_id: null, confirmed_work_id: null };
  const old = makeCandidate(config, release, oldDetail, oldDetail.tracks[0], match, '2026-01-01T00:00:00Z');
  Object.assign(old, { status: 'hold', notes: '確認待ち', custom: 'keep' });
  Object.assign(old.match, { confirmed_song_id: 'R00001', confirmed_work_id: 'W00001', custom: true });
  const observed = makeCandidate(config, release, before, before.tracks[0], match, '2026-02-01T00:00:00Z');
  const snapshot = structuredClone(old);
  const result = mergeCandidates([old], [observed], observed.last_seen_at);
  const [merged] = result.candidates;
  assert.equal(old.candidate_id, observed.candidate_id); assert.deepEqual(old, snapshot);
  assert.equal(result.added, 0); assert.equal(result.rediscovered, 1);
  for (const key of ['status', 'notes', 'detected_at', 'custom']) assert.equal(merged[key], old[key]);
  assert.equal(merged.match.confirmed_song_id, 'R00001'); assert.equal(merged.match.confirmed_work_id, 'W00001');
  assert.equal(merged.match.custom, true); assert.equal(merged.last_seen_at, observed.last_seen_at);
  assert.deepEqual(merged.credits.japanese_lyrics.names, ['B']);
  assert.deepEqual(mergeCandidates([old], [], observed.last_seen_at).candidates[0].credits, old.credits);
});
