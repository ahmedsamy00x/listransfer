import type { UseQueryResult } from '@tanstack/react-query';
import { Disc3, Heart, Mic2 } from 'lucide-react';
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/motion/alert';
import { Switch } from '@/components/motion/switch';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  LibraryReadResult,
  NormalizedFollowedArtist,
  NormalizedSavedAlbum,
  NormalizedSavedTrack,
} from '@/shared/types/spotify';

interface LibraryExtrasViewProps {
  section: 'liked' | 'albums' | 'artists';
  likedQuery: UseQueryResult<LibraryReadResult<NormalizedSavedTrack>>;
  albumsQuery: UseQueryResult<LibraryReadResult<NormalizedSavedAlbum>>;
  artistsQuery: UseQueryResult<LibraryReadResult<NormalizedFollowedArtist>>;
  includeLikedSongs: boolean;
  includeSavedAlbums: boolean;
  includeFollowedArtists: boolean;
  onToggleLikedSongs: (next: boolean) => void;
  onToggleSavedAlbums: (next: boolean) => void;
  onToggleFollowedArtists: (next: boolean) => void;
  onLoadLikedSongs: () => void;
  onLoadSavedAlbums: () => void;
  onLoadFollowedArtists: () => void;
}

export function LibraryExtrasView({
  section,
  likedQuery,
  albumsQuery,
  artistsQuery,
  includeLikedSongs,
  includeSavedAlbums,
  includeFollowedArtists,
  onToggleLikedSongs,
  onToggleSavedAlbums,
  onToggleFollowedArtists,
  onLoadLikedSongs,
  onLoadSavedAlbums,
  onLoadFollowedArtists,
}: LibraryExtrasViewProps) {
  const activeMeta =
    section === 'liked'
      ? {
          title: 'Liked Songs',
          description:
            'Transfers saved tracks oldest-first via PUT /me/library so your newest Liked Songs stay on top.',
          Icon: Heart,
          query: likedQuery,
          checked: includeLikedSongs,
          onToggle: onToggleLikedSongs,
          onLoad: onLoadLikedSongs,
          loadLabel: 'Load Liked Songs from Deck A',
        }
      : section === 'albums'
        ? {
            title: 'Saved Albums',
            description: 'Saves albums from your old library onto Deck B in chronological order.',
            Icon: Disc3,
            query: albumsQuery,
            checked: includeSavedAlbums,
            onToggle: onToggleSavedAlbums,
            onLoad: onLoadSavedAlbums,
            loadLabel: 'Load Saved Albums from Deck A',
          }
        : {
            title: 'Followed Artists',
            description:
              'Re-follows artists on Deck B so your Release Radar and artist feeds stay familiar.',
            Icon: Mic2,
            query: artistsQuery,
            checked: includeFollowedArtists,
            onToggle: onToggleFollowedArtists,
            onLoad: onLoadFollowedArtists,
            loadLabel: 'Load Followed Artists from Deck A',
          };

  const { Icon, query } = activeMeta;
  const loadedOk = query.data?.ok ? query.data.items : null;
  const restrictedReason = query.data && !query.data.ok ? query.data.reason : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
            <Icon className="size-4 text-signal" />
            <span>{activeMeta.title}</span>
          </h1>
          <p className="max-w-[68ch] text-xs text-muted-foreground">{activeMeta.description}</p>
        </div>

        <Button
          type="button"
          variant={loadedOk ? 'outline' : 'default'}
          size="sm"
          disabled={query.isFetching}
          onClick={activeMeta.onLoad}
        >
          {query.isFetching ? 'Loading...' : loadedOk ? 'Refresh' : activeMeta.loadLabel}
        </Button>
      </div>

      {query.isFetching && (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-11/12 rounded-lg" />
        </div>
      )}

      {query.error && (
        <Alert variant="destructive" className="rounded-xl border border-destructive/30">
          <AlertIcon />
          <AlertContent>
            <AlertTitle>Failed to load {activeMeta.title}</AlertTitle>
            <AlertDescription>
              {query.error instanceof Error ? query.error.message : 'Unexpected error.'}
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {restrictedReason && (
        <Alert variant="warning" className="rounded-xl border border-warning/30">
          <AlertIcon />
          <AlertContent>
            <AlertTitle>Endpoint restricted in Development Mode</AlertTitle>
            <AlertDescription>{restrictedReason}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {!query.isFetching && !loadedOk && !restrictedReason && !query.error && (
        <div className="space-y-2 rounded-xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
          <p className="text-sm font-medium text-foreground">Load {activeMeta.title} on demand</p>
          <p className="mx-auto max-w-md text-xs text-muted-foreground">
            Optional library categories are fetched only when requested so playlist transfers don’t
            spend extra API quota.
          </p>
        </div>
      )}

      {loadedOk && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Include {loadedOk.length} item(s) in transfer
              </p>
              <p className="text-xs text-muted-foreground">
                Written in batches of 40 URIs to{' '}
                <code className="font-mono-tech">PUT /me/library</code>.
              </p>
            </div>
            <Switch
              checked={activeMeta.checked}
              onCheckedChange={activeMeta.onToggle}
              ariaLabel={`Include ${activeMeta.title}`}
            />
          </div>

          {loadedOk.length > 0 && (
            <ul className="max-h-96 divide-y divide-border/60 overflow-y-auto rounded-xl border border-border bg-card/70">
              {section === 'liked' &&
                (loadedOk as NormalizedSavedTrack[]).map((track, idx) => (
                  <li
                    key={`${track.uri ?? track.name}-${idx}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <span className="truncate font-medium text-foreground">
                      {track.name}{' '}
                      <span className="font-normal text-muted-foreground">
                        · {track.artists.join(', ')}
                      </span>
                    </span>
                    <span className="font-mono-tech shrink-0 text-[11px] text-muted-foreground">
                      {track.isLocal ? 'Local · skip' : (track.albumName ?? '')}
                    </span>
                  </li>
                ))}

              {section === 'albums' &&
                (loadedOk as NormalizedSavedAlbum[]).map((album) => (
                  <li
                    key={album.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <span className="truncate font-medium text-foreground">
                      {album.name}{' '}
                      <span className="font-normal text-muted-foreground">
                        · {album.artists.join(', ')}
                      </span>
                    </span>
                    <span className="font-mono-tech shrink-0 text-[11px] text-muted-foreground">
                      {album.totalTracks} tracks
                    </span>
                  </li>
                ))}

              {section === 'artists' &&
                (loadedOk as NormalizedFollowedArtist[]).map((artist) => (
                  <li
                    key={artist.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <span className="truncate font-medium text-foreground">{artist.name}</span>
                    <span className="max-w-xs truncate text-[11px] text-muted-foreground">
                      {artist.genres.slice(0, 2).join(', ')}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
