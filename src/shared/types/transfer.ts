export type DuplicateStrategy = 'skip' | 'append' | 'create-copy';

export type VisibilityStrategy = 'preserve' | 'private' | 'public';

export interface TransferOptions {
  duplicateStrategy: DuplicateStrategy;
  visibility: VisibilityStrategy;
  copyCovers: boolean;
}

export interface TransferSelection {
  ownedPlaylistIds: string[];
  followedPlaylistIds: string[];
  includeLikedSongs: boolean;
  includeSavedAlbums: boolean;
  includeFollowedArtists: boolean;
}

export interface SkippedLocalTrack {
  playlistId: string;
  playlistName: string;
  trackName: string;
  artists: string[];
}

export type TransferTaskKind =
  | 'clone-playlist'
  | 'follow-playlists'
  | 'liked-songs'
  | 'saved-albums'
  | 'followed-artists';

export type TransferTaskStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'skipped'
  | 'failed'
  | 'cancelled';

export interface TransferTaskState {
  id: string;
  kind: TransferTaskKind;
  title: string;
  sourcePlaylistId?: string;
  status: TransferTaskStatus;
  phaseLabel: string;
  completedCount: number;
  totalCount: number;
  destinationPlaylistId?: string;
  destinationUrl?: string;
  skippedLocalTracks: SkippedLocalTrack[];
  warnings: string[];
  error?: string;
}

export interface TransferReport {
  startedAt: string;
  finishedAt: string;
  cancelled: boolean;
  sourceAccountId: string;
  destinationAccountId: string;
  options: TransferOptions;
  tasks: TransferTaskState[];
  skippedLocalTracks: SkippedLocalTrack[];
}
