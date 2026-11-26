import { LogOut, RefreshCw, ShieldAlert, UserCheck } from 'lucide-react';
import { AnimatedBadge } from '@/components/motion/animated-badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import type { AccountSession, DeckRole } from '@/shared/types/spotify';

interface AccountSlotCardProps {
  role: DeckRole;
  session?: AccountSession;
  playlistCount?: number;
  isBusy: boolean;
  isTransferring: boolean;
  canConnect: boolean;
  missingWriteScope?: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? 'SP').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
}

export function AccountSlotCard({
  role,
  session,
  playlistCount,
  isBusy,
  isTransferring,
  canConnect,
  missingWriteScope,
  onConnect,
  onDisconnect,
}: AccountSlotCardProps) {
  const isSource = role === 'source';

  return (
    <div className="space-y-2 rounded-lg bg-accent/60 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="font-mono-tech flex items-center gap-1.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
          <span
            className={`size-1.5 rounded-full ${session ? 'bg-signal' : 'bg-muted-foreground/40'}`}
          />
          <span>{isSource ? 'Source · A' : 'Dest · B'}</span>
        </div>

        {session && (
          <AnimatedBadge
            size="sm"
            status={missingWriteScope ? 'warning' : isSource ? 'neutral' : 'info'}
            showIcon={false}
          >
            {missingWriteScope ? 'Read-only' : isSource ? 'Read' : 'Owner'}
          </AnimatedBadge>
        )}
      </div>

      {session ? (
        <>
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar className="size-7 shrink-0 border border-border">
              {session.profile.avatarUrl && (
                <AvatarImage src={session.profile.avatarUrl} alt={session.profile.displayName} />
              )}
              <AvatarFallback className="bg-background text-[10px] font-semibold text-foreground">
                {getInitials(session.profile.displayName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">
                {session.profile.displayName}
              </p>
              <p className="font-mono-tech truncate text-[10px] text-muted-foreground">
                @{session.profile.id}
                {typeof playlistCount === 'number' ? ` · ${playlistCount}` : ''}
              </p>
            </div>
          </div>

          {missingWriteScope && (
            <div className="flex items-start gap-1.5 rounded-md border border-warning/30 bg-warning/10 px-2 py-1.5 text-[11px] text-warning">
              <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>Swapped from Deck A. Grant write scope to create playlists.</span>
            </div>
          )}

          <div className="flex items-center gap-1 pt-0.5">
            <Button
              type="button"
              variant="secondary"
              size="xs"
              disabled={isTransferring || isBusy}
              onClick={onConnect}
              className="flex-1 justify-center text-[11px]"
            >
              <RefreshCw className={`size-3 ${isBusy ? 'animate-spin' : ''}`} />
              <span>{missingWriteScope ? 'Grant write' : 'Switch'}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={isTransferring}
              onClick={onDisconnect}
              aria-label={`Disconnect ${isSource ? 'source' : 'destination'} account`}
              className="text-muted-foreground hover:text-destructive"
            >
              <LogOut className="size-3" />
            </Button>
          </div>
        </>
      ) : (
        <div className="space-y-2">
          <p className="text-xs leading-snug text-muted-foreground">
            {isSource
              ? 'Old Spotify account to read playlists from.'
              : 'New Premium account that will own clones.'}
          </p>
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!canConnect || isBusy}
            onClick={onConnect}
            className="w-full text-xs"
          >
            <UserCheck className="size-3.5" />
            <span>
              {isBusy ? 'Connecting...' : isSource ? 'Connect source' : 'Connect destination'}
            </span>
          </Button>
        </div>
      )}
    </div>
  );
}
