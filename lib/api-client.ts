import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

// Module-level token holder - updated by auth store on login
let currentToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  currentToken = token;
};

export const getAuthToken = (): string | null => {
  return currentToken;
};

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://beautcia-api-gateway.blackboxinfo01.workers.dev'
    : 'http://localhost:3006');

export const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = currentToken;
    if (token && token !== 'undefined') {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      console.warn('[API Client] No valid token found');
    }
  }
  // Debug log for development
  if (process.env.NODE_ENV === 'development') {
    console.log(`[API Client] Request: ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
  }
  return config;
});

type RetriableRequestConfig = InternalAxiosRequestConfig & { _retry?: boolean };

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableRequestConfig | undefined;
    const method = (config?.method || 'get').toLowerCase();
    const status = error.response?.status;
    const retriable =
      method === 'get' &&
      !config?._retry &&
      (error.code === 'ECONNABORTED' ||
        error.code === 'ERR_NETWORK' ||
        !status ||
        status >= 500);
    if (retriable && config) {
      config._retry = true;
      await new Promise((r) => setTimeout(r, 600));
      return apiClient(config);
    }
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      console.warn('[API Client] 401 Unauthorized on admin request. Redirecting to login...');
      currentToken = null;
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export interface PlatformSettings {
  companyProfitPercentage: number;
  updatedAt: string;
}

export interface BackendRouterStatus {
  activeBackend: string;
  healthy: boolean;
  allowedBackends: string[];
}

/**
 * Talks to the admin app's own API routes instead of the gateway directly.
 * Those routes hold the gateway admin token server-side, so the browser never
 * sends a request to /__gateway/* (which would 401 with the user's JWT and
 * trigger the global 401 handler that logs the admin out).
 */
const backendRouterRequest = async <T>(
  path: string,
  init?: RequestInit,
): Promise<T> => {
  if (typeof window === 'undefined') {
    throw new Error('Backend router requests can only run in the browser');
  }

  const token = getAuthToken();
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };

  if (token && token !== 'undefined') {
    headers.authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...init,
    headers,
    cache: 'no-store',
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && 'error' in data
        ? String((data as { error?: unknown }).error ?? '')
        : '') || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data as T;
};

export const backendRouterApi = {
  status: async (): Promise<BackendRouterStatus> => {
    // In development, the gateway endpoints don't exist on the local backend.
    // Return a default state so the UI doesn't crash.
    if (process.env.NODE_ENV !== 'production') {
      return {
        activeBackend: 'http://localhost:3006',
        healthy: true,
        allowedBackends: ['http://localhost:3006'],
      };
    }
    return backendRouterRequest<BackendRouterStatus>(
      '/api/backend-router/status',
    );
  },
  switch: async (
    url: string,
  ): Promise<{ ok: boolean; activeBackend: string }> => {
    // In development, gateway switching is not available.
    // Just return success with the current URL to avoid UI errors.
    if (process.env.NODE_ENV !== 'production') {
      return { ok: true, activeBackend: url };
    }
    return backendRouterRequest<{ ok: boolean; activeBackend: string }>(
      '/api/backend-router/switch',
      {
        method: 'POST',
        body: JSON.stringify({ url }),
      },
    );
  },
};

export const platformSettingsApi = {
  get: async (): Promise<PlatformSettings> => {
    const response = await apiClient.get('/platform-settings');
    return response.data;
  },
  update: async (
    companyProfitPercentage: number,
  ): Promise<PlatformSettings> => {
    const response = await apiClient.put('/platform-settings', {
      companyProfitPercentage,
    });
    return response.data;
  },
};
