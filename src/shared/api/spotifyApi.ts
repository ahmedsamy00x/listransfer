import type { AxiosAdapter, AxiosInstance } from 'axios';
import {
  normalizeFollowedArtist,
  normalizePlaylist,
  normalizePlaylistItem,
  normalizeSavedAlbum,
  normalizeSavedTrack,
  normalizeUser,
  sanitizePlaylistDescription,
} from '@/shared/lib/spotifyNormalizers';
import type {
  LibraryReadResult,
  NormalizedFollowedArtist,
  NormalizedPlaylist,
  NormalizedPlaylistItem,
  NormalizedSavedAlbum,
  NormalizedSavedTrack,
  RawSpotifyArtist,
  RawSpotifyPaging,
  RawSpotifyPlaylist,
  RawSpotifyPlaylistItemEntry,
  RawSpotifySavedAlbumEntry,
  RawSpotifySavedTrackEntry,
  RawSpotifyUser,
  SpotifyClientInterface,
  SpotifyTokenSet,
  SpotifyUserProfile,
} from '@/shared/types/spotify';
import { ApiError, createHttpClient } from './httpClient';
import { refreshSpotifyToken } from './spotifyAccountsApi';

export interface SpotifyAxiosClientConfig {
  clientId: string;
  tokens: SpotifyTokenSet;
  userId?: string;
  onTokenUpdate?: (tokens: SpotifyTokenSet) => void;
  onRateLimit?: (waitSeconds: number | null) => void;
  adapter?: AxiosAdapter;
  accountsAdapter?: AxiosAdapter;
}

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export class SpotifyAxiosClient implements SpotifyClientInterface {
  private readonly clientId: string;
  private tokens: SpotifyTokenSet;
  private cachedUserId: string | null;
  private readonly onTokenUpdate?: (tokens: SpotifyTokenSet) => void;
  private readonly accountsAdapter?: AxiosAdapter;
  private readonly http: AxiosInstance;
  private refreshInFlight: Promise<SpotifyTokenSet> | null = null;

  constructor(config: SpotifyAxiosClientConfig) {
    this.clientId = config.clientId;
    this.tokens = config.tokens;
    this.cachedUserId = config.userId ?? null;
    this.onTokenUpdate = config.onTokenUpdate;
    this.accountsAdapter = config.accountsAdapter;

    this.http = createHttpClient({
      baseURL: 'https://api.spotify.com/v1',
      adapter: config.adapter,
      getAccessToken: () => this.ensureFreshToken(),
      onUnauthorizedRefresh: async () => {
        if (!this.tokens.refreshToken) return null;
        const refreshed = await this.performRefresh();
        return refreshed.accessToken;
      },
      onRateLimit: config.onRateLimit,
      formatForbiddenMessage: (detail) =>
        `Spotify denied access (403): ${detail}. Ensure this account email is listed under User Management in your Developer Dashboard and the playlist is owned or collaborative.`,
    });
  }

  private async ensureFreshToken(): Promise<string> {
    if (this.tokens.expiresAt - 60_000 > Date.now() || !this.tokens.refreshToken) {
      return this.tokens.accessToken;
    }
    const refreshed = await this.performRefresh();
    return refreshed.accessToken;
  }

  private async performRefresh(): Promise<SpotifyTokenSet> {
    if (!this.tokens.refreshToken) {
      throw new ApiError('Spotify session expired. Reconnect this account.', 401);
    }
    if (!this.refreshInFlight) {
      this.refreshInFlight = refreshSpotifyToken({
        clientId: this.clientId,
        refreshToken: this.tokens.refreshToken,
        adapter: this.accountsAdapter,
      })
        .then((nextTokens) => {
          this.tokens = nextTokens;
          this.onTokenUpdate?.(nextTokens);
          return nextTokens;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  async getMe(signal?: AbortSignal): Promise<SpotifyUserProfile> {
    const { data } = await this.http.get<RawSpotifyUser>('/me', { signal });
    const profile = normalizeUser(data);
    this.cachedUserId = profile.id;
    return profile;
  }

  private async resolveCurrentUserId(signal?: AbortSignal): Promise<string> {
    if (this.cachedUserId) return this.cachedUserId;
    const me = await this.getMe(signal);
    return me.id;
  }

  async getMyPlaylists(signal?: AbortSignal): Promise<NormalizedPlaylist[]> {
    const userId = await this.resolveCurrentUserId(signal);
    const playlists: NormalizedPlaylist[] = [];
    let nextUrl: string | null = '/me/playlists?limit=50';

    while (nextUrl) {
      const { data }: { data: RawSpotifyPaging<RawSpotifyPlaylist> } = await this.http.get<
        RawSpotifyPaging<RawSpotifyPlaylist>
      >(nextUrl, { signal });
      for (const raw of data.items) {
        if (raw) {
          playlists.push(normalizePlaylist(raw, userId));
        }
      }
      nextUrl = data.next;
    }
    return playlists;
  }

  async getPlaylistItems(
    playlistId: string,
    signal?: AbortSignal
  ): Promise<NormalizedPlaylistItem[]> {
    const items: NormalizedPlaylistItem[] = [];
    let nextUrl: string | null =
      `/playlists/${encodeURIComponent(playlistId)}/items?limit=50&additional_types=track,episode`;

    while (nextUrl) {
      const { data }: { data: RawSpotifyPaging<RawSpotifyPlaylistItemEntry> } = await this.http.get<
        RawSpotifyPaging<RawSpotifyPlaylistItemEntry>
      >(nextUrl, { signal });
      for (const entry of data.items) {
        const normalized = normalizePlaylistItem(entry);
        if (normalized) {
          items.push(normalized);
        }
      }
      nextUrl = data.next;
    }
    return items;
  }

  async createPlaylist(
    input: { name: string; description: string; isPublic: boolean },
    signal?: AbortSignal
  ): Promise<NormalizedPlaylist> {
    const userId = await this.resolveCurrentUserId(signal);
    const { data } = await this.http.post<RawSpotifyPlaylist>(
      '/me/playlists',
      {
        name: input.name,
        description: sanitizePlaylistDescription(input.description),
        public: input.isPublic,
        collaborative: false,
      },
      { signal }
    );
    return normalizePlaylist(data, userId);
  }

  async addPlaylistItems(
    playlistId: string,
    uris: string[],
    signal?: AbortSignal
  ): Promise<{ snapshotId: string | null }> {
    let lastSnapshotId: string | null = null;
    for (const batch of chunkArray(uris, 100)) {
      const { data } = await this.http.post<{ snapshot_id?: string }>(
        `/playlists/${encodeURIComponent(playlistId)}/items`,
        { uris: batch },
        { signal }
      );
      lastSnapshotId = data?.snapshot_id ?? lastSnapshotId;
    }
    return { snapshotId: lastSnapshotId };
  }

  async uploadPlaylistCover(
    playlistId: string,
    base64Jpeg: string,
    signal?: AbortSignal
  ): Promise<void> {
    await this.http.put(`/playlists/${encodeURIComponent(playlistId)}/images`, base64Jpeg, {
      headers: { 'Content-Type': 'image/jpeg' },
      transformRequest: [(data: unknown) => data],
      signal,
    });
  }

  async saveLibraryUris(uris: string[], signal?: AbortSignal): Promise<void> {
    for (const batch of chunkArray(uris, 40)) {
      const encoded = encodeURIComponent(batch.join(','));
      await this.http.put(`/me/library?uris=${encoded}`, undefined, { signal });
    }
  }

  async getSavedTracks(signal?: AbortSignal): Promise<LibraryReadResult<NormalizedSavedTrack>> {
    try {
      const tracks: NormalizedSavedTrack[] = [];
      let nextUrl: string | null = '/me/tracks?limit=50';
      while (nextUrl) {
        const { data }: { data: RawSpotifyPaging<RawSpotifySavedTrackEntry> } = await this.http.get<
          RawSpotifyPaging<RawSpotifySavedTrackEntry>
        >(nextUrl, { signal });
        for (const entry of data.items) {
          const normalized = normalizeSavedTrack(entry);
          if (normalized) {
            tracks.push(normalized);
          }
        }
        nextUrl = data.next;
      }
      return { ok: true, items: tracks };
    } catch (error) {
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
        return {
          ok: false,
          status: error.status,
          reason:
            'Spotify restricted Liked Songs reading for this Development Mode app. Playlists can still be transferred normally.',
        };
      }
      throw error;
    }
  }

  async getSavedAlbums(signal?: AbortSignal): Promise<LibraryReadResult<NormalizedSavedAlbum>> {
    try {
      const albums: NormalizedSavedAlbum[] = [];
      let nextUrl: string | null = '/me/albums?limit=50';
      while (nextUrl) {
        const { data }: { data: RawSpotifyPaging<RawSpotifySavedAlbumEntry> } = await this.http.get<
          RawSpotifyPaging<RawSpotifySavedAlbumEntry>
        >(nextUrl, { signal });
        for (const entry of data.items) {
          const normalized = normalizeSavedAlbum(entry);
          if (normalized) {
            albums.push(normalized);
          }
        }
        nextUrl = data.next;
      }
      return { ok: true, items: albums };
    } catch (error) {
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
        return {
          ok: false,
          status: error.status,
          reason:
            'Spotify restricted Saved Albums reading for this Development Mode app. Playlists can still be transferred normally.',
        };
      }
      throw error;
    }
  }

  async getFollowedArtists(
    signal?: AbortSignal
  ): Promise<LibraryReadResult<NormalizedFollowedArtist>> {
    try {
      const artists: NormalizedFollowedArtist[] = [];
      let afterCursor: string | null = null;
      type FollowedArtistsPage = {
        artists?: {
          items?: RawSpotifyArtist[];
          cursors?: { after?: string | null };
          next?: string | null;
        };
      };
      while (true) {
        const query: string = afterCursor
          ? `/me/following?type=artist&limit=50&after=${encodeURIComponent(afterCursor)}`
          : '/me/following?type=artist&limit=50';
        const { data } = await this.http.get<FollowedArtistsPage>(query, { signal });
        const batch = data.artists?.items ?? [];
        for (const artist of batch) {
          artists.push(normalizeFollowedArtist(artist));
        }
        const nextAfter: string | null = data.artists?.cursors?.after ?? null;
        if (!nextAfter || !data.artists?.next || batch.length === 0) {
          break;
        }
        afterCursor = nextAfter;
      }
      return { ok: true, items: artists };
    } catch (error) {
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
        return {
          ok: false,
          status: error.status,
          reason:
            'Spotify restricted Followed Artists reading for this Development Mode app. Playlists can still be transferred normally.',
        };
      }
      throw error;
    }
  }
}
