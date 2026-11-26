import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter } from 'axios';
import {
  buildAuthorizeUrl,
  generateCodeChallenge,
  generateCodeVerifier,
  handleOAuthCallback,
  PENDING_AUTH_STORAGE_KEY,
  RECOMMENDED_REDIRECT_URI,
  resetInFlightCodeExchangesForTests,
  SOURCE_SCOPES,
} from '@/features/auth/lib/pkce';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('PKCE & OAuth helpers', () => {
  beforeEach(() => {
    resetInFlightCodeExchangesForTests();
  });

  it('generates valid PKCE verifiers within 43-128 chars using RFC 7636 charset', () => {
    const verifier = generateCodeVerifier(64);
    expect(verifier).toHaveLength(64);
    expect(verifier).toMatch(/^[A-Za-z0-9\-._~]+$/);
  });

  it('computes the exact RFC 7636 S256 code challenge', async () => {
    const challenge = await generateCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');
    expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('builds authorize URL with show_dialog=true and 127.0.0.1 redirect URI', () => {
    const urlStr = buildAuthorizeUrl({
      clientId: 'my-client-id',
      redirectUri: RECOMMENDED_REDIRECT_URI,
      codeChallenge: 'challenge-abc',
      state: 'state-123',
      scopes: SOURCE_SCOPES,
    });
    const parsed = new URL(urlStr);
    expect(parsed.origin + parsed.pathname).toBe('https://accounts.spotify.com/authorize');
    expect(parsed.searchParams.get('show_dialog')).toBe('true');
    expect(parsed.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:5173/callback');
    expect(parsed.searchParams.get('code_challenge_method')).toBe('S256');
    expect(parsed.searchParams.get('response_type')).toBe('code');
  });

  it('rejects OAuth callback when state does not match', async () => {
    const storage = createMemoryStorage();
    storage.setItem(
      PENDING_AUTH_STORAGE_KEY,
      JSON.stringify({
        role: 'source',
        state: 'expected-state',
        codeVerifier: 'verifier-xyz',
        clientId: 'client-123',
        redirectUri: RECOMMENDED_REDIRECT_URI,
        createdAt: Date.now(),
      })
    );

    await expect(
      handleOAuthCallback('?code=auth-code-1&state=wrong-state', { storage })
    ).rejects.toThrow(/state mismatch/i);
  });

  it('deduplicates concurrent OAuth callback exchanges for StrictMode safety', async () => {
    const storage = createMemoryStorage();
    storage.setItem(
      PENDING_AUTH_STORAGE_KEY,
      JSON.stringify({
        role: 'destination',
        state: 'state-ok',
        codeVerifier: 'verifier-xyz',
        clientId: 'client-123',
        redirectUri: RECOMMENDED_REDIRECT_URI,
        createdAt: Date.now(),
      })
    );

    const mockAdapter = vi.fn<AxiosAdapter>(async (config) => ({
      data: {
        access_token: 'tok-abc',
        refresh_token: 'ref-xyz',
        expires_in: 3600,
        scope: 'playlist-modify-private',
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));

    const [first, second] = await Promise.all([
      handleOAuthCallback('?code=single-use-code&state=state-ok', {
        storage,
        adapter: mockAdapter,
      }),
      handleOAuthCallback('?code=single-use-code&state=state-ok', {
        storage,
        adapter: mockAdapter,
      }),
    ]);

    expect(mockAdapter).toHaveBeenCalledTimes(1);
    expect(first.role).toBe('destination');
    expect(first.tokens.accessToken).toBe('tok-abc');
    expect(second.tokens.accessToken).toBe('tok-abc');
  });
});
