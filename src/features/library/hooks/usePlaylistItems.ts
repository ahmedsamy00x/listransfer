import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context/AuthContext';
import { libraryKeys } from '../api/queryKeys';

export function usePlaylistItems(playlistId: string, enabled: boolean) {
  const { sessions, isDemoMode, getClient } = useAuth();
  const userId = sessions.source?.profile.id ?? '';
  const modeKey = isDemoMode ? 'demo' : 'live';
  const client = getClient('source');

  return useQuery({
    queryKey: libraryKeys.playlistItems(playlistId, userId, modeKey),
    queryFn: ({ signal }) => {
      if (!client) {
        throw new Error('Connect a source account first.');
      }
      return client.getPlaylistItems(playlistId, signal);
    },
    enabled: Boolean(enabled && sessions.source && client && playlistId),
    staleTime: 120_000,
    retry: false,
  });
}
