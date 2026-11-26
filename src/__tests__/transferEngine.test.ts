import { describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter } from 'axios';
import { AxiosError, AxiosHeaders } from 'axios';
import {
  buildRetrySelection,
  runTransfer,
  TransferController,
} from '@/features/transfer/lib/transferEngine';
import { SpotifyAxiosClient } from '@/shared/api/spotifyApi';
import type {
  NormalizedPlaylist,
  NormalizedPlaylistItem,
  NormalizedSavedTrack,
  SpotifyClientInterface,
} from '@/shared/types/spotify';

function makePlaylist(overrides: Partial<NormalizedPlaylist>): NormalizedPlaylist {
  const id = overrides.id ?? 'pl-1';
  return {
    id,
    uri: `spotify:playlist:${id}`,
    name: overrides.name ?? 'Playlist One',
    description: overrides.description ?? 'Description',
    isPublic: overrides.isPublic ?? false,
    collaborative: overrides.collaborative ?? false,
    ownership: overrides.ownership ?? 'owned',
    ownerId: overrides.ownerId ?? 'source-user',
    ownerDisplayName: overrides.ownerDisplayName ?? 'Source User',
    trackCount: overrides.trackCount ?? 0,
    coverUrl: overrides.coverUrl ?? null,
    hasCustomCover: overrides.hasCustomCover ?? false,
    externalUrl: `https://open.spotify.com/playlist/${id}`,
    snapshotId: 'snap-1',
  };
}

function makeTracks(count: number, prefix = 'tr'): NormalizedPlaylistItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    uri: `spotify:track:${prefix}-${idx}`,
    id: `${prefix}-${idx}`,
    type: 'track' as const,
    name: `Track ${idx}`,
    artists: [`Artist ${idx}`],
    albumName: 'Album',
    durationMs: 180_000,
    isLocal: false,
    addedAt: '2025-01-01T00:00:00Z',
  }));
}

function createMockClient(overrides: Partial<SpotifyClientInterface> = {}): SpotifyClientInterface {
  return {
    getMe: vi.fn<SpotifyClientInterface['getMe']>(async () => ({
      id: 'user-id',
      displayName: 'User',
      avatarUrl: null,
      externalUrl: null,
    })),
    getMyPlaylists: vi.fn<SpotifyClientInterface['getMyPlaylists']>(async () => []),
    getPlaylistItems: vi.fn<SpotifyClientInterface['getPlaylistItems']>(async () => []),
    createPlaylist: vi.fn<SpotifyClientInterface['createPlaylist']>(async (input) =>
      makePlaylist({
        id: 'created-1',
        name: input.name,
        description: input.description,
        isPublic: input.isPublic,
        ownerId: 'dest-user',
      })
    ),
    addPlaylistItems: vi.fn<SpotifyClientInterface['addPlaylistItems']>(async () => ({
      snapshotId: 'snap-new',
    })),
    uploadPlaylistCover: vi.fn<SpotifyClientInterface['uploadPlaylistCover']>(
      async () => undefined
    ),
    saveLibraryUris: vi.fn<SpotifyClientInterface['saveLibraryUris']>(async () => undefined),
    getSavedTracks: vi.fn<SpotifyClientInterface['getSavedTracks']>(async () => ({
      ok: true as const,
      items: [],
    })),
    getSavedAlbums: vi.fn<SpotifyClientInterface['getSavedAlbums']>(async () => ({
      ok: true as const,
      items: [],
    })),
    getFollowedArtists: vi.fn<SpotifyClientInterface['getFollowedArtists']>(async () => ({
      ok: true as const,
      items: [],
    })),
    ...overrides,
  };
}

describe('Transfer engine & Spotify Axios client resilience', () => {
  it('chunks playlist item writes by 100 and filters/reports local files', async () => {
    const sourcePlaylist = makePlaylist({
      id: 'big-pl',
      name: 'Big Mix',
      trackCount: 236,
      hasCustomCover: true,
      coverUrl: 'https://i.scdn.co/image/cover1',
    });

    const tracks = makeTracks(235, 'big');
    tracks.splice(50, 0, {
      uri: 'spotify:local:Local:File:Demo:120',
      id: null,
      type: 'track',
      name: 'My Local Demo',
      artists: ['Local Artist'],
      albumName: null,
      durationMs: 120_000,
      isLocal: true,
      addedAt: null,
    });

    const sourceClient = createMockClient({
      getPlaylistItems: vi.fn<SpotifyClientInterface['getPlaylistItems']>(async () => tracks),
    });
    const destinationClient = createMockClient();

    const report = await runTransfer({
      sourceAccountId: 'old-acc',
      destinationAccountId: 'new-acc',
      sourceClient,
      destinationClient,
      sourcePlaylists: [sourcePlaylist],
      destinationExistingPlaylists: [],
      savedTracks: [],
      savedAlbums: [],
      followedArtists: [],
      selection: {
        ownedPlaylistIds: ['big-pl'],
        followedPlaylistIds: [],
        includeLikedSongs: false,
        includeSavedAlbums: false,
        includeFollowedArtists: false,
      },
      options: {
        duplicateStrategy: 'create-copy',
        visibility: 'preserve',
        copyCovers: true,
      },
      controller: new TransferController(),
      prepareCover: vi.fn<(imageUrl: string, signal?: AbortSignal) => Promise<string>>(
        async () => 'base64jpegdata'
      ),
    });

    expect(destinationClient.createPlaylist).toHaveBeenCalledWith(
      { name: 'Big Mix', description: 'Description', isPublic: false },
      expect.any(AbortSignal)
    );

    const addMock = vi.mocked(destinationClient.addPlaylistItems);
    expect(addMock).toHaveBeenCalledTimes(3);
    expect(addMock.mock.calls[0]?.[1]).toHaveLength(100);
    expect(addMock.mock.calls[1]?.[1]).toHaveLength(100);
    expect(addMock.mock.calls[2]?.[1]).toHaveLength(35);

    expect(destinationClient.uploadPlaylistCover).toHaveBeenCalledWith(
      'created-1',
      'base64jpegdata',
      expect.any(AbortSignal)
    );

    expect(report.skippedLocalTracks).toHaveLength(1);
    expect(report.skippedLocalTracks[0]?.trackName).toBe('My Local Demo');
    expect(report.tasks[0]?.status).toBe('completed');
  });

  it('reverses Liked Songs order and batches PUT /me/library by 40 URIs', async () => {
    const savedTracks: NormalizedSavedTrack[] = Array.from({ length: 95 }, (_, idx) => ({
      uri: `spotify:track:liked-${idx}`,
      id: `liked-${idx}`,
      name: `Liked ${idx}`,
      artists: ['Artist'],
      albumName: null,
      durationMs: 180_000,
      isLocal: false,
      addedAt: null,
    }));

    const saveMock = vi.fn<SpotifyClientInterface['saveLibraryUris']>(
      async (_uris, _signal) => undefined
    );
    const destinationClient = createMockClient({ saveLibraryUris: saveMock });

    const report = await runTransfer({
      sourceAccountId: 'old',
      destinationAccountId: 'new',
      sourceClient: createMockClient(),
      destinationClient,
      sourcePlaylists: [],
      destinationExistingPlaylists: [],
      savedTracks,
      savedAlbums: [],
      followedArtists: [],
      selection: {
        ownedPlaylistIds: [],
        followedPlaylistIds: [],
        includeLikedSongs: true,
        includeSavedAlbums: false,
        includeFollowedArtists: false,
      },
      options: {
        duplicateStrategy: 'skip',
        visibility: 'preserve',
        copyCovers: false,
      },
      controller: new TransferController(),
    });

    expect(saveMock).toHaveBeenCalledTimes(3);
    expect(saveMock.mock.calls[0]?.[0]).toHaveLength(40);
    expect(saveMock.mock.calls[1]?.[0]).toHaveLength(40);
    expect(saveMock.mock.calls[2]?.[0]).toHaveLength(15);
    expect(saveMock.mock.calls[0]?.[0]?.[0]).toBe('spotify:track:liked-94');
    expect(saveMock.mock.calls[2]?.[0]?.[14]).toBe('spotify:track:liked-0');
    expect(report.tasks[0]?.status).toBe('completed');
  });

  it('handles skip and append duplicate strategies accurately', async () => {
    const sourcePl = makePlaylist({ id: 'src-1', name: 'Existing Mix' });
    const existingDestPl = makePlaylist({
      id: 'dest-1',
      name: 'existing mix',
      ownership: 'owned',
      ownerId: 'new-acc',
    });

    const sourceItems = makeTracks(4, 'm');
    const existingDestItems = sourceItems.slice(0, 2);

    const addMock = vi.fn<SpotifyClientInterface['addPlaylistItems']>(async () => ({
      snapshotId: 's1',
    }));
    const createMock = vi.fn<SpotifyClientInterface['createPlaylist']>();

    const sourceClient = createMockClient({
      getPlaylistItems: vi.fn<SpotifyClientInterface['getPlaylistItems']>(async () => sourceItems),
    });
    const destClient = createMockClient({
      getPlaylistItems: vi.fn<SpotifyClientInterface['getPlaylistItems']>(
        async () => existingDestItems
      ),
      addPlaylistItems: addMock,
      createPlaylist: createMock,
    });

    const skipReport = await runTransfer({
      sourceAccountId: 'old',
      destinationAccountId: 'new',
      sourceClient,
      destinationClient: destClient,
      sourcePlaylists: [sourcePl],
      destinationExistingPlaylists: [existingDestPl],
      savedTracks: [],
      savedAlbums: [],
      followedArtists: [],
      selection: {
        ownedPlaylistIds: ['src-1'],
        followedPlaylistIds: [],
        includeLikedSongs: false,
        includeSavedAlbums: false,
        includeFollowedArtists: false,
      },
      options: { duplicateStrategy: 'skip', visibility: 'preserve', copyCovers: false },
      controller: new TransferController(),
    });
    expect(skipReport.tasks[0]?.status).toBe('skipped');
    expect(createMock).not.toHaveBeenCalled();

    const appendReport = await runTransfer({
      sourceAccountId: 'old',
      destinationAccountId: 'new',
      sourceClient,
      destinationClient: destClient,
      sourcePlaylists: [sourcePl],
      destinationExistingPlaylists: [existingDestPl],
      savedTracks: [],
      savedAlbums: [],
      followedArtists: [],
      selection: {
        ownedPlaylistIds: ['src-1'],
        followedPlaylistIds: [],
        includeLikedSongs: false,
        includeSavedAlbums: false,
        includeFollowedArtists: false,
      },
      options: { duplicateStrategy: 'append', visibility: 'preserve', copyCovers: false },
      controller: new TransferController(),
    });

    expect(createMock).not.toHaveBeenCalled();
    expect(addMock).toHaveBeenCalledWith(
      'dest-1',
      ['spotify:track:m-2', 'spotify:track:m-3'],
      expect.any(AbortSignal)
    );
    expect(appendReport.tasks[0]?.status).toBe('completed');
    expect(appendReport.tasks[0]?.completedCount).toBe(2);
  });

  it('keeps playlist completed with warning when cover upload fails', async () => {
    const pl = makePlaylist({
      id: 'pl-cover',
      name: 'Covered',
      hasCustomCover: true,
      coverUrl: 'https://i.scdn.co/image/abc',
    });

    const report = await runTransfer({
      sourceAccountId: 'old',
      destinationAccountId: 'new',
      sourceClient: createMockClient({
        getPlaylistItems: vi.fn<SpotifyClientInterface['getPlaylistItems']>(async () =>
          makeTracks(2)
        ),
      }),
      destinationClient: createMockClient(),
      sourcePlaylists: [pl],
      destinationExistingPlaylists: [],
      savedTracks: [],
      savedAlbums: [],
      followedArtists: [],
      selection: {
        ownedPlaylistIds: ['pl-cover'],
        followedPlaylistIds: [],
        includeLikedSongs: false,
        includeSavedAlbums: false,
        includeFollowedArtists: false,
      },
      options: { duplicateStrategy: 'create-copy', visibility: 'preserve', copyCovers: true },
      controller: new TransferController(),
      prepareCover: vi.fn<(imageUrl: string, signal?: AbortSignal) => Promise<string>>(async () => {
        throw new Error('Image too large');
      }),
    });

    expect(report.tasks[0]?.status).toBe('completed');
    expect(report.tasks[0]?.warnings[0]).toMatch(/Image too large/);
  });

  it('supports pause/resume, cancellation, and building retry selection for failed tasks', async () => {
    const pl1 = makePlaylist({ id: 'p1', name: 'One' });
    const pl2 = makePlaylist({ id: 'p2', name: 'Two' });
    const controller = new TransferController();

    const destClient = createMockClient({
      createPlaylist: vi
        .fn<SpotifyClientInterface['createPlaylist']>()
        .mockImplementationOnce(async (input) => {
          controller.pause();
          setTimeout(() => controller.resume(), 15);
          return makePlaylist({ id: 'new-1', name: input.name });
        })
        .mockRejectedValueOnce(new Error('Network timeout')),
    });

    const report = await runTransfer({
      sourceAccountId: 'old',
      destinationAccountId: 'new',
      sourceClient: createMockClient({
        getPlaylistItems: vi.fn<SpotifyClientInterface['getPlaylistItems']>(async () =>
          makeTracks(1)
        ),
      }),
      destinationClient: destClient,
      sourcePlaylists: [pl1, pl2],
      destinationExistingPlaylists: [],
      savedTracks: [],
      savedAlbums: [],
      followedArtists: [],
      selection: {
        ownedPlaylistIds: ['p1', 'p2'],
        followedPlaylistIds: [],
        includeLikedSongs: false,
        includeSavedAlbums: false,
        includeFollowedArtists: false,
      },
      options: { duplicateStrategy: 'create-copy', visibility: 'preserve', copyCovers: false },
      controller,
    });

    expect(report.tasks[0]?.status).toBe('completed');
    expect(report.tasks[1]?.status).toBe('failed');

    const retrySelection = buildRetrySelection(report, {
      ownedPlaylistIds: ['p1', 'p2'],
      followedPlaylistIds: [],
      includeLikedSongs: false,
      includeSavedAlbums: false,
      includeFollowedArtists: false,
    });
    expect(retrySelection.ownedPlaylistIds).toEqual(['p2']);

    const abortCtrl = new TransferController();
    abortCtrl.cancel();
    const cancelledReport = await runTransfer({
      sourceAccountId: 'old',
      destinationAccountId: 'new',
      sourceClient: createMockClient(),
      destinationClient: createMockClient(),
      sourcePlaylists: [pl1],
      destinationExistingPlaylists: [],
      savedTracks: [],
      savedAlbums: [],
      followedArtists: [],
      selection: {
        ownedPlaylistIds: ['p1'],
        followedPlaylistIds: [],
        includeLikedSongs: false,
        includeSavedAlbums: false,
        includeFollowedArtists: false,
      },
      options: { duplicateStrategy: 'create-copy', visibility: 'preserve', copyCovers: false },
      controller: abortCtrl,
    });
    expect(cancelledReport.cancelled).toBe(true);
    expect(cancelledReport.tasks[0]?.status).toBe('cancelled');
  });

  it('retries HTTP 429 with Retry-After in SpotifyAxiosClient', async () => {
    const rateLimitEvents: Array<number | null> = [];
    let attempt = 0;

    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      attempt += 1;
      if (attempt === 1) {
        throw new AxiosError('Too Many Requests', 'ERR_BAD_REQUEST', config, undefined, {
          status: 429,
          statusText: 'Too Many Requests',
          headers: new AxiosHeaders({ 'Retry-After': '1' }),
          data: 'Too Many Requests',
          config,
        });
      }
      return {
        data: { id: 'u1', display_name: 'Retry Worked' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    });

    const client = new SpotifyAxiosClient({
      clientId: 'cid',
      tokens: {
        accessToken: 'tok',
        refreshToken: 'ref',
        expiresAt: Date.now() + 3600_000,
        scope: '',
      },
      onRateLimit: (secs) => rateLimitEvents.push(secs),
      adapter,
    });

    const profile = await client.getMe();
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(profile.displayName).toBe('Retry Worked');
    expect(rateLimitEvents).toEqual([1, null]);
  });
});
