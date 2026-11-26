import { useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/motion/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { NormalizedPlaylist } from '@/shared/types/spotify';
import { PlaylistRow } from './PlaylistRow';

type OwnedFilter = 'all' | 'private' | 'public' | 'conflicts';

interface PlaylistListViewProps {
  mode: 'owned' | 'followed';
  playlists: NormalizedPlaylist[];
  selectedIds: string[];
  isLoading: boolean;
  error: Error | null;
  destinationOwnedNames: Set<string>;
  onToggleId: (id: string) => void;
  onSelectVisible: (ids: string[]) => void;
  onClearVisible: (ids: string[]) => void;
  onRefresh: () => void;
}

export function PlaylistListView({
  mode,
  playlists,
  selectedIds,
  isLoading,
  error,
  destinationOwnedNames,
  onToggleId,
  onSelectVisible,
  onClearVisible,
  onRefresh,
}: PlaylistListViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [ownedFilter, setOwnedFilter] = useState<OwnedFilter>('all');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const visiblePlaylists = useMemo(() => {
    return playlists.filter((playlist) => {
      if (normalizedSearch) {
        const hay =
          `${playlist.name} ${playlist.description} ${playlist.ownerDisplayName}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      if (mode === 'owned') {
        if (ownedFilter === 'private') return !playlist.isPublic;
        if (ownedFilter === 'public') return playlist.isPublic;
        if (ownedFilter === 'conflicts') {
          return destinationOwnedNames.has(playlist.name.trim().toLowerCase());
        }
      }
      return true;
    });
  }, [destinationOwnedNames, mode, normalizedSearch, ownedFilter, playlists]);

  const visibleIds = useMemo(() => visiblePlaylists.map((p) => p.id), [visiblePlaylists]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            {mode === 'owned' ? 'Owned & Collaborative Playlists' : 'Followed Playlists'}
          </h1>
          <p className="mt-0.5 max-w-[70ch] text-xs text-muted-foreground">
            {mode === 'owned'
              ? 'Cloned directly to Deck B so your new account becomes the full owner with an editable tracklist.'
              : 'Spotify Development Mode restricts reading tracks from third-party playlists; selected items are re-followed on Deck B.'}
          </p>
        </div>

        <Button type="button" variant="outline" size="sm" disabled={isLoading} onClick={onRefresh}>
          <RefreshCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Reload</span>
        </Button>
      </div>

      {mode === 'followed' && (
        <Alert variant="info" className="rounded-xl border border-border">
          <AlertIcon />
          <AlertContent>
            <AlertTitle>Re-follow behavior</AlertTitle>
            <AlertDescription>
              Playlists owned by Spotify or other creators keep updating automatically when
              re-followed on Deck B.
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive" className="rounded-xl border border-destructive/30">
          <AlertIcon />
          <AlertContent>
            <AlertTitle>Could not load playlists</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </AlertContent>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-md min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              mode === 'owned'
                ? 'Search owned or collaborative playlists...'
                : 'Search followed playlists...'
            }
            className="h-8.5 bg-card pl-8.5 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'owned' && (
            <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
              {(
                [
                  ['all', 'All'],
                  ['private', 'Private'],
                  ['public', 'Public'],
                  ['conflicts', 'On Deck B'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setOwnedFilter(value)}
                  className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    ownedFilter === value
                      ? 'bg-accent font-semibold text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={visibleIds.length === 0}
              onClick={() => onSelectVisible(visibleIds)}
            >
              Select all
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={visibleIds.length === 0}
              onClick={() => onClearVisible(visibleIds)}
              className="text-muted-foreground"
            >
              Clear
            </Button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : visiblePlaylists.length === 0 ? (
        <div className="space-y-1 rounded-xl border border-dashed border-border bg-card/40 px-4 py-12 text-center">
          <p className="text-sm font-medium text-foreground">
            {playlists.length === 0
              ? mode === 'owned'
                ? 'No owned playlists found on Deck A'
                : 'No followed third-party playlists found'
              : 'No playlists match your filter'}
          </p>
          <p className="text-xs text-muted-foreground">
            {playlists.length === 0
              ? 'Create or follow playlists on the source account, then click Reload.'
              : 'Try clearing the search query or switching filter pills.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {visiblePlaylists.map((playlist) => (
            <PlaylistRow
              key={playlist.id}
              playlist={playlist}
              selected={selectedSet.has(playlist.id)}
              existsOnDestination={destinationOwnedNames.has(playlist.name.trim().toLowerCase())}
              onToggleSelect={onToggleId}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
