import type { AxiosAdapter } from 'axios';
import type { SpotifyTokenSet } from '@/shared/types/spotify';
import { ApiError, createHttpClient } from './httpClient';

interface TokenResponseJson {
  access_token: string;
  token_type: string;
  scope?: string;
  expires_in: number;
  refresh_token?: string;
}

function getAccountsClient(adapter?: AxiosAdapter) {
  return createHttpClient({
    baseURL: 'https://accounts.spotify.com',
    timeoutMs: 20_000,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    adapter,
  });
}

export async function exchangeAuthorizationCode(params: {
  clientId: string;
  code: string;
  redirectUri: string;
  codeVerifier: string;
  adapter?: AxiosAdapter;
}): Promise<SpotifyTokenSet> {
  const client = getAccountsClient(params.adapter);
  const body = new URLSearchParams({
    client_id: params.clientId,
    grant_type: 'authorization_code',
    code: params.code,
    redirect_uri: params.redirectUri,
    code_verifier: params.codeVerifier,
  });

  try {
    const { data } = await client.post<TokenResponseJson>('/api/token', body.toString());
    if (!data?.access_token) {
      throw new ApiError('Spotify token exchange returned an empty access token.', 502);
    }
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? '',
      expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
      scope: data.scope ?? '',
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(
      `Spotify token exchange failed (${detail}). Verify Redirect URI matches ${params.redirectUri} in your Spotify Dashboard.`,
      { cause: error }
    );
  }
}

export async function refreshSpotifyToken(params: {
  clientId: string;
  refreshToken: string;
  adapter?: AxiosAdapter;
}): Promise<SpotifyTokenSet> {
  const client = getAccountsClient(params.adapter);
  const body = new URLSearchParams({
    client_id: params.clientId,
    grant_type: 'refresh_token',
    refresh_token: params.refreshToken,
  });

  try {
    const { data } = await client.post<TokenResponseJson>('/api/token', body.toString());
    if (!data?.access_token) {
      throw new ApiError('Spotify refresh response returned an empty access token.', 502);
    }
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? params.refreshToken,
      expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
      scope: data.scope ?? '',
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to refresh Spotify session (${detail}). Reconnect this account.`, {
      cause: error,
    });
  }
}
