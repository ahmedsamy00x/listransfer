import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context/AuthContext';
import type { DeckRole } from '@/shared/types/spotify';
import { libraryKeys } from '../api/queryKeys';

export function useAccountPlaylists(role: DeckRole) {
  const { sessions, isDemoMode, getClient } = useAuth();
  const session = sessions[role];
  const userId = session?.profile.id ?? '';
  const modeKey = isDemoMode ? 'demo' : 'live';
  const client = getClient(role);

  return useQuery({
    queryKey: libraryKeys.playlists(role, userId, modeKey),
    queryFn: ({ signal }) => {
      if (!client) {
        throw new Error(`No ${role} Spotify client connected.`);
      }
      return client.getMyPlaylists(signal);
    },
    enabled: Boolean(session && client),
    staleTime: 60_000,
    retry: false,
  });
}
