'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell, Calendar, CreditCard, AlertTriangle, Building2, ExternalLink } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

interface ActivityItem {
  id: string;
  createdAt: string;
  [key: string]: any;
}

interface ActivityCategory {
  count: number;
  items: ActivityItem[];
}

interface RecentActivity {
  newBookings: ActivityCategory;
  newTransactions: ActivityCategory;
  openDisputes: ActivityCategory;
  pendingBusinesses: ActivityCategory;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Fetch recent activity (poll every 60s)
  const { data } = useQuery({
    queryKey: ['recent-activity'],
    queryFn: async () => {
      try {
        const response = await apiClient.get('/analytics/recent-activity');
        return (response.data?.data || response.data) as RecentActivity;
      } catch {
        return null;
      }
    },
    refetchInterval: 60000,
    retry: false,
  });

  const totalCount = data
    ? data.newBookings.count + data.openDisputes.count + data.pendingBusinesses.count
    : 0;

  const navigateTo = (path: string) => {
    setOpen(false);
    router.push(path);
  };

  const categories = [
    {
      label: 'New Bookings',
      count: data?.newBookings.count ?? 0,
      items: data?.newBookings.items ?? [],
      icon: Calendar,
      color: '#2563eb',
      bg: '#eff6ff',
      path: '/dashboard/bookings',
      renderItem: (item: ActivityItem) =>
        `${item.clientName || 'Unknown'} — ${item.serviceName || 'Service'}`,
    },
    {
      label: 'Open Disputes',
      count: data?.openDisputes.count ?? 0,
      items: data?.openDisputes.items ?? [],
      icon: AlertTriangle,
      color: '#dc2626',
      bg: '#fef2f2',
      path: '/dashboard/disputes',
      renderItem: (item: ActivityItem) =>
        `${item.reason || 'Dispute'} — ${item.userName || 'Unknown'}`,
    },
    {
      label: 'Pending Businesses',
      count: data?.pendingBusinesses.count ?? 0,
      items: data?.pendingBusinesses.items ?? [],
      icon: Building2,
      color: '#d97706',
      bg: '#fffbeb',
      path: '/dashboard/businesses',
      renderItem: (item: ActivityItem) =>
        `${item.name || 'Business'} — ${item.city || 'N/A'}`,
    },
    {
      label: 'New Transactions',
      count: data?.newTransactions.count ?? 0,
      items: data?.newTransactions.items ?? [],
      icon: CreditCard,
      color: '#16a34a',
      bg: '#dcfce7',
      path: '/dashboard/payments',
      renderItem: (item: ActivityItem) =>
        `${item.userName || 'Unknown'} — ₦${Number(item.amount || 0).toLocaleString()}`,
    },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="relative cursor-pointer p-1 rounded-lg hover:bg-[#B28B53]/5 transition-colors"
      >
        <Bell className="w-5 h-5 text-[#5f5e5e] hover:text-[#795825] transition-colors" />
        {totalCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-[#ba1a1a] text-white text-[10px] font-bold rounded-full px-1">
            {totalCount > 99 ? '99+' : totalCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl border border-[#d2c4b5]/30 shadow-xl z-50 max-h-[70vh] overflow-y-auto custom-scrollbar">
          <div className="px-4 py-3 border-b border-[#d2c4b5]/20">
            <h3 className="text-sm font-bold text-[#0b1c30]">Recent Activity</h3>
            <p className="text-[10px] text-[#807568] mt-0.5">Updates from the last 24 hours</p>
          </div>

          <div className="divide-y divide-[#d2c4b5]/10">
            {categories.map((cat) => (
              <div key={cat.label} className="p-3">
                <button
                  onClick={() => navigateTo(cat.path)}
                  className="w-full flex items-center justify-between mb-2 group"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: cat.bg }}>
                      <cat.icon className="w-3.5 h-3.5" style={{ color: cat.color }} />
                    </div>
                    <span className="text-xs font-semibold text-[#0b1c30]">{cat.label}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {cat.count > 0 && (
                      <span className="text-[10px] font-bold text-white bg-[#B28B53] rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
                        {cat.count}
                      </span>
                    )}
                    <ExternalLink className="w-3 h-3 text-[#807568] opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </button>

                {cat.items.length > 0 ? (
                  <div className="space-y-1 ml-9">
                    {cat.items.slice(0, 3).map((item) => (
                      <button
                        key={item.id}
                        onClick={() => navigateTo(cat.path)}
                        className="w-full text-left px-2 py-1.5 rounded-md text-[11px] text-[#5f5e5e] hover:bg-[#B28B53]/5 transition-colors truncate"
                      >
                        {cat.renderItem(item)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#807568] ml-9">No new items</p>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-[#d2c4b5]/20 p-3">
            <button
              onClick={() => navigateTo('/dashboard/notifications')}
              className="w-full text-center text-xs font-semibold text-[#795825] hover:text-[#6a4d20] transition-colors py-1"
            >
              Go to Notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
