import {
  AxiosError,
  create,
  isCancel,
  type AxiosAdapter,
  type AxiosInstance,
  type GenericAbortSignal,
  type InternalAxiosRequestConfig,
} from 'axios';

export class ApiError extends Error {
  readonly status: number;
  readonly retryAfterSeconds?: number;
  readonly isCanceled: boolean;

  constructor(
    message: string,
    status: number,
    options?: {
      retryAfterSeconds?: number;
      isCanceled?: boolean;
      cause?: unknown;
    }
  ) {
    super(message, { cause: options?.cause });
    this.name = 'ApiError';
    this.status = status;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.isCanceled = Boolean(options?.isCanceled);
  }
}

export interface HttpClientOptions {
  baseURL?: string;
  timeoutMs?: number;
  headers?: Record<string, string>;
  adapter?: AxiosAdapter;
  getAccessToken?: () => Promise<string>;
  onUnauthorizedRefresh?: () => Promise<string | null>;
  onRateLimit?: (waitSeconds: number | null) => void;
  formatForbiddenMessage?: (detail: string) => string;
}

interface RetryableConfig extends InternalAxiosRequestConfig {
  authRetried?: boolean;
  rateLimitAttempts?: number;
  transientAttempts?: number;
}

function sleepWithAbort(ms: number, signal?: GenericAbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

function extractErrorDetail(error: AxiosError): string {
  const data = error.response?.data as
    | string
    | { error?: { message?: string } | string; error_description?: string }
    | undefined;

  if (typeof data === 'string' && data.trim()) {
    return data.trim().slice(0, 220);
  }
  if (data && typeof data === 'object') {
    if (typeof data.error_description === 'string' && data.error_description) {
      return data.error_description;
    }
    if (typeof data.error === 'string' && data.error) {
      return data.error;
    }
    if (data.error && typeof data.error === 'object' && typeof data.error.message === 'string') {
      return data.error.message;
    }
  }
  return error.message || `HTTP ${error.response?.status ?? 'error'}`;
}

export function createHttpClient(options: HttpClientOptions = {}): AxiosInstance {
  const instance = create({
    baseURL: options.baseURL,
    timeout: options.timeoutMs ?? 30_000,
    headers: options.headers,
    adapter: options.adapter,
  });

  if (options.getAccessToken) {
    const getToken = options.getAccessToken;
    instance.interceptors.request.use(async (config) => {
      const token = await getToken();
      if (token) {
        config.headers.set('Authorization', `Bearer ${token}`);
      }
      return config;
    });
  }

  instance.interceptors.response.use(
    (response) => response,
    async (rawError: unknown) => {
      if (
        isCancel(rawError) ||
        (rawError instanceof AxiosError && rawError.code === 'ERR_CANCELED')
      ) {
        throw new DOMException('Aborted', 'AbortError');
      }

      if (!(rawError instanceof AxiosError)) {
        throw rawError;
      }

      const config = rawError.config as RetryableConfig | undefined;
      const status = rawError.response?.status ?? 0;

      if (status === 401 && config && !config.authRetried && options.onUnauthorizedRefresh) {
        config.authRetried = true;
        const freshToken = await options.onUnauthorizedRefresh();
        if (freshToken) {
          config.headers.set('Authorization', `Bearer ${freshToken}`);
          return instance.request(config);
        }
      }

      if (status === 429 && config && (config.rateLimitAttempts ?? 0) < 5) {
        const attempt = (config.rateLimitAttempts ?? 0) + 1;
        config.rateLimitAttempts = attempt;
        const retryHeader =
          rawError.response?.headers?.['retry-after'] ??
          rawError.response?.headers?.['Retry-After'];
        const parsed = Number.parseInt(String(retryHeader ?? ''), 10);
        const waitSeconds =
          Number.isFinite(parsed) && parsed > 0 ? parsed : Math.min(30, 2 ** attempt);

        options.onRateLimit?.(waitSeconds);
        try {
          await sleepWithAbort(waitSeconds * 1000, config.signal);
        } finally {
          options.onRateLimit?.(null);
        }
        return instance.request(config);
      }

      if (
        (status === 502 || status === 503 || status === 504) &&
        config &&
        (config.transientAttempts ?? 0) < 3
      ) {
        const attempt = (config.transientAttempts ?? 0) + 1;
        config.transientAttempts = attempt;
        await sleepWithAbort(1000 * 2 ** (attempt - 1), config.signal);
        return instance.request(config);
      }

      const detail = extractErrorDetail(rawError);
      if (status === 403 && options.formatForbiddenMessage) {
        throw new ApiError(options.formatForbiddenMessage(detail), 403, { cause: rawError });
      }

      throw new ApiError(`API error (${status || 'network'}): ${detail}`, status, {
        cause: rawError,
      });
    }
  );

  return instance;
}
