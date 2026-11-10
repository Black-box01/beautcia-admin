'use client';

import { useState, useEffect, useMemo, Fragment } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LayoutDashboard, Users, Building2, Briefcase, Calendar, 
  Star, CreditCard, MessageSquare, Bell, Settings,
  LogOut, Menu, X, UserCog, XCircle, AlertTriangle, ChevronLeft, ChevronRight, MapPin,
  TrendingUp, Gavel, Download, ChevronDown, Home, DollarSign, BookOpen, HelpCircle,
  MessageSquareQuote, Image, Globe, Monitor, Laptop, Smartphone, ChevronUp, Eye, FileText, Twitter
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/store';
import { useDashboardStore } from '@/lib/dashboard-store';
import { apiClient } from '@/lib/api-client';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { NotificationBell } from '@/components/ui/notification-bell';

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
  { name: 'Visitor Analytics', href: '/dashboard/visitor-analytics', icon: Eye },
  { name: 'Social Analytics', href: '/dashboard/social-analytics', icon: Twitter },
];

// Secondary navigation items (existing pages kept accessible)
const secondaryNavigation = [
  { name: 'Notifications', href: '/dashboard/notifications', icon: Bell },
  { name: 'Staff', href: '/dashboard/staff', icon: UserCog },
  { name: 'Reviews', href: '/dashboard/reviews', icon: Star },
  { name: 'Support', href: '/dashboard/support', icon: MessageSquare },
  { name: 'Appointment Locations', href: '/dashboard/vendor-locations', icon: MapPin },
  { name: 'Audit Logs', href: '/dashboard/audit-logs', icon: FileText },
];

// Website site groups with collapsible children
const siteGroups = [
  {
    name: 'Main Website',
    icon: Monitor,
    children: [
      { name: 'Content', href: '/dashboard/sites/main-website/content' },
      { name: 'Blog', href: '/dashboard/sites/main-website/blog' },
      { name: 'FAQs', href: '/dashboard/sites/main-website/faqs' },
      { name: 'Testimonials', href: '/dashboard/sites/main-website/testimonials' },
      { name: 'Analytics', href: '/dashboard/sites/main-website/analytics' },
    ],
  },
  {
    name: 'Vendor Landing',
    icon: Laptop,
    children: [
      { name: 'Content', href: '/dashboard/sites/vendor-landing/content' },
      { name: 'Blog', href: '/dashboard/sites/vendor-landing/blog' },
      { name: 'Testimonials', href: '/dashboard/sites/vendor-landing/testimonials' },
      { name: 'FAQs', href: '/dashboard/sites/vendor-landing/faqs' },
      { name: 'Analytics', href: '/dashboard/sites/vendor-landing/analytics' },
    ],
  },
  {
    name: 'Customer Landing',
    icon: Smartphone,
    children: [
      { name: 'Content', href: '/dashboard/sites/customer-landing/content' },
      { name: 'Blog', href: '/dashboard/sites/customer-landing/blog' },
      { name: 'Testimonials', href: '/dashboard/sites/customer-landing/testimonials' },
      { name: 'FAQs', href: '/dashboard/sites/customer-landing/faqs' },
      { name: 'Analytics', href: '/dashboard/sites/customer-landing/analytics' },
    ],
  },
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
  '/dashboard/visitor-analytics': 'Visitor Analytics',
  '/dashboard/withdrawals': 'Withdrawals',
  '/dashboard/notifications': 'Notifications',
  '/dashboard/reports': 'Reports',
  '/dashboard/declined': 'Declined Bookings',
  '/dashboard/staff': 'Staff',
  '/dashboard/reviews': 'Reviews',
  '/dashboard/support': 'Support',
  '/dashboard/vendor-locations': 'Appointment Locations',
  '/dashboard/audit-logs': 'Audit Logs',
  '/dashboard/settings': 'Settings',
  // Site groups
  '/dashboard/sites': 'Websites',
  '/dashboard/sites/main-website': 'Main Website',
  '/dashboard/sites/main-website/content': 'Content',
  '/dashboard/sites/main-website/blog': 'Blog',
  '/dashboard/sites/main-website/faqs': 'FAQs',
  '/dashboard/sites/main-website/testimonials': 'Testimonials',
  '/dashboard/sites/main-website/analytics': 'Analytics',
  '/dashboard/sites/vendor-landing': 'Vendor Landing',
  '/dashboard/sites/vendor-landing/content': 'Content',
  '/dashboard/sites/vendor-landing/blog': 'Blog',
  '/dashboard/sites/vendor-landing/blog/new': 'New Post',
  '/dashboard/sites/vendor-landing/faqs': 'FAQs',
  '/dashboard/sites/vendor-landing/testimonials': 'Testimonials',
  '/dashboard/sites/vendor-landing/analytics': 'Analytics',
  '/dashboard/sites/customer-landing': 'Customer Landing',
  '/dashboard/sites/customer-landing/content': 'Content',
  '/dashboard/sites/customer-landing/blog': 'Blog',
  '/dashboard/sites/customer-landing/blog/new': 'New Post',
  '/dashboard/sites/customer-landing/faqs': 'FAQs',
  '/dashboard/sites/customer-landing/testimonials': 'Testimonials',
  '/dashboard/sites/customer-landing/analytics': 'Analytics',
  '/dashboard/sites/main-website/blog/new': 'New Post',
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedSites, setExpandedSites] = useState<Record<string, boolean>>({
    'Main Website': true,
    'Vendor Landing': true,
    'Customer Landing': true,
  });
  const [devCreditExpanded, setDevCreditExpanded] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, logout, setAuth, _hasHydrated } = useAuthStore();
  const exportRegistry = useDashboardStore((s) => s.exportRegistry);

  const isAuthorized = useMemo(() => {
    if (!user) return false;
    const role = user.role?.toLowerCase() || '';
    return role === 'admin' || role === 'super_admin' || role === 'marketer';
  }, [user]);

  const isMarketer = useMemo(() => {
    return user?.role?.toLowerCase() === 'marketer';
  }, [user]);

  // Auto-expand all site groups for marketers
  useEffect(() => {
    if (isMarketer) {
      const allExpanded: Record<string, boolean> = {};
      siteGroups.forEach(g => { allExpanded[g.name] = true; });
      setExpandedSites(allExpanded);
    }
  }, [isMarketer]);

  // Redirect to login if no auth after hydration - must run before rendering
  useEffect(() => {
    if (!_hasHydrated) return;
    if (!user && token) {
      // Try to restore session from token
      apiClient
        .get('/users/profile')
        .then((res) => {
          const userData = res.data;
          const role = userData.role?.toLowerCase() || '';
          if (role === 'admin' || role === 'super_admin' || role === 'marketer') {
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
    } else if (!token) {
      router.push('/login');
    }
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

  if (!_hasHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f9ff]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#B28B53] mx-auto"></div>
          <p className="mt-4 text-[#5f5e5e]">Verifying access...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authorized
  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f9ff]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#B28B53] mx-auto"></div>
          <p className="mt-4 text-[#5f5e5e]">Redirecting to login...</p>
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
          {!isMarketer && primaryNavigation.map((item) => {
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
          {!isMarketer && <div className={cn("my-3 border-t border-[#d2c4b5]/10", isCollapsed && 'mx-2')} />}
          {!isMarketer && !isCollapsed && <p className="px-4 text-[9px] text-[#d3e4fe]/40 uppercase tracking-widest font-bold mb-1">More</p>}
          {!isMarketer && secondaryNavigation.map((item) => {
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

          {/* Website Navigation - Collapsible Site Groups */}
          {!isMarketer && <div className={cn("my-3 border-t border-[#d2c4b5]/20", isCollapsed && 'mx-2')} />}
          {isMarketer && <div className={cn("my-1 border-t border-[#d2c4b5]/20", isCollapsed && 'mx-2')} />}
          {!isCollapsed && (
            <div className="px-3 py-2 mb-1 mx-1 rounded-lg bg-[#d3e4fe]/5 border border-[#d3e4fe]/10">
              <p className="text-[10px] text-[#d3e4fe]/70 uppercase tracking-widest font-bold flex items-center gap-1.5">
                <Globe size={12} className="text-[#B28B53]" />
                Website
              </p>
            </div>
          )}
          {siteGroups.map((siteGroup) => {
            const isGroupExpanded = expandedSites[siteGroup.name] ?? false;
            const isGroupActive = siteGroup.children.some((child) => pathname === child.href);
            const SiteIcon = siteGroup.icon;

            return (
              <div key={siteGroup.name}>
                {/* Site Group Header */}
                <button
                  onClick={() => {
                    if (isCollapsed) return;
                    setExpandedSites((prev) => ({
                      ...prev,
                      [siteGroup.name]: !prev[siteGroup.name],
                    }));
                  }}
                  className={cn(
                    'flex items-center gap-3 rounded-lg transition-all duration-200 group relative w-full',
                    isGroupActive
                      ? 'text-white'
                      : 'text-[#d3e4fe]/70 hover:bg-[#d3e4fe]/10 hover:text-white',
                    isCollapsed ? 'justify-center px-2 py-3' : 'px-4 py-3'
                  )}
                  title={isCollapsed ? siteGroup.name : ''}
                >
                  <SiteIcon className={cn("flex-shrink-0 transition-transform duration-200 group-hover:scale-110", isCollapsed ? "w-6 h-6" : "w-5 h-5")} />
                  {!isCollapsed && (
                    <>
                      <span className="text-xs font-semibold uppercase tracking-wide flex-1 text-left">{siteGroup.name}</span>
                      {isGroupExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </>
                  )}
                </button>

                {/* Site Group Children */}
                {!isCollapsed && isGroupExpanded && (
                  <div className="ml-4 pl-3 border-l border-[#d2c4b5]/10 mt-0.5 mb-1 space-y-0.5">
                    {siteGroup.children.map((child) => {
                      const isChildActive = pathname === child.href;
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          className={cn(
                            'flex items-center gap-2.5 rounded-lg transition-all duration-200 group relative',
                            isChildActive
                              ? 'bg-[#795825] text-white shadow-lg shadow-[#B28B53]/20 scale-95'
                              : 'text-[#d3e4fe]/60 hover:bg-[#d3e4fe]/10 hover:text-white',
                            'px-3 py-2'
                          )}
                          onClick={() => setSidebarOpen(false)}
                        >
                          <span className="text-[11px] font-medium tracking-wide">{child.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Section */}
        <div className={cn("px-2 pt-3 border-t border-[#d2c4b5]/10", isCollapsed && '')}>
          {/* Settings */}
          {!isMarketer && <Link
            href="/dashboard/settings"
            className={cn(
              'flex items-center gap-3 rounded-lg transition-all duration-200 text-[#d3e4fe]/70 hover:bg-[#d3e4fe]/10 hover:text-white',
              isCollapsed ? 'justify-center px-2 py-3' : 'px-4 py-3'
            )}
            title={isCollapsed ? 'Settings' : ''}
          >
            <Settings className={cn("flex-shrink-0", isCollapsed ? "w-6 h-6" : "w-5 h-5")} />
            {!isCollapsed && <span className="text-xs font-semibold uppercase tracking-wide">Settings</span>}
          </Link>}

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

          {/* Developer Credit */}
          <div className={cn("border-t border-[#d2c4b5]/10 mt-2 pt-2", isCollapsed ? 'px-1' : 'px-3')}>
            {!isCollapsed ? (
              <div className="text-center">
                <button
                  onClick={() => setDevCreditExpanded(!devCreditExpanded)}
                  className="text-xs font-bold text-white hover:text-[#B28B53] transition-colors flex items-center justify-center gap-1 w-full"
                >
                  Black-Box Tech
                  {devCreditExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
                {devCreditExpanded && (
                  <div className="flex flex-col gap-0.5 mt-1.5 animate-in fade-in duration-200">
                    <a
                      href="https://blackboxtech.online"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-white/80 hover:text-white underline transition-colors"
                    >
                      blackboxtech.online
                    </a>
                    <a
                      href="mailto:info@blackboxtech.online?subject=Inquiry%20from%20Beautcia%20Admin&body=Hello%20Black-Box%20Tech%2C%0A%0AWe%20are%20reaching%20out%20regarding%20a%20project.%20We%20would%20love%20to%20discuss%20how%20you%20can%20help%20us.%0A%0AThank%20you."
                      className="text-[10px] text-white/80 hover:text-white underline transition-colors"
                    >
                      info@blackboxtech.online
                    </a>
                    <div className="flex justify-center gap-2">
                      <a href="tel:+2348050205349" className="text-[10px] text-white/80 hover:text-white underline transition-colors">
                        +234 805 020 5349
                      </a>
                      <a href="tel:+2349024787192" className="text-[10px] text-white/80 hover:text-white underline transition-colors">
                        +234 902 478 7192
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center">
                <a
                  href="https://blackboxtech.online"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[8px] font-bold text-white hover:text-[#B28B53] transition-colors"
                  title="Designed and Developed by Black-Box Tech"
                >
                  BB
                </a>
              </div>
            )}
          </div>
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
            <DateRangePicker />
            {/* Export Button */}
            <button
              onClick={() => {
                const currentExport = exportRegistry[decodeURIComponent(pathname)];
                if (currentExport) currentExport();
              }}
              disabled={!exportRegistry[decodeURIComponent(pathname)]}
              className={cn(
                'hidden md:flex items-center gap-2 px-6 py-2 rounded-lg text-xs font-semibold transition-all active:scale-95',
                exportRegistry[decodeURIComponent(pathname)]
                  ? 'bg-[#B28B53] text-white hover:brightness-110'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              )}
            >
              <Download className="w-4 h-4" />
              Export
            </button>
            {/* Notifications */}
            <NotificationBell />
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
