import { describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter } from 'axios';
import { AxiosError, AxiosHeaders } from 'axios';
import { ApiError, createHttpClient } from '@/shared/api/httpClient';
import { SpotifyAxiosClient } from '@/shared/api/spotifyApi';

describe('Shared Axios HTTP client & SpotifyAxiosClient', () => {
  it('injects Authorization Bearer header via getAccessToken', async () => {
    const adapter = vi.fn<AxiosAdapter>(async (config) => ({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));

    const client = createHttpClient({
      baseURL: 'https://api.spotify.com/v1',
      getAccessToken: async () => 'token-123',
      adapter,
    });

    await client.get('/me');
    const passedConfig = adapter.mock.calls[0]?.[0];
    expect(passedConfig?.headers.get('Authorization')).toBe('Bearer token-123');
  });

  it('refreshes token once on 401 and retries with the new token', async () => {
    let currentToken = 'expired-token';
    const refreshMock = vi.fn<() => Promise<string>>(async () => {
      currentToken = 'fresh-token';
      return currentToken;
    });

    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      const auth = config.headers.get('Authorization');
      if (auth === 'Bearer expired-token') {
        throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          data: { error: { message: 'The access token expired' } },
          config,
        });
      }
      return {
        data: { id: 'user-99' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    });

    const client = createHttpClient({
      baseURL: 'https://api.spotify.com/v1',
      getAccessToken: async () => currentToken,
      onUnauthorizedRefresh: refreshMock,
      adapter,
    });

    const { data } = await client.get<{ id: string }>('/me');
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(data.id).toBe('user-99');
  });

  it('enriches 403 responses into ApiError with formatted message', async () => {
    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      throw new AxiosError('Forbidden', 'ERR_BAD_REQUEST', config, undefined, {
        status: 403,
        statusText: 'Forbidden',
        headers: new AxiosHeaders(),
        data: { error: { message: 'Insufficient client scope' } },
        config,
      });
    });

    const client = createHttpClient({
      adapter,
      formatForbiddenMessage: (detail) => `Custom 403: ${detail}`,
    });

    await expect(client.get('/me/playlists')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      message: 'Custom 403: Insufficient client scope',
    } satisfies Partial<ApiError>);
  });

  it('preserves raw base64 string body without JSON encoding on uploadPlaylistCover', async () => {
    let capturedData: unknown;
    let capturedContentType: unknown;

    const adapter = vi.fn<AxiosAdapter>(async (config) => {
      capturedData = config.data;
      capturedContentType = config.headers.get('Content-Type');
      return {
        data: '',
        status: 202,
        statusText: 'Accepted',
        headers: {},
        config,
      };
    });

    const spotify = new SpotifyAxiosClient({
      clientId: 'cid',
      tokens: {
        accessToken: 'tok',
        refreshToken: 'ref',
        expiresAt: Date.now() + 3600_000,
        scope: 'ugc-image-upload',
      },
      adapter,
    });

    await spotify.uploadPlaylistCover('pl-42', '/9j/4AAQSkZJRg==');
    expect(capturedData).toBe('/9j/4AAQSkZJRg==');
    expect(capturedContentType).toBe('image/jpeg');
  });

  it('rejects aborted requests as AbortError DOMException', async () => {
    const controller = new AbortController();
    controller.abort();

    const client = createHttpClient({
      adapter: async (config) => {
        if (config.signal?.aborted) {
          throw new AxiosError('canceled', 'ERR_CANCELED', config);
        }
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      },
    });

    await expect(client.get('/me', { signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});
