'use client';

import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LayoutDashboard, Users, Building2, Briefcase, Calendar, 
  Star, CreditCard, MessageSquare, 
  LogOut, Menu, X, UserCog, XCircle, AlertTriangle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/store';
import { apiClient } from '@/lib/api-client';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Users', href: '/dashboard/users', icon: Users },
  { name: 'Businesses', href: '/dashboard/businesses', icon: Building2 },
  { name: 'Services', href: '/dashboard/services', icon: Briefcase },
  { name: 'Bookings', href: '/dashboard/bookings', icon: Calendar },
  { name: 'Reports', href: '/dashboard/reports', icon: AlertTriangle },
  { name: 'Declined', href: '/dashboard/declined', icon: XCircle },
  { name: 'Staff', href: '/dashboard/staff', icon: UserCog },
  { name: 'Reviews', href: '/dashboard/reviews', icon: Star },
  { name: 'Withdrawals', href: '/dashboard/withdrawals', icon: CreditCard },
  { name: 'Support', href: '/dashboard/support', icon: MessageSquare },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, setAuth, _hasHydrated } = useAuthStore();
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    if (_hasHydrated) {
      if (!user) {
        // If no user in state, check if we have a token in localStorage
        const token = typeof window !== 'undefined' ? localStorage.getItem('adminToken') : null;
        
        if (token) {
          // Attempt to restore session by fetching user profile
          apiClient.get('/users/profile')
            .then(res => {
              const userData = res.data;
              if (userData.role?.toLowerCase() === 'admin') {
                setAuth(userData, token);
                setIsAuthorized(true);
              } else {
                logout();
                router.push('/login');
              }
            })
            .catch((error) => {
              console.error('Session restoration failed:', error);
              logout();
              router.push('/login');
            });
          return; // Don't redirect yet, wait for fetch
        }
        
        router.push('/login');
      } else if (user.role?.toLowerCase() !== 'admin') {
         logout();
         router.push('/login');
      } else {
        setIsAuthorized(true);
      }
    }
  }, [user, _hasHydrated, router, logout, setAuth]);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  if (!_hasHydrated || !isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Verifying access...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="lg:hidden fixed top-0 left-0 right-0 bg-white border-b z-40 px-4 py-3 flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Beautcia Admin</h1>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-gray-100">
          {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      <div className={cn(
        'fixed inset-y-0 left-0 z-50 w-64 bg-gray-900 transform transition-transform duration-200 ease-in-out lg:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex flex-col h-full">
          <div className="px-6 py-6 border-b border-gray-800">
            <h1 className="text-2xl font-bold text-white">Beautcia</h1>
            <p className="text-sm text-gray-400 mt-1">Admin Dashboard</p>
          </div>

          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  )}
                  onClick={() => setSidebarOpen(false)}
                >
                  <item.icon className="w-5 h-5" />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          <div className="px-4 py-4 border-t border-gray-800">
            <div className="flex items-center gap-3 px-4 py-3 mb-2">
              <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
                <span className="text-white font-semibold">
                  {user?.name?.charAt(0).toUpperCase() || 'A'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                <p className="text-xs text-gray-400 truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
            >
              <LogOut className="w-5 h-5" />
              Logout
            </button>
          </div>
        </div>
      </div>

      <div className="lg:pl-64 pt-16 lg:pt-0">
        <main className="p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
