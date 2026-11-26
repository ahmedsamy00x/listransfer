import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createDemoEnvironment } from '@/shared/api/demoAdapter';
import { SpotifyAxiosClient } from '@/shared/api/spotifyApi';
import type {
  AccountSession,
  DeckRole,
  SpotifyClientInterface,
  SpotifyTokenSet,
} from '@/shared/types/spotify';
import {
  beginOAuthLogin,
  getStoredClientId,
  handleOAuthCallback,
  isLocalhostHostname,
  loadSessions,
  saveClientId,
  saveSessions,
  type StoredSessions,
} from '../lib/pkce';

export function hasDestinationWriteScope(session: AccountSession | undefined): boolean {
  if (!session) return false;
  if (session.tokens.scope === 'demo') return true;
  const scopes = session.tokens.scope.split(/\s+/);
  return scopes.includes('playlist-modify-public') || scopes.includes('playlist-modify-private');
}

interface AuthContextValue {
  isLocalhost: boolean;
  clientId: string;
  isDemoMode: boolean;
  sessions: StoredSessions;
  authBusyRole: DeckRole | null;
  authError: string | null;
  rateLimitWaitSeconds: number | null;
  sameAccountConnected: boolean;
  destinationMissingWriteScopes: boolean;
  setClientId: (nextId: string) => void;
  clearAuthError: () => void;
  connectDeck: (role: DeckRole) => Promise<void>;
  disconnectDeck: (role: DeckRole) => void;
  swapDecks: () => void;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  getClient: (role: DeckRole) => SpotifyClientInterface | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const isLocalhost =
    typeof window !== 'undefined' && isLocalhostHostname(window.location.hostname);

  const [clientId, setClientIdState] = useState<string>(() => getStoredClientId());
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [sessions, setSessions] = useState<StoredSessions>(() => loadSessions());
  const sessionsRef = useRef<StoredSessions>(sessions);

  const [authBusyRole, setAuthBusyRole] = useState<DeckRole | null>(() =>
    typeof window !== 'undefined' &&
    window.location.pathname === '/callback' &&
    Boolean(window.location.search)
      ? 'source'
      : null
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [rateLimitWaitSeconds, setRateLimitWaitSeconds] = useState<number | null>(null);

  const demoClientsRef = useRef<{
    source: SpotifyClientInterface;
    destination: SpotifyClientInterface;
  } | null>(null);

  const liveClientsRef = useRef<{
    source?: { key: string; client: SpotifyAxiosClient };
    destination?: { key: string; client: SpotifyAxiosClient };
  }>({});

  const createLiveClient = useCallback(
    (role: DeckRole, session: AccountSession, activeClientId: string): SpotifyAxiosClient => {
      return new SpotifyAxiosClient({
        clientId: activeClientId,
        tokens: session.tokens,
        userId: session.profile.id,
        onTokenUpdate: (nextTokens: SpotifyTokenSet) => {
          const current = sessionsRef.current;
          const existing = current[role];
          if (!existing) return;
          const updated: StoredSessions = {
            ...current,
            [role]: { ...existing, tokens: nextTokens },
          };
          sessionsRef.current = updated;
          setSessions(updated);
          saveSessions(updated);
        },
        onRateLimit: (waitSeconds) => {
          setRateLimitWaitSeconds(waitSeconds);
        },
      });
    },
    []
  );

  const getClient = useCallback(
    (role: DeckRole): SpotifyClientInterface | null => {
      if (isDemoMode && demoClientsRef.current) {
        return demoClientsRef.current[role];
      }
      const session = sessionsRef.current[role];
      const trimmedId = clientId.trim();
      if (!session || !trimmedId) return null;

      const cacheKey = `${trimmedId}:${session.profile.id}:${session.tokens.accessToken}`;
      const cached = liveClientsRef.current[role];
      if (cached && cached.key === cacheKey) {
        return cached.client;
      }

      const client = createLiveClient(role, session, trimmedId);
      liveClientsRef.current[role] = { key: cacheKey, client };
      return client;
    },
    [clientId, createLiveClient, isDemoMode]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname !== '/callback' || !window.location.search) return;

    let active = true;
    const search = window.location.search;

    handleOAuthCallback(search)
      .then(async ({ role, tokens }) => {
        if (!active) return;
        setAuthBusyRole(role);
        const activeClientId = getStoredClientId();
        const tempClient = new SpotifyAxiosClient({
          clientId: activeClientId,
          tokens,
        });
        const profile = await tempClient.getMe();
        if (!active) return;

        const newSession: AccountSession = { role, profile, tokens };
        const nextSessions: StoredSessions = {
          ...sessionsRef.current,
          [role]: newSession,
        };
        sessionsRef.current = nextSessions;
        liveClientsRef.current[role] = undefined;
        setSessions(nextSessions);
        saveSessions(nextSessions);
        window.history.replaceState({}, '', '/');
        void queryClient.invalidateQueries({ queryKey: ['library'] });
      })
      .catch((error) => {
        if (!active) return;
        setAuthError(error instanceof Error ? error.message : 'Spotify login callback failed.');
        window.history.replaceState({}, '', '/');
      })
      .finally(() => {
        if (active) {
          setAuthBusyRole(null);
        }
      });

    return () => {
      active = false;
    };
  }, [queryClient]);

  const setClientId = useCallback(
    (nextId: string) => {
      const trimmed = nextId.trim();
      saveClientId(trimmed);
      setClientIdState(trimmed);
      liveClientsRef.current = {};
      if (trimmed) {
        setIsDemoMode(false);
        demoClientsRef.current = null;
      }
      void queryClient.invalidateQueries({ queryKey: ['library'] });
    },
    [queryClient]
  );

  const connectDeck = useCallback(
    async (role: DeckRole) => {
      setAuthError(null);
      if (isDemoMode) {
        setIsDemoMode(false);
        demoClientsRef.current = null;
        sessionsRef.current = {};
        setSessions({});
        saveSessions({});
      }
      try {
        setAuthBusyRole(role);
        const url = await beginOAuthLogin(role, clientId);
        window.location.assign(url);
      } catch (error) {
        setAuthBusyRole(null);
        setAuthError(error instanceof Error ? error.message : 'Could not initiate Spotify login.');
      }
    },
    [clientId, isDemoMode]
  );

  const disconnectDeck = useCallback(
    (role: DeckRole) => {
      const next = { ...sessionsRef.current };
      delete next[role];
      sessionsRef.current = next;
      liveClientsRef.current[role] = undefined;
      setSessions(next);
      if (!isDemoMode) {
        saveSessions(next);
      }
      queryClient.removeQueries({ queryKey: ['library', 'playlists', role] });
      if (role === 'source') {
        queryClient.removeQueries({ queryKey: ['library'] });
      }
    },
    [isDemoMode, queryClient]
  );

  const swapDecks = useCallback(() => {
    const current = sessionsRef.current;
    const next: StoredSessions = {};
    if (current.destination) {
      next.source = { ...current.destination, role: 'source' };
    }
    if (current.source) {
      next.destination = { ...current.source, role: 'destination' };
    }

    if (isDemoMode && demoClientsRef.current) {
      demoClientsRef.current = {
        source: demoClientsRef.current.destination,
        destination: demoClientsRef.current.source,
      };
    }

    liveClientsRef.current = {};
    sessionsRef.current = next;
    setSessions(next);
    if (!isDemoMode) {
      saveSessions(next);
    }
    queryClient.removeQueries({ queryKey: ['library'] });
  }, [isDemoMode, queryClient]);

  const enterDemoMode = useCallback(() => {
    const demo = createDemoEnvironment();
    demoClientsRef.current = {
      source: demo.sourceClient,
      destination: demo.destinationClient,
    };
    liveClientsRef.current = {};
    setIsDemoMode(true);
    setAuthError(null);
    const nextSessions: StoredSessions = {
      source: demo.sourceSession,
      destination: demo.destinationSession,
    };
    sessionsRef.current = nextSessions;
    setSessions(nextSessions);
    queryClient.removeQueries({ queryKey: ['library'] });
  }, [queryClient]);

  const exitDemoMode = useCallback(() => {
    demoClientsRef.current = null;
    liveClientsRef.current = {};
    setIsDemoMode(false);
    const stored = loadSessions();
    sessionsRef.current = stored;
    setSessions(stored);
    queryClient.removeQueries({ queryKey: ['library'] });
  }, [queryClient]);

  const sameAccountConnected = useMemo(
    () =>
      Boolean(
        sessions.source &&
        sessions.destination &&
        sessions.source.profile.id === sessions.destination.profile.id
      ),
    [sessions.destination, sessions.source]
  );

  const destinationMissingWriteScopes = useMemo(
    () => Boolean(sessions.destination && !hasDestinationWriteScope(sessions.destination)),
    [sessions.destination]
  );

  return (
    <AuthContext.Provider
      value={{
        isLocalhost,
        clientId,
        isDemoMode,
        sessions,
        authBusyRole,
        authError,
        rateLimitWaitSeconds,
        sameAccountConnected,
        destinationMissingWriteScopes,
        setClientId,
        clearAuthError: () => setAuthError(null),
        connectDeck,
        disconnectDeck,
        swapDecks,
        enterDemoMode,
        exitDemoMode,
        getClient,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within <AuthProvider>');
  }
  return ctx;
}
