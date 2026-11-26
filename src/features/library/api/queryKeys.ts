import type { DeckRole } from '@/shared/types/spotify';

export const libraryKeys = {
  all: ['library'] as const,
  playlists: (role: DeckRole, userId: string, modeKey: string) =>
    ['library', 'playlists', role, userId, modeKey] as const,
  playlistItems: (playlistId: string, userId: string, modeKey: string) =>
    ['library', 'playlistItems', playlistId, userId, modeKey] as const,
  savedTracks: (userId: string, modeKey: string) =>
    ['library', 'savedTracks', userId, modeKey] as const,
  savedAlbums: (userId: string, modeKey: string) =>
    ['library', 'savedAlbums', userId, modeKey] as const,
  followedArtists: (userId: string, modeKey: string) =>
    ['library', 'followedArtists', userId, modeKey] as const,
};
