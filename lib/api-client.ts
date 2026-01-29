import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://beautcia-backend.vercel.app';

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// No auth interceptors - direct API access

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Silently fail - no auth, no error logging
    return Promise.reject(error);
  }
);
