import { useCallback, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context/AuthContext';
import { libraryKeys } from '@/features/library/api/queryKeys';
import { downloadLibraryBackupJson } from '@/shared/lib/backup';
import type {
  NormalizedFollowedArtist,
  NormalizedPlaylist,
  NormalizedPlaylistItem,
  NormalizedSavedAlbum,
  NormalizedSavedTrack,
} from '@/shared/types/spotify';
import type {
  TransferOptions,
  TransferReport,
  TransferSelection,
  TransferTaskState,
} from '@/shared/types/transfer';
import { buildRetrySelection, runTransfer, TransferController } from '../lib/transferEngine';

export interface StartTransferInput {
  sourcePlaylists: NormalizedPlaylist[];
  destinationPlaylists: NormalizedPlaylist[];
  savedTracks: NormalizedSavedTrack[];
  savedAlbums: NormalizedSavedAlbum[];
  followedArtists: NormalizedFollowedArtist[];
  selection: TransferSelection;
  options: TransferOptions;
}

export function useTransferRunner() {
  const queryClient = useQueryClient();
  const { sessions, isDemoMode, getClient } = useAuth();

  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'completed'>('idle');
  const [tasks, setTasks] = useState<TransferTaskState[]>([]);
  const [report, setReport] = useState<TransferReport | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  const controllerRef = useRef<TransferController | null>(null);
  const lastRunInputRef = useRef<StartTransferInput | null>(null);

  const transferMutation = useMutation({
    mutationFn: async (input: StartTransferInput) => {
      const sourceClient = getClient('source');
      const destinationClient = getClient('destination');
      const sourceSession = sessions.source;
      const destinationSession = sessions.destination;

      if (!sourceClient || !destinationClient || !sourceSession || !destinationSession) {
        throw new Error('Connect both Source (Deck A) and Destination (Deck B) first.');
      }

      lastRunInputRef.current = input;
      const controller = new TransferController();
      controllerRef.current = controller;
      setStatus('running');
      setReport(null);

      return runTransfer({
        sourceAccountId: sourceSession.profile.id,
        destinationAccountId: destinationSession.profile.id,
        sourceClient,
        destinationClient,
        sourcePlaylists: input.sourcePlaylists,
        destinationExistingPlaylists: input.destinationPlaylists,
        savedTracks: input.savedTracks,
        savedAlbums: input.savedAlbums,
        followedArtists: input.followedArtists,
        selection: input.selection,
        options: input.options,
        controller,
        onTasksUpdate: (nextTasks) => setTasks(nextTasks),
      });
    },
    onSuccess: (nextReport) => {
      setReport(nextReport);
      setStatus('completed');
      controllerRef.current = null;
      void queryClient.invalidateQueries({ queryKey: ['library', 'playlists', 'destination'] });
    },
    onError: () => {
      setStatus('completed');
      controllerRef.current = null;
    },
  });

  const backupMutation = useMutation({
    mutationFn: async (input: {
      sourcePlaylists: NormalizedPlaylist[];
      selection: TransferSelection;
      savedTracks: NormalizedSavedTrack[];
      savedAlbums: NormalizedSavedAlbum[];
      followedArtists: NormalizedFollowedArtist[];
    }) => {
      const sourceClient = getClient('source');
      const sourceSession = sessions.source;
      if (!sourceClient || !sourceSession) {
        throw new Error('Connect Source (Deck A) before exporting a backup.');
      }

      const modeKey = isDemoMode ? 'demo' : 'live';
      const selectedOwnedSet = new Set(input.selection.ownedPlaylistIds);
      const selectedFollowedSet = new Set(input.selection.followedPlaylistIds);

      const targets = input.sourcePlaylists.filter(
        (p) =>
          selectedOwnedSet.has(p.id) ||
          selectedFollowedSet.has(p.id) ||
          (selectedOwnedSet.size === 0 &&
            selectedFollowedSet.size === 0 &&
            (p.ownership === 'owned' || p.ownership === 'collaborative'))
      );

      const exported: Array<{ playlist: NormalizedPlaylist; items: NormalizedPlaylistItem[] }> = [];

      for (const playlist of targets) {
        if (playlist.ownership === 'followed') {
          exported.push({ playlist, items: [] });
          continue;
        }
        const items = await queryClient.fetchQuery({
          queryKey: libraryKeys.playlistItems(playlist.id, sourceSession.profile.id, modeKey),
          queryFn: ({ signal }) => sourceClient.getPlaylistItems(playlist.id, signal),
          staleTime: 120_000,
        });
        exported.push({ playlist, items });
      }

      downloadLibraryBackupJson({
        sourceProfile: sourceSession.profile,
        playlists: exported,
        savedTracks: input.savedTracks,
        savedAlbums: input.savedAlbums,
        followedArtists: input.followedArtists,
      });

      return exported.length;
    },
    onSuccess: (count) => {
      setBackupMessage(`Exported ${count} playlist(s) to JSON.`);
    },
    onError: (err) => {
      setBackupMessage(err instanceof Error ? err.message : 'Failed to generate JSON backup.');
    },
  });

  const pauseTransfer = useCallback(() => {
    controllerRef.current?.pause();
    setStatus('paused');
  }, []);

  const resumeTransfer = useCallback(() => {
    controllerRef.current?.resume();
    setStatus('running');
  }, []);

  const cancelTransfer = useCallback(() => {
    controllerRef.current?.cancel();
  }, []);

  const retryFailed = useCallback(() => {
    if (!report || !lastRunInputRef.current) return;
    const retrySelection = buildRetrySelection(report, lastRunInputRef.current.selection);
    transferMutation.mutate({
      ...lastRunInputRef.current,
      selection: retrySelection,
    });
  }, [report, transferMutation]);

  const backToSelection = useCallback(() => {
    setStatus('idle');
    setTasks([]);
    setReport(null);
  }, []);

  return {
    status,
    tasks,
    report,
    backupMessage,
    isBackingUp: backupMutation.isPending,
    startTransfer: transferMutation.mutate,
    exportBackup: backupMutation.mutate,
    pauseTransfer,
    resumeTransfer,
    cancelTransfer,
    retryFailed,
    backToSelection,
  };
}
