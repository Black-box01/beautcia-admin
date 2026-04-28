import { create } from 'zustand';
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
}

// Custom storage that handles SSR
const createStorage = (): StateStorage => {
  if (typeof window !== 'undefined') {
    return {
      getItem: (name: string): string | null => {
        try {
          return localStorage.getItem(name);
        } catch (error) {
          console.error('Error reading from localStorage:', error);
          return null;
        }
      },
      setItem: (name: string, value: string): void => {
        try {
          localStorage.setItem(name, value);
        } catch (error) {
          console.error('Error writing to localStorage:', error);
        }
      },
      removeItem: (name: string): void => {
        try {
          localStorage.removeItem(name);
        } catch (error) {
          console.error('Error removing from localStorage:', error);
        }
      },
    };
  }
  // Fallback for SSR - does nothing
  return {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      _hasHydrated: false,
      setHasHydrated: (state) => {
        set({ _hasHydrated: state });
      },
      setAuth: (user, token) => {
        console.log('[Auth Store] Setting auth - user:', user, 'token:', token?.substring(0, 20) + '...');
        if (typeof window !== 'undefined') {
          localStorage.setItem('adminToken', token);
          console.log('[Auth Store] Saved token to localStorage as adminToken');
        }
        set({ user, token });
        console.log('[Auth Store] State updated, current state:', { user, token: token?.substring(0, 20) + '...' });
        
        // Verify persistence
        if (typeof window !== 'undefined') {
          setTimeout(() => {
            const stored = localStorage.getItem('admin-auth');
            console.log('[Auth Store] Verified persistence - admin-auth:', stored);
          }, 50);
        }
      },
      logout: () => {
        console.log('[Auth Store] Logging out');
        if (typeof window !== 'undefined') {
          localStorage.removeItem('adminToken');
          console.log('[Auth Store] Removed token from localStorage');
        }
        set({ user: null, token: null });
      },
    }),
    {
      name: 'admin-auth',
      storage: createJSONStorage(() => createStorage()),
      partialize: (state) => ({ user: state.user, token: state.token }),
      onRehydrateStorage: () => {
        console.log('[Auth Store] Starting hydration');
        return (state, error) => {
          if (error) {
            console.log('[Auth Store] Hydration error:', error);
          } else {
            console.log('[Auth Store] Hydration complete, state:', state);
            console.log('[Auth Store] State user:', state?.user);
            console.log('[Auth Store] State token:', state?.token?.substring(0, 20));
            
            // Also restore token from separate localStorage if missing
            if (state && !state.token && typeof window !== 'undefined') {
              const adminToken = localStorage.getItem('adminToken');
              if (adminToken) {
                console.log('[Auth Store] Restoring token from adminToken key');
                state.token = adminToken;
              }
            }
            
            // Always set hydrated flag, even if state is null/undefined
            if (state) {
              state.setHasHydrated(true);
            } else {
              // If no state was restored, manually set the flag
              useAuthStore.getState().setHasHydrated(true);
            }
            console.log('[Auth Store] Hydration flag set to true');
          }
        };
      },
    }
  )
);
