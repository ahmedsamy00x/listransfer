import axios, { isAxiosError, isCancel } from 'axios';

const MAX_SPOTIFY_COVER_BYTES = 250_000;
const QUALITY_STEPS = [0.85, 0.72, 0.58, 0.45];
const DIMENSION_STEPS = [640, 400];

export class CoverTransferError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CoverTransferError';
  }
}

function loadHtmlImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.addEventListener(
      'load',
      () => {
        URL.revokeObjectURL(objectUrl);
        resolve(img);
      },
      { once: true }
    );
    img.addEventListener(
      'error',
      () => {
        URL.revokeObjectURL(objectUrl);
        reject(new CoverTransferError('Could not decode cover image bytes.'));
      },
      { once: true }
    );
    img.src = objectUrl;
  });
}

export async function fetchAndPrepareCoverJpeg(
  imageUrl: string,
  signal?: AbortSignal
): Promise<string> {
  let blob: Blob;
  try {
    const response = await axios.get<Blob>('/api/image-proxy', {
      params: { url: imageUrl },
      responseType: 'blob',
      signal,
      timeout: 15_000,
    });
    blob = response.data;
  } catch (error) {
    if (isCancel(error)) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const status = isAxiosError(error) ? error.response?.status : undefined;
    throw new CoverTransferError(
      status ? `Cover download proxy returned HTTP ${status}.` : 'Cover download proxy failed.'
    );
  }

  const useBitmap = typeof createImageBitmap === 'function';
  const bitmap = useBitmap ? await createImageBitmap(blob) : null;
  const fallbackImg = bitmap ? null : await loadHtmlImageFromBlob(blob);

  try {
    const srcWidth = bitmap ? bitmap.width : (fallbackImg?.naturalWidth ?? 640);
    const srcHeight = bitmap ? bitmap.height : (fallbackImg?.naturalHeight ?? 640);

    for (const targetDim of DIMENSION_STEPS) {
      const size = Math.min(targetDim, Math.max(srcWidth, srcHeight, 300));
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new CoverTransferError('Canvas 2D context is unavailable for cover compression.');
      }

      const minSide = Math.min(srcWidth, srcHeight);
      const sx = Math.max(0, (srcWidth - minSide) / 2);
      const sy = Math.max(0, (srcHeight - minSide) / 2);
      const source = bitmap ?? fallbackImg!;
      ctx.drawImage(source, sx, sy, minSide, minSide, 0, 0, size, size);

      for (const quality of QUALITY_STEPS) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] ?? '';
        if (base64.length > 0 && base64.length <= MAX_SPOTIFY_COVER_BYTES) {
          return base64;
        }
      }
    }

    throw new CoverTransferError('Cover image remains larger than Spotify 256 KB upload limit.');
  } finally {
    bitmap?.close();
  }
}
