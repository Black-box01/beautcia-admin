'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { downloadMultiSectionCSV } from '@/lib/export-utils';
import { useDashboardStore } from '@/lib/dashboard-store';
import { useRegisterExport } from '@/hooks/use-register-export';
import {
  TrendingUp, Users, Calendar, RefreshCw, Download, X,
  Store, Star, BarChart3,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Legend,
} from 'recharts';

const COLORS = ['#B28B53', '#C9A66B', '#9A7540', '#d2c4b5', '#795825', '#5f410f', '#e5eeff', '#a3c4f3'];
const STATUS_COLORS: Record<string, string> = {
  completed: '#22c55e', cancelled: '#ef4444', pending: '#f59e0b',
  confirmed: '#3b82f6', 'in-progress': '#8b5cf6', 'no-show': '#6b7280', unknown: '#9ca3af',
};
const PAYMENT_COLORS: Record<string, string> = {
  paid: '#22c55e', pending: '#f59e0b', refunded: '#ef4444',
  awaiting_payment: '#9ca3af', held_in_escrow: '#6366f1',
  installment_balance_pending: '#f59e0b', refund_pending: '#f97316',
  paid_to_business: '#3b82f6', failed: '#dc2626', unknown: '#9ca3af',
};

interface MonthlyCashPoint {
  month: string;
  monthKey: string;
  recordedPayments: number;
  refunds: number;
  revenue: number;
}

interface UserAcquisitionPoint {
  month: string;
  clients: number;
  vendors: number;
}

interface CategoryPoint {
  name: string;
  value: number;
}

interface HourlyPoint {
  hour: string | number;
  count: number;
}

interface StatusPoint {
  status: string;
  count: number;
}

interface TopService {
  service: string;
  category: string;
  bookings: number;
  revenue: number;
}

interface TopBusiness {
  business: string;
  city: string;
  bookings: number;
  revenue: number;
  rating: number;
}

interface PaymentStatusPoint {
  status: string;
  count: number;
  amount: number;
}

interface WeeklyPoint {
  week: string;
  weekKey: string;
  bookings: number;
  revenue: number;
}

interface AnalyticsSummary {
  totalRevenue: number;
  grossBookingValue: number;
  totalRecordedPayment: number;
  platformCollectedCash: number;
  directCollectedCash: number;
  outstandingBalance: number;
  platformFees: number;
  feeShortfalls: number;
  businessWalletPayouts: number;
  feeDebtBalance: number;
  pendingGatewayRefunds: number;
  newUsers: number;
  totalBookings: number;
  avgOrderValue: number;
  totalBusinesses: number;
  totalVendors: number;
  totalClients: number;
  completedBookings: number;
  cancelledBookings: number;
  pendingBookings: number;
  totalRefunds: number;
  completionRate: number;
  cancellationRate: number;
  totalReviews: number;
  avgRating: number;
}

interface AnalyticsPageData {
  monthlyRevenue: MonthlyCashPoint[];
  userAcquisition: UserAcquisitionPoint[];
  bookingCategories: CategoryPoint[];
  hourlyBookings: HourlyPoint[];
  bookingStatuses: StatusPoint[];
  topServices: TopService[];
  topBusinesses: TopBusiness[];
  paymentStatuses: PaymentStatusPoint[];
  weeklyBookings: WeeklyPoint[];
  summary: AnalyticsSummary;
}

const defaultSummary: AnalyticsSummary = {
  totalRevenue: 0, grossBookingValue: 0, totalRecordedPayment: 0,
  platformCollectedCash: 0, directCollectedCash: 0, outstandingBalance: 0,
  platformFees: 0, feeShortfalls: 0, businessWalletPayouts: 0,
  feeDebtBalance: 0, pendingGatewayRefunds: 0,
  newUsers: 0, totalBookings: 0, avgOrderValue: 0,
  totalBusinesses: 0, totalVendors: 0, totalClients: 0,
  completedBookings: 0, cancelledBookings: 0, pendingBookings: 0,
  totalRefunds: 0, completionRate: 0, cancellationRate: 0,
  totalReviews: 0, avgRating: 0,
};

function formatCurrency(value: number): string {
  if (value >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₦${(value / 1_000).toFixed(0)}K`;
  return `₦${value.toLocaleString()}`;
}

const statusLabel = (value: string) => value.replace(/-/g, ' ').replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());

export default function AnalyticsPage() {
  const { dateFrom, dateTo } = useDashboardStore();

  const { data, isLoading, refetch } = useQuery<AnalyticsPageData>({
    queryKey: ['analytics-page', dateFrom, dateTo],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const query = params.toString();
      const response = await apiClient.get(`/analytics/page${query ? `?${query}` : ''}`);
      return response.data.data as AnalyticsPageData;
    },
  });

  const [showExport, setShowExport] = useState(false);
  const [selectedSections, setSelectedSections] = useState<Set<string>>(
    new Set(['financial', 'revenue', 'users', 'categories', 'statuses', 'services', 'businesses', 'payments', 'hourly', 'weekly']),
  );
  const [selectedServiceRows, setSelectedServiceRows] = useState<Set<number>>(new Set());
  const [selectedBusinessRows, setSelectedBusinessRows] = useState<Set<number>>(new Set());

  const {
    monthlyRevenue, userAcquisition, rawCategories, hourlyBookings,
    bookingStatuses, topServices, topBusinesses, paymentStatuses, weeklyBookings,
  } = useMemo(() => ({
    monthlyRevenue: data?.monthlyRevenue ?? [],
    userAcquisition: data?.userAcquisition ?? [],
    rawCategories: data?.bookingCategories ?? [],
    hourlyBookings: data?.hourlyBookings ?? [],
    bookingStatuses: data?.bookingStatuses ?? [],
    topServices: data?.topServices ?? [],
    topBusinesses: data?.topBusinesses ?? [],
    paymentStatuses: data?.paymentStatuses ?? [],
    weeklyBookings: data?.weeklyBookings ?? [],
  }), [data]);
  const summary = useMemo(() => ({ ...defaultSummary, ...(data?.summary || {}) }), [data]);

  const totalCategoryValue = rawCategories.reduce((total, category) => total + category.value, 0);
  const bookingCategories = rawCategories.map((category, index) => ({
    ...category,
    percentage: totalCategoryValue > 0 ? Math.round((category.value / totalCategoryValue) * 100) : 0,
    color: COLORS[index % COLORS.length],
  }));
  const totalStatusCount = bookingStatuses.reduce((total, booking) => total + booking.count, 0);

  const kpiCards = [
    { title: 'Gross Booking Value', value: formatCurrency(summary.grossBookingValue), icon: TrendingUp },
    { title: 'Recorded Customer Payment', value: formatCurrency(summary.totalRecordedPayment), icon: Calendar },
    { title: 'Net Customer Cash', value: formatCurrency(summary.totalRevenue), icon: TrendingUp },
    { title: 'Outstanding Balance', value: formatCurrency(summary.outstandingBalance), icon: Calendar },
    { title: 'Settled Platform Fees', value: formatCurrency(summary.platformFees), icon: BarChart3 },
    { title: 'Current Business Fee Debt', value: formatCurrency(summary.feeDebtBalance), icon: Store },
    { title: 'New Users (This Month)', value: summary.newUsers.toLocaleString(), icon: Users },
    { title: 'Total Bookings', value: summary.totalBookings.toLocaleString(), icon: Calendar },
  ];

  const financialSummaryRows = useMemo<[string, number][]>(() => [
    ['Gross Booking Value', summary.grossBookingValue],
    ['Recorded Customer Payment', summary.totalRecordedPayment],
    ['Net Gateway Cash', summary.platformCollectedCash],
    ['Net Direct Cash', summary.directCollectedCash],
    ['Net Customer Cash', summary.totalRevenue],
    ['Total Refunds', summary.totalRefunds],
    ['Outstanding Customer Balance', summary.outstandingBalance],
    ['Settled Platform Fees', summary.platformFees],
    ['Settled Fee Shortfalls', summary.feeShortfalls],
    ['Current Business Fee Debt', summary.feeDebtBalance],
    ['Net Business Wallet Credits', summary.businessWalletPayouts],
    ['Pending Gateway Refunds', summary.pendingGatewayRefunds],
  ], [summary]);

  const exportSections = useMemo(() => [
    {
      key: 'financial', label: 'Financial Summary',
      headers: ['Metric', 'Amount'], rows: financialSummaryRows,
    },
    {
      key: 'revenue', label: 'Monthly Customer Cash Flow',
      headers: ['Month', 'Recorded Customer Payment', 'Refunds', 'Net Customer Cash'],
      rows: monthlyRevenue.map((point) => [point.month, point.recordedPayments, point.refunds, point.revenue]),
    },
    {
      key: 'users', label: 'User Acquisition',
      headers: ['Month', 'Clients', 'Vendors'], rows: userAcquisition.map((point) => [point.month, point.clients, point.vendors]),
    },
    {
      key: 'categories', label: 'Booking Categories',
      headers: ['Category', 'Bookings', 'Percentage'],
      rows: bookingCategories.map((category) => [category.name, category.value, `${category.percentage}%`]),
    },
    {
      key: 'statuses', label: 'Booking Status Breakdown',
      headers: ['Status', 'Count', 'Percentage'],
      rows: bookingStatuses.map((booking) => [statusLabel(booking.status), booking.count, totalStatusCount > 0 ? `${Math.round((booking.count / totalStatusCount) * 100)}%` : '0%']),
    },
    {
      key: 'services', label: 'Top Services by Net Recorded Booking Value',
      headers: ['Service', 'Category', 'Bookings', 'Net Recorded Booking Value'],
      rows: topServices.filter((_, index) => selectedServiceRows.size === 0 || selectedServiceRows.has(index)).map((service) => [service.service, service.category, service.bookings, service.revenue]),
    },
    {
      key: 'businesses', label: 'Top Businesses by Net Recorded Booking Value',
      headers: ['Business', 'City', 'Bookings', 'Net Recorded Booking Value', 'Rating'],
      rows: topBusinesses.filter((_, index) => selectedBusinessRows.size === 0 || selectedBusinessRows.has(index)).map((business) => [business.business, business.city, business.bookings, business.revenue, business.rating]),
    },
    {
      key: 'payments', label: 'Payment Status — Gross Recorded Payment',
      headers: ['Status', 'Count', 'Gross Recorded Payment'],
      rows: paymentStatuses.map((payment) => [statusLabel(payment.status), payment.count, payment.amount]),
    },
    {
      key: 'hourly', label: 'Peak Booking Hours',
      headers: ['Hour', 'Bookings'], rows: hourlyBookings.map((point) => [point.hour, point.count]),
    },
    {
      key: 'weekly', label: 'Weekly Bookings & Net Recorded Booking Value',
      headers: ['Week', 'Bookings', 'Net Recorded Booking Value'],
      rows: weeklyBookings.map((point) => [point.week, point.bookings, point.revenue]),
    },
  ], [financialSummaryRows, monthlyRevenue, userAcquisition, bookingCategories, bookingStatuses, topServices, topBusinesses, paymentStatuses, hourlyBookings, weeklyBookings, selectedServiceRows, selectedBusinessRows, totalStatusCount]);

  const handleExport = () => {
    const sections = exportSections.filter((section) => selectedSections.has(section.key) && section.rows.length > 0);
    if (sections.length === 0) return;
    downloadMultiSectionCSV('analytics-report', sections.map((section) => ({ title: section.label, headers: section.headers, rows: section.rows })));
    setShowExport(false);
  };

  const handleNavbarExport = () => {
    const sections = exportSections.filter((section) => section.rows.length > 0);
    if (sections.length === 0) return;
    downloadMultiSectionCSV('analytics-report', sections.map((section) => ({ title: section.label, headers: section.headers, rows: section.rows })));
  };

  useRegisterExport('/dashboard/analytics', handleNavbarExport);

  const toggleSection = (key: string) => {
    const next = new Set(selectedSections);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelectedSections(next);
  };

  const toggleRow = (selected: Set<number>, setter: (rows: Set<number>) => void, index: number) => {
    const next = new Set(selected);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setter(next);
  };

  const chartEmpty = (message: string) => (
    <div className="h-64 flex items-center justify-center"><p className="text-sm text-[#807568]">{message}</p></div>
  );

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Analytics Dashboard</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">Booking value, customer cash, refunds, and business wallet accounting</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => refetch()} className="flex items-center gap-2 px-4 py-2 border border-[#d2c4b5]/30 rounded-lg text-xs font-semibold text-[#5f5e5e] hover:border-[#795825] hover:text-[#795825] transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setShowExport(true)} className="flex items-center gap-2 bg-[#795825] text-white px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wide hover:bg-[#5f410f] transition-colors">
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="bg-white p-5 rounded-xl border border-[#d2c4b5]/30 card-shadow">
              <div className="flex items-center justify-between mb-3"><div className="bg-[#795825]/10 p-2 rounded-lg"><Icon className="w-5 h-5 text-[#795825]" /></div></div>
              <p className="text-[11px] text-[#5f5e5e] uppercase font-semibold">{card.title}</p>
              <p className="text-2xl font-bold text-[#0b1c30] mt-1">{card.value}</p>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-[#807568] -mt-2">
        Cash metrics use payment timestamps. Gross booking value, outstanding balances, and booking breakdowns use booking dates. Fee debt and pending gateway refunds are current platform totals.
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { title: 'Net Gateway Cash', value: formatCurrency(summary.platformCollectedCash) },
          { title: 'Net Direct Cash', value: formatCurrency(summary.directCollectedCash) },
          { title: 'Total Refunds', value: formatCurrency(summary.totalRefunds) },
          { title: 'Pending Gateway Refunds', value: formatCurrency(summary.pendingGatewayRefunds) },
          { title: 'Net Wallet Credits', value: formatCurrency(summary.businessWalletPayouts) },
          { title: 'Total Clients', value: summary.totalClients.toLocaleString() },
          { title: 'Completed Bookings', value: summary.completedBookings.toLocaleString() },
          { title: 'Cancelled Bookings', value: summary.cancelledBookings.toLocaleString() },
        ].map((item) => (
          <div key={item.title} className="bg-white p-4 rounded-xl border border-[#d2c4b5]/30 card-shadow">
            <p className="text-[11px] text-[#5f5e5e] uppercase font-semibold">{item.title}</p>
            <p className="text-xl font-bold text-[#0b1c30] mt-1">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-8 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Customer Cash Flow (Last 6 Months)</h4>
          {monthlyRevenue.length === 0 ? chartEmpty('No customer cash data available yet.') : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRevenue}>
                  <defs>
                    <linearGradient id="recordedGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#B28B53" stopOpacity={0.3} /><stop offset="95%" stopColor="#B28B53" stopOpacity={0} /></linearGradient>
                    <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.25} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} tickFormatter={(value) => formatCurrency(value)} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} formatter={(value, name) => [formatCurrency(Number(value)), name]} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" dataKey="recordedPayments" name="Recorded customer payment" stroke="#B28B53" strokeWidth={2} fill="url(#recordedGrad)" />
                  <Area type="monotone" dataKey="revenue" name="Net customer cash" stroke="#10b981" strokeWidth={2} fill="url(#netGrad)" />
                  <Area type="monotone" dataKey="refunds" name="Refunds" stroke="#ef4444" strokeWidth={2} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="col-span-12 xl:col-span-4 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Booking Status</h4>
          {bookingStatuses.length === 0 ? chartEmpty('No booking status data yet.') : (
            <>
              <div className="flex items-center justify-center py-4">
                <div className="relative w-40 h-40">
                  <PieChart width={160} height={160}>
                    <Pie data={bookingStatuses} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="count" startAngle={90} endAngle={-270}>
                      {bookingStatuses.map((entry, index) => <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || COLORS[index % COLORS.length]} />)}
                    </Pie>
                  </PieChart>
                  <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-lg font-bold text-[#0b1c30]">{summary.totalBookings.toLocaleString()}</span><span className="text-[8px] text-[#807568] uppercase">Total</span></div>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {bookingStatuses.map((booking, index) => (
                  <div key={booking.status} className="flex items-center justify-between">
                    <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[booking.status] || COLORS[index % COLORS.length] }} /><span className="text-xs font-medium text-[#0b1c30]">{statusLabel(booking.status)}</span></div>
                    <div className="flex items-center gap-2"><span className="text-xs text-[#807568]">{booking.count.toLocaleString()}</span><span className="text-xs font-bold text-[#0b1c30] w-10 text-right">{totalStatusCount > 0 ? Math.round((booking.count / totalStatusCount) * 100) : 0}%</span></div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-7 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-1">Weekly Booking Trend (Last 8 Weeks)</h4>
          <p className="text-[10px] text-[#807568] mb-4">Net recorded booking value uses booking dates and is not a cash-flow measure.</p>
          {weeklyBookings.length === 0 ? chartEmpty('No weekly data available yet.') : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyBookings}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                  <XAxis dataKey="week" tick={{ fontSize: 9, fill: '#807568' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} tickFormatter={(value) => formatCurrency(value)} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} formatter={(value, name) => name === 'Net Recorded Booking Value' ? formatCurrency(Number(value)) : Number(value).toLocaleString()} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar yAxisId="left" dataKey="bookings" fill="#B28B53" radius={[4, 4, 0, 0]} name="Bookings" />
                  <Bar yAxisId="right" dataKey="revenue" fill="#d2c4b5" radius={[4, 4, 0, 0]} name="Net Recorded Booking Value" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="col-span-12 xl:col-span-5 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Booking Categories</h4>
          {bookingCategories.length === 0 ? chartEmpty('No booking data available yet.') : (
            <>
              <div className="flex items-center justify-center py-4">
                <div className="relative w-40 h-40">
                  <PieChart width={160} height={160}><Pie data={bookingCategories} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" startAngle={90} endAngle={-270}>{bookingCategories.map((category) => <Cell key={category.name} fill={category.color} />)}</Pie></PieChart>
                  <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-lg font-bold text-[#0b1c30]">{totalCategoryValue.toLocaleString()}</span><span className="text-[8px] text-[#807568] uppercase">Total</span></div>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">{bookingCategories.map((category) => <div key={category.name} className="flex items-center justify-between"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: category.color }} /><span className="text-xs font-medium text-[#0b1c30]">{category.name}</span></div><span className="text-xs font-bold text-[#0b1c30]">{category.percentage}%</span></div>)}</div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-7 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">User Acquisition (Clients vs Vendors)</h4>
          {userAcquisition.length === 0 ? chartEmpty('No user acquisition data available yet.') : (
            <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={userAcquisition}><CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" /><XAxis dataKey="month" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} /><Legend wrapperStyle={{ fontSize: '11px' }} /><Bar dataKey="clients" fill="#B28B53" radius={[4, 4, 0, 0]} name="Clients" /><Bar dataKey="vendors" fill="#d2c4b5" radius={[4, 4, 0, 0]} name="Vendors" /></BarChart></ResponsiveContainer></div>
          )}
        </div>
        <div className="col-span-12 xl:col-span-5 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Peak Booking Hours</h4>
          {hourlyBookings.length === 0 ? chartEmpty('No booking hour data available yet.') : (
            <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={hourlyBookings}><CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" /><XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} /><Bar dataKey="count" fill="#B28B53" radius={[4, 4, 0, 0]} name="Bookings" /></BarChart></ResponsiveContainer></div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
        <div className="p-5 border-b border-[#d2c4b5]/20 flex items-center justify-between"><div className="flex items-center gap-2"><BarChart3 className="w-4 h-4 text-[#795825]" /><h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Top 10 Services by Net Recorded Booking Value</h4></div>{topServices.length > 0 && <p className="text-[10px] text-[#807568]">{selectedServiceRows.size > 0 ? `${selectedServiceRows.size} selected` : 'All selected for export'}</p>}</div>
        {topServices.length === 0 ? <div className="py-12 text-center"><p className="text-sm text-[#807568]">No service data available yet.</p></div> : (
          <div className="overflow-x-auto"><table className="w-full text-left"><thead className="bg-[#f8f9ff] border-b border-[#d2c4b5]/20"><tr><th className="px-4 py-3 w-8"><input type="checkbox" aria-label="Toggle all services" className="accent-[#795825] rounded" checked={selectedServiceRows.size === 0} onChange={() => setSelectedServiceRows(selectedServiceRows.size === 0 ? new Set(topServices.map((_, index) => index)) : new Set())} /></th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">#</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Service</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Category</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Bookings</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Net Recorded Booking Value</th></tr></thead><tbody className="divide-y divide-[#d2c4b5]/10">{topServices.map((service, index) => { const selected = selectedServiceRows.size === 0 || selectedServiceRows.has(index); return <tr key={`${service.service}-${index}`} className={`hover:bg-[#f8f9ff]/50 transition-colors ${!selected ? 'opacity-40' : ''}`}><td className="px-4 py-3"><input type="checkbox" aria-label={`Select ${service.service}`} className="accent-[#795825] rounded" checked={selected} onChange={() => toggleRow(selectedServiceRows, setSelectedServiceRows, index)} /></td><td className="px-4 py-3 text-xs text-[#807568]">{index + 1}</td><td className="px-4 py-3 text-sm font-medium text-[#0b1c30]">{service.service}</td><td className="px-4 py-3"><span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#B28B53]/10 text-[#795825]">{service.category}</span></td><td className="px-4 py-3 text-sm text-[#0b1c30] text-right">{service.bookings.toLocaleString()}</td><td className="px-4 py-3 text-sm font-semibold text-[#0b1c30] text-right">{formatCurrency(service.revenue)}</td></tr>; })}</tbody></table></div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
        <div className="p-5 border-b border-[#d2c4b5]/20 flex items-center justify-between"><div className="flex items-center gap-2"><Store className="w-4 h-4 text-[#795825]" /><h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Top 10 Businesses by Net Recorded Booking Value</h4></div>{topBusinesses.length > 0 && <p className="text-[10px] text-[#807568]">{selectedBusinessRows.size > 0 ? `${selectedBusinessRows.size} selected` : 'All selected for export'}</p>}</div>
        {topBusinesses.length === 0 ? <div className="py-12 text-center"><p className="text-sm text-[#807568]">No business data available yet.</p></div> : (
          <div className="overflow-x-auto"><table className="w-full text-left"><thead className="bg-[#f8f9ff] border-b border-[#d2c4b5]/20"><tr><th className="px-4 py-3 w-8"><input type="checkbox" aria-label="Toggle all businesses" className="accent-[#795825] rounded" checked={selectedBusinessRows.size === 0} onChange={() => setSelectedBusinessRows(selectedBusinessRows.size === 0 ? new Set(topBusinesses.map((_, index) => index)) : new Set())} /></th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">#</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Business</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">City</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Bookings</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Net Recorded Booking Value</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Rating</th></tr></thead><tbody className="divide-y divide-[#d2c4b5]/10">{topBusinesses.map((business, index) => { const selected = selectedBusinessRows.size === 0 || selectedBusinessRows.has(index); return <tr key={`${business.business}-${index}`} className={`hover:bg-[#f8f9ff]/50 transition-colors ${!selected ? 'opacity-40' : ''}`}><td className="px-4 py-3"><input type="checkbox" aria-label={`Select ${business.business}`} className="accent-[#795825] rounded" checked={selected} onChange={() => toggleRow(selectedBusinessRows, setSelectedBusinessRows, index)} /></td><td className="px-4 py-3 text-xs text-[#807568]">{index + 1}</td><td className="px-4 py-3 text-sm font-medium text-[#0b1c30]">{business.business}</td><td className="px-4 py-3 text-sm text-[#807568]">{business.city}</td><td className="px-4 py-3 text-sm text-[#0b1c30] text-right">{business.bookings.toLocaleString()}</td><td className="px-4 py-3 text-sm font-semibold text-[#0b1c30] text-right">{formatCurrency(business.revenue)}</td><td className="px-4 py-3 text-right"><span className="inline-flex items-center gap-1 text-xs font-semibold text-[#795825]"><Star className="w-3 h-3 fill-[#795825]" /> {business.rating > 0 ? business.rating.toFixed(1) : '—'}</span></td></tr>; })}</tbody></table></div>
        )}
      </div>

      <div className="bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
        <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-1">Payment Status Breakdown</h4>
        <p className="text-[10px] text-[#807568] mb-4">Amounts are gross recorded customer payments. Refunds are reported separately in cash-flow metrics.</p>
        {paymentStatuses.length === 0 ? chartEmpty('No payment data available yet.') : (
          <div className="overflow-x-auto"><table className="w-full text-left"><thead className="bg-[#f8f9ff] border-b border-[#d2c4b5]/20"><tr><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Status</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Count</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Gross Recorded Payment</th><th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Distribution</th></tr></thead><tbody className="divide-y divide-[#d2c4b5]/10">{paymentStatuses.map((payment) => { const totalAmount = paymentStatuses.reduce((total, item) => total + item.amount, 0); const percentage = totalAmount > 0 ? Math.round((payment.amount / totalAmount) * 100) : 0; return <tr key={payment.status} className="hover:bg-[#f8f9ff]/50"><td className="px-4 py-3"><span className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PAYMENT_COLORS[payment.status] || '#9ca3af' }} /><span className="text-sm font-medium text-[#0b1c30]">{statusLabel(payment.status)}</span></span></td><td className="px-4 py-3 text-sm text-[#0b1c30] text-right">{payment.count.toLocaleString()}</td><td className="px-4 py-3 text-sm font-semibold text-[#0b1c30] text-right">{formatCurrency(payment.amount)}</td><td className="px-4 py-3"><div className="flex items-center gap-2"><div className="flex-1 h-2 bg-[#f1f1f1] rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${percentage}%`, backgroundColor: PAYMENT_COLORS[payment.status] || '#9ca3af' }} /></div><span className="text-[10px] font-semibold text-[#807568] w-8 text-right">{percentage}%</span></div></td></tr>; })}</tbody></table></div>
        )}
      </div>

      {showExport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowExport(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-[#d2c4b5]/20"><div><h3 className="text-sm font-bold text-[#0b1c30]">Export Analytics Data</h3><p className="text-[11px] text-[#807568] mt-0.5">Select sections and items to include in the CSV export.</p></div><button aria-label="Close export" onClick={() => setShowExport(false)} className="p-1.5 hover:bg-[#f1f1f1] rounded-lg transition-colors"><X className="w-4 h-4 text-[#5f5e5e]" /></button></div>
            <div className="p-5 max-h-[60vh] overflow-y-auto space-y-4">
              {exportSections.map((section) => {
                const hasData = section.rows.length > 0;
                return (
                  <div key={section.key} className={!hasData ? 'opacity-40' : ''}>
                    <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={selectedSections.has(section.key)} onChange={() => toggleSection(section.key)} disabled={!hasData} className="accent-[#795825] w-4 h-4 rounded" /><div className="flex-1"><span className="text-sm font-medium text-[#0b1c30]">{section.label}</span><span className="text-[10px] text-[#807568] ml-2">{hasData ? `${section.rows.length} items` : 'No data'}</span></div></label>
                    {(section.key === 'services' || section.key === 'businesses') && hasData && selectedSections.has(section.key) && (
                      <div className="mt-2 ml-7 space-y-1 max-h-28 overflow-y-auto">
                        {section.key === 'services'
                          ? topServices.map((item, index) => (
                            <label key={index} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={selectedServiceRows.size === 0 || selectedServiceRows.has(index)} onChange={() => toggleRow(selectedServiceRows, setSelectedServiceRows, index)} className="accent-[#795825] w-3 h-3 rounded" /><span className="text-xs text-[#0b1c30]">{item.service}</span><span className="text-[10px] text-[#807568]">{formatCurrency(item.revenue)}</span></label>
                          ))
                          : topBusinesses.map((item, index) => (
                            <label key={index} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={selectedBusinessRows.size === 0 || selectedBusinessRows.has(index)} onChange={() => toggleRow(selectedBusinessRows, setSelectedBusinessRows, index)} className="accent-[#795825] w-3 h-3 rounded" /><span className="text-xs text-[#0b1c30]">{item.business}</span><span className="text-[10px] text-[#807568]">{formatCurrency(item.revenue)}</span></label>
                          ))}
                        <button onClick={() => { const setter = section.key === 'services' ? setSelectedServiceRows : setSelectedBusinessRows; const current = section.key === 'services' ? selectedServiceRows : selectedBusinessRows; const allItems = section.key === 'services' ? topServices : topBusinesses; setter(current.size === allItems.length ? new Set() : new Set(allItems.map((_, index) => index))); }} className="text-[10px] text-[#795825] font-semibold hover:underline ml-5">Toggle all</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between p-5 border-t border-[#d2c4b5]/20 bg-[#f8f9ff]/30">
              <button onClick={() => { const keys = new Set(exportSections.filter((section) => section.rows.length > 0).map((section) => section.key)); setSelectedSections(selectedSections.size === keys.size ? new Set() : keys); }} className="text-xs font-semibold text-[#795825] hover:underline">{selectedSections.size === exportSections.filter((section) => section.rows.length > 0).length ? 'Deselect all' : 'Select all'}</button>
              <div className="flex items-center gap-3"><button onClick={() => setShowExport(false)} className="px-4 py-2 text-xs font-semibold text-[#5f5e5e] hover:text-[#0b1c30] transition-colors">Cancel</button><button onClick={handleExport} className="flex items-center gap-2 bg-[#795825] text-white px-5 py-2 rounded-lg text-xs font-semibold uppercase tracking-wide hover:bg-[#5f410f] transition-colors"><Download className="w-3.5 h-3.5" /> Export Selected</button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
