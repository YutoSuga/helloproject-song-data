export function coverScope(data, artistId) {
  const primaryIds = new Set(data.songArtists
    .filter(row => row.artist_id === artistId && row.role === 'primary')
    .map(row => row.song_id));
  const primary = data.songs.filter(song => primaryIds.has(song.song_id));
  const covered = new Set(primary.filter(song => song.version_type === 'cover').map(song => song.work_id));
  const ambiguous = primary.filter(song => covered.has(song.work_id) && song.version_type === 'original');
  if (ambiguous.length) {
    throw new Error(`Mixed original and cover for ${artistId}: ${ambiguous.map(song => `${song.work_id}/${song.song_id}`).join(', ')}`);
  }
  return {
    work_ids: [...covered].sort(),
    song_count: primary.filter(song => covered.has(song.work_id)).length
  };
}
