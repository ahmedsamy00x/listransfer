import type {
  NormalizedFollowedArtist,
  NormalizedPlaylist,
  NormalizedPlaylistItem,
  NormalizedSavedAlbum,
  NormalizedSavedTrack,
  SpotifyUserProfile,
} from '@/shared/types/spotify';
import type { TransferReport } from '@/shared/types/transfer';

function triggerJsonDownload(filename: string, payload: unknown): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function downloadLibraryBackupJson(params: {
  sourceProfile: SpotifyUserProfile;
  playlists: Array<{
    playlist: NormalizedPlaylist;
    items: NormalizedPlaylistItem[];
  }>;
  savedTracks: NormalizedSavedTrack[];
  savedAlbums: NormalizedSavedAlbum[];
  followedArtists: NormalizedFollowedArtist[];
}): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    tool: 'Listransfer',
    sourceAccount: {
      id: params.sourceProfile.id,
      displayName: params.sourceProfile.displayName,
    },
    playlists: params.playlists.map(({ playlist, items }) => ({
      id: playlist.id,
      name: playlist.name,
      description: playlist.description,
      ownership: playlist.ownership,
      isPublic: playlist.isPublic,
      collaborative: playlist.collaborative,
      trackCount: items.length || playlist.trackCount,
      coverUrl: playlist.coverUrl,
      items,
    })),
    savedTracks: params.savedTracks,
    savedAlbums: params.savedAlbums,
    followedArtists: params.followedArtists,
  };

  triggerJsonDownload(`spotify-backup-${params.sourceProfile.id}-${dateStamp()}.json`, payload);
}

export function downloadTransferReportJson(report: TransferReport): void {
  triggerJsonDownload(`listransfer-report-${dateStamp()}.json`, report);
}
