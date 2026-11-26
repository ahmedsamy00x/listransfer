import { useState } from 'react';
import { Lock, Music2 } from 'lucide-react';
import { Checkbox } from '@/components/motion/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleIndicator,
  CollapsibleTrigger,
} from '@/components/motion/collapsible';
import { Badge } from '@/components/ui/badge';
import type { NormalizedPlaylist } from '@/shared/types/spotify';
import { PlaylistTrackPreview } from './PlaylistTrackPreview';

interface PlaylistRowProps {
  playlist: NormalizedPlaylist;
  selected: boolean;
  existsOnDestination: boolean;
  onToggleSelect: (playlistId: string) => void;
}

export function PlaylistRow({
  playlist,
  selected,
  existsOnDestination,
  onToggleSelect,
}: PlaylistRowProps) {
  const [expanded, setExpanded] = useState(false);
  const canInspectTracks = playlist.ownership !== 'followed';

  return (
    <li
      className={`rounded-xl transition-colors duration-150 ${
        selected ? 'bg-accent/55' : 'fine-hover-row'
      }`}
    >
      <Collapsible open={expanded} onOpenChange={setExpanded}>
        <div className="flex items-center gap-3 px-3.5 py-3">
          <Checkbox
            checked={selected}
            onCheckedChange={() => onToggleSelect(playlist.id)}
            aria-label={`Select ${playlist.name}`}
          />

          {playlist.coverUrl ? (
            <img
              src={playlist.coverUrl}
              alt=""
              className="size-10 shrink-0 rounded-md border border-border object-cover"
            />
          ) : (
            <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-muted">
              <Music2 className="size-4 text-muted-foreground" />
            </div>
          )}

          <button
            type="button"
            onClick={() => onToggleSelect(playlist.id)}
            className="min-w-0 flex-1 cursor-pointer text-left"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-medium text-foreground">{playlist.name}</span>

              {!playlist.isPublic && (
                <Badge variant="secondary" className="h-5 gap-1 px-1.5 text-[10px]">
                  <Lock className="size-2.5" />
                  Private
                </Badge>
              )}

              {playlist.ownership === 'collaborative' && (
                <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                  Collab · {playlist.ownerDisplayName}
                </Badge>
              )}

              {playlist.ownership === 'followed' && (
                <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                  Re-follow · {playlist.ownerDisplayName}
                </Badge>
              )}

              {existsOnDestination && (
                <Badge className="h-5 border-warning/30 bg-warning/15 px-1.5 text-[10px] text-warning hover:bg-warning/15">
                  Exists on Deck B
                </Badge>
              )}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-muted-foreground">
              {playlist.hasCustomCover && <span>Custom cover</span>}
              {playlist.description && (
                <span className="max-w-xl truncate">{playlist.description}</span>
              )}
            </div>
          </button>

          {canInspectTracks ? (
            <CollapsibleTrigger className="font-mono-tech min-h-7 w-auto shrink-0 gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted/70 hover:text-foreground">
              <span>{playlist.trackCount}</span>
              <CollapsibleIndicator className="ml-0" />
            </CollapsibleTrigger>
          ) : (
            <span className="font-mono-tech shrink-0 px-2 text-xs text-muted-foreground">
              {playlist.trackCount}
            </span>
          )}
        </div>

        {canInspectTracks && (
          <CollapsibleContent contentClassName="px-3.5 pb-3 pt-0.5">
            <PlaylistTrackPreview playlistId={playlist.id} open={expanded} />
          </CollapsibleContent>
        )}
      </Collapsible>
    </li>
  );
}
