import { AlertTriangle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { usePlaylistItems } from '../hooks/usePlaylistItems';

interface PlaylistTrackPreviewProps {
  playlistId: string;
  open: boolean;
}

function formatDuration(ms: number): string {
  if (!ms) return '--:--';
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function PlaylistTrackPreview({ playlistId, open }: PlaylistTrackPreviewProps) {
  const { data: items, isLoading, error } = usePlaylistItems(playlistId, open);

  if (!open) return null;

  if (isLoading) {
    return (
      <div className="space-y-1.5 py-1">
        <Skeleton className="h-5 w-full rounded" />
        <Skeleton className="h-5 w-11/12 rounded" />
        <Skeleton className="h-5 w-10/12 rounded" />
      </div>
    );
  }

  if (error) {
    return (
      <p className="py-1 text-xs text-destructive">
        {error instanceof Error ? error.message : 'Unable to load playlist items.'}
      </p>
    );
  }

  if (!items || items.length === 0) {
    return <p className="py-1 text-xs text-muted-foreground">This playlist has 0 items.</p>;
  }

  const localCount = items.filter((item) => item.isLocal).length;

  return (
    <div className="space-y-2">
      {localCount > 0 && (
        <div className="flex items-start gap-1.5 rounded-md bg-warning/10 px-2.5 py-1.5 text-[11px] text-warning">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {localCount} local file(s) detected — Spotify’s API cannot add local files remotely, so
            they will be skipped and listed in your final report.
          </span>
        </div>
      )}

      <ul className="max-h-56 divide-y divide-border/60 overflow-y-auto rounded-lg border border-border/60 bg-background/70">
        {items.map((item, idx) => (
          <li
            key={`${item.uri ?? item.name}-${idx}`}
            className="flex items-center justify-between gap-3 px-3 py-1.5 text-xs"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="font-mono-tech w-6 shrink-0 text-[11px] text-muted-foreground">
                {idx + 1}
              </span>
              <span className="truncate font-medium text-foreground">{item.name}</span>
              {item.artists.length > 0 && (
                <span className="truncate text-muted-foreground">{item.artists.join(', ')}</span>
              )}
              {item.isLocal && (
                <span className="shrink-0 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning">
                  Local · skip
                </span>
              )}
            </div>
            <span className="font-mono-tech shrink-0 text-[11px] text-muted-foreground">
              {formatDuration(item.durationMs)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
