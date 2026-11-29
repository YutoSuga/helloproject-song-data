import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { publishedArtists } from '../site/site-state.js';

const scripts = new Set([
  'generate-rankings', 'validate-rankings', 'generate-songs', 'validate-songs'
]);
const [script, artistId, ...extra] = process.argv.slice(2);
if (!scripts.has(script) || extra.length || (artistId !== undefined && !/^G\d{5}$/.test(artistId))) {
  console.error('Usage: run-for-published-artists.js <build or validation script> [artist_id]');
  process.exit(1);
}

const entry = fileURLToPath(new URL(`./${script}.js`, import.meta.url));
const artistIds = artistId === undefined ? Object.keys(publishedArtists) : [artistId];
for (const id of artistIds) {
  const result = spawnSync(process.execPath, [entry, id], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
