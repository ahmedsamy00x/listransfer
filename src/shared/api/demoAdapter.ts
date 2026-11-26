import type {
  AccountSession,
  LibraryReadResult,
  NormalizedFollowedArtist,
  NormalizedPlaylist,
  NormalizedPlaylistItem,
  NormalizedSavedAlbum,
  NormalizedSavedTrack,
  SpotifyClientInterface,
  SpotifyUserProfile,
} from '@/shared/types/spotify';

interface DemoDataset {
  sourceProfile: SpotifyUserProfile;
  destinationProfile: SpotifyUserProfile;
  sourcePlaylists: NormalizedPlaylist[];
  destinationPlaylists: NormalizedPlaylist[];
  playlistItems: Record<string, NormalizedPlaylistItem[]>;
  savedTracks: NormalizedSavedTrack[];
  savedAlbums: NormalizedSavedAlbum[];
  followedArtists: NormalizedFollowedArtist[];
}

function makeDemoDataset(): DemoDataset {
  const sourceProfile: SpotifyUserProfile = {
    id: 'old_listener_2017',
    displayName: 'Alex (Old Free)',
    product: 'free',
    avatarUrl: null,
    externalUrl: 'https://open.spotify.com',
  };

  const destinationProfile: SpotifyUserProfile = {
    id: 'alex_studio_premium',
    displayName: 'Alex (Studio)',
    product: 'premium',
    avatarUrl: null,
    externalUrl: 'https://open.spotify.com',
  };

  const sourcePlaylists: NormalizedPlaylist[] = [
    {
      id: 'pl-late-night-drives',
      uri: 'spotify:playlist:pl-late-night-drives',
      name: 'Late Night Drives',
      description: 'Synthwave, nocturnal R&B, and warm analog cuts for highway stretches.',
      isPublic: false,
      collaborative: false,
      ownership: 'owned',
      ownerId: sourceProfile.id,
      ownerDisplayName: sourceProfile.displayName,
      trackCount: 4,
      coverUrl: null,
      hasCustomCover: false,
      externalUrl: 'https://open.spotify.com',
      snapshotId: 'snap-1',
    },
    {
      id: 'pl-sunday-vinyl',
      uri: 'spotify:playlist:pl-sunday-vinyl',
      name: 'Sunday Morning Vinyl',
      description: 'Warm soul, bossa nova, and quiet acoustic takes.',
      isPublic: true,
      collaborative: false,
      ownership: 'owned',
      ownerId: sourceProfile.id,
      ownerDisplayName: sourceProfile.displayName,
      trackCount: 3,
      coverUrl: null,
      hasCustomCover: false,
      externalUrl: 'https://open.spotify.com',
      snapshotId: 'snap-2',
    },
    {
      id: 'pl-gym-2024',
      uri: 'spotify:playlist:pl-gym-2024',
      name: 'Gym & Intervals',
      description: 'High BPM tracks + 1 local MP3 demo file to show how local skips work.',
      isPublic: false,
      collaborative: false,
      ownership: 'owned',
      ownerId: sourceProfile.id,
      ownerDisplayName: sourceProfile.displayName,
      trackCount: 3,
      coverUrl: null,
      hasCustomCover: false,
      externalUrl: 'https://open.spotify.com',
      snapshotId: 'snap-3',
    },
    {
      id: 'pl-roadtrip-collab',
      uri: 'spotify:playlist:pl-roadtrip-collab',
      name: 'Summer Roadtrip (Collab)',
      description: 'Shared playlist with friends — cloneable to own copy.',
      isPublic: false,
      collaborative: true,
      ownership: 'collaborative',
      ownerId: 'friend_sam',
      ownerDisplayName: 'Sam',
      trackCount: 2,
      coverUrl: null,
      hasCustomCover: false,
      externalUrl: 'https://open.spotify.com',
      snapshotId: 'snap-4',
    },
    {
      id: 'pl-spotify-editorial',
      uri: 'spotify:playlist:pl-spotify-editorial',
      name: 'Jazz Vibes',
      description: 'Followed editorial playlist — re-followed on destination.',
      isPublic: true,
      collaborative: false,
      ownership: 'followed',
      ownerId: 'spotify',
      ownerDisplayName: 'Spotify',
      trackCount: 50,
      coverUrl: null,
      hasCustomCover: false,
      externalUrl: 'https://open.spotify.com',
      snapshotId: 'snap-5',
    },
  ];

  const destinationPlaylists: NormalizedPlaylist[] = [
    {
      id: 'dest-sunday-vinyl',
      uri: 'spotify:playlist:dest-sunday-vinyl',
      name: 'Sunday Morning Vinyl',
      description: 'Already started on the new account.',
      isPublic: true,
      collaborative: false,
      ownership: 'owned',
      ownerId: destinationProfile.id,
      ownerDisplayName: destinationProfile.displayName,
      trackCount: 1,
      coverUrl: null,
      hasCustomCover: false,
      externalUrl: 'https://open.spotify.com',
      snapshotId: 'dest-snap-1',
    },
  ];

  const playlistItems: Record<string, NormalizedPlaylistItem[]> = {
    'pl-late-night-drives': [
      {
        uri: 'spotify:track:demo1',
        id: 'demo1',
        type: 'track',
        name: 'Nightcall',
        artists: ['Kavinsky'],
        albumName: 'OutRun',
        durationMs: 258000,
        isLocal: false,
        addedAt: '2024-03-01T21:00:00Z',
      },
      {
        uri: 'spotify:track:demo2',
        id: 'demo2',
        type: 'track',
        name: 'Midnight City',
        artists: ['M83'],
        albumName: "Hurry Up, We're Dreaming",
        durationMs: 243000,
        isLocal: false,
        addedAt: '2024-03-01T21:04:00Z',
      },
      {
        uri: 'spotify:track:demo3',
        id: 'demo3',
        type: 'track',
        name: 'Resonance',
        artists: ['HOME'],
        albumName: 'Odyssey',
        durationMs: 212000,
        isLocal: false,
        addedAt: '2024-03-02T22:15:00Z',
      },
      {
        uri: 'spotify:track:demo4',
        id: 'demo4',
        type: 'track',
        name: 'After Hours',
        artists: ['The Weeknd'],
        albumName: 'After Hours',
        durationMs: 361000,
        isLocal: false,
        addedAt: '2024-03-05T19:30:00Z',
      },
    ],
    'pl-sunday-vinyl': [
      {
        uri: 'spotify:track:sun1',
        id: 'sun1',
        type: 'track',
        name: 'Lovely Day',
        artists: ['Bill Withers'],
        albumName: 'Menagerie',
        durationMs: 254000,
        isLocal: false,
        addedAt: '2023-11-12T09:00:00Z',
      },
      {
        uri: 'spotify:track:sun2',
        id: 'sun2',
        type: 'track',
        name: 'Agua de Beber',
        artists: ['Astrud Gilberto', 'Antônio Carlos Jobim'],
        albumName: 'The Astrud Gilberto Album',
        durationMs: 140000,
        isLocal: false,
        addedAt: '2023-11-12T09:05:00Z',
      },
      {
        uri: 'spotify:track:sun3',
        id: 'sun3',
        type: 'track',
        name: 'Put Your Records On',
        artists: ['Corinne Bailey Rae'],
        albumName: 'Corinne Bailey Rae',
        durationMs: 215000,
        isLocal: false,
        addedAt: '2023-11-19T10:15:00Z',
      },
    ],
    'pl-gym-2024': [
      {
        uri: 'spotify:track:gym1',
        id: 'gym1',
        type: 'track',
        name: 'Genesis',
        artists: ['Justice'],
        albumName: 'Cross',
        durationMs: 234000,
        isLocal: false,
        addedAt: '2024-01-10T07:00:00Z',
      },
      {
        uri: 'spotify:local:Unknown:Bootleg:Warmup+Edit:185',
        id: null,
        type: 'track',
        name: 'Warmup Edit (Local MP3)',
        artists: ['Local File'],
        albumName: 'Desktop Downloads',
        durationMs: 185000,
        isLocal: true,
        addedAt: '2024-01-10T07:05:00Z',
      },
      {
        uri: 'spotify:track:gym2',
        id: 'gym2',
        type: 'track',
        name: 'Black Skinhead',
        artists: ['Kanye West'],
        albumName: 'Yeezus',
        durationMs: 188000,
        isLocal: false,
        addedAt: '2024-01-12T07:10:00Z',
      },
    ],
    'pl-roadtrip-collab': [
      {
        uri: 'spotify:track:road1',
        id: 'road1',
        type: 'track',
        name: 'Dreams',
        artists: ['Fleetwood Mac'],
        albumName: 'Rumours',
        durationMs: 257000,
        isLocal: false,
        addedAt: '2024-06-20T14:00:00Z',
      },
      {
        uri: 'spotify:track:road2',
        id: 'road2',
        type: 'track',
        name: 'Electric Feel',
        artists: ['MGMT'],
        albumName: 'Oracular Spectacular',
        durationMs: 229000,
        isLocal: false,
        addedAt: '2024-06-20T14:04:00Z',
      },
    ],
    'dest-sunday-vinyl': [
      {
        uri: 'spotify:track:sun1',
        id: 'sun1',
        type: 'track',
        name: 'Lovely Day',
        artists: ['Bill Withers'],
        albumName: 'Menagerie',
        durationMs: 254000,
        isLocal: false,
        addedAt: '2026-10-01T09:00:00Z',
      },
    ],
  };

  const savedTracks: NormalizedSavedTrack[] = [
    {
      uri: 'spotify:track:liked1',
      id: 'liked1',
      name: 'Nights',
      artists: ['Frank Ocean'],
      albumName: 'Blonde',
      durationMs: 307000,
      isLocal: false,
      addedAt: '2024-09-01T18:00:00Z',
    },
    {
      uri: 'spotify:track:liked2',
      id: 'liked2',
      name: 'Everything In Its Right Place',
      artists: ['Radiohead'],
      albumName: 'Kid A',
      durationMs: 251000,
      isLocal: false,
      addedAt: '2024-08-12T18:00:00Z',
    },
  ];

  const savedAlbums: NormalizedSavedAlbum[] = [
    {
      uri: 'spotify:album:alb1',
      id: 'alb1',
      name: 'Random Access Memories',
      artists: ['Daft Punk'],
      releaseDate: '2013-05-17',
      totalTracks: 13,
      coverUrl: null,
      addedAt: '2023-05-01T12:00:00Z',
    },
  ];

  const followedArtists: NormalizedFollowedArtist[] = [
    {
      uri: 'spotify:artist:art1',
      id: 'art1',
      name: 'Khruangbin',
      genres: ['neo-psychedelic'],
      avatarUrl: null,
    },
    {
      uri: 'spotify:artist:art2',
      id: 'art2',
      name: 'Tame Impala',
      genres: ['psychedelic rock'],
      avatarUrl: null,
    },
  ];

  return {
    sourceProfile,
    destinationProfile,
    sourcePlaylists,
    destinationPlaylists,
    playlistItems,
    savedTracks,
    savedAlbums,
    followedArtists,
  };
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export class DemoSpotifyClient implements SpotifyClientInterface {
  private readonly role: 'source' | 'destination';
  private readonly dataset: DemoDataset;

  constructor(role: 'source' | 'destination', dataset: DemoDataset) {
    this.role = role;
    this.dataset = dataset;
  }

  async getMe(signal?: AbortSignal): Promise<SpotifyUserProfile> {
    await delay(100, signal);
    return this.role === 'source' ? this.dataset.sourceProfile : this.dataset.destinationProfile;
  }

  async getMyPlaylists(signal?: AbortSignal): Promise<NormalizedPlaylist[]> {
    await delay(150, signal);
    return this.role === 'source'
      ? [...this.dataset.sourcePlaylists]
      : [...this.dataset.destinationPlaylists];
  }

  async getPlaylistItems(
    playlistId: string,
    signal?: AbortSignal
  ): Promise<NormalizedPlaylistItem[]> {
    await delay(140, signal);
    return [...(this.dataset.playlistItems[playlistId] ?? [])];
  }

  async createPlaylist(
    input: { name: string; description: string; isPublic: boolean },
    signal?: AbortSignal
  ): Promise<NormalizedPlaylist> {
    await delay(180, signal);
    const id = `demo-created-${Math.random().toString(36).slice(2, 8)}`;
    const created: NormalizedPlaylist = {
      id,
      uri: `spotify:playlist:${id}`,
      name: input.name,
      description: input.description,
      isPublic: input.isPublic,
      collaborative: false,
      ownership: 'owned',
      ownerId: this.dataset.destinationProfile.id,
      ownerDisplayName: this.dataset.destinationProfile.displayName,
      trackCount: 0,
      coverUrl: null,
      hasCustomCover: false,
      externalUrl: 'https://open.spotify.com',
      snapshotId: `snap-${id}`,
    };
    this.dataset.destinationPlaylists.push(created);
    this.dataset.playlistItems[id] = [];
    return created;
  }

  async addPlaylistItems(
    playlistId: string,
    uris: string[],
    signal?: AbortSignal
  ): Promise<{ snapshotId: string | null }> {
    await delay(180, signal);
    const playlist = this.dataset.destinationPlaylists.find((p) => p.id === playlistId);
    if (playlist) {
      playlist.trackCount += uris.length;
    }
    return { snapshotId: `snap-${Date.now()}` };
  }

  async uploadPlaylistCover(
    _playlistId: string,
    _base64Jpeg: string,
    signal?: AbortSignal
  ): Promise<void> {
    await delay(120, signal);
  }

  async saveLibraryUris(_uris: string[], signal?: AbortSignal): Promise<void> {
    await delay(160, signal);
  }

  async getSavedTracks(signal?: AbortSignal): Promise<LibraryReadResult<NormalizedSavedTrack>> {
    await delay(140, signal);
    return { ok: true, items: [...this.dataset.savedTracks] };
  }

  async getSavedAlbums(signal?: AbortSignal): Promise<LibraryReadResult<NormalizedSavedAlbum>> {
    await delay(140, signal);
    return { ok: true, items: [...this.dataset.savedAlbums] };
  }

  async getFollowedArtists(
    signal?: AbortSignal
  ): Promise<LibraryReadResult<NormalizedFollowedArtist>> {
    await delay(140, signal);
    return { ok: true, items: [...this.dataset.followedArtists] };
  }
}

function makeSession(role: 'source' | 'destination', profile: SpotifyUserProfile): AccountSession {
  return {
    role,
    profile,
    tokens: {
      accessToken: `demo-token-${role}`,
      refreshToken: `demo-refresh-${role}`,
      expiresAt: Date.now() + 3600_000,
      scope: 'demo',
    },
  };
}

export function createDemoEnvironment(): {
  sourceSession: AccountSession;
  destinationSession: AccountSession;
  sourceClient: SpotifyClientInterface;
  destinationClient: SpotifyClientInterface;
} {
  const dataset = makeDemoDataset();

  return {
    sourceSession: makeSession('source', dataset.sourceProfile),
    destinationSession: makeSession('destination', dataset.destinationProfile),
    sourceClient: new DemoSpotifyClient('source', dataset),
    destinationClient: new DemoSpotifyClient('destination', dataset),
  };
}
