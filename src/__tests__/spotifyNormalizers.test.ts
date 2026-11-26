import { describe, expect, it } from 'vitest';
import {
  normalizePlaylist,
  normalizePlaylistItem,
  normalizeSavedAlbum,
  normalizeSavedTrack,
} from '@/shared/lib/spotifyNormalizers';

describe('Spotify Feb 2026 & legacy payload normalizers', () => {
  it('parses Feb 2026 playlist items.total and legacy tracks.total cleanly', () => {
    const feb2026Playlist = normalizePlaylist(
      {
        id: 'pl-1',
        name: 'Road &amp; Rain',
        description: 'Line 1 &quot;Mix&quot;',
        public: false,
        collaborative: false,
        owner: { id: 'old-user', display_name: 'Old User' },
        items: { total: 42 },
        images: [{ url: 'https://i.scdn.co/image/custom123', height: 640, width: 640 }],
      },
      'old-user'
    );

    expect(feb2026Playlist.trackCount).toBe(42);
    expect(feb2026Playlist.ownership).toBe('owned');
    expect(feb2026Playlist.hasCustomCover).toBe(true);
    expect(feb2026Playlist.description).toBe('Line 1 "Mix"');

    const legacyPlaylist = normalizePlaylist(
      {
        id: 'pl-2',
        name: 'Mosaic Collab',
        public: false,
        collaborative: true,
        owner: { id: 'friend-1', display_name: 'Friend' },
        tracks: { total: 18 },
        images: [{ url: 'https://mosaic.scdn.co/640/abc123', height: 640, width: 640 }],
      },
      'old-user'
    );

    expect(legacyPlaylist.trackCount).toBe(18);
    expect(legacyPlaylist.ownership).toBe('collaborative');
    expect(legacyPlaylist.hasCustomCover).toBe(false);

    const followedPlaylist = normalizePlaylist(
      {
        id: 'pl-3',
        name: 'Today Top Hits',
        public: true,
        collaborative: false,
        owner: { id: 'spotify', display_name: 'Spotify' },
        items: { total: 50 },
        images: [],
      },
      'old-user'
    );

    expect(followedPlaylist.ownership).toBe('followed');
    expect(followedPlaylist.hasCustomCover).toBe(false);
  });

  it('normalizes both entry.item (Feb 2026) and entry.track (legacy) playlist items', () => {
    const febItem = normalizePlaylistItem({
      added_at: '2026-03-01T10:00:00Z',
      is_local: false,
      item: {
        id: 'tr1',
        uri: 'spotify:track:tr1',
        name: 'Midnight Drive',
        type: 'track',
        duration_ms: 210000,
        artists: [{ name: 'Artist A' }, { name: 'Artist B' }],
        album: { name: 'Night LP' },
      },
    });

    expect(febItem).toMatchObject({
      uri: 'spotify:track:tr1',
      name: 'Midnight Drive',
      artists: ['Artist A', 'Artist B'],
      isLocal: false,
      type: 'track',
    });

    const legacyItem = normalizePlaylistItem({
      is_local: false,
      track: {
        id: 'ep1',
        uri: 'spotify:episode:ep1',
        name: 'Audio Essay #1',
        type: 'episode',
        duration_ms: 900000,
        show: { name: 'Design Podcast' },
      },
    });

    expect(legacyItem).toMatchObject({
      uri: 'spotify:episode:ep1',
      name: 'Audio Essay #1',
      artists: ['Design Podcast'],
      type: 'episode',
      isLocal: false,
    });
  });

  it('flags spotify:local:* URIs and is_local entries as local files', () => {
    const byUri = normalizePlaylistItem({
      is_local: false,
      item: {
        uri: 'spotify:local:Artist:Album:Song:180',
        name: 'Demo MP3',
        artists: [{ name: 'Artist' }],
      },
    });
    expect(byUri?.isLocal).toBe(true);

    const byFlag = normalizePlaylistItem({
      is_local: true,
      track: null,
    });
    expect(byFlag?.isLocal).toBe(true);

    const emptyNull = normalizePlaylistItem({
      is_local: false,
      track: null,
    });
    expect(emptyNull).toBeNull();
  });

  it('normalizes saved tracks and albums from both item and track/album keys', () => {
    const track = normalizeSavedTrack({
      added_at: '2026-01-10T00:00:00Z',
      item: {
        id: 't9',
        uri: 'spotify:track:t9',
        name: 'Saved Cut',
        artists: [{ name: 'Singer' }],
      },
    });
    expect(track?.uri).toBe('spotify:track:t9');

    const album = normalizeSavedAlbum({
      album: {
        id: 'a9',
        name: 'Album Nine',
        artists: [{ name: 'Band' }],
        total_tracks: 12,
      },
    });
    expect(album?.uri).toBe('spotify:album:a9');
    expect(album?.totalTracks).toBe(12);
  });
});
