import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context/AuthContext';
import { libraryKeys } from '../api/queryKeys';

export function useLibraryExtras() {
  const { sessions, isDemoMode, getClient } = useAuth();
  const userId = sessions.source?.profile.id ?? '';
  const modeKey = isDemoMode ? 'demo' : 'live';
  const sourceKey = `${userId}:${modeKey}`;
  const client = getClient('source');

  const [likedEnabledKey, setLikedEnabledKey] = useState<string | null>(null);
  const [albumsEnabledKey, setAlbumsEnabledKey] = useState<string | null>(null);
  const [artistsEnabledKey, setArtistsEnabledKey] = useState<string | null>(null);

  const likedEnabled = likedEnabledKey === sourceKey;
  const albumsEnabled = albumsEnabledKey === sourceKey;
  const artistsEnabled = artistsEnabledKey === sourceKey;

  const likedQuery = useQuery({
    queryKey: libraryKeys.savedTracks(userId, modeKey),
    queryFn: ({ signal }) => client!.getSavedTracks(signal),
    enabled: Boolean(likedEnabled && sessions.source && client),
    staleTime: 120_000,
    retry: false,
  });

  const albumsQuery = useQuery({
    queryKey: libraryKeys.savedAlbums(userId, modeKey),
    queryFn: ({ signal }) => client!.getSavedAlbums(signal),
    enabled: Boolean(albumsEnabled && sessions.source && client),
    staleTime: 120_000,
    retry: false,
  });

  const artistsQuery = useQuery({
    queryKey: libraryKeys.followedArtists(userId, modeKey),
    queryFn: ({ signal }) => client!.getFollowedArtists(signal),
    enabled: Boolean(artistsEnabled && sessions.source && client),
    staleTime: 120_000,
    retry: false,
  });

  return {
    likedQuery,
    albumsQuery,
    artistsQuery,
    loadLikedSongs: () => {
      if (likedEnabled) void likedQuery.refetch();
      else setLikedEnabledKey(sourceKey);
    },
    loadSavedAlbums: () => {
      if (albumsEnabled) void albumsQuery.refetch();
      else setAlbumsEnabledKey(sourceKey);
    },
    loadFollowedArtists: () => {
      if (artistsEnabled) void artistsQuery.refetch();
      else setArtistsEnabledKey(sourceKey);
    },
  };
}
