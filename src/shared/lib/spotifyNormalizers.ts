import type {
  NormalizedFollowedArtist,
  NormalizedPlaylist,
  NormalizedPlaylistItem,
  NormalizedSavedAlbum,
  NormalizedSavedTrack,
  PlaylistOwnership,
  RawSpotifyArtist,
  RawSpotifyMediaItem,
  RawSpotifyPlaylist,
  RawSpotifyPlaylistItemEntry,
  RawSpotifySavedAlbumEntry,
  RawSpotifySavedTrackEntry,
  RawSpotifyUser,
  SpotifyUserProfile,
} from '@/shared/types/spotify';

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&#x2F;': '/',
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(?:amp|lt|gt|quot|#39|#x27|#x2F);/g,
    (entity) => HTML_ENTITIES[entity] ?? entity
  );
}

export function sanitizePlaylistDescription(description: string): string {
  const collapsed = description.replace(/[\r\n]+/g, ' ').trim();
  if (collapsed.length <= 300) {
    return collapsed;
  }
  return collapsed.slice(0, 297).trimEnd() + '...';
}

export function isLocalUri(uri: string | null | undefined): boolean {
  if (!uri) return true;
  return uri.startsWith('spotify:local:');
}

export function isMosaicCoverUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return url.includes('mosaic.scdn.co');
}

export function classifyPlaylistOwnership(
  ownerId: string,
  collaborative: boolean,
  currentUserId: string
): PlaylistOwnership {
  if (ownerId && ownerId === currentUserId) {
    return 'owned';
  }
  if (collaborative) {
    return 'collaborative';
  }
  return 'followed';
}

export function normalizeUser(raw: RawSpotifyUser): SpotifyUserProfile {
  return {
    id: raw.id,
    displayName: raw.display_name?.trim() || raw.id,
    email: raw.email,
    product: raw.product,
    avatarUrl: raw.images?.[0]?.url ?? null,
    externalUrl: raw.external_urls?.spotify ?? null,
  };
}

export function normalizePlaylist(
  raw: RawSpotifyPlaylist,
  currentUserId: string
): NormalizedPlaylist {
  const ownerId = raw.owner?.id ?? '';
  const collaborative = Boolean(raw.collaborative);
  const coverUrl = raw.images?.[0]?.url ?? null;
  const trackCount = raw.items?.total ?? raw.tracks?.total ?? 0;

  return {
    id: raw.id,
    uri: raw.uri ?? `spotify:playlist:${raw.id}`,
    name: raw.name || 'Untitled Playlist',
    description: decodeHtmlEntities(raw.description ?? ''),
    isPublic: raw.public !== false,
    collaborative,
    ownership: classifyPlaylistOwnership(ownerId, collaborative, currentUserId),
    ownerId,
    ownerDisplayName: raw.owner?.display_name?.trim() || ownerId || 'Unknown',
    trackCount,
    coverUrl,
    hasCustomCover: Boolean(coverUrl && !isMosaicCoverUrl(coverUrl)),
    externalUrl: raw.external_urls?.spotify ?? `https://open.spotify.com/playlist/${raw.id}`,
    snapshotId: raw.snapshot_id ?? null,
  };
}

function extractArtists(media: RawSpotifyMediaItem | null | undefined): string[] {
  if (!media) return [];
  if (media.type === 'episode') {
    const showName = media.show?.name || media.show?.publisher;
    return showName ? [showName] : ['Podcast'];
  }
  return (media.artists ?? [])
    .map((artist) => artist.name?.trim() ?? '')
    .filter((name) => name.length > 0);
}

export function normalizePlaylistItem(
  raw: RawSpotifyPlaylistItemEntry
): NormalizedPlaylistItem | null {
  const media = raw.item ?? raw.track;
  const entryMarkedLocal = Boolean(raw.is_local || media?.is_local);

  if (!media) {
    if (!entryMarkedLocal) {
      return null;
    }
    return {
      uri: null,
      id: null,
      type: 'track',
      name: 'Unavailable local track',
      artists: [],
      albumName: null,
      durationMs: 0,
      isLocal: true,
      addedAt: raw.added_at ?? null,
    };
  }

  const uri = media.uri ?? null;
  const local = entryMarkedLocal || isLocalUri(uri);
  const type = media.type === 'episode' ? 'episode' : 'track';

  return {
    uri,
    id: media.id ?? null,
    type,
    name: media.name?.trim() || 'Untitled item',
    artists: extractArtists(media),
    albumName: media.album?.name ?? media.show?.name ?? null,
    durationMs: media.duration_ms ?? 0,
    isLocal: local,
    addedAt: raw.added_at ?? null,
  };
}

export function normalizeSavedTrack(raw: RawSpotifySavedTrackEntry): NormalizedSavedTrack | null {
  const media = raw.item ?? raw.track;
  if (!media) return null;

  const uri = media.uri ?? null;
  return {
    uri,
    id: media.id ?? null,
    name: media.name?.trim() || 'Untitled track',
    artists: extractArtists(media),
    albumName: media.album?.name ?? null,
    durationMs: media.duration_ms ?? 0,
    isLocal: Boolean(media.is_local || isLocalUri(uri)),
    addedAt: raw.added_at ?? null,
  };
}

export function normalizeSavedAlbum(raw: RawSpotifySavedAlbumEntry): NormalizedSavedAlbum | null {
  const album = raw.album ?? raw.item;
  if (!album?.id) return null;

  return {
    uri: album.uri ?? `spotify:album:${album.id}`,
    id: album.id,
    name: album.name?.trim() || 'Untitled album',
    artists: (album.artists ?? [])
      .map((artist) => artist.name?.trim() ?? '')
      .filter((name) => name.length > 0),
    releaseDate: album.release_date ?? null,
    totalTracks: album.total_tracks ?? 0,
    coverUrl: album.images?.[0]?.url ?? null,
    addedAt: raw.added_at ?? null,
  };
}

export function normalizeFollowedArtist(raw: RawSpotifyArtist): NormalizedFollowedArtist {
  return {
    uri: raw.uri ?? `spotify:artist:${raw.id}`,
    id: raw.id,
    name: raw.name || 'Unknown artist',
    genres: raw.genres ?? [],
    avatarUrl: raw.images?.[0]?.url ?? null,
  };
}
