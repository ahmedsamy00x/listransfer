import { useMemo, useState } from 'react';
import { ArrowDownToLine, KeyRound, Sparkles } from 'lucide-react';
import {
  Alert,
  AlertAction,
  AlertClose,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/motion/alert';
import { Button } from '@/components/ui/button';
import { LocalhostWarningBar } from '@/features/auth/components/LocalhostWarningBar';
import { useAuth } from '@/features/auth/context/AuthContext';
import { LibraryExtrasView } from '@/features/library/components/LibraryExtrasView';
import { LibraryRail, type LibrarySection } from '@/features/library/components/LibraryRail';
import { PlaylistListView } from '@/features/library/components/PlaylistListView';
import { useAccountPlaylists } from '@/features/library/hooks/useAccountPlaylists';
import { useLibraryExtras } from '@/features/library/hooks/useLibraryExtras';
import { SetupDialog } from '@/features/setup/components/SetupDialog';
import { ActionDock } from '@/features/transfer/components/ActionDock';
import { TransferConsole } from '@/features/transfer/components/TransferConsole';
import { useTransferRunner } from '@/features/transfer/hooks/useTransferRunner';
import type { TransferOptions, TransferSelection } from '@/shared/types/transfer';

const EMPTY_SELECTION: TransferSelection = {
  ownedPlaylistIds: [],
  followedPlaylistIds: [],
  includeLikedSongs: false,
  includeSavedAlbums: false,
  includeFollowedArtists: false,
};

const DEFAULT_OPTIONS: TransferOptions = {
  duplicateStrategy: 'skip',
  visibility: 'preserve',
  copyCovers: true,
};

export function App() {
  const {
    isLocalhost,
    clientId,
    isDemoMode,
    sessions,
    authError,
    rateLimitWaitSeconds,
    sameAccountConnected,
    destinationMissingWriteScopes,
    setClientId,
    clearAuthError,
    connectDeck,
    enterDemoMode,
  } = useAuth();

  const [setupOpen, setSetupOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<LibrarySection>('owned');
  const [selection, setSelection] = useState<TransferSelection>(EMPTY_SELECTION);
  const [options, setOptions] = useState<TransferOptions>(DEFAULT_OPTIONS);
  const [hasAutoSelected, setHasAutoSelected] = useState(false);

  const sourcePlaylistsQuery = useAccountPlaylists('source');
  const destPlaylistsQuery = useAccountPlaylists('destination');
  const extras = useLibraryExtras();
  const runner = useTransferRunner();

  const sourcePlaylists = useMemo(
    () => sourcePlaylistsQuery.data ?? [],
    [sourcePlaylistsQuery.data]
  );
  const destinationPlaylists = useMemo(
    () => destPlaylistsQuery.data ?? [],
    [destPlaylistsQuery.data]
  );

  const ownedPlaylists = useMemo(
    () => sourcePlaylists.filter((p) => p.ownership === 'owned' || p.ownership === 'collaborative'),
    [sourcePlaylists]
  );
  const followedPlaylists = useMemo(
    () => sourcePlaylists.filter((p) => p.ownership === 'followed'),
    [sourcePlaylists]
  );

  const destinationOwnedNames = useMemo(() => {
    const set = new Set<string>();
    for (const p of destinationPlaylists) {
      if (p.ownership === 'owned') {
        set.add(p.name.trim().toLowerCase());
      }
    }
    return set;
  }, [destinationPlaylists]);

  const sourceUserKey = `${sessions.source?.profile.id ?? ''}:${isDemoMode ? 'demo' : 'live'}`;
  const [prevSourceUserKey, setPrevSourceUserKey] = useState(sourceUserKey);
  if (prevSourceUserKey !== sourceUserKey) {
    setPrevSourceUserKey(sourceUserKey);
    setSelection(EMPTY_SELECTION);
    setHasAutoSelected(false);
  } else if (!hasAutoSelected && ownedPlaylists.length > 0) {
    setHasAutoSelected(true);
    setSelection((prev) => ({
      ...prev,
      ownedPlaylistIds: ownedPlaylists.map((p) => p.id),
    }));
  }

  const savedTracks = useMemo(
    () => (extras.likedQuery.data?.ok ? extras.likedQuery.data.items : []),
    [extras.likedQuery.data]
  );
  const savedAlbums = useMemo(
    () => (extras.albumsQuery.data?.ok ? extras.albumsQuery.data.items : []),
    [extras.albumsQuery.data]
  );
  const followedArtists = useMemo(
    () => (extras.artistsQuery.data?.ok ? extras.artistsQuery.data.items : []),
    [extras.artistsQuery.data]
  );

  const toggleOwnedId = (id: string) => {
    setSelection((prev) => {
      const next = new Set(prev.ownedPlaylistIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...prev, ownedPlaylistIds: Array.from(next) };
    });
  };

  const toggleFollowedId = (id: string) => {
    setSelection((prev) => {
      const next = new Set(prev.followedPlaylistIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...prev, followedPlaylistIds: Array.from(next) };
    });
  };

  const isTransferring = runner.status === 'running' || runner.status === 'paused';

  const handleStartTransfer = () => {
    runner.startTransfer({
      sourcePlaylists,
      destinationPlaylists,
      savedTracks,
      savedAlbums,
      followedArtists,
      selection,
      options,
    });
  };

  const handleExportBackup = () => {
    runner.exportBackup({
      sourcePlaylists,
      selection,
      savedTracks,
      savedAlbums,
      followedArtists,
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground md:flex-row">
      <LibraryRail
        activeSection={activeSection}
        onSelectSection={(next) => {
          setActiveSection(next);
          if (runner.status === 'completed') {
            runner.backToSelection();
          }
        }}
        ownedCount={ownedPlaylists.length}
        followedCount={followedPlaylists.length}
        sourcePlaylistTotal={sourcePlaylists.length}
        destPlaylistTotal={destinationPlaylists.length}
        likedCount={extras.likedQuery.data?.ok ? extras.likedQuery.data.items.length : null}
        albumsCount={extras.albumsQuery.data?.ok ? extras.albumsQuery.data.items.length : null}
        artistsCount={extras.artistsQuery.data?.ok ? extras.artistsQuery.data.items.length : null}
        isTransferring={isTransferring}
        onOpenSetup={() => setSetupOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 p-5 sm:p-7">
          <LocalhostWarningBar isLocalhost={isLocalhost} />

          {authError && (
            <Alert
              variant="destructive"
              className="rounded-xl border border-destructive/30"
              onOpenChange={(open) => {
                if (!open) clearAuthError();
              }}
            >
              <AlertIcon />
              <AlertContent>
                <AlertTitle>Spotify authentication error</AlertTitle>
                <AlertDescription>{authError}</AlertDescription>
              </AlertContent>
              <AlertClose />
            </Alert>
          )}

          {sameAccountConnected && (
            <Alert variant="warning" className="rounded-xl border border-warning/30">
              <AlertIcon />
              <AlertContent>
                <AlertTitle>Same account connected on Deck A and Deck B</AlertTitle>
                <AlertDescription>
                  Both slots are signed into <strong>{sessions.source?.profile.displayName}</strong>
                  . Switch Deck B to your target account to transfer across accounts.
                </AlertDescription>
                <AlertAction>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isTransferring}
                    onClick={() => void connectDeck('destination')}
                  >
                    Switch Deck B
                  </Button>
                </AlertAction>
              </AlertContent>
            </Alert>
          )}

          {runner.status !== 'idle' ? (
            <TransferConsole
              status={runner.status}
              tasks={runner.tasks}
              rateLimitWaitSeconds={rateLimitWaitSeconds}
              report={runner.report}
              onPause={runner.pauseTransfer}
              onResume={runner.resumeTransfer}
              onCancel={runner.cancelTransfer}
              onRetryFailed={runner.retryFailed}
              onBackToSelection={runner.backToSelection}
            />
          ) : !clientId && !isDemoMode ? (
            <section className="space-y-4 rounded-xl border border-dashed border-border bg-card/40 px-6 py-14 text-center">
              <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-accent">
                <KeyRound className="size-4 text-signal" />
              </div>
              <div className="mx-auto max-w-md space-y-1.5">
                <h1 className="text-base font-semibold text-foreground">
                  Connect your Spotify Developer App
                </h1>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Paste your personal Development Mode Client ID (owned by your Premium account,
                  with your old account allowlisted), or preview the workspace with sample data.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <Button type="button" size="sm" onClick={() => setSetupOpen(true)}>
                  <KeyRound className="size-3.5" />
                  <span>Enter Client ID</span>
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={enterDemoMode}>
                  <Sparkles className="size-3.5 text-warning" />
                  <span>Preview with sample library</span>
                </Button>
              </div>
            </section>
          ) : !sessions.source ? (
            <section className="space-y-4 rounded-xl border border-dashed border-border bg-card/40 px-6 py-14 text-center">
              <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-accent">
                <ArrowDownToLine className="size-4 text-muted-foreground" />
              </div>
              <div className="mx-auto max-w-md space-y-1.5">
                <h1 className="text-base font-semibold text-foreground">
                  Connect your old Spotify account on Deck A
                </h1>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Make sure that account’s email is listed under{' '}
                  <strong className="text-foreground">User Management</strong> in your Spotify
                  Developer Dashboard, then connect Deck A to load your playlists.
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => void connectDeck('source')}>
                Connect source account
              </Button>
            </section>
          ) : activeSection === 'owned' ? (
            <PlaylistListView
              mode="owned"
              playlists={ownedPlaylists}
              selectedIds={selection.ownedPlaylistIds}
              isLoading={sourcePlaylistsQuery.isLoading}
              error={sourcePlaylistsQuery.error}
              destinationOwnedNames={destinationOwnedNames}
              onToggleId={toggleOwnedId}
              onSelectVisible={(ids) =>
                setSelection((prev) => ({
                  ...prev,
                  ownedPlaylistIds: Array.from(new Set([...prev.ownedPlaylistIds, ...ids])),
                }))
              }
              onClearVisible={(ids) => {
                const visibleSet = new Set(ids);
                setSelection((prev) => ({
                  ...prev,
                  ownedPlaylistIds: prev.ownedPlaylistIds.filter((id) => !visibleSet.has(id)),
                }));
              }}
              onRefresh={() => void sourcePlaylistsQuery.refetch()}
            />
          ) : activeSection === 'followed' ? (
            <PlaylistListView
              mode="followed"
              playlists={followedPlaylists}
              selectedIds={selection.followedPlaylistIds}
              isLoading={sourcePlaylistsQuery.isLoading}
              error={sourcePlaylistsQuery.error}
              destinationOwnedNames={destinationOwnedNames}
              onToggleId={toggleFollowedId}
              onSelectVisible={(ids) =>
                setSelection((prev) => ({
                  ...prev,
                  followedPlaylistIds: Array.from(new Set([...prev.followedPlaylistIds, ...ids])),
                }))
              }
              onClearVisible={(ids) => {
                const visibleSet = new Set(ids);
                setSelection((prev) => ({
                  ...prev,
                  followedPlaylistIds: prev.followedPlaylistIds.filter((id) => !visibleSet.has(id)),
                }));
              }}
              onRefresh={() => void sourcePlaylistsQuery.refetch()}
            />
          ) : (
            <LibraryExtrasView
              section={activeSection}
              likedQuery={extras.likedQuery}
              albumsQuery={extras.albumsQuery}
              artistsQuery={extras.artistsQuery}
              includeLikedSongs={selection.includeLikedSongs}
              includeSavedAlbums={selection.includeSavedAlbums}
              includeFollowedArtists={selection.includeFollowedArtists}
              onToggleLikedSongs={(includeLikedSongs) =>
                setSelection((prev) => ({ ...prev, includeLikedSongs }))
              }
              onToggleSavedAlbums={(includeSavedAlbums) =>
                setSelection((prev) => ({ ...prev, includeSavedAlbums }))
              }
              onToggleFollowedArtists={(includeFollowedArtists) =>
                setSelection((prev) => ({ ...prev, includeFollowedArtists }))
              }
              onLoadLikedSongs={extras.loadLikedSongs}
              onLoadSavedAlbums={extras.loadSavedAlbums}
              onLoadFollowedArtists={extras.loadFollowedArtists}
            />
          )}
        </main>

        {runner.status === 'idle' && sessions.source && (
          <ActionDock
            selection={selection}
            options={options}
            hasDestination={Boolean(sessions.destination)}
            destinationMissingWriteScopes={destinationMissingWriteScopes}
            sameAccountConnected={sameAccountConnected}
            isBackingUp={runner.isBackingUp}
            backupMessage={runner.backupMessage}
            onChangeOptions={setOptions}
            onStartTransfer={handleStartTransfer}
            onExportBackup={handleExportBackup}
          />
        )}
      </div>

      <SetupDialog
        key={`${setupOpen}-${clientId}`}
        open={setupOpen}
        onOpenChange={setSetupOpen}
        clientId={clientId}
        onSaveClientId={setClientId}
        onEnterDemoMode={enterDemoMode}
      />
    </div>
  );
}

export default App;
