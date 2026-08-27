'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { downloadMultiSectionCSV } from '@/lib/export-utils';
import { useDashboardStore } from '@/lib/dashboard-store';
import { useRegisterExport } from '@/hooks/use-register-export';
import {
  TrendingUp, Users, Calendar, CreditCard, RefreshCw, Download, X,
  Store, Star, CheckCircle, XCircle, Clock, BarChart3, PieChart as PieIcon,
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
  'paid_to_business': '#3b82f6', failed: '#dc2626', unknown: '#9ca3af',
};

function formatCurrency(v: number): string {
  if (v >= 1_000_000) return `₦${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `₦${(v / 1_000).toFixed(0)}K`;
  return `₦${v.toLocaleString()}`;
}

const statusLabel = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export default function AnalyticsPage() {
  const { dateFrom, dateTo } = useDashboardStore();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['analytics-page', dateFrom, dateTo],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const qs = params.toString();
      const res = await apiClient.get(`/analytics/page${qs ? '?' + qs : ''}`);
      return res.data.data;
    },
  });

  const [showExport, setShowExport] = useState(false);
  const [selectedSections, setSelectedSections] = useState<Set<string>>(
    new Set(['revenue', 'users', 'categories', 'statuses', 'services', 'businesses', 'payments', 'hourly', 'weekly'])
  );
  const [selectedServiceRows, setSelectedServiceRows] = useState<Set<number>>(new Set());
  const [selectedBusinessRows, setSelectedBusinessRows] = useState<Set<number>>(new Set());

  const monthlyRevenue: any[] = data?.monthlyRevenue || [];
  const userAcquisition: any[] = data?.userAcquisition || [];
  const rawCategories: any[] = data?.bookingCategories || [];
  const hourlyBookings: any[] = data?.hourlyBookings || [];
  const bookingStatuses: any[] = data?.bookingStatuses || [];
  const topServices: any[] = data?.topServices || [];
  const topBusinesses: any[] = data?.topBusinesses || [];
  const paymentStatuses: any[] = data?.paymentStatuses || [];
  const weeklyBookings: any[] = data?.weeklyBookings || [];
  const defaultSummary = {
    totalRevenue: 0, newUsers: 0, totalBookings: 0, avgOrderValue: 0,
    totalBusinesses: 0, totalVendors: 0, totalClients: 0,
    completedBookings: 0, cancelledBookings: 0, pendingBookings: 0,
    totalRefunds: 0, completionRate: 0, cancellationRate: 0, totalReviews: 0, avgRating: 0,
  };
  const summary = { ...defaultSummary, ...(data?.summary || {}) };

  const totalCatValue = rawCategories.reduce((s: number, c: any) => s + c.value, 0);
  const bookingCategories = rawCategories.map((c: any, i: number) => ({
    ...c, percentage: totalCatValue > 0 ? Math.round((c.value / totalCatValue) * 100) : 0, color: COLORS[i % COLORS.length],
  }));

  const totalStatusCount = bookingStatuses.reduce((s: number, b: any) => s + b.count, 0);

  const kpiCards = [
    { title: 'Total Revenue', value: formatCurrency(summary.totalRevenue), icon: TrendingUp },
    { title: 'New Users (This Month)', value: summary.newUsers.toLocaleString(), icon: Users },
    { title: 'Total Bookings', value: summary.totalBookings.toLocaleString(), icon: Calendar },
    { title: 'Avg. Order Value', value: formatCurrency(summary.avgOrderValue), icon: CreditCard },
    { title: 'Total Businesses', value: summary.totalBusinesses.toLocaleString(), icon: Store },
    { title: 'Total Vendors', value: summary.totalVendors.toLocaleString(), icon: Users },
    { title: 'Completion Rate', value: `${summary.completionRate}%`, icon: CheckCircle },
    { title: 'Avg. Rating', value: summary.avgRating > 0 ? `${summary.avgRating} / 5` : '—', icon: Star },
  ];

  // ─── Export sections config ────────────────────────────────────────────────
  const exportSections = useMemo(() => [
    { key: 'revenue', label: 'Monthly Revenue Trend', headers: ['Month', 'Revenue'], rows: monthlyRevenue.map((r: any) => [r.month, r.revenue]) },
    { key: 'users', label: 'User Acquisition', headers: ['Month', 'Clients', 'Vendors'], rows: userAcquisition.map((r: any) => [r.month, r.clients, r.vendors]) },
    { key: 'categories', label: 'Booking Categories', headers: ['Category', 'Bookings', 'Percentage'], rows: bookingCategories.map((c: any) => [c.name, c.value, `${c.percentage}%`]) },
    { key: 'statuses', label: 'Booking Status Breakdown', headers: ['Status', 'Count', 'Percentage'], rows: bookingStatuses.map((b: any) => [statusLabel(b.status), b.count, totalStatusCount > 0 ? `${Math.round((b.count / totalStatusCount) * 100)}%` : '0%']) },
    { key: 'services', label: 'Top Services', headers: ['Service', 'Category', 'Bookings', 'Revenue'], rows: topServices.filter((_: any, i: number) => selectedServiceRows.size === 0 || selectedServiceRows.has(i)).map((s: any) => [s.service, s.category, s.bookings, s.revenue]) },
    { key: 'businesses', label: 'Top Businesses', headers: ['Business', 'City', 'Bookings', 'Revenue', 'Rating'], rows: topBusinesses.filter((_: any, i: number) => selectedBusinessRows.size === 0 || selectedBusinessRows.has(i)).map((b: any) => [b.business, b.city, b.bookings, b.revenue, b.rating]) },
    { key: 'payments', label: 'Payment Status', headers: ['Status', 'Count', 'Amount'], rows: paymentStatuses.map((p: any) => [statusLabel(p.status), p.count, p.amount]) },
    { key: 'hourly', label: 'Peak Booking Hours', headers: ['Hour', 'Bookings'], rows: hourlyBookings.map((h: any) => [h.hour, h.count]) },
    { key: 'weekly', label: 'Weekly Booking Trend', headers: ['Week', 'Bookings', 'Revenue'], rows: weeklyBookings.map((w: any) => [w.week, w.bookings, w.revenue]) },
  ], [monthlyRevenue, userAcquisition, bookingCategories, bookingStatuses, topServices, topBusinesses, paymentStatuses, hourlyBookings, weeklyBookings, selectedServiceRows, selectedBusinessRows, totalStatusCount]);

  const handleExport = () => {
    const sections = exportSections.filter(s => selectedSections.has(s.key) && s.rows.length > 0);
    if (sections.length === 0) return;
    downloadMultiSectionCSV('analytics-report', sections.map(s => ({ title: s.label, headers: s.headers, rows: s.rows })));
    setShowExport(false);
  };

  // Navbar export — exports ALL sections at once
  const handleNavbarExport = () => {
    const allSections = exportSections.filter(s => s.rows.length > 0);
    if (allSections.length === 0) return;
    downloadMultiSectionCSV('analytics-report', allSections.map(s => ({ title: s.label, headers: s.headers, rows: s.rows })));
  };

  useRegisterExport('/dashboard/analytics', handleNavbarExport);

  const toggleSection = (key: string) => {
    const next = new Set(selectedSections);
    next.has(key) ? next.delete(key) : next.add(key);
    setSelectedSections(next);
  };

  const toggleRow = (set: Set<number>, setFn: (s: Set<number>) => void, idx: number) => {
    const next = new Set(set);
    next.has(idx) ? next.delete(idx) : next.add(idx);
    setFn(next);
  };

  const chartEmpty = (msg: string) => (
    <div className="h-64 flex items-center justify-center"><p className="text-sm text-[#807568]">{msg}</p></div>
  );

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>Analytics Dashboard</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">Comprehensive platform performance metrics and insights</p>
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="bg-white p-5 rounded-xl border border-[#d2c4b5]/30 card-shadow">
              <div className="flex items-center justify-between mb-3">
                <div className="bg-[#795825]/10 p-2 rounded-lg"><Icon className="w-5 h-5 text-[#795825]" /></div>
              </div>
              <p className="text-[11px] text-[#5f5e5e] uppercase font-semibold">{card.title}</p>
              <p className="text-2xl font-bold text-[#0b1c30] mt-1">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { title: 'Total Clients', value: summary.totalClients.toLocaleString() },
          { title: 'Completed Bookings', value: summary.completedBookings.toLocaleString() },
          { title: 'Cancelled Bookings', value: summary.cancelledBookings.toLocaleString() },
          { title: 'Total Refunds', value: formatCurrency(summary.totalRefunds) },
        ].map((item) => (
          <div key={item.title} className="bg-white p-4 rounded-xl border border-[#d2c4b5]/30 card-shadow">
            <p className="text-[11px] text-[#5f5e5e] uppercase font-semibold">{item.title}</p>
            <p className="text-xl font-bold text-[#0b1c30] mt-1">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Revenue Trend + Booking Status */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-8 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Revenue Trend (Last 6 Months)</h4>
          {monthlyRevenue.length === 0 ? chartEmpty('No revenue data available yet.') : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRevenue}>
                  <defs><linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#B28B53" stopOpacity={0.3} /><stop offset="95%" stopColor="#B28B53" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(v)} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} formatter={(value) => [formatCurrency(Number(value)), 'Revenue']} />
                  <Area type="monotone" dataKey="revenue" stroke="#B28B53" strokeWidth={3} fill="url(#revGrad)" />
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
                      {bookingStatuses.map((entry: any, i: number) => (
                        <Cell key={i} fill={STATUS_COLORS[entry.status] || COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-bold text-[#0b1c30]">{summary.totalBookings.toLocaleString()}</span>
                    <span className="text-[8px] text-[#807568] uppercase">Total</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {bookingStatuses.map((s: any, i: number) => (
                  <div key={s.status} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[s.status] || COLORS[i % COLORS.length] }} />
                      <span className="text-xs font-medium text-[#0b1c30]">{statusLabel(s.status)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#807568]">{s.count.toLocaleString()}</span>
                      <span className="text-xs font-bold text-[#0b1c30] w-10 text-right">{totalStatusCount > 0 ? Math.round((s.count / totalStatusCount) * 100) : 0}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Weekly Trend + Booking Categories */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-7 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Weekly Booking Trend (Last 8 Weeks)</h4>
          {weeklyBookings.length === 0 ? chartEmpty('No weekly data available yet.') : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyBookings}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                  <XAxis dataKey="week" tick={{ fontSize: 9, fill: '#807568' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(v)} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar yAxisId="left" dataKey="bookings" fill="#B28B53" radius={[4, 4, 0, 0]} name="Bookings" />
                  <Bar yAxisId="right" dataKey="revenue" fill="#d2c4b5" radius={[4, 4, 0, 0]} name="Revenue" />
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
                  <PieChart width={160} height={160}>
                    <Pie data={bookingCategories} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" startAngle={90} endAngle={-270}>
                      {bookingCategories.map((entry: any, i: number) => (<Cell key={i} fill={entry.color} />))}
                    </Pie>
                  </PieChart>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-bold text-[#0b1c30]">{totalCatValue.toLocaleString()}</span>
                    <span className="text-[8px] text-[#807568] uppercase">Total</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {bookingCategories.map((cat: any) => (
                  <div key={cat.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                      <span className="text-xs font-medium text-[#0b1c30]">{cat.name}</span>
                    </div>
                    <span className="text-xs font-bold text-[#0b1c30]">{cat.percentage}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* User Acquisition + Peak Hours */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-7 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">User Acquisition (Clients vs Vendors)</h4>
          {userAcquisition.length === 0 ? chartEmpty('No user acquisition data available yet.') : (
            <>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={userAcquisition}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="clients" fill="#B28B53" radius={[4, 4, 0, 0]} name="Clients" />
                    <Bar dataKey="vendors" fill="#d2c4b5" radius={[4, 4, 0, 0]} name="Vendors" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
        <div className="col-span-12 xl:col-span-5 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
          <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Peak Booking Hours</h4>
          {hourlyBookings.length === 0 ? chartEmpty('No booking hour data available yet.') : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyBookings}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} />
                  <Bar dataKey="count" fill="#B28B53" radius={[4, 4, 0, 0]} name="Bookings" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top Services Table */}
      <div className="bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
        <div className="p-5 border-b border-[#d2c4b5]/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#795825]" />
            <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Top 10 Services by Revenue</h4>
          </div>
          {topServices.length > 0 && (
            <p className="text-[10px] text-[#807568]">
              {selectedServiceRows.size > 0 ? `${selectedServiceRows.size} selected` : 'All selected for export'}
            </p>
          )}
        </div>
        {topServices.length === 0 ? (
          <div className="py-12 text-center"><p className="text-sm text-[#807568]">No service data available yet.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#f8f9ff] border-b border-[#d2c4b5]/20">
                <tr>
                  <th className="px-4 py-3 w-8"><input type="checkbox" className="accent-[#795825] rounded" checked={selectedServiceRows.size === 0} onChange={() => setSelectedServiceRows(selectedServiceRows.size === 0 ? new Set(topServices.map((_: any, i: number) => i)) : new Set())} /></th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">#</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Service</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Category</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Bookings</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d2c4b5]/10">
                {topServices.map((svc: any, i: number) => {
                  const isSelected = selectedServiceRows.size === 0 || selectedServiceRows.has(i);
                  return (
                    <tr key={i} className={`hover:bg-[#f8f9ff]/50 transition-colors ${!isSelected ? 'opacity-40' : ''}`}>
                      <td className="px-4 py-3"><input type="checkbox" className="accent-[#795825] rounded" checked={isSelected} onChange={() => toggleRow(selectedServiceRows, setSelectedServiceRows, i)} /></td>
                      <td className="px-4 py-3 text-xs text-[#807568]">{i + 1}</td>
                      <td className="px-4 py-3 text-sm font-medium text-[#0b1c30]">{svc.service}</td>
                      <td className="px-4 py-3"><span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#B28B53]/10 text-[#795825]">{svc.category}</span></td>
                      <td className="px-4 py-3 text-sm text-[#0b1c30] text-right">{svc.bookings.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-[#0b1c30] text-right">{formatCurrency(svc.revenue)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Top Businesses Table */}
      <div className="bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
        <div className="p-5 border-b border-[#d2c4b5]/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#795825]" />
            <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Top 10 Businesses by Revenue</h4>
          </div>
          {topBusinesses.length > 0 && (
            <p className="text-[10px] text-[#807568]">
              {selectedBusinessRows.size > 0 ? `${selectedBusinessRows.size} selected` : 'All selected for export'}
            </p>
          )}
        </div>
        {topBusinesses.length === 0 ? (
          <div className="py-12 text-center"><p className="text-sm text-[#807568]">No business data available yet.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#f8f9ff] border-b border-[#d2c4b5]/20">
                <tr>
                  <th className="px-4 py-3 w-8"><input type="checkbox" className="accent-[#795825] rounded" checked={selectedBusinessRows.size === 0} onChange={() => setSelectedBusinessRows(selectedBusinessRows.size === 0 ? new Set(topBusinesses.map((_: any, i: number) => i)) : new Set())} /></th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">#</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Business</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">City</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Bookings</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Revenue</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d2c4b5]/10">
                {topBusinesses.map((biz: any, i: number) => {
                  const isSelected = selectedBusinessRows.size === 0 || selectedBusinessRows.has(i);
                  return (
                    <tr key={i} className={`hover:bg-[#f8f9ff]/50 transition-colors ${!isSelected ? 'opacity-40' : ''}`}>
                      <td className="px-4 py-3"><input type="checkbox" className="accent-[#795825] rounded" checked={isSelected} onChange={() => toggleRow(selectedBusinessRows, setSelectedBusinessRows, i)} /></td>
                      <td className="px-4 py-3 text-xs text-[#807568]">{i + 1}</td>
                      <td className="px-4 py-3 text-sm font-medium text-[#0b1c30]">{biz.business}</td>
                      <td className="px-4 py-3 text-sm text-[#807568]">{biz.city}</td>
                      <td className="px-4 py-3 text-sm text-[#0b1c30] text-right">{biz.bookings.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-[#0b1c30] text-right">{formatCurrency(biz.revenue)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#795825]">
                          <Star className="w-3 h-3 fill-[#795825]" /> {biz.rating > 0 ? biz.rating.toFixed(1) : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Status */}
      <div className="bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
        <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Payment Status Breakdown</h4>
        {paymentStatuses.length === 0 ? chartEmpty('No payment data available yet.') : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#f8f9ff] border-b border-[#d2c4b5]/20">
                <tr>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Status</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Count</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e] text-right">Amount</th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase text-[#5f5e5e]">Distribution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d2c4b5]/10">
                {paymentStatuses.map((ps: any) => {
                  const totalAmount = paymentStatuses.reduce((s: number, p: any) => s + p.amount, 0);
                  const pct = totalAmount > 0 ? Math.round((ps.amount / totalAmount) * 100) : 0;
                  return (
                    <tr key={ps.status} className="hover:bg-[#f8f9ff]/50">
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PAYMENT_COLORS[ps.status] || '#9ca3af' }} />
                          <span className="text-sm font-medium text-[#0b1c30]">{statusLabel(ps.status)}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-[#0b1c30] text-right">{ps.count.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-[#0b1c30] text-right">{formatCurrency(ps.amount)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-[#f1f1f1] rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: PAYMENT_COLORS[ps.status] || '#9ca3af' }} />
                          </div>
                          <span className="text-[10px] font-semibold text-[#807568] w-8 text-right">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Export Modal */}
      {showExport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowExport(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-[#d2c4b5]/20">
              <div>
                <h3 className="text-sm font-bold text-[#0b1c30]">Export Analytics Data</h3>
                <p className="text-[11px] text-[#807568] mt-0.5">Select sections and items to include in the CSV export.</p>
              </div>
              <button onClick={() => setShowExport(false)} className="p-1.5 hover:bg-[#f1f1f1] rounded-lg transition-colors"><X className="w-4 h-4 text-[#5f5e5e]" /></button>
            </div>
            <div className="p-5 max-h-[60vh] overflow-y-auto space-y-4">
              {exportSections.map((section) => {
                const hasData = section.rows.length > 0;
                return (
                  <div key={section.key} className={!hasData ? 'opacity-40' : ''}>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={selectedSections.has(section.key)} onChange={() => toggleSection(section.key)} disabled={!hasData} className="accent-[#795825] w-4 h-4 rounded" />
                      <div className="flex-1">
                        <span className="text-sm font-medium text-[#0b1c30]">{section.label}</span>
                        <span className="text-[10px] text-[#807568] ml-2">{hasData ? `${section.rows.length} items` : 'No data'}</span>
                      </div>
                    </label>
                    {(section.key === 'services' || section.key === 'businesses') && hasData && selectedSections.has(section.key) && (
                      <div className="mt-2 ml-7 space-y-1 max-h-28 overflow-y-auto">
                        {(section.key === 'services' ? topServices : topBusinesses).map((item: any, i: number) => {
                          const rowSet = section.key === 'services' ? selectedServiceRows : selectedBusinessRows;
                          const rowSetter = section.key === 'services' ? setSelectedServiceRows : setSelectedBusinessRows;
                          const isRowSelected = rowSet.size === 0 || rowSet.has(i);
                          return (
                            <label key={i} className="flex items-center gap-2 cursor-pointer">
                              <input type="checkbox" checked={isRowSelected} onChange={() => toggleRow(rowSet, rowSetter, i)} className="accent-[#795825] w-3 h-3 rounded" />
                              <span className="text-xs text-[#0b1c30]">{section.key === 'services' ? item.service : item.business}</span>
                              <span className="text-[10px] text-[#807568]">{formatCurrency(section.key === 'services' ? item.revenue : item.revenue)}</span>
                            </label>
                          );
                        })}
                        <button
                          onClick={() => {
                            const setter = section.key === 'services' ? setSelectedServiceRows : setSelectedBusinessRows;
                            const current = section.key === 'services' ? selectedServiceRows : selectedBusinessRows;
                            const allItems = section.key === 'services' ? topServices : topBusinesses;
                            setter(current.size === allItems.length ? new Set() : new Set(allItems.map((_: any, i: number) => i)));
                          }}
                          className="text-[10px] text-[#795825] font-semibold hover:underline ml-5"
                        >
                          Toggle all
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between p-5 border-t border-[#d2c4b5]/20 bg-[#f8f9ff]/30">
              <button onClick={() => {
                const allKeys = new Set(exportSections.filter(s => s.rows.length > 0).map(s => s.key));
                setSelectedSections(selectedSections.size === allKeys.size ? new Set() : allKeys);
              }} className="text-xs font-semibold text-[#795825] hover:underline">
                {(() => { const allKeys = new Set(exportSections.filter(s => s.rows.length > 0).map(s => s.key)); return selectedSections.size === allKeys.size ? 'Deselect all' : 'Select all'; })()}
              </button>
              <div className="flex items-center gap-3">
                <button onClick={() => setShowExport(false)} className="px-4 py-2 text-xs font-semibold text-[#5f5e5e] hover:text-[#0b1c30] transition-colors">Cancel</button>
                <button onClick={handleExport} className="flex items-center gap-2 bg-[#795825] text-white px-5 py-2 rounded-lg text-xs font-semibold uppercase tracking-wide hover:bg-[#5f410f] transition-colors">
                  <Download className="w-3.5 h-3.5" /> Export Selected
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
