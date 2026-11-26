export type DeckRole = 'source' | 'destination';

export interface SpotifyImage {
  url: string;
  height: number | null;
  width: number | null;
}

export interface SpotifyUserProfile {
  id: string;
  displayName: string;
  email?: string;
  product?: string;
  avatarUrl: string | null;
  externalUrl: string | null;
}

export type PlaylistOwnership = 'owned' | 'collaborative' | 'followed';

export interface NormalizedPlaylist {
  id: string;
  uri: string;
  name: string;
  description: string;
  isPublic: boolean;
  collaborative: boolean;
  ownership: PlaylistOwnership;
  ownerId: string;
  ownerDisplayName: string;
  trackCount: number;
  coverUrl: string | null;
  hasCustomCover: boolean;
  externalUrl: string | null;
  snapshotId: string | null;
}

export interface NormalizedPlaylistItem {
  uri: string | null;
  id: string | null;
  type: 'track' | 'episode';
  name: string;
  artists: string[];
  albumName: string | null;
  durationMs: number;
  isLocal: boolean;
  addedAt: string | null;
}

export interface NormalizedSavedTrack {
  uri: string | null;
  id: string | null;
  name: string;
  artists: string[];
  albumName: string | null;
  durationMs: number;
  isLocal: boolean;
  addedAt: string | null;
}

export interface NormalizedSavedAlbum {
  uri: string;
  id: string;
  name: string;
  artists: string[];
  releaseDate: string | null;
  totalTracks: number;
  coverUrl: string | null;
  addedAt: string | null;
}

export interface NormalizedFollowedArtist {
  uri: string;
  id: string;
  name: string;
  genres: string[];
  avatarUrl: string | null;
}

export interface RawSpotifyUser {
  id: string;
  display_name?: string | null;
  email?: string;
  product?: string;
  images?: SpotifyImage[];
  external_urls?: { spotify?: string };
}

export interface RawSpotifyPlaylist {
  id: string;
  uri?: string;
  name: string;
  description?: string | null;
  public?: boolean | null;
  collaborative?: boolean | null;
  owner?: {
    id?: string;
    display_name?: string | null;
  } | null;
  items?: {
    total?: number;
  } | null;
  tracks?: {
    total?: number;
  } | null;
  images?: SpotifyImage[] | null;
  external_urls?: { spotify?: string };
  snapshot_id?: string | null;
}

export interface RawSpotifyMediaItem {
  id?: string | null;
  uri?: string | null;
  name?: string;
  type?: 'track' | 'episode' | string;
  duration_ms?: number;
  artists?: Array<{ name?: string }>;
  album?: { name?: string };
  show?: { name?: string; publisher?: string };
  is_local?: boolean;
}

export interface RawSpotifyPlaylistItemEntry {
  added_at?: string | null;
  is_local?: boolean;
  item?: RawSpotifyMediaItem | null;
  track?: RawSpotifyMediaItem | null;
}

export interface RawSpotifySavedTrackEntry {
  added_at?: string | null;
  track?: RawSpotifyMediaItem | null;
  item?: RawSpotifyMediaItem | null;
}

export interface RawSpotifySavedAlbumEntry {
  added_at?: string | null;
  album?: {
    id?: string;
    uri?: string;
    name?: string;
    release_date?: string;
    total_tracks?: number;
    artists?: Array<{ name?: string }>;
    images?: SpotifyImage[];
  } | null;
  item?: {
    id?: string;
    uri?: string;
    name?: string;
    release_date?: string;
    total_tracks?: number;
    artists?: Array<{ name?: string }>;
    images?: SpotifyImage[];
  } | null;
}

export interface RawSpotifyArtist {
  id: string;
  uri?: string;
  name: string;
  genres?: string[];
  images?: SpotifyImage[];
}

export interface RawSpotifyPaging<T> {
  items: T[];
  next: string | null;
  total?: number;
  limit?: number;
  offset?: number;
}

export type LibraryReadResult<T> =
  | { ok: true; items: T[] }
  | { ok: false; status: number; reason: string };

export interface SpotifyTokenSet {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scope: string;
}

export interface AccountSession {
  role: DeckRole;
  profile: SpotifyUserProfile;
  tokens: SpotifyTokenSet;
}

export interface SpotifyClientInterface {
  getMe(signal?: AbortSignal): Promise<SpotifyUserProfile>;
  getMyPlaylists(signal?: AbortSignal): Promise<NormalizedPlaylist[]>;
  getPlaylistItems(playlistId: string, signal?: AbortSignal): Promise<NormalizedPlaylistItem[]>;
  createPlaylist(
    input: { name: string; description: string; isPublic: boolean },
    signal?: AbortSignal
  ): Promise<NormalizedPlaylist>;
  addPlaylistItems(
    playlistId: string,
    uris: string[],
    signal?: AbortSignal
  ): Promise<{ snapshotId: string | null }>;
  uploadPlaylistCover(playlistId: string, base64Jpeg: string, signal?: AbortSignal): Promise<void>;
  saveLibraryUris(uris: string[], signal?: AbortSignal): Promise<void>;
  getSavedTracks(signal?: AbortSignal): Promise<LibraryReadResult<NormalizedSavedTrack>>;
  getSavedAlbums(signal?: AbortSignal): Promise<LibraryReadResult<NormalizedSavedAlbum>>;
  getFollowedArtists(signal?: AbortSignal): Promise<LibraryReadResult<NormalizedFollowedArtist>>;
}
