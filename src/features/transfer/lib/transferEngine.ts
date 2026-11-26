import { fetchAndPrepareCoverJpeg } from '@/shared/lib/coverImage';
import type {
  NormalizedFollowedArtist,
  NormalizedPlaylist,
  NormalizedPlaylistItem,
  NormalizedSavedAlbum,
  NormalizedSavedTrack,
  SpotifyClientInterface,
} from '@/shared/types/spotify';
import type {
  SkippedLocalTrack,
  TransferOptions,
  TransferReport,
  TransferSelection,
  TransferTaskState,
} from '@/shared/types/transfer';

const PLAYLIST_ITEM_BATCH_SIZE = 100;
const LIBRARY_URI_BATCH_SIZE = 40;

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export class TransferController {
  private readonly abortController = new AbortController();
  private paused = false;
  private resumeWaiters: Array<() => void> = [];

  get signal(): AbortSignal {
    return this.abortController.signal;
  }

  isPaused(): boolean {
    return this.paused;
  }

  isCancelled(): boolean {
    return this.abortController.signal.aborted;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    const waiters = this.resumeWaiters;
    this.resumeWaiters = [];
    for (const resolve of waiters) {
      resolve();
    }
  }

  cancel(): void {
    this.paused = false;
    this.abortController.abort();
    const waiters = this.resumeWaiters;
    this.resumeWaiters = [];
    for (const resolve of waiters) {
      resolve();
    }
  }

  async waitIfPaused(): Promise<void> {
    if (this.abortController.signal.aborted) {
      throw new DOMException('Transfer cancelled', 'AbortError');
    }
    if (!this.paused) return;

    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        this.resumeWaiters = this.resumeWaiters.filter((fn) => fn !== onResume);
        reject(new DOMException('Transfer cancelled', 'AbortError'));
      };
      const onResume = () => {
        this.abortController.signal.removeEventListener('abort', onAbort);
        if (this.abortController.signal.aborted) {
          reject(new DOMException('Transfer cancelled', 'AbortError'));
        } else {
          resolve();
        }
      };

      this.abortController.signal.addEventListener('abort', onAbort, { once: true });
      this.resumeWaiters.push(onResume);
    });
  }
}

export interface RunTransferParams {
  sourceAccountId: string;
  destinationAccountId: string;
  sourceClient: SpotifyClientInterface;
  destinationClient: SpotifyClientInterface;
  sourcePlaylists: NormalizedPlaylist[];
  destinationExistingPlaylists: NormalizedPlaylist[];
  savedTracks: NormalizedSavedTrack[];
  savedAlbums: NormalizedSavedAlbum[];
  followedArtists: NormalizedFollowedArtist[];
  selection: TransferSelection;
  options: TransferOptions;
  controller: TransferController;
  prepareCover?: (imageUrl: string, signal?: AbortSignal) => Promise<string>;
  onTasksUpdate?: (tasks: TransferTaskState[]) => void;
}

export function buildInitialTasks(params: {
  sourcePlaylists: NormalizedPlaylist[];
  savedTracks: NormalizedSavedTrack[];
  savedAlbums: NormalizedSavedAlbum[];
  followedArtists: NormalizedFollowedArtist[];
  selection: TransferSelection;
}): TransferTaskState[] {
  const byId = new Map(params.sourcePlaylists.map((p) => [p.id, p]));
  const tasks: TransferTaskState[] = [];

  for (const id of params.selection.ownedPlaylistIds) {
    const playlist = byId.get(id);
    if (!playlist) continue;
    tasks.push({
      id: `clone:${playlist.id}`,
      kind: 'clone-playlist',
      title: playlist.name,
      sourcePlaylistId: playlist.id,
      status: 'queued',
      phaseLabel: 'Queued',
      completedCount: 0,
      totalCount: playlist.trackCount,
      skippedLocalTracks: [],
      warnings: [],
    });
  }

  if (params.selection.followedPlaylistIds.length > 0) {
    tasks.push({
      id: 'follow-playlists',
      kind: 'follow-playlists',
      title: `Re-follow ${params.selection.followedPlaylistIds.length} playlist(s)`,
      status: 'queued',
      phaseLabel: 'Queued',
      completedCount: 0,
      totalCount: params.selection.followedPlaylistIds.length,
      skippedLocalTracks: [],
      warnings: [],
    });
  }

  if (params.selection.includeLikedSongs && params.savedTracks.length > 0) {
    tasks.push({
      id: 'liked-songs',
      kind: 'liked-songs',
      title: 'Liked Songs',
      status: 'queued',
      phaseLabel: 'Queued',
      completedCount: 0,
      totalCount: params.savedTracks.length,
      skippedLocalTracks: [],
      warnings: [],
    });
  }

  if (params.selection.includeSavedAlbums && params.savedAlbums.length > 0) {
    tasks.push({
      id: 'saved-albums',
      kind: 'saved-albums',
      title: 'Saved Albums',
      status: 'queued',
      phaseLabel: 'Queued',
      completedCount: 0,
      totalCount: params.savedAlbums.length,
      skippedLocalTracks: [],
      warnings: [],
    });
  }

  if (params.selection.includeFollowedArtists && params.followedArtists.length > 0) {
    tasks.push({
      id: 'followed-artists',
      kind: 'followed-artists',
      title: 'Followed Artists',
      status: 'queued',
      phaseLabel: 'Queued',
      completedCount: 0,
      totalCount: params.followedArtists.length,
      skippedLocalTracks: [],
      warnings: [],
    });
  }

  return tasks;
}

function splitPlaylistItems(
  playlist: NormalizedPlaylist,
  items: NormalizedPlaylistItem[]
): { uris: string[]; skippedLocalTracks: SkippedLocalTrack[] } {
  const uris: string[] = [];
  const skippedLocalTracks: SkippedLocalTrack[] = [];

  for (const item of items) {
    if (item.isLocal || !item.uri) {
      skippedLocalTracks.push({
        playlistId: playlist.id,
        playlistName: playlist.name,
        trackName: item.name,
        artists: item.artists,
      });
    } else {
      uris.push(item.uri);
    }
  }

  return { uris, skippedLocalTracks };
}

function resolvePlaylistVisibility(
  sourcePlaylist: NormalizedPlaylist,
  visibility: TransferOptions['visibility']
): boolean {
  if (visibility === 'public') return true;
  if (visibility === 'private') return false;
  return sourcePlaylist.isPublic;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export async function runTransfer(params: RunTransferParams): Promise<TransferReport> {
  const startedAt = new Date().toISOString();
  const prepareCover = params.prepareCover ?? fetchAndPrepareCoverJpeg;

  const tasks = buildInitialTasks({
    sourcePlaylists: params.sourcePlaylists,
    savedTracks: params.savedTracks,
    savedAlbums: params.savedAlbums,
    followedArtists: params.followedArtists,
    selection: params.selection,
  });

  const emitUpdate = () => {
    params.onTasksUpdate?.(tasks.map((task) => ({ ...task })));
  };
  emitUpdate();

  const sourceById = new Map(params.sourcePlaylists.map((p) => [p.id, p]));
  const destOwnedByName = new Map<string, NormalizedPlaylist>();
  for (const destPlaylist of params.destinationExistingPlaylists) {
    if (destPlaylist.ownership === 'owned') {
      const normalizedKey = destPlaylist.name.trim().toLowerCase();
      if (!destOwnedByName.has(normalizedKey)) {
        destOwnedByName.set(normalizedKey, destPlaylist);
      }
    }
  }

  const allSkippedLocalTracks: SkippedLocalTrack[] = [];
  let cancelled = false;

  const updateTask = (index: number, patch: Partial<TransferTaskState>) => {
    const current = tasks[index];
    if (!current) return;
    tasks[index] = { ...current, ...patch };
    emitUpdate();
  };

  for (let idx = 0; idx < tasks.length; idx++) {
    const task = tasks[idx];
    if (!task) continue;

    try {
      await params.controller.waitIfPaused();

      if (task.kind === 'clone-playlist' && task.sourcePlaylistId) {
        const sourcePlaylist = sourceById.get(task.sourcePlaylistId);
        if (!sourcePlaylist) {
          updateTask(idx, {
            status: 'failed',
            phaseLabel: 'Missing source playlist',
            error: 'Source playlist could not be found in memory.',
          });
          continue;
        }

        const existingMatch = destOwnedByName.get(sourcePlaylist.name.trim().toLowerCase());

        if (existingMatch && params.options.duplicateStrategy === 'skip') {
          updateTask(idx, {
            status: 'skipped',
            phaseLabel: 'Skipped (already exists on destination)',
            destinationPlaylistId: existingMatch.id,
            destinationUrl: existingMatch.externalUrl ?? undefined,
          });
          continue;
        }

        updateTask(idx, { status: 'running', phaseLabel: 'Reading source tracks' });
        const sourceItems = await params.sourceClient.getPlaylistItems(
          sourcePlaylist.id,
          params.controller.signal
        );
        const { uris, skippedLocalTracks } = splitPlaylistItems(sourcePlaylist, sourceItems);
        if (skippedLocalTracks.length > 0) {
          allSkippedLocalTracks.push(...skippedLocalTracks);
        }

        if (existingMatch && params.options.duplicateStrategy === 'append') {
          updateTask(idx, {
            phaseLabel: 'Checking destination tracks',
            skippedLocalTracks,
          });
          await params.controller.waitIfPaused();

          const existingDestItems = await params.destinationClient.getPlaylistItems(
            existingMatch.id,
            params.controller.signal
          );
          const existingUriSet = new Set(
            existingDestItems.map((item) => item.uri).filter((uri): uri is string => Boolean(uri))
          );
          const missingUris = uris.filter((uri) => !existingUriSet.has(uri));

          if (missingUris.length === 0) {
            updateTask(idx, {
              status: 'skipped',
              phaseLabel: 'Already up to date (0 new tracks)',
              completedCount: 0,
              totalCount: 0,
              destinationPlaylistId: existingMatch.id,
              destinationUrl: existingMatch.externalUrl ?? undefined,
              skippedLocalTracks,
            });
            continue;
          }

          updateTask(idx, {
            phaseLabel: `Appending ${missingUris.length} missing item(s)`,
            completedCount: 0,
            totalCount: missingUris.length,
            destinationPlaylistId: existingMatch.id,
            destinationUrl: existingMatch.externalUrl ?? undefined,
          });

          let appended = 0;
          for (const batch of chunkArray(missingUris, PLAYLIST_ITEM_BATCH_SIZE)) {
            await params.controller.waitIfPaused();
            await params.destinationClient.addPlaylistItems(
              existingMatch.id,
              batch,
              params.controller.signal
            );
            appended += batch.length;
            updateTask(idx, {
              completedCount: appended,
              phaseLabel: `Appended ${appended}/${missingUris.length} items`,
            });
          }

          updateTask(idx, {
            status: 'completed',
            phaseLabel: `Appended ${appended} item(s)`,
            completedCount: appended,
            totalCount: missingUris.length,
          });
          continue;
        }

        await params.controller.waitIfPaused();
        updateTask(idx, {
          phaseLabel: 'Creating destination playlist',
          totalCount: uris.length,
          skippedLocalTracks,
        });

        const created = await params.destinationClient.createPlaylist(
          {
            name: sourcePlaylist.name,
            description: sourcePlaylist.description,
            isPublic: resolvePlaylistVisibility(sourcePlaylist, params.options.visibility),
          },
          params.controller.signal
        );

        destOwnedByName.set(created.name.trim().toLowerCase(), created);
        updateTask(idx, {
          destinationPlaylistId: created.id,
          destinationUrl: created.externalUrl ?? undefined,
        });

        let added = 0;
        for (const batch of chunkArray(uris, PLAYLIST_ITEM_BATCH_SIZE)) {
          await params.controller.waitIfPaused();
          await params.destinationClient.addPlaylistItems(
            created.id,
            batch,
            params.controller.signal
          );
          added += batch.length;
          updateTask(idx, {
            completedCount: added,
            phaseLabel: `Adding items (${added}/${uris.length})`,
          });
        }

        const warnings: string[] = [];
        if (params.options.copyCovers && sourcePlaylist.hasCustomCover && sourcePlaylist.coverUrl) {
          try {
            await params.controller.waitIfPaused();
            updateTask(idx, { phaseLabel: 'Uploading cover image' });
            const base64Jpeg = await prepareCover(
              sourcePlaylist.coverUrl,
              params.controller.signal
            );
            await params.destinationClient.uploadPlaylistCover(
              created.id,
              base64Jpeg,
              params.controller.signal
            );
          } catch (coverError) {
            if (isAbortError(coverError)) throw coverError;
            const detail =
              coverError instanceof Error ? coverError.message : 'Cover upload failed.';
            warnings.push(`Playlist copied without cover art: ${detail}`);
          }
        }

        updateTask(idx, {
          status: 'completed',
          phaseLabel: uris.length === 0 ? 'Created empty playlist' : `Cloned ${added} item(s)`,
          completedCount: added,
          totalCount: uris.length,
          warnings,
        });
      } else if (task.kind === 'follow-playlists') {
        const uris = params.selection.followedPlaylistIds.map(
          (playlistId) => `spotify:playlist:${playlistId}`
        );
        updateTask(idx, {
          status: 'running',
          phaseLabel: 'Re-following playlists',
          totalCount: uris.length,
        });

        let done = 0;
        for (const batch of chunkArray(uris, LIBRARY_URI_BATCH_SIZE)) {
          await params.controller.waitIfPaused();
          await params.destinationClient.saveLibraryUris(batch, params.controller.signal);
          done += batch.length;
          updateTask(idx, {
            completedCount: done,
            phaseLabel: `Re-followed ${done}/${uris.length}`,
          });
        }

        updateTask(idx, {
          status: 'completed',
          phaseLabel: `Re-followed ${done} playlist(s)`,
        });
      } else if (task.kind === 'liked-songs') {
        const localLiked: SkippedLocalTrack[] = [];
        const transferable: string[] = [];
        for (const track of params.savedTracks) {
          if (track.isLocal || !track.uri) {
            localLiked.push({
              playlistId: 'liked-songs',
              playlistName: 'Liked Songs',
              trackName: track.name,
              artists: track.artists,
            });
          } else {
            transferable.push(track.uri);
          }
        }
        if (localLiked.length > 0) {
          allSkippedLocalTracks.push(...localLiked);
        }

        const chronologicalUris = [...transferable].reverse();
        updateTask(idx, {
          status: 'running',
          phaseLabel: 'Saving Liked Songs (preserving order)',
          totalCount: chronologicalUris.length,
          skippedLocalTracks: localLiked,
        });

        let saved = 0;
        for (const batch of chunkArray(chronologicalUris, LIBRARY_URI_BATCH_SIZE)) {
          await params.controller.waitIfPaused();
          await params.destinationClient.saveLibraryUris(batch, params.controller.signal);
          saved += batch.length;
          updateTask(idx, {
            completedCount: saved,
            phaseLabel: `Saved ${saved}/${chronologicalUris.length} tracks`,
          });
        }

        updateTask(idx, {
          status: 'completed',
          phaseLabel: `Saved ${saved} Liked Song(s)`,
        });
      } else if (task.kind === 'saved-albums') {
        const chronologicalUris = [...params.savedAlbums].reverse().map((album) => album.uri);
        updateTask(idx, {
          status: 'running',
          phaseLabel: 'Saving albums',
          totalCount: chronologicalUris.length,
        });

        let saved = 0;
        for (const batch of chunkArray(chronologicalUris, LIBRARY_URI_BATCH_SIZE)) {
          await params.controller.waitIfPaused();
          await params.destinationClient.saveLibraryUris(batch, params.controller.signal);
          saved += batch.length;
          updateTask(idx, {
            completedCount: saved,
            phaseLabel: `Saved ${saved}/${chronologicalUris.length} albums`,
          });
        }

        updateTask(idx, {
          status: 'completed',
          phaseLabel: `Saved ${saved} album(s)`,
        });
      } else if (task.kind === 'followed-artists') {
        const artistUris = params.followedArtists.map((artist) => artist.uri);
        updateTask(idx, {
          status: 'running',
          phaseLabel: 'Following artists',
          totalCount: artistUris.length,
        });

        let saved = 0;
        for (const batch of chunkArray(artistUris, LIBRARY_URI_BATCH_SIZE)) {
          await params.controller.waitIfPaused();
          await params.destinationClient.saveLibraryUris(batch, params.controller.signal);
          saved += batch.length;
          updateTask(idx, {
            completedCount: saved,
            phaseLabel: `Followed ${saved}/${artistUris.length} artists`,
          });
        }

        updateTask(idx, {
          status: 'completed',
          phaseLabel: `Followed ${saved} artist(s)`,
        });
      }
    } catch (error) {
      if (isAbortError(error)) {
        cancelled = true;
        updateTask(idx, {
          status: 'cancelled',
          phaseLabel: 'Cancelled',
        });
        for (let rest = idx + 1; rest < tasks.length; rest++) {
          updateTask(rest, {
            status: 'cancelled',
            phaseLabel: 'Cancelled',
          });
        }
        break;
      }

      const message = error instanceof Error ? error.message : 'Unexpected error during transfer.';
      updateTask(idx, {
        status: 'failed',
        phaseLabel: 'Failed',
        error: message,
      });
    }
  }

  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    cancelled,
    sourceAccountId: params.sourceAccountId,
    destinationAccountId: params.destinationAccountId,
    options: params.options,
    tasks: tasks.map((task) => ({ ...task })),
    skippedLocalTracks: allSkippedLocalTracks,
  };
}

export function buildRetrySelection(
  report: TransferReport,
  originalSelection: TransferSelection
): TransferSelection {
  const failedOwnedIds: string[] = [];
  let retryFollowPlaylists = false;
  let retryLikedSongs = false;
  let retrySavedAlbums = false;
  let retryFollowedArtists = false;

  for (const task of report.tasks) {
    if (task.status !== 'failed' && task.status !== 'cancelled') continue;
    if (task.kind === 'clone-playlist' && task.sourcePlaylistId) {
      failedOwnedIds.push(task.sourcePlaylistId);
    } else if (task.kind === 'follow-playlists') {
      retryFollowPlaylists = true;
    } else if (task.kind === 'liked-songs') {
      retryLikedSongs = true;
    } else if (task.kind === 'saved-albums') {
      retrySavedAlbums = true;
    } else if (task.kind === 'followed-artists') {
      retryFollowedArtists = true;
    }
  }

  return {
    ownedPlaylistIds: failedOwnedIds,
    followedPlaylistIds: retryFollowPlaylists ? originalSelection.followedPlaylistIds : [],
    includeLikedSongs: retryLikedSongs,
    includeSavedAlbums: retrySavedAlbums,
    includeFollowedArtists: retryFollowedArtists,
  };
}
