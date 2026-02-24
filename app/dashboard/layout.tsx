'use client';

import { useState, useEffect, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LayoutDashboard, Users, Building2, Briefcase, Calendar, 
  Star, CreditCard, MessageSquare, 
  LogOut, Menu, X, UserCog, XCircle, AlertTriangle, ChevronLeft, ChevronRight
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
  { name: 'Withdrawals', href: '/dashboard/withdrawals', icon: CreditCard, financial: true },
  { name: 'Support', href: '/dashboard/support', icon: MessageSquare },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, logout, setAuth, _hasHydrated } = useAuthStore();

  const isAuthorized = useMemo(() => {
    if (!user) return false;
    const role = user.role?.toLowerCase() || '';
    return role === 'admin' || role === 'super_admin';
  }, [user]);

  useEffect(() => {
    if (!_hasHydrated || user || !token) {
      if (!_hasHydrated) return;
      if (!token) {
        router.push('/login');
      }
      return;
    }

    apiClient
      .get('/users/profile')
      .then((res) => {
        const userData = res.data;
        const role = userData.role?.toLowerCase() || '';
        if (role === 'admin' || role === 'super_admin') {
          setAuth(userData, token);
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
  }, [_hasHydrated, user, token, router, logout, setAuth]);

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
        'fixed inset-y-0 left-0 z-50 bg-gray-900 transform transition-all duration-200 ease-in-out lg:translate-x-0',
        isCollapsed ? 'w-20' : 'w-64',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex flex-col h-full relative">
          {/* Toggle Button for Desktop */}
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:flex absolute -right-4 top-6 bg-red-600 rounded-full p-2 shadow-md border border-red-700 text-white hover:bg-red-700 z-50 transition-colors"
          >
            {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>

          <div className={cn(
            "flex items-center border-b border-gray-800 transition-all duration-200",
            isCollapsed ? "px-2 py-4 justify-center" : "px-6 py-6"
          )}>
            {isCollapsed ? (
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-xl">B</span>
              </div>
            ) : (
              <div>
                <h1 className="text-2xl font-bold text-white">Beautcia</h1>
                <p className="text-sm text-gray-400 mt-1">Admin Dashboard</p>
              </div>
            )}
          </div>

          <nav className="flex-1 px-3 py-6 space-y-1 overflow-y-auto overflow-x-hidden">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white',
                    isCollapsed && 'justify-center px-2'
                  )}
                  onClick={() => setSidebarOpen(false)}
                  title={isCollapsed ? item.name : ''}
                >
                  <item.icon className={cn("w-5 h-5 flex-shrink-0", isCollapsed ? "w-6 h-6" : "")} />
                  {!isCollapsed && <span className="truncate">{item.name}</span>}
                </Link>
              );
            })}
          </nav>

          <div className="px-3 py-4 border-t border-gray-800">
            {!isCollapsed ? (
              <>
                <div className="flex items-center gap-3 px-3 py-3 mb-2">
                  <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0">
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
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
                >
                  <LogOut className="w-5 h-5 flex-shrink-0" />
                  Logout
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div 
                  className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center cursor-pointer"
                  title={user?.name || 'User'}
                >
                  <span className="text-white font-semibold">
                    {user?.name?.charAt(0).toUpperCase() || 'A'}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-lg text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-6 h-6" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={cn("pt-16 lg:pt-0 transition-all duration-200", isCollapsed ? "lg:pl-20" : "lg:pl-64")}>
        <main className="p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
