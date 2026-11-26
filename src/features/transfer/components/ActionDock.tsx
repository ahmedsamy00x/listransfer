import { ArrowRight, Download } from 'lucide-react';
import { StatefulButton } from '@/components/motion/button/stateful';
import { DigitSwap } from '@/components/motion/digit-swap';
import { Switch } from '@/components/motion/switch';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type {
  DuplicateStrategy,
  TransferOptions,
  TransferSelection,
  VisibilityStrategy,
} from '@/shared/types/transfer';

interface ActionDockProps {
  selection: TransferSelection;
  options: TransferOptions;
  hasDestination: boolean;
  destinationMissingWriteScopes: boolean;
  sameAccountConnected: boolean;
  isBackingUp: boolean;
  backupMessage: string | null;
  onChangeOptions: (next: TransferOptions) => void;
  onStartTransfer: () => void;
  onExportBackup: () => void;
}

export function ActionDock({
  selection,
  options,
  hasDestination,
  destinationMissingWriteScopes,
  sameAccountConnected,
  isBackingUp,
  backupMessage,
  onChangeOptions,
  onStartTransfer,
  onExportBackup,
}: ActionDockProps) {
  const totalQueued =
    selection.ownedPlaylistIds.length +
    selection.followedPlaylistIds.length +
    (selection.includeLikedSongs ? 1 : 0) +
    (selection.includeSavedAlbums ? 1 : 0) +
    (selection.includeFollowedArtists ? 1 : 0);

  const canStart = hasDestination && !destinationMissingWriteScopes && totalQueued > 0;

  return (
    <footer
      aria-label="Transfer controls"
      className="sticky bottom-0 z-20 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-sm sm:px-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="font-mono-tech flex items-center gap-1.5 font-medium text-foreground">
            <DigitSwap value={totalQueued} className="font-semibold text-signal" />
            <span className="text-muted-foreground">queued</span>
          </div>

          <Select
            value={options.duplicateStrategy}
            onValueChange={(value) =>
              onChangeOptions({
                ...options,
                duplicateStrategy: value as DuplicateStrategy,
              })
            }
          >
            <SelectTrigger
              size="sm"
              aria-label="Duplicate playlist behavior"
              className="bg-background text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="skip">Duplicates: Skip existing</SelectItem>
              <SelectItem value="append">Duplicates: Append missing</SelectItem>
              <SelectItem value="create-copy">Duplicates: New copy</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={options.visibility}
            onValueChange={(value) =>
              onChangeOptions({
                ...options,
                visibility: value as VisibilityStrategy,
              })
            }
          >
            <SelectTrigger
              size="sm"
              aria-label="Cloned playlist visibility"
              className="bg-background text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="preserve">Visibility: Match source</SelectItem>
              <SelectItem value="private">Visibility: All private</SelectItem>
              <SelectItem value="public">Visibility: All public</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-2 pl-1">
            <Switch
              checked={options.copyCovers}
              onCheckedChange={(copyCovers) => onChangeOptions({ ...options, copyCovers })}
              ariaLabel="Copy custom playlist cover art"
              className="-mr-2 origin-left scale-75"
            />
            <span className="text-xs text-muted-foreground">Copy covers</span>
          </div>

          {backupMessage && (
            <span className="font-mono-tech text-xs text-muted-foreground">{backupMessage}</span>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {!hasDestination && (
            <span className="mr-1 text-[11px] font-medium text-warning">
              Connect Deck B to transfer
            </span>
          )}
          {sameAccountConnected && (
            <span className="mr-1 text-[11px] font-medium text-warning">
              Same account on A &amp; B
            </span>
          )}

          <StatefulButton
            type="button"
            variant="outline"
            size="sm"
            state={isBackingUp ? 'loading' : 'idle'}
            loadingText="Exporting"
            icon={<Download className="size-3.5" />}
            onClick={onExportBackup}
            className="rounded-lg"
          >
            Export JSON
          </StatefulButton>

          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!canStart}
            onClick={onStartTransfer}
            className="px-4 font-semibold"
          >
            <span>Transfer selected</span>
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </footer>
  );
}
