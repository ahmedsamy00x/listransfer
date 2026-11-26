import {
  ArrowLeftRight,
  Disc3,
  Heart,
  KeyRound,
  ListMusic,
  Mic2,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { AccountSlotCard } from '@/features/auth/components/AccountSlotCard';
import { useAuth } from '@/features/auth/context/AuthContext';
import { ThemeToggleButton } from '@/features/theme/components/ThemeToggleButton';

export type LibrarySection = 'owned' | 'followed' | 'liked' | 'albums' | 'artists';

interface LibraryRailProps {
  activeSection: LibrarySection;
  onSelectSection: (section: LibrarySection) => void;
  ownedCount: number;
  followedCount: number;
  sourcePlaylistTotal: number;
  destPlaylistTotal: number;
  likedCount: number | null;
  albumsCount: number | null;
  artistsCount: number | null;
  isTransferring: boolean;
  onOpenSetup: () => void;
}

export function LibraryRail({
  activeSection,
  onSelectSection,
  ownedCount,
  followedCount,
  sourcePlaylistTotal,
  destPlaylistTotal,
  likedCount,
  albumsCount,
  artistsCount,
  isTransferring,
  onOpenSetup,
}: LibraryRailProps) {
  const {
    clientId,
    isDemoMode,
    sessions,
    authBusyRole,
    destinationMissingWriteScopes,
    connectDeck,
    disconnectDeck,
    swapDecks,
    exitDemoMode,
  } = useAuth();

  const canConnect = Boolean(clientId.trim()) || isDemoMode;

  const navItems: Array<{
    key: LibrarySection;
    label: string;
    count: number | null;
    Icon: typeof ListMusic;
  }> = [
    {
      key: 'owned',
      label: 'Owned Playlists',
      count: sessions.source ? ownedCount : null,
      Icon: ListMusic,
    },
    {
      key: 'followed',
      label: 'Followed',
      count: sessions.source ? followedCount : null,
      Icon: Users,
    },
    { key: 'liked', label: 'Liked Songs', count: likedCount, Icon: Heart },
    { key: 'albums', label: 'Saved Albums', count: albumsCount, Icon: Disc3 },
    { key: 'artists', label: 'Followed Artists', count: artistsCount, Icon: Mic2 },
  ];

  return (
    <aside
      aria-label="Workspace navigation and accounts"
      className="flex w-full shrink-0 flex-col justify-between gap-5 border-b border-sidebar-border bg-sidebar p-4 text-sidebar-foreground md:w-64 md:border-r md:border-b-0"
    >
      <div className="space-y-5">
        {/* Brand + Mode Switcher */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-md bg-foreground text-background"
            >
              <svg viewBox="0 0 24 24" className="size-3.5" fill="none">
                <circle cx="7" cy="12" r="3.2" className="fill-signal" />
                <circle cx="17" cy="12" r="3.2" fill="currentColor" />
                <path
                  d="M10.2 12H13.8"
                  className="stroke-signal"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="truncate text-sm font-semibold tracking-tight">LISTRANSFER</span>
            {isDemoMode && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning">
                <Sparkles className="size-2.5" />
                Demo
              </span>
            )}
          </div>
          <ThemeToggleButton />
        </div>

        {/* Source & Destination Account Slots */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Accounts
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={isTransferring || (!sessions.source && !sessions.destination)}
              onClick={swapDecks}
              className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <ArrowLeftRight className="size-3" />
              <span>Swap</span>
            </Button>
          </div>

          <AccountSlotCard
            role="source"
            session={sessions.source}
            playlistCount={sessions.source ? sourcePlaylistTotal : undefined}
            isBusy={authBusyRole === 'source'}
            isTransferring={isTransferring}
            canConnect={canConnect}
            onConnect={() => void connectDeck('source')}
            onDisconnect={() => disconnectDeck('source')}
          />

          <AccountSlotCard
            role="destination"
            session={sessions.destination}
            playlistCount={sessions.destination ? destPlaylistTotal : undefined}
            isBusy={authBusyRole === 'destination'}
            isTransferring={isTransferring}
            canConnect={canConnect}
            missingWriteScope={destinationMissingWriteScopes}
            onConnect={() => void connectDeck('destination')}
            onDisconnect={() => disconnectDeck('destination')}
          />
        </div>

        <Separator />

        {/* Vertical Library Navigation */}
        <nav aria-label="Library sections" className="space-y-0.5">
          {navItems.map(({ key, label, count, Icon }) => {
            const active = activeSection === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectSection(key)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                    : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  <Icon className="size-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                {count !== null && (
                  <span className="font-mono-tech shrink-0 text-[11px] text-muted-foreground">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Setup / Demo Controls */}
      <div className="space-y-1.5 border-t border-sidebar-border pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenSetup}
          className="w-full justify-between text-xs"
        >
          <span className="flex items-center gap-1.5">
            <KeyRound className="size-3.5 text-signal" />
            <span>{clientId ? 'Client ID configured' : 'API Setup'}</span>
          </span>
          <span className="font-mono-tech text-[10px] text-muted-foreground">
            {clientId ? `${clientId.slice(0, 6)}…` : 'Required'}
          </span>
        </Button>

        {isDemoMode && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={exitDemoMode}
            className="w-full text-muted-foreground hover:text-foreground"
          >
            Exit sample library
          </Button>
        )}
      </div>
    </aside>
  );
}
