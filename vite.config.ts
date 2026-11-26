import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const ALLOWED_IMAGE_HOSTS =
  /^(?:i|mosaic|lineup-images)\.scdn\.co$|^image-cdn-[a-z]{2}\.spotifycdn\.com$|^wrapped-images\.spotifycdn\.com$/;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function sendText(res: ServerResponse, status: number, message: string): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(message);
}

async function handleImageProxy(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendText(res, 405, 'Method not allowed');
    return;
  }

  let targetRaw: string | null = null;
  try {
    const requestUrl = new URL(req.url ?? '', 'http://127.0.0.1:5173');
    targetRaw = requestUrl.searchParams.get('url');
  } catch {
    sendText(res, 400, 'Invalid request URL');
    return;
  }

  if (!targetRaw) {
    sendText(res, 400, 'Missing url query parameter');
    return;
  }

  let parsedTarget: URL;
  try {
    parsedTarget = new URL(targetRaw);
  } catch {
    sendText(res, 400, 'Invalid url parameter');
    return;
  }

  if (parsedTarget.protocol !== 'https:') {
    sendText(res, 400, 'Only https image URLs are allowed');
    return;
  }

  if (!ALLOWED_IMAGE_HOSTS.test(parsedTarget.hostname)) {
    sendText(res, 403, 'Image host is not in the Spotify CDN allowlist');
    return;
  }

  try {
    const upstream = await fetch(parsedTarget.toString(), {
      signal: AbortSignal.timeout(10_000),
      redirect: 'follow',
    });

    if (!upstream.ok) {
      sendText(res, upstream.status, `Upstream returned HTTP ${upstream.status}`);
      return;
    }

    const finalUrl = new URL(upstream.url);
    if (finalUrl.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.test(finalUrl.hostname)) {
      sendText(res, 403, 'Redirect target is not in the Spotify CDN allowlist');
      return;
    }

    const contentType = upstream.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      sendText(res, 415, 'Upstream response is not an image');
      return;
    }

    const contentLengthHeader = upstream.headers.get('content-length');
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_IMAGE_BYTES) {
      sendText(res, 413, 'Image exceeds 5 MB size limit');
      return;
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.byteLength > MAX_IMAGE_BYTES) {
      sendText(res, 413, 'Image exceeds 5 MB size limit');
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.end(buffer);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch cover image';
    sendText(res, 502, message);
  }
}

function mountProxy(middlewares: {
  use: (path: string, handler: (req: IncomingMessage, res: ServerResponse) => void) => void;
}): void {
  middlewares.use('/api/image-proxy', (req, res) => {
    void handleImageProxy(req, res);
  });
}

function spotifyImageProxyPlugin(): Plugin {
  return {
    name: 'spotify-image-proxy',
    configureServer(server) {
      mountProxy(server.middlewares);
    },
    configurePreviewServer(server) {
      mountProxy(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), spotifyImageProxyPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
});
