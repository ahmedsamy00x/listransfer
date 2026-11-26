import type { AxiosAdapter } from 'axios';
import { exchangeAuthorizationCode } from '@/shared/api/spotifyAccountsApi';
import type { AccountSession, DeckRole, SpotifyTokenSet } from '@/shared/types/spotify';

export const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
export const CLIENT_ID_STORAGE_KEY = 'listransfer_client_id';
export const SESSIONS_STORAGE_KEY = 'listransfer_sessions';
export const PENDING_AUTH_STORAGE_KEY = 'listransfer_oauth_pending';
export const RECOMMENDED_REDIRECT_URI = 'http://127.0.0.1:5173/callback';

export const SOURCE_SCOPES = [
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read',
  'user-follow-read',
] as const;

export const DESTINATION_SCOPES = [
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-public',
  'playlist-modify-private',
  'ugc-image-upload',
  'user-library-read',
  'user-library-modify',
  'user-follow-read',
  'user-follow-modify',
] as const;

export interface PendingOAuthState {
  role: DeckRole;
  state: string;
  codeVerifier: string;
  clientId: string;
  redirectUri: string;
  createdAt: number;
}

export interface AuthCallbackResult {
  role: DeckRole;
  tokens: SpotifyTokenSet;
}

const PKCE_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
const inFlightCodeExchanges = new Map<string, Promise<AuthCallbackResult>>();

export function isLocalhostHostname(hostname: string): boolean {
  return hostname.toLowerCase() === 'localhost';
}

export function getLoopbackRedirectUrl(currentHref: string): string {
  const url = new URL(currentHref);
  url.hostname = '127.0.0.1';
  return url.toString();
}

export function getRedirectUri(origin?: string): string {
  const resolvedOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5173');
  return `${resolvedOrigin}/callback`;
}

export function getStoredClientId(): string {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(CLIENT_ID_STORAGE_KEY)?.trim();
    if (saved) return saved;
  }
  const envClientId = (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_SPOTIFY_CLIENT_ID;
  return envClientId?.trim() ?? '';
}

export function saveClientId(clientId: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = clientId.trim();
  if (trimmed) {
    window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
  }
}

export function generateRandomString(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let output = '';
  for (let i = 0; i < length; i++) {
    const byte = bytes[i] ?? 0;
    output += PKCE_CHARSET[byte % PKCE_CHARSET.length] ?? 'A';
  }
  return output;
}

export function generateCodeVerifier(length = 64): string {
  const safeLength = Math.max(43, Math.min(128, length));
  return generateRandomString(safeLength);
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function generateCodeChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return base64UrlEncode(digest);
}

export function buildAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
  scopes: readonly string[];
  showDialog?: boolean;
}): string {
  const search = new URLSearchParams({
    client_id: params.clientId,
    response_type: 'code',
    redirect_uri: params.redirectUri,
    code_challenge_method: 'S256',
    code_challenge: params.codeChallenge,
    state: params.state,
    scope: params.scopes.join(' '),
    show_dialog: params.showDialog === false ? 'false' : 'true',
  });
  return `${SPOTIFY_AUTH_URL}?${search.toString()}`;
}

export async function beginOAuthLogin(role: DeckRole, clientId: string): Promise<string> {
  const trimmedId = clientId.trim();
  if (!trimmedId) {
    throw new Error('Enter and save your Spotify Client ID before connecting an account.');
  }
  if (typeof window !== 'undefined' && isLocalhostHostname(window.location.hostname)) {
    throw new Error(
      'Spotify blocks "localhost" redirect URIs. Switch to http://127.0.0.1:5173 first.'
    );
  }

  const codeVerifier = generateCodeVerifier(64);
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const state = generateRandomString(32);
  const redirectUri = getRedirectUri();
  const scopes = role === 'source' ? SOURCE_SCOPES : DESTINATION_SCOPES;

  const pending: PendingOAuthState = {
    role,
    state,
    codeVerifier,
    clientId: trimmedId,
    redirectUri,
    createdAt: Date.now(),
  };
  window.sessionStorage.setItem(PENDING_AUTH_STORAGE_KEY, JSON.stringify(pending));

  return buildAuthorizeUrl({
    clientId: trimmedId,
    redirectUri,
    codeChallenge,
    state,
    scopes,
    showDialog: true,
  });
}

export async function handleOAuthCallback(
  search: string,
  options?: { adapter?: AxiosAdapter; storage?: Storage }
): Promise<AuthCallbackResult> {
  const storage = options?.storage ?? window.sessionStorage;
  const params = new URLSearchParams(search);

  const authError = params.get('error');
  if (authError) {
    storage.removeItem(PENDING_AUTH_STORAGE_KEY);
    if (authError === 'access_denied') {
      throw new Error(
        'Authorization was cancelled or denied. If Spotify showed an access error, make sure this account email is listed under User Management in your Spotify Developer Dashboard.'
      );
    }
    throw new Error(`Spotify authorization returned an error: ${authError}`);
  }

  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) {
    throw new Error('Missing authorization code or state parameter in callback URL.');
  }

  const existingFlight = inFlightCodeExchanges.get(code);
  if (existingFlight) {
    return existingFlight;
  }

  const pendingRaw = storage.getItem(PENDING_AUTH_STORAGE_KEY);
  storage.removeItem(PENDING_AUTH_STORAGE_KEY);

  if (!pendingRaw) {
    throw new Error('Login session expired or missing. Start connecting the deck again.');
  }

  let pending: PendingOAuthState;
  try {
    pending = JSON.parse(pendingRaw) as PendingOAuthState;
  } catch {
    throw new Error('Stored OAuth session state was corrupted. Please connect again.');
  }

  if (pending.state !== state) {
    throw new Error('OAuth state mismatch. Rejected callback for security.');
  }

  const promise = exchangeAuthorizationCode({
    clientId: pending.clientId,
    code,
    redirectUri: pending.redirectUri,
    codeVerifier: pending.codeVerifier,
    adapter: options?.adapter,
  }).then((tokens) => ({ role: pending.role, tokens }));

  inFlightCodeExchanges.set(code, promise);
  return promise;
}

export function resetInFlightCodeExchangesForTests(): void {
  inFlightCodeExchanges.clear();
}

export type StoredSessions = Partial<Record<DeckRole, AccountSession>>;

export function loadSessions(storage?: Storage): StoredSessions {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.sessionStorage : undefined);
  if (!targetStorage) return {};
  try {
    const raw = targetStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StoredSessions;
  } catch {
    return {};
  }
}

export function saveSessions(sessions: StoredSessions, storage?: Storage): void {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.sessionStorage : undefined);
  if (!targetStorage) return;
  targetStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
}
