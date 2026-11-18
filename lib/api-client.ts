import axios from 'axios';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://beautcia-backend.vercel.app'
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
    const token = localStorage.getItem('adminToken');
    if (token && token !== 'undefined') {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      console.warn('[API Client] No valid token found in localStorage');
    }
  }
  // Debug log for development
  if (process.env.NODE_ENV === 'development') {
    console.log(`[API Client] Request: ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config as any;
    const method = (config?.method || 'get').toLowerCase();
    const status = error.response?.status;
    const retriable =
      method === 'get' &&
      !config?._retry &&
      (error.code === 'ECONNABORTED' ||
        error.code === 'ERR_NETWORK' ||
        !status ||
        status >= 500);
    if (retriable) {
      config._retry = true;
      await new Promise((r) => setTimeout(r, 600));
      return apiClient(config);
    }
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      console.warn('[API Client] 401 Unauthorized on admin request. Redirecting to login...');
      localStorage.removeItem('adminToken');
      localStorage.removeItem('admin-auth');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);
