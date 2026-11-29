'use client';

import { useEffect, useState, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store';
import { cn, getBookingPaymentView, type BookingPaymentViewInput } from '@/lib/utils';
import { downloadCSV, downloadMultiSectionCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import { StatsCard } from '@/components/ui/stats-card';
import { Users, Calendar, TrendingUp, Scissors, Smile, Paintbrush, ChevronRight, ChevronDown, UserCheck, Building2, Building, Shield, ShieldCheck, CheckCircle, DollarSign, UserPlus, Download, Megaphone } from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';

interface FinancialSummary {
  totalRevenue?: number;
  grossBookingValue?: number;
  totalRecordedPayment?: number;
  platformCollectedCash?: number;
  directCollectedCash?: number;
  outstandingBalance?: number;
  platformFees?: number;
  feeDebtBalance?: number;
  pendingGatewayRefunds?: number;
  totalRefunds?: number;
  businessWalletPayouts?: number;
}

interface AnalyticsPageResponse {
  summary?: FinancialSummary;
  monthlyRevenue?: Array<{ month: string; recordedPayments: number; refunds: number; revenue: number }>;
}

interface AdminUser {
  id: string;
  role?: string;
  createdAt?: string;
}

interface AdminBusiness {
  id: string;
  ownerId?: string;
  createdAt?: string;
  _isIncompleteProfile?: boolean;
}

interface AdminBooking {
  id: string;
  status?: string;
  createdAt?: string;
}

interface BookingGrowthPoint {
  month: string;
  monthKey?: string;
  bookings: number;
  completed: number;
}

interface UserGrowthPoint {
  day: string;
  month?: string;
  monthKey?: string;
  users: number;
}

interface DevicePoint {
  name: string;
  value: number;
}

interface CityPoint {
  name: string;
  users: number;
  registeredUsers: number;
  bookings: number;
  revenue: number;
}

interface DisputePoint {
  id: string;
  reason?: string;
  status?: string;
  createdAt?: string;
}

interface ActiveBooking extends BookingPaymentViewInput {
  id: string;
  status: string;
  date?: string;
  paymentStatus?: string;
  clientName?: string;
  businessName?: string;
  serviceName?: string;
}

interface DashboardStats {
  bookingGrowth?: BookingGrowthPoint[];
  userGrowth?: UserGrowthPoint[];
  trafficSources?: Array<{ name: string; percentage: number }>;
  deviceBreakdown?: DevicePoint[];
  cityPerformance?: CityPoint[];
  recentDisputes?: DisputePoint[];
  funnel?: {
    totalUsers: number;
    totalBookings: number;
    completedBookings: number;
    newUsers: number;
  };
  topServices?: Array<{ name: string; count: number; growth?: string }>;
  trends?: {
    usersGrowth?: { value: string; isPositive: boolean };
    bookingsGrowth?: { value: string; isPositive: boolean };
  };
  disputeMetrics?: {
    total: number;
    resolved: number;
    pending: number;
    resolutionRate: number;
  };
  activeBookings?: ActiveBooking[];
}

const EMPTY_USERS: AdminUser[] = [];
const EMPTY_BUSINESSES: AdminBusiness[] = [];
const EMPTY_BOOKINGS: AdminBooking[] = [];

export default function DashboardPage() {
  const { user } = useAuthStore();
  const router = useRouter();

  // Global date filter from navbar - called first for consistent hook order
  const { dateFrom, dateTo } = useDashboardStore();

  // Route marketers to content management - useEffect ensures all hooks called consistently
  useEffect(() => {
    if (user?.role?.toLowerCase() === 'marketer') {
      router.replace('/dashboard/sites/main-website/content');
    }
  }, [router, user]);

  // Fetch dashboard data - all useQuery calls for consistent hook order
  const { data: users = EMPTY_USERS } = useQuery<AdminUser[]>({
    queryKey: ['users'],
    queryFn: async () => {
      try {
        const response = await apiClient.get('/users');
        return Array.isArray(response.data) ? response.data : response.data?.data || [];
      } catch {
        return EMPTY_USERS;
      }
    },
  });

  const { data: businesses = EMPTY_BUSINESSES } = useQuery<AdminBusiness[]>({
    queryKey: ['businesses', { light: true }],
    queryFn: async () => {
      try {
        const response = await apiClient.get('/businesses', { params: { light: 'true' } });
        return Array.isArray(response.data) ? response.data : response.data?.data || [];
      } catch {
        return EMPTY_BUSINESSES;
      }
    },
  });

  const { data: bookings = EMPTY_BOOKINGS } = useQuery<AdminBooking[]>({
    queryKey: ['bookings'],
    queryFn: async () => {
      try {
        const response = await apiClient.get('/bookings');
        return Array.isArray(response.data) ? response.data : response.data?.data || [];
      } catch {
        return EMPTY_BOOKINGS;
      }
    },
  });

  // Fetch comprehensive dashboard stats from analytics endpoint
  const { data: dashboardStatsResponse = null } = useQuery<DashboardStats | null>({
    queryKey: ['dashboardStats'],
    queryFn: async () => {
      try {
        const response = await apiClient.get('/analytics/dashboard');
        return response.data?.data || response.data || null;
      } catch {
        return null;
      }
    },
  });

  const { data: analyticsPageResponse } = useQuery<AnalyticsPageResponse>({
    queryKey: ['analytics-page', dateFrom, dateTo],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const query = params.toString();
      const response = await apiClient.get(`/analytics/page${query ? `?${query}` : ''}`);
      return response.data?.data || response.data || null;
    },
  });

  // Derive data from API response with fallbacks
  const stats = dashboardStatsResponse;

  // ─── Date-filtered raw data ────────────────────────────────────────
  const filteredUsers = useMemo(
    () => filterByDateRange(users, dateFrom, dateTo, 'createdAt'),
    [users, dateFrom, dateTo]
  );
  const filteredBookings = useMemo(
    () => filterByDateRange(bookings, dateFrom, dateTo, 'createdAt'),
    [bookings, dateFrom, dateTo]
  );
  const filteredBusinesses = useMemo(
    () => filterByDateRange(businesses, dateFrom, dateTo, 'createdAt'),
    [businesses, dateFrom, dateTo]
  );

  const hasDateFilter = !!(dateFrom || dateTo);

  // Helper: check if a YYYY-MM key falls within the date range
  const monthInRange = (monthKey: string) => {
    if (!hasDateFilter) return true;
    const d = new Date(monthKey + '-01');
    if (isNaN(d.getTime())) return true;
    if (dateFrom) {
      if (d < new Date(dateFrom.slice(0, 7) + '-01')) return false;
    }
    if (dateTo) {
      const toMonth = dateTo.slice(0, 7);
      if (monthKey > toMonth) return false;
    }
    return true;
  };

  const rawBookingGrowth = stats?.bookingGrowth || [];
  const bookingGrowthData = hasDateFilter ? rawBookingGrowth.filter((d) => monthInRange(d.monthKey || '')) : rawBookingGrowth;
  const revenueData = analyticsPageResponse?.monthlyRevenue || [];
  const rawUserGrowth = stats?.userGrowth || [];
  const userGrowthData = hasDateFilter ? rawUserGrowth.filter((d) => {
    if (d.monthKey) return monthInRange(d.monthKey);
    // Fallback for older API responses whose day field is "Mon YYYY".
    const parts = (d.day || '').split(' ');
    if (parts.length === 2) {
      const monthMap: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
      const mk = `${parts[1]}-${monthMap[parts[0]] || '01'}`;
      return monthInRange(mk);
    }
    return true;
  }) : rawUserGrowth;
  const trafficSources = stats?.trafficSources || [];
  const deviceData = stats?.deviceBreakdown?.length
    ? (() => {
        const total = stats.deviceBreakdown.reduce((sum: number, d) => sum + (d.value || 0), 0);
        const iOSValue = stats.deviceBreakdown
          .filter((d) => /iPhone|iPad|iPod/.test(d.name || ''))
          .reduce((sum: number, d) => sum + (d.value || 0), 0);
        const androidValue = total - iOSValue;
        return [
          { name: 'ios', value: total > 0 ? Math.round((iOSValue / total) * 100) : 0, rawCount: iOSValue, color: '#B28B53' },
          { name: 'android', value: total > 0 ? Math.round((androidValue / total) * 100) : 0, rawCount: androidValue, color: '#e5eeff' },
        ];
      })()
    : [];
  // Format revenue with appropriate unit (no forced millions)
  // Format number with comma separator for thousands (e.g., 17000 → 17,000)
  const formatNumberWithCommas = (amount: number): string => {
    return new Intl.NumberFormat('en-US').format(amount);
  };

  // Format revenue with appropriate unit (no forced millions)
  const formatRevenue = (amount: number): string => {
    if (amount === 0) return '\u20a60';
    return `\u20a6${formatNumberWithCommas(amount)}`;
  };

  // Format currency for display
  const formatCurrency = (amount: number): string => {
    if (amount === 0) return '\u20a60';
    return `\u20a6${formatNumberWithCommas(amount)}`;
  };

  const cityPerformance = stats?.cityPerformance?.length
    ? (() => {
        // Group Port Harcourt variants while retaining numeric values until
        // percentages have been calculated across every displayed city.
        const portHarcourtRegex = /port\s?harcourt|phc/i;
        const portHarcourtEntries = stats.cityPerformance.filter((c) =>
          portHarcourtRegex.test(c.name)
        );
        const otherEntries = stats.cityPerformance.filter((c) =>
          !portHarcourtRegex.test(c.name)
        );
        const combined: Array<{
          name: string;
          revenue: number;
          activeUsers: number;
          registeredUsers: number;
          bookings: number;
        }> = otherEntries.map((c) => ({
          name: c.name || 'Unknown',
          revenue: Number(c.revenue) || 0,
          activeUsers: Number(c.users) || 0,
          registeredUsers: Number(c.registeredUsers) || 0,
          bookings: Number(c.bookings) || 0,
        }));

        if (portHarcourtEntries.length > 0) {
          const portHarcourt = portHarcourtEntries.reduce(
            (total, c) => ({
              revenue: total.revenue + (Number(c.revenue) || 0),
              activeUsers: total.activeUsers + (Number(c.users) || 0),
              registeredUsers: total.registeredUsers + (Number(c.registeredUsers) || 0),
              bookings: total.bookings + (Number(c.bookings) || 0),
            }),
            { revenue: 0, activeUsers: 0, registeredUsers: 0, bookings: 0 },
          );
          combined.unshift({ name: 'Port Harcourt', ...portHarcourt });
        }

        const totalRevenue = combined.reduce((sum, c) => sum + c.revenue, 0);
        return combined.map((c) => ({
          ...c,
          formattedRevenue: formatCurrency(c.revenue),
          percentage: totalRevenue > 0
            ? Math.min(Math.round((c.revenue / totalRevenue) * 100), 100)
            : 0,
        }));
      })()
    : [];
  const disputeItems = stats?.recentDisputes?.length
    ? stats.recentDisputes.slice(0, 2).map((d) => ({
        id: `#DSP-${d.id?.slice(0, 4) || '0000'}`,
        title: d.reason || 'Dispute report',
        time: d.createdAt ? new Date(d.createdAt).toLocaleDateString() : 'Recently',
        priority: d.status === 'open' ? 'high' : 'medium',
      }))
    : [];

  // ─── Derive sparkline data from real API data (last 7 points) ───
  const usersSparkline = userGrowthData.length > 0
    ? userGrowthData.slice(-7).map((d) => ({ value: d.users || 0 }))
    : [];
  const bookingsSparkline = bookingGrowthData.length > 0
    ? bookingGrowthData.slice(-7).map((d) => ({ value: d.bookings || 0 }))
    : [];
  const revenueSparkline = revenueData.length > 0
    ? revenueData.slice(-7).map((d: { revenue?: number }) => ({ value: d.revenue || 0 }))
    : [];

  // ─── KPI computations (must come before funnel which references them) ───
  const totalUsers = Math.max(0, filteredUsers.length - (hasDateFilter ? 0 : 1));
  const totalBookings = filteredBookings.length;
  const completedBookings = filteredBookings.filter((b) => b.status?.toLowerCase() === 'completed').length;
  const financialSummary = analyticsPageResponse?.summary || {};

  // New users count — when date filter is active, count users in that range; otherwise use API data
  const newUsersCount = hasDateFilter
    ? filteredUsers.length
    : (stats?.funnel?.newUsers ?? 0);

  // Role-based user counts (from date-filtered users)
  const clientCount = filteredUsers.filter((u) => u.role?.toLowerCase() === 'client').length;
  const adminCount = filteredUsers.filter((u) => u.role?.toLowerCase() === 'admin').length;
  const marketerCount = filteredUsers.filter((u) => u.role?.toLowerCase() === 'marketer').length;
  const superAdminCount = Math.max(0, filteredUsers.filter((u) => u.role?.toLowerCase() === 'super_admin').length - (hasDateFilter ? 0 : 1));

  // Business completion counts (from date-filtered businesses)
  const businessUsers = filteredUsers.filter((u) => u.role?.toLowerCase() === 'business');
  const businessOwnerIds = new Set(filteredBusinesses.map((b) => b.ownerId));
  const incompleteBusinessUsers = businessUsers.filter((u) => !businessOwnerIds.has(u.id));
  const completeCount = filteredBusinesses.filter((b) => !b._isIncompleteProfile && !b.id?.startsWith?.('user_')).length;
  const incompleteCount = filteredBusinesses.filter((b) => b._isIncompleteProfile || b.id?.startsWith?.('user_')).length + incompleteBusinessUsers.length;

  // Build conversion funnel — use filtered data when date filter is active
  const funnelData = stats?.funnel
    ? [
        { label: 'Total Users', value: stats.funnel.totalUsers, icon: '\ud83d\udc65', color: '#B28B53', conversionFromPrev: null, dropPercent: null },
        { label: 'Bookings Made', value: stats.funnel.totalBookings, icon: '\ud83d\udcc5', color: '#C9A66B',
          conversionFromPrev: stats.funnel.totalUsers > 0 ? Math.round((stats.funnel.totalBookings / stats.funnel.totalUsers) * 1000) / 10 : 0,
          dropPercent: stats.funnel.totalUsers > 0 ? Math.round((1 - stats.funnel.totalBookings / stats.funnel.totalUsers) * 1000) / 10 : 0 },
        { label: 'Completed', value: stats.funnel.completedBookings, icon: '\u2705', color: '#795825',
          conversionFromPrev: stats.funnel.totalBookings > 0 ? Math.round((stats.funnel.completedBookings / stats.funnel.totalBookings) * 1000) / 10 : 0,
          dropPercent: stats.funnel.totalBookings > 0 ? Math.round((1 - stats.funnel.completedBookings / stats.funnel.totalBookings) * 1000) / 10 : 0 },
      ]
      : hasDateFilter && totalUsers > 0 && totalBookings > 0 && completedBookings >= 0
        ? [
            { label: 'Total Users', value: totalUsers - 1, icon: '\ud83d\udc65', color: '#B28B53', conversionFromPrev: null, dropPercent: null },
            { label: 'Bookings Made', value: totalBookings, icon: '\ud83d\udcc5', color: '#C9A66B',
              conversionFromPrev: totalUsers > 0 ? Math.round((totalBookings / totalUsers) * 1000) / 10 : 0,
              dropPercent: totalUsers > 0 ? Math.round((1 - totalBookings / totalUsers) * 1000) / 10 : 0 },
            { label: 'Completed', value: completedBookings, icon: '\u2705', color: '#795825',
              conversionFromPrev: totalBookings > 0 ? Math.round((completedBookings / totalBookings) * 1000) / 10 : 0,
              dropPercent: totalBookings > 0 ? Math.round((1 - completedBookings / totalBookings) * 1000) / 10 : 0 },
          ]
        : [];

  // Build conversion growth from booking growth data
  const conversionGrowthData = bookingGrowthData.map((d) => ({
    month: d.month,
    rate: d.bookings > 0 ? Math.round((d.completed / d.bookings) * 1000) / 10 : 0,
  }));

  // Build top services from API data
  const serviceIcons = [Scissors, Smile, Paintbrush, Scissors, Smile];
  const serviceLabels = ['High Demand', 'Steady Growth', 'Trending', 'Popular', 'Growing'];
  const topServices = stats?.topServices?.length
    ? stats.topServices.slice(0, 3).map((s, i: number) => ({
        name: s.name,
        count: s.count,
        growth: s.growth || '0%',
        icon: serviceIcons[i] || Scissors,
        label: serviceLabels[i] || 'Popular',
      }))
    : [];

  // Trend percentages from API
  const usersTrend = stats?.trends?.usersGrowth || { value: '0%', isPositive: true };
  const bookingsTrend = stats?.trends?.bookingsGrowth || { value: '0%', isPositive: true };

  // Date-aware financial metrics. Booking value is not treated as collected cash.
  const revenueTotal = Number(financialSummary.totalRevenue || 0);
  const revenueGrossBookingValue = Number(financialSummary.grossBookingValue || 0);
  const revenueRecordedPayment = Number(financialSummary.totalRecordedPayment || 0);
  const revenueGatewayCash = Number(financialSummary.platformCollectedCash || 0);
  const revenueDirectCash = Number(financialSummary.directCollectedCash || 0);
  const revenueOutstanding = Number(financialSummary.outstandingBalance || 0);
  const revenuePlatformEarnings = Number(financialSummary.platformFees || 0);
  const revenueFeeDebt = Number(financialSummary.feeDebtBalance || 0);
  const revenuePendingRefunds = Number(financialSummary.pendingGatewayRefunds || 0);
  const revenueRefunds = Number(financialSummary.totalRefunds || 0);
  const revenueCompletedPayouts = Number(financialSummary.businessWalletPayouts || 0);

  // Dispute metrics from API
  const disputeMetrics = stats?.disputeMetrics || { total: 0, resolved: 0, pending: 0, resolutionRate: 0 };

  // Active bookings from API
  const activeBookings = stats?.activeBookings || [];

  // Export dropdown state
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);
  const exportDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setExportDropdownOpen(false);
      }
    };
    if (exportDropdownOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [exportDropdownOpen]);

  // Individual export functions for each dashboard section
  const exportKPI = () => {
    downloadCSV('total-users', ['Metric', 'Value'], [['Total Users', totalUsers]]);
    setExportDropdownOpen(false);
  };
  const exportClients = () => {
    downloadCSV('clients', ['Metric', 'Value'], [['Clients', clientCount]]);
    setExportDropdownOpen(false);
  };
  const exportBusinessesComplete = () => {
    downloadCSV('businesses-complete', ['Metric', 'Value'], [['Businesses (Complete)', completeCount]]);
    setExportDropdownOpen(false);
  };
  const exportBusinessesIncomplete = () => {
    downloadCSV('businesses-incomplete', ['Metric', 'Value'], [['Businesses (Incomplete)', incompleteCount]]);
    setExportDropdownOpen(false);
  };
  const exportTotalBookings = () => {
    downloadCSV('total-bookings', ['Metric', 'Value'], [['Total Bookings', totalBookings]]);
    setExportDropdownOpen(false);
  };
  const exportCompletedBookings = () => {
    downloadCSV('completed-bookings', ['Metric', 'Value'], [['Completed Bookings', completedBookings]]);
    setExportDropdownOpen(false);
  };
  const exportTotalRevenue = () => {
    downloadCSV('customer-cash', ['Metric', 'Amount'], [
      ['Gross Booking Value', revenueGrossBookingValue],
      ['Recorded Customer Payment', revenueRecordedPayment],
      ['Net Customer Cash', revenueTotal],
      ['Net Gateway Cash', revenueGatewayCash],
      ['Net Direct Cash', revenueDirectCash],
      ['Total Refunds', revenueRefunds],
      ['Outstanding Balance', revenueOutstanding],
      ['Settled Platform Fees', revenuePlatformEarnings],
      ['Current Business Fee Debt', revenueFeeDebt],
      ['Pending Gateway Refunds', revenuePendingRefunds],
      ['Net Business Wallet Credits', revenueCompletedPayouts],
    ]);
    setExportDropdownOpen(false);
  };
  const exportNewUsers = () => {
    downloadCSV('new-users', ['Metric', 'Value'], [['New Users', newUsersCount]]);
    setExportDropdownOpen(false);
  };
  const exportBookingGrowth = () => {
    downloadCSV('booking-growth', ['Month', 'Bookings', 'Completed'], bookingGrowthData.map((d) => [d.month, d.bookings, d.completed]));
    setExportDropdownOpen(false);
  };
  const exportConversionGrowth = () => {
    downloadCSV('conversion-growth', ['Month', 'Rate (%)'], conversionGrowthData.map((d) => [d.month, d.rate]));
    setExportDropdownOpen(false);
  };
  const exportUserGrowth = () => {
    downloadCSV('user-growth', ['Month', 'Users'], userGrowthData.map((d) => [d.day || d.month, d.users]));
    setExportDropdownOpen(false);
  };
  const exportTrafficSources = () => {
    downloadCSV('traffic-sources', ['Source', 'Percentage'], trafficSources.map((t) => [t.name, `${t.percentage}%`]));
    setExportDropdownOpen(false);
  };
  const exportRevenueOverview = () => {
    const rows: (string | number)[][] = [
      ['Gross Booking Value', revenueGrossBookingValue],
      ['Recorded Customer Payment', revenueRecordedPayment],
      ['Net Customer Cash', revenueTotal],
      ['Net Gateway Cash', revenueGatewayCash],
      ['Net Direct Cash', revenueDirectCash],
      ['Total Refunds', revenueRefunds],
      ['Outstanding Balance', revenueOutstanding],
      ['Settled Platform Fees', revenuePlatformEarnings],
      ['Current Business Fee Debt', revenueFeeDebt],
      ['Pending Gateway Refunds', revenuePendingRefunds],
      ['Net Business Wallet Credits', revenueCompletedPayouts],
      ...revenueData.map((point) => [`${point.month} recorded payment`, point.recordedPayments] as (string | number)[]),
      ...revenueData.map((point) => [`${point.month} net customer cash`, point.revenue] as (string | number)[]),
    ];
    downloadCSV('cash-and-settlement-overview', ['Metric', 'Amount'], rows);
    setExportDropdownOpen(false);
  };
  const exportTopServices = () => {
    downloadCSV('top-services', ['Service', 'Count', 'Growth'], topServices.map((s) => [s.name, s.count, s.growth]));
    setExportDropdownOpen(false);
  };
  const exportDeviceBreakdown = () => {
    downloadCSV('device-breakdown', ['Device', 'Count'], deviceData.map((d) => [d.name, d.value]));
    setExportDropdownOpen(false);
  };
  const exportConversionFunnel = () => {
    downloadCSV('conversion-funnel', ['Stage', 'Value', 'Conversion %'], funnelData.map((f) => [f.label, f.value, f.conversionFromPrev ?? '']));
    setExportDropdownOpen(false);
  };
  const exportTopCities = () => {
    downloadCSV(
      'top-cities',
      ['City', 'Active Users', 'Net Recorded Customer Payment'],
      cityPerformance.map((c) => [c.name, c.activeUsers, c.revenue]),
    );
    setExportDropdownOpen(false);
  };
  const exportDisputes = () => {
    downloadCSV('disputes', ['ID', 'Reason', 'Status', 'Date'], (stats?.recentDisputes || []).map((d) => [
      d.id?.slice(0, 8) || '', d.reason || '', d.status || '', d.createdAt ? new Date(d.createdAt).toLocaleDateString() : '',
    ]));
    setExportDropdownOpen(false);
  };
  const exportActiveBookings = () => {
    const rows = activeBookings.map((b) => [
      b.id || '', b.clientName || '', b.businessName || '', b.serviceName || '',
      String(getBookingPaymentView(b).bookingValue), String(getBookingPaymentView(b).upfrontAmount),
      String(getBookingPaymentView(b).totalRecordedPayment), String(getBookingPaymentView(b).outstandingAmount),
      b.status || '', b.paymentStatus || '', b.date || '',
    ]);
    downloadCSV('active-booking-details', ['Booking ID', 'Client', 'Vendor', 'Service', 'Booking Value', 'Upfront', 'Recorded Payment', 'Outstanding', 'Status', 'Payment', 'Date'], rows);
    setExportDropdownOpen(false);
  };

  // Export all sections at once
  const handleExportAll = () => {
    const sections: { title: string; headers: string[]; rows: (string | number | null | undefined)[][] }[] = [];
    sections.push({ title: 'KPI Summary', headers: ['Metric', 'Value'], rows: [
      ['Total Users', totalUsers], ['Clients', clientCount], ['Businesses (Complete)', completeCount],
      ['Businesses (Incomplete)', incompleteCount], ['Total Bookings', totalBookings],
      ['Completed Bookings', completedBookings], ['Gross Booking Value', revenueGrossBookingValue],
      ['Recorded Customer Payment', revenueRecordedPayment], ['Net Customer Cash', revenueTotal],
      ['Net Gateway Cash', revenueGatewayCash], ['Net Direct Cash', revenueDirectCash],
      ['Outstanding Balance', revenueOutstanding], ['Settled Platform Fees', revenuePlatformEarnings],
      ['Current Business Fee Debt', revenueFeeDebt], ['Pending Gateway Refunds', revenuePendingRefunds],
      ['Net Business Wallet Credits', revenueCompletedPayouts], ['New Users', newUsersCount],
    ]});
    sections.push({ title: 'Booking Growth', headers: ['Month', 'Bookings', 'Completed'], rows: bookingGrowthData.map((d) => [d.month, d.bookings, d.completed]) });
    sections.push({ title: 'Cash & Settlement Overview', headers: ['Metric', 'Amount'], rows: [
      ['Gross Booking Value', revenueGrossBookingValue],
      ['Recorded Customer Payment', revenueRecordedPayment],
      ['Net Customer Cash', revenueTotal],
      ['Net Gateway Cash', revenueGatewayCash],
      ['Net Direct Cash', revenueDirectCash],
      ['Total Refunds', revenueRefunds],
      ['Outstanding Balance', revenueOutstanding],
      ['Settled Platform Fees', revenuePlatformEarnings],
      ['Current Business Fee Debt', revenueFeeDebt],
      ['Pending Gateway Refunds', revenuePendingRefunds],
      ['Net Business Wallet Credits', revenueCompletedPayouts],
      ...revenueData.map((point) => [`${point.month} recorded payment`, point.recordedPayments] as (string | number)[]),
      ...revenueData.map((point) => [`${point.month} net customer cash`, point.revenue] as (string | number)[]),
    ]});
    sections.push({ title: 'User Growth & Acquisition', headers: ['Month', 'Users'], rows: userGrowthData.map((d) => [d.day || d.month, d.users]) });
    sections.push({ title: 'Top Services', headers: ['Service', 'Count', 'Growth'], rows: topServices.map((s) => [s.name, s.count, s.growth]) });
    sections.push({ title: 'Device Breakdown', headers: ['Device', 'Count'], rows: deviceData.map((d) => [d.name, d.value]) });
    sections.push({ title: 'Conversion Funnel Analytics', headers: ['Stage', 'Value', 'Conversion %'], rows: funnelData.map((f) => [f.label, f.value, f.conversionFromPrev ?? '']) });
    sections.push({
      title: 'Top Cities Performance',
      headers: ['City', 'Active Users', 'Net Recorded Customer Payment'],
      rows: cityPerformance.map((c) => [c.name, c.activeUsers, c.revenue]),
    });
    sections.push({ title: 'Dispute & Resolution Center', headers: ['ID', 'Reason', 'Status', 'Date'], rows: (stats?.recentDisputes || []).map((d) => [d.id?.slice(0, 8) || '', d.reason || '', d.status || '', d.createdAt ? new Date(d.createdAt).toLocaleDateString() : '']) });
    sections.push({ title: 'Conversion Growth', headers: ['Month', 'Rate (%)'], rows: conversionGrowthData.map((d) => [d.month, d.rate]) });
    sections.push({ title: 'Traffic Sources', headers: ['Source', 'Percentage'], rows: trafficSources.map((t) => [t.name, `${t.percentage}%`]) });
    downloadMultiSectionCSV('dashboard-summary', sections);
    setExportDropdownOpen(false);
  };

  useRegisterExport('/dashboard', handleExportAll);

  // Export menu items
  const exportMenuItems = [
    { label: 'Total Users', onClick: exportKPI },
    { label: 'Clients', onClick: exportClients },
    { label: 'Businesses (Complete)', onClick: exportBusinessesComplete },
    { label: 'Businesses (Incomplete)', onClick: exportBusinessesIncomplete },
    { label: 'Total Bookings', onClick: exportTotalBookings },
    { label: 'Completed Bookings', onClick: exportCompletedBookings },
    { label: 'Customer Cash & Settlement', onClick: exportTotalRevenue },
    { label: 'New Users', onClick: exportNewUsers },
    { label: 'Booking Growth', onClick: exportBookingGrowth },
    { label: 'Conversion Growth', onClick: exportConversionGrowth },
    { label: 'User Growth & Acquisition', onClick: exportUserGrowth },
    { label: 'Traffic Sources', onClick: exportTrafficSources },
    { label: 'Cash & Settlement Overview', onClick: exportRevenueOverview },
    { label: 'Top Services', onClick: exportTopServices },
    { label: 'Device Breakdown', onClick: exportDeviceBreakdown },
    { label: 'Conversion Funnel Analytics', onClick: exportConversionFunnel },
    { label: 'Top Cities Performance', onClick: exportTopCities },
    { label: 'Dispute & Resolution Center', onClick: exportDisputes },
    { label: 'Active Booking Details', onClick: exportActiveBookings },
  ];

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Page Header with Export */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Dashboard Overview
          </h3>
        </div>
        {/* Export Dropdown */}
        <div className="relative" ref={exportDropdownRef}>
          <button
            onClick={() => setExportDropdownOpen(!exportDropdownOpen)}
            className="flex items-center gap-2 bg-white border border-[#795825] text-[#795825] px-4 py-2 rounded-lg text-xs font-semibold hover:bg-[#795825]/5 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
            <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', exportDropdownOpen && 'rotate-180')} />
          </button>
          {exportDropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl border border-[#d2c4b5]/30 shadow-xl z-50 max-h-[70vh] overflow-y-auto custom-scrollbar">
              <div className="p-2">
                <p className="text-[10px] font-bold text-[#807568] uppercase tracking-widest px-3 py-2">Export Individual Items</p>
                {exportMenuItems.map((item) => (
                  <button
                    key={item.label}
                    onClick={item.onClick}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-[#0b1c30] hover:bg-[#B28B53]/5 transition-colors text-left"
                  >
                    <Download className="w-3.5 h-3.5 text-[#B28B53] flex-shrink-0" />
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="border-t border-[#d2c4b5]/20 p-2">
                <button
                  onClick={handleExportAll}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold text-white bg-[#795825] hover:bg-[#6a4d20] transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Export All
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 1: Key Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <StatsCard
          title="Total Users"
          value={totalUsers.toLocaleString()}
          icon={Users}
          trend={{ value: usersTrend.value, isPositive: usersTrend.isPositive, label: 'vs last month' }}
          sparklineData={usersSparkline}
        />
        <StatsCard
          title="Clients"
          value={clientCount.toLocaleString()}
          icon={UserCheck}
          trend={{ value: '0%', isPositive: true, label: 'vs last month' }}
          sparklineData={usersSparkline}
        />
        <StatsCard
          title="Businesses (Complete)"
          value={completeCount.toLocaleString()}
          icon={Building2}
          trend={{ value: '0%', isPositive: true, label: 'vs last month' }}
          sparklineData={bookingsSparkline}
        />
        <StatsCard
          title="Businesses (Incomplete)"
          value={incompleteCount.toLocaleString()}
          icon={Building}
          trend={{ value: '0%', isPositive: false, label: 'pending completion' }}
          sparklineData={bookingsSparkline}
        />
        <StatsCard
          title="Admins"
          value={adminCount.toLocaleString()}
          icon={Shield}
          trend={{ value: '0%', isPositive: true, label: 'unchanged' }}
          sparklineData={[]}
        />
        <StatsCard
          title="Marketers"
          value={marketerCount.toLocaleString()}
          icon={Megaphone}
          trend={{ value: '0%', isPositive: true, label: 'unchanged' }}
          sparklineData={[]}
        />
        <StatsCard
          title="Super Admins"
          value={superAdminCount.toLocaleString()}
          icon={ShieldCheck}
          trend={{ value: '0%', isPositive: true, label: 'unchanged' }}
          sparklineData={[]}
        />
      </div>

      {/* Row 1b: Business Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6">
        <StatsCard
          title="Total Bookings"
          value={totalBookings.toLocaleString()}
          icon={Calendar}
          trend={{ value: bookingsTrend.value, isPositive: bookingsTrend.isPositive, label: 'vs last month' }}
          sparklineData={bookingsSparkline}
        />
        <StatsCard
          title="Completed Bookings"
          value={completedBookings.toLocaleString()}
          icon={CheckCircle}
          trend={{ value: '0%', isPositive: true, label: 'vs last month' }}
          sparklineData={bookingsSparkline}
        />
        <StatsCard
          title="Gross Booking Value"
          value={formatRevenue(revenueGrossBookingValue)}
          icon={DollarSign}
          trend={{ value: '0%', isPositive: true, label: 'booking-date value' }}
          sparklineData={bookingsSparkline}
        />
        <StatsCard
          title="Net Customer Cash"
          value={formatRevenue(revenueTotal)}
          icon={DollarSign}
          trend={{ value: '0%', isPositive: true, label: 'vs last month' }}
          sparklineData={revenueSparkline}
        />
        <StatsCard
          title="New Users"
          value={newUsersCount.toLocaleString()}
          icon={UserPlus}
          trend={{ value: '0%', isPositive: true, label: 'last 30 days' }}
          sparklineData={usersSparkline}
        />
      </div>

      {/* Row 2: Booking Growth & Conversion Growth */}
      <div className="grid grid-cols-12 gap-6">
        {/* Booking Growth */}
        <div className="col-span-12 xl:col-span-6 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Booking Growth</h4>
              <p className="text-[10px] text-[#5f5e5e]">Monthly bookings vs completed</p>
            </div>
            <div className="flex gap-3">
              <span className="flex items-center gap-1 text-[10px] text-[#807568]">
                <span className="w-2 h-2 rounded-full bg-[#B28B53]"></span> Bookings
              </span>
              <span className="flex items-center gap-1 text-[10px] text-[#807568]">
                <span className="w-2 h-2 rounded-full bg-[#10b981]"></span> Completed
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bookingGrowthData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} />
                <Bar dataKey="bookings" fill="#B28B53" radius={[4, 4, 0, 0]} barSize={20} />
                <Bar dataKey="completed" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Conversion Growth */}
        <div className="col-span-12 xl:col-span-6 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Conversion Growth</h4>
              <p className="text-[10px] text-[#5f5e5e]">Monthly conversion rate trend</p>
            </div>
            <div className="bg-[#10b981]/5 px-3 py-1 rounded-lg">
              <span className="text-xs font-bold text-[#10b981]">+4.2% overall</span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={conversionGrowthData}>
                <defs>
                  <linearGradient id="conversionGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} domain={[0, 30]} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} formatter={(value) => [`${Number(value).toFixed(1)}%`, 'Conversion Rate']} />
                <Area type="monotone" dataKey="rate" stroke="#10b981" strokeWidth={3} fill="url(#conversionGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: User Growth & Traffic Sources */}
      <div className="grid grid-cols-12 gap-6">
        {/* User Growth Chart */}
        <div className="col-span-12 xl:col-span-8 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">User Growth & Acquisition</h4>
              <p className="text-[10px] text-[#5f5e5e]">Daily user registration with projected trendline</p>
            </div>
            <div className="flex gap-3">
              <span className="flex items-center gap-1 text-[10px] text-[#807568]">
                <span className="w-2 h-2 rounded-full bg-[#B28B53]"></span> Actual
              </span>
              <span className="flex items-center gap-1 text-[10px] text-[#807568]">
                <span className="w-2 h-2 rounded-full border border-[#B28B53] border-dashed"></span> Trend
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={userGrowthData}>
                <defs>
                  <linearGradient id="goldGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B28B53" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#B28B53" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="users" stroke="#B28B53" strokeWidth={3} fill="url(#goldGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Traffic Sources */}
        <div className="col-span-12 xl:col-span-4 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex justify-between items-center mb-6">
            <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Traffic Sources</h4>
            <ChevronRight className="w-4 h-4 text-[#5f5e5e]" />
          </div>
          <div className="space-y-5">
            {trafficSources.map((source) => (
              <div key={source.name} className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-[#0b1c30]">{source.name}</span>
                  <span className="text-[#5f5e5e]">{source.percentage}%</span>
                </div>
                <div className="h-2 w-full bg-[#e5eeff] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#B28B53] rounded-full transition-all duration-500"
                    style={{ width: `${source.percentage}%`, opacity: source.percentage > 30 ? 1 : source.percentage > 15 ? 0.8 : source.percentage > 10 ? 0.6 : 0.4 }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 pt-4 border-t border-[#d2c4b5]/10">
            <p className="text-[10px] text-[#5f5e5e] flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-[#10b981]" />
              {stats?.trafficSources?.length
                ? `${stats.trafficSources.reduce((sum: number, s) => sum + (s.percentage || 0), 0)}% from tracked sources`
                : 'Tracking traffic sources across all sites'}
            </p>
          </div>
        </div>
      </div>

      {/* Row 3: Revenue Overview + Top Services + Device Breakdown */}
      <div className="grid grid-cols-12 gap-6">
        {/* Revenue Overview */}
        <div className="col-span-12 xl:col-span-5 bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
          {/* Header */}
          <div className="px-7 pt-7 pb-4">
            <div className="flex justify-between items-start">
              <div>
                <h4 className="text-sm font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Cash & Settlement Overview</h4>
                <p className="text-[11px] text-[#5f5e5e] mt-1">Customer cash, outstanding balances, fees, and actual wallet credits</p>
              </div>
              <div className="flex gap-5">
                <div className="text-right">
                  <p className="text-[9px] text-[#807568] uppercase font-bold tracking-wider">Recorded Payment</p>
                  <p className="text-xl font-bold text-[#0b1c30] mt-0.5">{formatCurrency(revenueRecordedPayment)}</p>
                </div>
                <div className="w-px bg-[#d2c4b5]/20" />
                <div className="text-right">
                  <p className="text-[9px] text-[#807568] uppercase font-bold tracking-wider">Settled Fees</p>
                  <p className="text-xl font-bold text-[#B28B53] mt-0.5">{formatCurrency(revenuePlatformEarnings)}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="px-7 pb-7">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-[#795825]/5 rounded-xl border border-[#795825]/10">
                <p className="text-[10px] text-[#807568] uppercase font-bold tracking-wider">Net Customer Cash</p>
                <p className="text-xl font-bold text-[#795825] mt-1">{formatCurrency(revenueTotal)}</p>
                <p className="text-[10px] text-[#5f5e5e] mt-1">Gateway + direct cash minus refunds</p>
              </div>
              <div className="p-4 bg-[#10b981]/5 rounded-xl border border-[#10b981]/10">
                <p className="text-[10px] text-[#807568] uppercase font-bold tracking-wider">Net Wallet Credits</p>
                <p className="text-xl font-bold text-[#0b1c30] mt-1">{formatCurrency(revenueCompletedPayouts)}</p>
                <p className="text-[10px] text-[#5f5e5e] mt-1">Actual credits minus reversals</p>
              </div>
              <div className="p-4 bg-[#eff4ff] rounded-xl border border-[#d2c4b5]/10">
                <p className="text-[10px] text-[#807568] uppercase font-bold tracking-wider">Net Gateway Cash</p>
                <p className="text-xl font-bold text-[#0b1c30] mt-1">{formatCurrency(revenueGatewayCash)}</p>
                <p className="text-[10px] text-[#807568] mt-1">Collected by the platform</p>
              </div>
              <div className="p-4 bg-[#eff4ff] rounded-xl border border-[#d2c4b5]/10">
                <p className="text-[10px] text-[#807568] uppercase font-bold tracking-wider">Net Direct Cash</p>
                <p className="text-xl font-bold text-[#0b1c30] mt-1">{formatCurrency(revenueDirectCash)}</p>
                <p className="text-[10px] text-[#807568] mt-1">Collected directly by businesses</p>
              </div>
              <div className="p-4 bg-[#f59e0b]/5 rounded-xl border border-[#f59e0b]/10">
                <p className="text-[10px] text-[#807568] uppercase font-bold tracking-wider">Outstanding Balance</p>
                <p className="text-xl font-bold text-[#f59e0b] mt-1">{formatCurrency(revenueOutstanding)}</p>
                <p className="text-[10px] text-[#807568] mt-1">Active installment balances</p>
              </div>
              <div className="p-4 bg-red-50 rounded-xl border border-red-100">
                <p className="text-[10px] text-[#807568] uppercase font-bold tracking-wider">Current Fee Debt</p>
                <p className="text-xl font-bold text-red-600 mt-1">{formatCurrency(revenueFeeDebt)}</p>
                <p className="text-[10px] text-[#807568] mt-1">Offsets future wallet credits</p>
              </div>
              <div className="p-4 bg-[#f59e0b]/5 rounded-xl border border-[#f59e0b]/10">
                <p className="text-[10px] text-[#807568] uppercase font-bold tracking-wider">Pending Gateway Refunds</p>
                <p className="text-xl font-bold text-[#f59e0b] mt-1">{formatCurrency(revenuePendingRefunds)}</p>
                <p className="text-[10px] text-[#807568] mt-1">Current provider obligations</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <p className="text-[10px] text-[#807568] uppercase font-bold tracking-wider">Total Refunds</p>
                <p className="text-xl font-bold text-[#0b1c30] mt-1">{formatCurrency(revenueRefunds)}</p>
                <p className="text-[10px] text-[#807568] mt-1">Completed gateway + direct refunds</p>
              </div>
            </div>
          </div>
        </div>

        {/* Top Services */}
        <div className="col-span-12 xl:col-span-4 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex justify-between items-center mb-6">
            <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Top Services</h4>
            <TrendingUp className="w-4 h-4 text-[#5f5e5e]" />
          </div>
          <div className="space-y-3">
            {topServices.map((service, i: number) => (
              <div key={service.name} className={cn('flex items-center justify-between p-3 rounded-lg', i === 0 ? 'bg-[#eff4ff]' : 'border border-[#d2c4b5]/10')}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-[#795825]/10 flex items-center justify-center">
                    <service.icon className="w-4 h-4 text-[#795825]" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0b1c30]">{service.name}</p>
                    <p className="text-[10px] text-[#5f5e5e]">{service.label}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-[#0b1c30]">{service.count}</p>
                  <p className="text-[9px] text-[#10b981]">{service.growth}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Device Breakdown */}
        <div className="col-span-12 xl:col-span-3 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Device Breakdown</h4>
          </div>
          <div className="flex-1 flex items-center justify-center py-2">
            {deviceData.length === 0 ? (
              <p className="text-xs text-[#807568] text-center">No device data available yet.</p>
            ) : (
            <div className="relative w-28 h-28">
              <PieChart width={112} height={112}>
                <Pie
                  data={deviceData}
                  cx="50%"
                  cy="50%"
                  innerRadius={35}
                  outerRadius={50}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                >
                  {deviceData.map((entry, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold text-[#0b1c30]">{deviceData[0]?.value || 0}%</span>
                <span className="text-[8px] text-[#807568] uppercase">{deviceData[0]?.name || 'N/A'}</span>
              </div>
            </div>
            )}
          </div>
          {deviceData.length > 0 && (
          <div className="mt-4 space-y-2">
            {deviceData.map((d) => (
              <div key={d.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                  <span className="text-xs font-medium text-[#0b1c30]">{d.name}</span>
                </div>
                <span className="text-xs font-bold text-[#0b1c30]">{d.rawCount !== undefined ? `${d.rawCount.toLocaleString()} (${d.value}%)` : `${d.value}%`}</span>
              </div>
            ))}
          </div>
          )}
        </div>
      </div>

      {/* Row 4: Conversion Funnel + Top Cities */}
      <div className="grid grid-cols-12 gap-6">
        {/* Conversion Funnel - 2026 Design */}
        <div className="col-span-12 bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
          <div className="px-8 pt-8 pb-4">
            <div className="flex justify-between items-start mb-2">
              <div>
                <h4 className="text-sm font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Conversion Funnel Analytics</h4>
                <p className="text-xs text-[#5f5e5e] mt-1">Path from Application Install to Booking Completion</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="bg-[#795825]/5 px-4 py-2 rounded-lg text-center">
                  <p className="text-[9px] text-[#807568] uppercase font-bold">Avg. Duration</p>
                  <p className="text-sm font-bold text-[#795825]">4.2 Days</p>
                </div>
                <div className="bg-[#10b981]/5 px-4 py-2 rounded-lg text-center">
                  <p className="text-[9px] text-[#807568] uppercase font-bold">Overall Rate</p>
                  <p className="text-sm font-bold text-[#10b981]">24.0%</p>
                </div>
              </div>
            </div>
          </div>

          {/* Funnel Visualization */}
          <div className="px-8 pb-4">
            {/* Proportional Bar Funnel */}
            <div className="relative flex flex-col gap-2">
              {funnelData.map((step, i) => {
                const widthPercent = (step.value / funnelData[0].value) * 100;
                const overallConversion = ((step.value / funnelData[0].value) * 100).toFixed(1);
                return (
                  <div key={step.label} className="relative">
                    {/* Drop-off indicator between steps */}
                    {step.dropPercent !== null && (
                      <div className="flex items-center gap-2 mb-1.5 ml-1">
                        <div className="flex items-center gap-1">
                          <svg width="10" height="10" viewBox="0 0 10 10" className="text-[#ba1a1a]"><path d="M5 2 L8 7 L2 7 Z" fill="currentColor" /></svg>
                          <span className="text-[10px] font-bold text-[#ba1a1a]">-{step.dropPercent}%</span>
                        </div>
                        <span className="text-[9px] text-[#807568]">drop-off from previous stage</span>
                        <div className="flex-1 h-px bg-[#d2c4b5]/20 ml-2" />
                      </div>
                    )}
                    {/* Funnel bar row */}
                    <div className="flex items-center gap-4">
                      {/* Step number */}
                      <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold text-white" style={{ backgroundColor: step.color }}>
                        {i + 1}
                      </div>
                      {/* Bar container */}
                      <div className="flex-1 relative">
                        <div
                          className="h-12 rounded-lg flex items-center justify-between px-5 transition-all duration-700 ease-out relative overflow-hidden"
                          style={{
                            width: `${Math.max(widthPercent, 20)}%`,
                            backgroundColor: step.color,
                          }}
                        >
                          {/* Subtle pattern overlay */}
                          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.15) 8px, rgba(255,255,255,0.15) 16px)' }} />
                          <div className="relative flex items-center gap-2">
                            <span className="text-base">{step.icon}</span>
                            <span className="text-white text-xs font-bold uppercase tracking-wide">{step.label}</span>
                          </div>
                          <div className="relative text-right">
                            <p className="text-white text-lg font-bold">{step.value.toLocaleString()}</p>
                          </div>
                        </div>
                      </div>
                      {/* Conversion badge */}
                      <div className="flex-shrink-0 w-20 text-right">
                        {i === 0 ? (
                          <span className="text-[10px] font-bold text-[#795825] bg-[#795825]/5 px-2 py-1 rounded">100%</span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#5f5e5e] bg-[#f5f5f5] px-2 py-1 rounded">{overallConversion}%</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Metrics Strip */}
          <div className="mx-8 mb-8 mt-2 p-5 bg-gradient-to-r from-[#eff4ff] to-white rounded-xl border border-[#d2c4b5]/10">
            <div className="grid grid-cols-4 gap-6">
              {funnelData.map((step, i) => (
                <div key={step.label} className="text-center relative">
                  {i < funnelData.length - 1 && (
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 text-[#d2c4b5]">
                      <svg width="16" height="16" viewBox="0 0 16 16"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
                    </div>
                  )}
                  <p className="text-[9px] text-[#807568] uppercase font-bold tracking-wider mb-1">{step.label}</p>
                  <p className="text-lg font-bold text-[#0b1c30]">{step.value.toLocaleString()}</p>
                  {step.conversionFromPrev !== null ? (
                    <p className="text-[10px] text-[#795825] font-semibold mt-0.5">{step.conversionFromPrev}% from prev</p>
                  ) : (
                    <p className="text-[10px] text-[#807568] font-semibold mt-0.5">Entry point</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Top Cities */}
        <div className="col-span-12 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Top Cities Performance</h4>
              <p className="text-[10px] text-[#5f5e5e]">Regional booking distribution and net recorded customer payment</p>
            </div>
            <div />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {cityPerformance.length === 0 ? (
              <p className="col-span-full text-center text-xs text-[#807568] py-6">No city data available yet. City data will appear once users set their location.</p>
            ) : cityPerformance.map((city) => (
              <div key={city.name} className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-[#0b1c30]">{city.name}</span>
                  <span className="text-[#5f5e5e]">{city.formattedRevenue}</span>
                </div>
                <div className="h-1.5 w-full bg-[#e5eeff] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#B28B53] rounded-full"
                    style={{ width: `${city.percentage}%`, opacity: city.percentage > 50 ? 1 : city.percentage > 30 ? 0.7 : city.percentage > 20 ? 0.5 : 0.3 }}
                  />
                </div>
                <div className="flex justify-between text-[9px] text-[#807568]">
                  <span>{city.activeUsers.toLocaleString()} Active Users</span>
                  <span>{city.registeredUsers.toLocaleString()} Registered</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 5: Dispute Center + Active Booking */}
      <div className="grid grid-cols-12 gap-6">
        {/* Dispute & Resolution Center */}
        <div className="col-span-12 xl:col-span-5 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Dispute & Resolution Center</h3>
            <span className="bg-[#ba1a1a]/10 text-[#ba1a1a] px-2 py-1 rounded text-[10px] font-bold uppercase">{disputeMetrics.pending} High Priority</span>
          </div>
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="border border-[#d2c4b5]/20 p-3 rounded-lg bg-[#eff4ff] text-center">
              <p className="text-[10px] text-[#5f5e5e] uppercase font-bold">Resolution Rate</p>
              <p className="text-xl font-bold text-[#0b1c30]">{disputeMetrics.resolutionRate}%</p>
            </div>
            <div className="border border-[#d2c4b5]/20 p-3 rounded-lg bg-[#eff4ff] text-center">
              <p className="text-[10px] text-[#5f5e5e] uppercase font-bold">Resolved</p>
              <p className="text-xl font-bold text-[#0b1c30]">{disputeMetrics.resolved}</p>
            </div>
            <div className="border border-[#d2c4b5]/20 p-3 rounded-lg bg-[#eff4ff] text-center">
              <p className="text-[10px] text-[#5f5e5e] uppercase font-bold">Pending</p>
              <p className="text-xl font-bold text-[#ba1a1a]">{disputeMetrics.pending}</p>
            </div>
          </div>
          <div className="space-y-3 flex-1">
            {disputeItems.map((dispute) => (
              <div key={dispute.id} className="group p-4 border border-[#d2c4b5]/10 rounded-xl hover:border-[#B28B53]/40 hover:bg-[#B28B53]/5 transition-all cursor-pointer">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${dispute.priority === 'high' ? 'bg-[#ba1a1a]' : 'bg-[#f59e0b]'}`} />
                    <span className="font-bold text-sm text-[#0b1c30]">{dispute.id}</span>
                  </div>
                  <span className="text-[10px] text-[#807568]">{dispute.time}</span>
                </div>
                <p className="text-xs text-[#0b1c30] mb-3">{dispute.title}</p>
                <div className="flex items-center justify-between">
                  <div className="flex -space-x-2">
                    <div className="w-6 h-6 rounded-full border-2 border-white bg-slate-200" />
                    <div className="w-6 h-6 rounded-full border-2 border-white bg-slate-300" />
                  </div>
                  <button className="text-xs font-bold text-[#795825] group-hover:underline">Resolve →</button>
                </div>
              </div>
            ))}
          </div>
          {/* Timeline Mini */}
          <div className="p-4 bg-[#eff4ff]/50 rounded-xl mt-4">
            <h5 className="text-[10px] font-bold uppercase mb-3 text-[#0b1c30]">Recent Status Activity</h5>
            <div className="space-y-3 relative before:absolute before:left-1 before:top-2 before:bottom-2 before:w-[1px] before:bg-[#d2c4b5]/20">
              <div className="flex items-center gap-3 relative pl-4">
                <div className="absolute left-0 w-2 h-2 rounded-full bg-[#10b981]" />
                <p className="text-[10px] text-[#0b1c30]"><span className="font-bold">#DSP-4882</span> marked as Resolved by <span className="text-[#795825]">Admin Kachi</span></p>
              </div>
              <div className="flex items-center gap-3 relative pl-4">
                <div className="absolute left-0 w-2 h-2 rounded-full bg-[#f59e0b]" />
                <p className="text-[10px] text-[#0b1c30]"><span className="font-bold">#DSP-4910</span> escalated to <span className="text-[#ba1a1a]">High Priority</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* Active Booking Details */}
        <div className="col-span-12 xl:col-span-7 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Active Booking Details</h3>
              {activeBookings.length > 0 && (
                <span className="bg-[#d1fae5] text-[#047857] px-2 py-0.5 rounded-full text-[10px] font-bold uppercase">{activeBookings.length} Active</span>
              )}
            </div>
          </div>
          {activeBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Calendar className="w-12 h-12 text-[#d2c4b5] mb-3" />
              <p className="text-sm font-bold text-[#0b1c30]">No Active Bookings</p>
              <p className="text-xs text-[#5f5e5e] mt-1">There are no active bookings or outstanding installment balances at the moment.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeBookings.slice(0, 3).map((booking) => {
                const payment = getBookingPaymentView(booking);
                return (
                  <div key={booking.id} className="border border-[#d2c4b5]/10 rounded-xl p-4 hover:border-[#B28B53]/30 transition-all">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: Booking Info */}
                      <div className="space-y-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-sm font-bold text-[#0b1c30]">{booking.serviceName || 'Service'}</p>
                            <p className="text-[10px] text-[#5f5e5e]">{booking.date ? new Date(booking.date).toLocaleDateString() : 'No date'}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            booking.status === 'confirmed' ? 'bg-[#dbeafe] text-[#1d4ed8]' :
                            booking.status === 'in-progress' ? 'bg-[#d1fae5] text-[#047857]' :
                            'bg-[#f5f5f5] text-[#5f5e5e]'
                          }`}>
                            {booking.status}
                          </span>
                        </div>
                        <div className="bg-[#eff4ff] p-3 rounded-lg space-y-2">
                          <div className="flex justify-between items-center">
                            <p className="text-xs text-[#5f5e5e]">Booking Value</p>
                            <p className="text-sm font-bold text-[#0b1c30]">{formatCurrency(payment.bookingValue)}</p>
                          </div>
                          <div className="flex justify-between items-center pt-1 border-t border-[#d2c4b5]/10">
                            <p className="text-xs text-[#795825] font-medium">
                              Full Platform Fee ({payment.platformFeeRate}%){!payment.hasRecordedFee && ' · Estimated'}
                            </p>
                            <p className="text-xs text-[#795825]">{formatCurrency(payment.platformFeeAmount)}</p>
                          </div>
                          <div className="flex justify-between items-center pt-1 border-t border-[#d2c4b5]/20">
                            <p className="text-xs font-bold text-[#0b1c30]">
                              Actual Wallet Credit
                            </p>
                            <p className="text-sm font-bold text-[#0b1c30]">{payment.actualWalletCredit == null ? 'Not credited' : formatCurrency(payment.actualWalletCredit)}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <div className="rounded-lg bg-white p-2"><p className="text-[#807568]">Upfront</p><p className="font-bold text-[#0b1c30]">{formatCurrency(payment.upfrontAmount)}</p></div>
                          <div className="rounded-lg bg-white p-2"><p className="text-[#807568]">Recorded</p><p className="font-bold text-[#0b1c30]">{formatCurrency(payment.totalRecordedPayment)}</p></div>
                          <div className="rounded-lg bg-white p-2"><p className="text-[#807568]">Outstanding</p><p className="font-bold text-[#0b1c30]">{formatCurrency(payment.outstandingAmount)}</p></div>
                          <div className="rounded-lg bg-white p-2"><p className="text-[#807568]">Payment</p><p className="font-bold text-[#0b1c30]">{booking.paymentStatus || 'pending'}</p></div>
                        </div>
                      </div>
                      {/* Right: Client & Vendor */}
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#e5eeff] flex items-center justify-center">
                            <span className="text-xs font-bold text-[#795825]">{(booking.clientName || '?')[0]}</span>
                          </div>
                          <div>
                            <p className="text-[10px] text-[#807568] uppercase font-bold">Client</p>
                            <p className="text-sm font-bold text-[#0b1c30]">{booking.clientName || 'Unknown'}</p>
                          </div>
                        </div>
                        <div className="w-full h-px bg-[#d2c4b5]/10" />
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#e5eeff] flex items-center justify-center">
                            <span className="text-xs font-bold text-[#795825]">{(booking.businessName || '?')[0]}</span>
                          </div>
                          <div>
                            <p className="text-[10px] text-[#807568] uppercase font-bold">Vendor</p>
                            <p className="text-sm font-bold text-[#0b1c30]">{booking.businessName || 'Unknown'}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {activeBookings.length > 3 && (
                <p className="text-xs text-[#807568] text-center">+{activeBookings.length - 3} more active booking{activeBookings.length - 3 > 1 ? 's' : ''}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
