'use client';

import { useState, useEffect, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LayoutDashboard, Users, Building2, Briefcase, Calendar, 
  Star, CreditCard, MessageSquare, Bell,
  LogOut, Menu, X, UserCog, XCircle, AlertTriangle, ChevronLeft, ChevronRight, MapPin
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/store';
import { apiClient } from '@/lib/api-client';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Users', href: '/dashboard/users', icon: Users },
  { name: 'Clients', href: '/dashboard/clients', icon: Users },
  { name: 'Businesses', href: '/dashboard/businesses', icon: Building2 },
  { name: 'Services', href: '/dashboard/services', icon: Briefcase },
  { name: 'Bookings', href: '/dashboard/bookings', icon: Calendar },
  { name: 'Notifications', href: '/dashboard/notifications', icon: Bell },
  { name: 'Reports', href: '/dashboard/reports', icon: AlertTriangle },
  { name: 'Declined', href: '/dashboard/declined', icon: XCircle },
  { name: 'Staff', href: '/dashboard/staff', icon: UserCog },
  { name: 'Reviews', href: '/dashboard/reviews', icon: Star },
  { name: 'Withdrawals', href: '/dashboard/withdrawals', icon: CreditCard, financial: true },
  { name: 'Support', href: '/dashboard/support', icon: MessageSquare },
  { name: 'Vendor Locations', href: '/dashboard/vendor-locations', icon: MapPin },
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
      <div className="lg:hidden fixed top-0 left-0 right-0 bg-white border-b z-40 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#B28B53] rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">B</span>
          </div>
          <h1 className="text-xl font-bold text-gray-900">Beautcia Admin</h1>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
          {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      <div className={cn(
        'fixed inset-y-0 left-0 z-50 transform transition-all duration-300 ease-in-out lg:translate-x-0',
        'bg-gradient-to-b from-[#1A1A1A] to-[#0F0F0F]',
        'shadow-2xl',
        isCollapsed ? 'w-16' : 'w-56',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex flex-col h-full relative">
          {/* Toggle Button for Desktop */}
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:flex absolute -right-4 top-6 bg-[#B28B53] hover:bg-[#9A7540] rounded-full p-2 shadow-lg border-2 border-white text-white transition-all duration-200 z-50"
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>

          <div className={cn(
            "flex items-center border-b border-gray-800/50 transition-all duration-300",
            isCollapsed ? "px-2 py-4 justify-center" : "px-4 py-5"
          )}>
            {isCollapsed ? (
              <div className="w-12 h-12 bg-gradient-to-br from-[#B28B53] to-[#9A7540] rounded-xl flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-2xl">B</span>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#B28B53] to-[#9A7540] rounded-lg flex items-center justify-center shadow-md">
                    <span className="text-white font-bold text-lg">B</span>
                  </div>
                  <div>
                    <h1 className="text-xl font-bold text-white tracking-tight">Beautcia</h1>
                    <p className="text-[10px] text-gray-400 mt-0.5 font-medium">Admin Dashboard</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <nav className="flex-1 px-2 py-4 space-y-1.5 overflow-y-auto overflow-x-hidden">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-all duration-200 group relative',
                    isActive
                      ? 'bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white shadow-lg shadow-[#B28B53]/30'
                      : 'text-gray-300 hover:bg-white/10 hover:text-white',
                    isCollapsed && 'justify-center px-2'
                  )}
                  onClick={() => setSidebarOpen(false)}
                  title={isCollapsed ? item.name : ''}
                >
                  {isActive && !isCollapsed && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-white/50 rounded-r-full" />
                  )}
                  <item.icon className={cn("w-5 h-5 flex-shrink-0 transition-transform duration-200 group-hover:scale-110", isCollapsed ? "w-6 h-6" : "")} />
                  {!isCollapsed && <span className="truncate">{item.name}</span>}
                </Link>
              );
            })}
          </nav>

          <div className="px-2 py-3 border-t border-gray-800/50">
            {!isCollapsed ? (
              <>
                <div className="flex items-center gap-3 px-3 py-3 mb-2 bg-white/5 rounded-xl backdrop-blur-sm">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#B28B53] to-[#9A7540] flex items-center justify-center flex-shrink-0 shadow-md">
                    <span className="text-white font-semibold text-sm">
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
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-gray-300 hover:bg-red-500/10 hover:text-red-400 transition-all duration-200 group"
                >
                  <LogOut className="w-5 h-5 flex-shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div 
                  className="w-10 h-10 rounded-full bg-gradient-to-br from-[#B28B53] to-[#9A7540] flex items-center justify-center cursor-pointer shadow-md"
                  title={user?.name || 'User'}
                >
                  <span className="text-white font-semibold text-sm">
                    {user?.name?.charAt(0).toUpperCase() || 'A'}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-xl text-gray-300 hover:bg-red-500/10 hover:text-red-400 transition-all duration-200"
                  title="Logout"
                >
                  <LogOut className="w-6 h-6" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={cn("pt-16 lg:pt-0 transition-all duration-200", isCollapsed ? "lg:pl-16" : "lg:pl-56")}>
        <main className="p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
