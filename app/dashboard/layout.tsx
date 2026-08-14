'use client';

import { useState, useEffect, useMemo, Fragment } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LayoutDashboard, Users, Building2, Briefcase, Calendar, 
  Star, CreditCard, MessageSquare, Bell, Settings,
  LogOut, Menu, X, UserCog, XCircle, AlertTriangle, ChevronLeft, ChevronRight, MapPin,
  TrendingUp, Gavel, Download, ChevronDown, Home, DollarSign, BookOpen, HelpCircle,
  MessageSquareQuote, Image, Globe
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/store';
import { apiClient } from '@/lib/api-client';

// Primary navigation items matching the new design
const primaryNavigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Users', href: '/dashboard/users', icon: Users },
  { name: 'Vendors', href: '/dashboard/businesses', icon: Building2 },
  { name: 'Clients', href: '/dashboard/clients', icon: Users },
  { name: 'Services', href: '/dashboard/services', icon: Briefcase },
  { name: 'Bookings', href: '/dashboard/bookings', icon: Calendar },
  { name: 'Payments', href: '/dashboard/payments', icon: DollarSign },
  { name: 'Disputes', href: '/dashboard/disputes', icon: Gavel },
  { name: 'Analytics', href: '/dashboard/analytics', icon: TrendingUp },
];

// Secondary navigation items (existing pages kept accessible)
const secondaryNavigation = [
  { name: 'Notifications', href: '/dashboard/notifications', icon: Bell },
  { name: 'Staff', href: '/dashboard/staff', icon: UserCog },
  { name: 'Reviews', href: '/dashboard/reviews', icon: Star },
  { name: 'Support', href: '/dashboard/support', icon: MessageSquare },
  { name: 'Vendor Locations', href: '/dashboard/vendor-locations', icon: MapPin },
];

// Website content navigation items
const websiteNavigation = [
  { name: 'Website Content', href: '/dashboard/website-content', icon: Globe },
  { name: 'Blog', href: '/dashboard/blog', icon: BookOpen },
  { name: 'FAQs', href: '/dashboard/faqs', icon: HelpCircle },
  { name: 'Testimonials', href: '/dashboard/testimonials', icon: MessageSquareQuote },
  { name: 'Media', href: '/dashboard/media', icon: Image },
];

// Breadcrumb label map
const breadcrumbLabels: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/users': 'Users',
  '/dashboard/clients': 'Clients',
  '/dashboard/businesses': 'Vendors',
  '/dashboard/services': 'Services',
  '/dashboard/bookings': 'Bookings',
  '/dashboard/disputes': 'Disputes',
  '/dashboard/analytics': 'Analytics',
  '/dashboard/withdrawals': 'Withdrawals',
  '/dashboard/notifications': 'Notifications',
  '/dashboard/reports': 'Reports',
  '/dashboard/declined': 'Declined Bookings',
  '/dashboard/staff': 'Staff',
  '/dashboard/reviews': 'Reviews',
  '/dashboard/support': 'Support',
  '/dashboard/vendor-locations': 'Vendor Locations',
  '/dashboard/website-content': 'Website Content',
  '/dashboard/blog': 'Blog Posts',
  '/dashboard/faqs': 'FAQs',
  '/dashboard/testimonials': 'Testimonials',
  '/dashboard/media': 'Media Library',
  '/dashboard/settings': 'Settings',
};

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

  // Build breadcrumb from pathname segments
  const breadcrumbParts: { label: string; href?: string }[] = [];
  const segments = pathname.split('/').filter(Boolean);
  let accumulated = '';
  for (let i = 0; i < segments.length; i++) {
    accumulated += '/' + segments[i];
    const label = breadcrumbLabels[accumulated];
    if (label) {
      breadcrumbParts.push({ label, href: i < segments.length - 1 ? accumulated : undefined });
    } else if (i === segments.length - 1 && segments[i - 1]) {
      // Dynamic segment (e.g. booking ID)
      breadcrumbParts.push({ label: 'Booking Details' });
    }
  }
  const currentBreadcrumb = breadcrumbParts.length > 0 ? breadcrumbParts : [{ label: 'Dashboard' }];

  if (!_hasHydrated || !isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f9ff]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#B28B53] mx-auto"></div>
          <p className="mt-4 text-[#5f5e5e]">Verifying access...</p>
        </div>
      </div>
    );
  }

  const sidebarWidth = isCollapsed ? 'w-16' : 'w-[260px]';

  return (
    <div className="flex overflow-hidden h-screen bg-[#f8f9ff]">
      {/* SideNavBar */}
      <aside className={cn(
        'fixed left-0 top-0 h-screen border-r border-[#d2c4b5]/10 shadow-xl flex flex-col py-4 z-50',
        'bg-gradient-to-b from-[#213145] to-[#1A1A1A]',
        sidebarWidth,
        'transition-all duration-300 ease-in-out',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}>
        {/* Logo */}
        <div className={cn("px-6 mb-6 transition-all duration-300", isCollapsed ? 'px-2 flex justify-center' : '')}>
          {isCollapsed ? (
            <div className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden shadow-lg bg-white p-1">
              <img src="/logo.png" alt="Beautcia" className="w-full h-full object-contain" />
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden shadow-lg flex-shrink-0 bg-white p-1">
                <img src="/logo.png" alt="Beautcia" className="w-full h-full object-contain" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Beautcia</h1>
                <p className="text-[#d3e4fe]/70 text-[10px] tracking-widest uppercase">Admin Dashboard</p>
              </div>
            </div>
          )}
        </div>

        {/* Toggle Button for Desktop */}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden lg:flex absolute -right-3 top-6 bg-[#B28B53] hover:bg-[#9A7540] rounded-full p-1.5 shadow-lg border-2 border-white text-white transition-all duration-200 z-50"
        >
          {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        {/* Primary Navigation */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-2 custom-scrollbar">
          {primaryNavigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg transition-all duration-200 group relative',
                  isActive
                    ? 'bg-[#795825] text-white shadow-lg shadow-[#B28B53]/20 scale-95'
                    : 'text-[#d3e4fe]/70 hover:bg-[#d3e4fe]/10 hover:text-white',
                  isCollapsed ? 'justify-center px-2 py-3' : 'px-4 py-3'
                )}
                onClick={() => setSidebarOpen(false)}
                title={isCollapsed ? item.name : ''}
              >
                {isActive && !isCollapsed && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-white/50 rounded-r-full" />
                )}
                <item.icon className={cn("flex-shrink-0 transition-transform duration-200 group-hover:scale-110", isCollapsed ? "w-6 h-6" : "w-5 h-5")} />
                {!isCollapsed && <span className="text-xs font-semibold uppercase tracking-wide">{item.name}</span>}
              </Link>
            );
          })}

          {/* Secondary Navigation */}
          <div className={cn("my-3 border-t border-[#d2c4b5]/10", isCollapsed && 'mx-2')} />
          {!isCollapsed && <p className="px-4 text-[9px] text-[#d3e4fe]/40 uppercase tracking-widest font-bold mb-1">More</p>}
          {secondaryNavigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg transition-all duration-200 group relative',
                  isActive
                    ? 'bg-[#795825] text-white shadow-lg shadow-[#B28B53]/20 scale-95'
                    : 'text-[#d3e4fe]/70 hover:bg-[#d3e4fe]/10 hover:text-white',
                  isCollapsed ? 'justify-center px-2 py-3' : 'px-4 py-3'
                )}
                onClick={() => setSidebarOpen(false)}
                title={isCollapsed ? item.name : ''}
              >
                <item.icon className={cn("flex-shrink-0 transition-transform duration-200 group-hover:scale-110", isCollapsed ? "w-6 h-6" : "w-5 h-5")} />
                {!isCollapsed && <span className="text-xs font-semibold uppercase tracking-wide">{item.name}</span>}
              </Link>
            );
          })}

          {/* Website Content Navigation */}
          <div className={cn("my-3 border-t border-[#d2c4b5]/10", isCollapsed && 'mx-2')} />
          {!isCollapsed && <p className="px-4 text-[9px] text-[#d3e4fe]/40 uppercase tracking-widest font-bold mb-1">Website</p>}
          {websiteNavigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg transition-all duration-200 group relative',
                  isActive
                    ? 'bg-[#795825] text-white shadow-lg shadow-[#B28B53]/20 scale-95'
                    : 'text-[#d3e4fe]/70 hover:bg-[#d3e4fe]/10 hover:text-white',
                  isCollapsed ? 'justify-center px-2 py-3' : 'px-4 py-3'
                )}
                onClick={() => setSidebarOpen(false)}
                title={isCollapsed ? item.name : ''}
              >
                <item.icon className={cn("flex-shrink-0 transition-transform duration-200 group-hover:scale-110", isCollapsed ? "w-6 h-6" : "w-5 h-5")} />
                {!isCollapsed && <span className="text-xs font-semibold uppercase tracking-wide">{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Section */}
        <div className={cn("px-2 pt-3 border-t border-[#d2c4b5]/10", isCollapsed && '')}>
          {/* Settings */}
          <Link
            href="/dashboard/settings"
            className={cn(
              'flex items-center gap-3 rounded-lg transition-all duration-200 text-[#d3e4fe]/70 hover:bg-[#d3e4fe]/10 hover:text-white',
              isCollapsed ? 'justify-center px-2 py-3' : 'px-4 py-3'
            )}
            title={isCollapsed ? 'Settings' : ''}
          >
            <Settings className={cn("flex-shrink-0", isCollapsed ? "w-6 h-6" : "w-5 h-5")} />
            {!isCollapsed && <span className="text-xs font-semibold uppercase tracking-wide">Settings</span>}
          </Link>

          {/* User Profile */}
          <div className={cn("flex items-center gap-3 border-t border-[#d2c4b5]/10 mt-2 pt-2", isCollapsed ? 'justify-center px-2 py-2' : 'px-4 py-2')}>
            <div className="w-8 h-8 rounded-full bg-[#b28b53] flex items-center justify-center overflow-hidden flex-shrink-0">
              <span className="text-white font-semibold text-xs">
                {user?.name?.charAt(0).toUpperCase() || 'A'}
              </span>
            </div>
            {!isCollapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-semibold truncate">{user?.name || 'Admin'}</p>
                <p className="text-[#d3e4fe]/60 text-[10px]">Admin</p>
              </div>
            )}
          </div>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className={cn(
              'flex items-center gap-3 rounded-lg transition-all duration-200 text-[#d3e4fe]/70 hover:bg-red-500/10 hover:text-red-400 w-full',
              isCollapsed ? 'justify-center px-2 py-3' : 'px-4 py-3'
            )}
            title="Logout"
          >
            <LogOut className={cn("flex-shrink-0", isCollapsed ? "w-6 h-6" : "w-5 h-5")} />
            {!isCollapsed && <span className="text-xs font-semibold uppercase tracking-wide">Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 bg-white/80 backdrop-blur-md border-b z-40 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden bg-white p-0.5">
            <img src="/logo.png" alt="Beautcia" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-lg font-bold text-[#0b1c30]">Beautcia</h1>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
          {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Main Canvas */}
      <main className={cn(
        "flex-1 flex flex-col h-screen overflow-y-auto bg-[#f8f9ff] transition-all duration-300",
        isCollapsed ? "lg:ml-16" : "lg:ml-[260px]"
      )}>
        {/* TopAppBar */}
        <header className="flex justify-between items-center w-full px-8 py-4 sticky top-0 z-30 bg-[#f8f9ff]/80 backdrop-blur-md border-b border-[#e2dfde]">
          <div className="flex items-center gap-2">
            <nav className="flex items-center gap-2 text-[#5f5e5e] text-sm">
              <span className="text-xs font-semibold">Home</span>
              {currentBreadcrumb.map((part, i) => (
                <Fragment key={i}>
                  <ChevronRight className="w-3.5 h-3.5" />
                  {part.href ? (
                    <Link href={part.href} className="text-xs text-[#5f5e5e] hover:text-[#795825] transition-colors">{part.label}</Link>
                  ) : (
                    <span className="text-[#795825] font-bold text-xs">{part.label}</span>
                  )}
                </Fragment>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            {/* Date Range */}
            <div className="hidden md:flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#d2c4b5]/50 shadow-sm text-xs text-[#5f5e5e]">
              <Calendar className="w-4 h-4" />
              <span>Jan 20 – Jan 26, 2025</span>
              <ChevronDown className="w-4 h-4" />
            </div>
            {/* Export Button */}
            <button className="hidden md:flex items-center gap-2 bg-[#B28B53] text-white px-6 py-2 rounded-lg text-xs font-semibold hover:brightness-110 transition-all active:scale-95">
              <Download className="w-4 h-4" />
              Export
            </button>
            {/* Notifications */}
            <div className="relative cursor-pointer">
              <Bell className="w-5 h-5 text-[#5f5e5e] hover:text-[#795825] transition-colors" />
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-[#ba1a1a] rounded-full"></span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
