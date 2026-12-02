import { getSupabaseAccessToken, refreshSupabaseSession } from '@/services/supabase';

export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;
  isUnauthorized: boolean;

  constructor(
    message: string,
    status: number,
    options?: { isNetworkError?: boolean; isUnauthorized?: boolean },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = Boolean(options?.isNetworkError);
    this.isUnauthorized = Boolean(options?.isUnauthorized);
  }
}

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return 'http://localhost:3000/api/v1';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  requiresAuth?: boolean;
  retryOn401?: boolean;
  responseType?: 'json' | 'text';
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    query,
    requiresAuth = true,
    retryOn401 = true,
    responseType = 'json',
  } = options;

  const baseUrl = getApiBaseUrl();
  const url = new URL(`${baseUrl}${path.startsWith('/') ? path : `/${path}`}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: responseType === 'text' ? 'text/csv, text/plain, */*' : 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (requiresAuth) {
    const token = await getSupabaseAccessToken();
    if (!token) {
      throw new ApiError('Your session has expired. Please sign in again.', 401, {
        isUnauthorized: true,
      });
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to reach SubTrack server. Check your internet connection and retry.',
      0,
      { isNetworkError: true },
    );
  }

  if (response.status === 401 && requiresAuth && retryOn401) {
    const refreshed = await refreshSupabaseSession();
    if (refreshed?.access_token) {
      return apiRequest<T>(path, { ...options, retryOn401: false });
    }
    throw new ApiError('Your session expired. Please sign in again.', 401, {
      isUnauthorized: true,
    });
  }

  if (responseType === 'text' && response.ok) {
    return (await response.text()) as T;
  }

  let parsed: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    parsed = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const errBody = parsed as { message?: string | string[] } | null;
    const msg = Array.isArray(errBody?.message)
      ? errBody.message.join(', ')
      : (errBody?.message ?? `Request failed (${response.status})`);
    throw new ApiError(msg, response.status, {
      isUnauthorized: response.status === 401,
    });
  }

  return parsed as T;
}
