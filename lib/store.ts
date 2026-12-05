import { create } from 'zustand';
import { setAuthToken } from './api-client';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  setAuth: (user, token) => {
    console.log('[Auth Store] Setting auth - user:', user, 'token:', token?.substring(0, 20) + '...');
    setAuthToken(token);
    set({ user, token });
    console.log('[Auth Store] State updated, current state:', { user, token: token?.substring(0, 20) + '...' });
  },
  logout: () => {
    console.log('[Auth Store] Logging out');
    setAuthToken(null);
    set({ user: null, token: null });
  },
}));
