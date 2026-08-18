'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Eye, Users, Clock, Mail, Globe, Monitor, Laptop, Smartphone,
  ArrowUpRight, RefreshCw, X, ChevronLeft, ChevronRight, Activity,
  MousePointerClick, FileText, ExternalLink
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import { apiClient } from '@/lib/api-client';

const SITE_OPTIONS = [
  { value: 'all', label: 'All Sites' },
  { value: 'main_website', label: 'Main Website' },
  { value: 'vendor_landing', label: 'Vendor Landing' },
  { value: 'customer_landing', label: 'Customer Landing' },
];

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
];

const DEVICE_COLORS = ['#B28B53', '#C9A66B', '#9A7540', '#d2c4b5'];

interface VisitorStats {
  totalVisitors: number;
  totalPageViews: number;
  totalClicks: number;
  avgDuration: number;
  leadsCount: number;
  onlineCount: number;
  topPages: { pagePath: string; views: number }[];
  topReferrers: { referrer: string; count: number }[];
  devices: { deviceType: string; count: number }[];
  dailyTrend: { date: string; visitors: number; page_views: number }[];
  topClicks: { elementText: string; elementSelector: string; clicks: number }[];
}

export default function VisitorAnalyticsPage() {
  const [siteId, setSiteId] = useState('main_website');
  const [period, setPeriod] = useState<'today' | '7d' | '30d'>('7d');
  const [stats, setStats] = useState<VisitorStats | null>(null);
  const [onlineVisitors, setOnlineVisitors] = useState<any[]>([]);
  const [visitors, setVisitors] = useState<any[]>([]);
  const [totalVisitors, setTotalVisitors] = useState(0);
  const [page, setPage] = useState(1);
  const [selectedVisitor, setSelectedVisitor] = useState<any>(null);
  const [visitorEvents, setVisitorEvents] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'leads'>('overview');
  const [leads, setLeads] = useState<any[]>([]);
  const [leadsTotal, setLeadsTotal] = useState(0);
  const [leadsPage, setLeadsPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      const querySite = siteId === 'all' ? 'main_website' : siteId;
      const res = await apiClient.get(`/visitor-analytics/stats?siteId=${querySite}&period=${period}`);
      if (res.data?.success) setStats(res.data.data);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, [siteId, period]);

  const fetchOnline = useCallback(async () => {
    try {
      const querySite = siteId === 'all' ? 'main_website' : siteId;
      const res = await apiClient.get(`/visitor-analytics/visitors/online?siteId=${querySite}`);
      if (res.data?.success) setOnlineVisitors(res.data.data);
    } catch (err) {
      console.error('Failed to fetch online visitors:', err);
    }
  }, [siteId]);

  const fetchVisitors = useCallback(async () => {
    setLoading(true);
    try {
      const querySite = siteId === 'all' ? 'main_website' : siteId;
      const res = await apiClient.get(`/visitor-analytics/visitors?siteId=${querySite}&page=${page}&limit=20`);
      if (res.data?.success) {
        setVisitors(res.data.data.visitors);
        setTotalVisitors(res.data.data.total);
      }
    } catch (err) {
      console.error('Failed to fetch visitors:', err);
    }
    setLoading(false);
  }, [siteId, page]);

  const fetchLeads = useCallback(async () => {
    try {
      const querySite = siteId === 'all' ? 'main_website' : siteId;
      const res = await apiClient.get(`/visitor-analytics/leads?siteId=${querySite}&page=${leadsPage}&limit=20`);
      if (res.data?.success) {
        setLeads(res.data.data.leads);
        setLeadsTotal(res.data.data.total);
      }
    } catch (err) {
      console.error('Failed to fetch leads:', err);
    }
  }, [siteId, leadsPage]);

  useEffect(() => { fetchStats(); }, [fetchStats]);
  useEffect(() => { fetchVisitors(); }, [fetchVisitors]);
  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  // Poll online visitors every 10s
  useEffect(() => {
    fetchOnline();
    const interval = setInterval(fetchOnline, 10000);
    return () => clearInterval(interval);
  }, [fetchOnline]);

  const openVisitorDetail = async (visitorId: string) => {
    try {
      const res = await apiClient.get(`/visitor-analytics/visitors/${visitorId}`);
      if (res.data?.success) {
        setSelectedVisitor(res.data.data.visitor);
        setVisitorEvents(res.data.data.events);
      }
    } catch (err) {
      console.error('Failed to fetch visitor detail:', err);
    }
  };

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  const totalPages = Math.ceil(totalVisitors / 20);
  const totalLeadsPages = Math.ceil(leadsTotal / 20);

  const exportLeadsCSV = () => {
    const headers = ['Email', 'Contact', 'Site', 'Landing Page', 'Referrer', 'Device', 'Page Views', 'Clicks', 'Duration', 'Date'];
    const rows = leads.map((l: any) => [
      l.email, l.contact || '', l.siteId, l.landingPage || '', l.referrer || '',
      l.deviceType || '', l.pageViews, l.clicks, formatDuration(l.duration || 0),
      new Date(l.entryAt).toLocaleDateString(),
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leads-${siteId}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Visitor Analytics
          </h1>
          <p className="text-sm text-[#5f5e5e] mt-1">Track website visitors, page views, and captured leads</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={siteId}
            onChange={(e) => { setSiteId(e.target.value); setPage(1); setLeadsPage(1); }}
            className="text-sm border border-[#d2c4b5]/40 rounded-lg px-3 py-2 bg-white text-[#0b1c30]"
          >
            {SITE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as any)}
            className="text-sm border border-[#d2c4b5]/40 rounded-lg px-3 py-2 bg-white text-[#0b1c30]"
          >
            {PERIOD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button onClick={() => { fetchStats(); fetchVisitors(); fetchOnline(); }} className="p-2 rounded-lg border border-[#d2c4b5]/40 hover:bg-gray-50" title="Refresh">
            <RefreshCw className="w-4 h-4 text-[#795825]" />
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard icon={<Users className="w-5 h-5 text-[#795825]" />} label="Visitors" value={stats?.totalVisitors ?? 0} />
        <StatCard icon={<FileText className="w-5 h-5 text-[#795825]" />} label="Page Views" value={stats?.totalPageViews ?? 0} />
        <StatCard icon={<MousePointerClick className="w-5 h-5 text-[#795825]" />} label="Clicks" value={stats?.totalClicks ?? 0} />
        <StatCard icon={<Clock className="w-5 h-5 text-[#795825]" />} label="Avg Duration" value={formatDuration(stats?.avgDuration ?? 0)} />
        <StatCard icon={<Mail className="w-5 h-5 text-[#795825]" />} label="Leads" value={stats?.leadsCount ?? 0} />
        <StatCard icon={<Activity className="w-5 h-5 text-[#10b981]" />} label="Online Now" value={stats?.onlineCount ?? 0} highlight />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#d2c4b5]/30">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'overview' ? 'border-[#B28B53] text-[#B28B53]' : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]'}`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('leads')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'leads' ? 'border-[#B28B53] text-[#B28B53]' : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]'}`}
        >
          Leads ({leadsTotal})
        </button>
      </div>

      {activeTab === 'overview' && (
        <>
          {/* Online Visitors */}
          {onlineVisitors.length > 0 && (
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/30 card-shadow">
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                Online Now ({onlineVisitors.length})
              </h4>
              <div className="flex flex-wrap gap-3">
                {onlineVisitors.slice(0, 10).map((v: any) => (
                  <button
                    key={v.id}
                    onClick={() => openVisitorDetail(v.id)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-xs hover:bg-green-100 transition-colors"
                  >
                    {getDeviceIcon(v.deviceType)}
                    <span className="text-[#0b1c30] font-medium">{v.currentPage || v.landingPage || '/'}</span>
                    <span className="text-[#807568]">{v.browser}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Charts Row */}
          <div className="grid grid-cols-12 gap-6">
            {/* Daily Trend */}
            <div className="col-span-12 xl:col-span-8 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Visitors Trend</h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats?.dailyTrend || []}>
                    <defs>
                      <linearGradient id="vaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#B28B53" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#B28B53" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#807568' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #d2c4b5', fontSize: '12px' }} />
                    <Area type="monotone" dataKey="visitors" stroke="#B28B53" strokeWidth={2} fill="url(#vaGradient)" name="Visitors" />
                    <Area type="monotone" dataKey="page_views" stroke="#C9A66B" strokeWidth={2} fill="none" name="Page Views" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Device Breakdown */}
            <div className="col-span-12 xl:col-span-4 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Devices</h4>
              <div className="flex items-center justify-center py-4">
                <div className="relative w-40 h-40">
                  <PieChart width={160} height={160}>
                    <Pie data={stats?.devices || []} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="count" nameKey="deviceType">
                      {(stats?.devices || []).map((_: any, i: number) => (
                        <Cell key={i} fill={DEVICE_COLORS[i % DEVICE_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-bold text-[#0b1c30]">{stats?.totalVisitors ?? 0}</span>
                    <span className="text-[8px] text-[#807568] uppercase">Total</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {(stats?.devices || []).map((d: any) => (
                  <div key={d.deviceType} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getDeviceIcon(d.deviceType)}
                      <span className="text-xs font-medium text-[#0b1c30] capitalize">{d.deviceType}</span>
                    </div>
                    <span className="text-xs font-bold text-[#0b1c30]">{d.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top Pages + Top Clicks */}
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-12 xl:col-span-6 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Top Pages</h4>
              <div className="space-y-2">
                {(stats?.topPages || []).length === 0 && <p className="text-xs text-[#807568]">No page view data yet</p>}
                {(stats?.topPages || []).map((p: any, i: number) => (
                  <div key={i} className="flex items-center justify-between py-1.5">
                    <span className="text-xs text-[#0b1c30] font-mono truncate max-w-[250px]">{p.pagePath}</span>
                    <span className="text-xs font-bold text-[#B28B53]">{p.views} views</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="col-span-12 xl:col-span-6 bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow">
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-4">Most Clicked Elements</h4>
              <div className="space-y-2">
                {(stats?.topClicks || []).length === 0 && <p className="text-xs text-[#807568]">No click data yet</p>}
                {(stats?.topClicks || []).map((c: any, i: number) => (
                  <div key={i} className="flex items-center justify-between py-1.5">
                    <span className="text-xs text-[#0b1c30] truncate max-w-[250px]">{c.elementText || c.elementSelector || 'Unknown'}</span>
                    <span className="text-xs font-bold text-[#B28B53]">{c.clicks} clicks</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Visitors Table */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
            <div className="p-5 border-b border-[#d2c4b5]/20">
              <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">All Visitors</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#faf8f5]">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Date</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Device</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Pages</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Clicks</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Duration</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Referrer</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Email</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f1f1]">
                  {loading && <tr><td colSpan={9} className="text-center py-8 text-[#807568]">Loading...</td></tr>}
                  {!loading && visitors.length === 0 && <tr><td colSpan={9} className="text-center py-8 text-[#807568]">No visitors found</td></tr>}
                  {visitors.map((v: any) => (
                    <tr key={v.id} className="hover:bg-[#faf8f5]/50">
                      <td className="px-4 py-3 text-xs text-[#0b1c30]">{new Date(v.entryAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-xs text-[#0b1c30]">{getDeviceIcon(v.deviceType)} <span className="capitalize">{v.deviceType || '-'}</span></td>
                      <td className="px-4 py-3 text-xs font-medium text-[#0b1c30]">{v.pageViews}</td>
                      <td className="px-4 py-3 text-xs font-medium text-[#0b1c30]">{v.clicks}</td>
                      <td className="px-4 py-3 text-xs text-[#0b1c30]">{formatDuration(v.duration || 0)}</td>
                      <td className="px-4 py-3 text-xs text-[#807568] truncate max-w-[150px]">{v.referrer || '-'}</td>
                      <td className="px-4 py-3 text-xs">{v.email ? <span className="text-[#B28B53] font-medium">{v.email}</span> : <span className="text-[#d2c4b5]">-</span>}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${isOnline(v.lastActiveAt) ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isOnline(v.lastActiveAt) ? 'bg-green-500' : 'bg-gray-400'}`} />
                          {isOnline(v.lastActiveAt) ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => openVisitorDetail(v.id)} className="text-[#B28B53] hover:text-[#795825]" title="View details">
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-[#f1f1f1]">
                <span className="text-xs text-[#807568]">Page {page} of {totalPages} ({totalVisitors} total)</span>
                <div className="flex gap-2">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1 rounded border border-[#d2c4b5]/40 disabled:opacity-30 hover:bg-gray-50">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="p-1 rounded border border-[#d2c4b5]/40 disabled:opacity-30 hover:bg-gray-50">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Leads Tab */}
      {activeTab === 'leads' && (
        <div className="bg-white rounded-xl border border-[#d2c4b5]/30 card-shadow overflow-hidden">
          <div className="p-5 border-b border-[#d2c4b5]/20 flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[#0b1c30] uppercase">Captured Leads</h4>
            <button onClick={exportLeadsCSV} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#795825] bg-[#795825]/10 rounded-lg hover:bg-[#795825]/20">
              <ExternalLink className="w-3 h-3" /> Export CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#faf8f5]">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Email</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Contact</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Site</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Landing Page</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Device</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Pages</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Clicks</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#807568] uppercase">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f1f1]">
                {leads.length === 0 && <tr><td colSpan={8} className="text-center py-8 text-[#807568]">No leads captured yet</td></tr>}
                {leads.map((l: any) => (
                  <tr key={l.id} className="hover:bg-[#faf8f5]/50">
                    <td className="px-4 py-3 text-xs font-medium text-[#B28B53]">{l.email}</td>
                    <td className="px-4 py-3 text-xs text-[#0b1c30]">{l.contact || '-'}</td>
                    <td className="px-4 py-3 text-xs text-[#807568] capitalize">{l.siteId?.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3 text-xs text-[#0b1c30] font-mono truncate max-w-[150px]">{l.landingPage || '-'}</td>
                    <td className="px-4 py-3 text-xs text-[#0b1c30]">{getDeviceIcon(l.deviceType)} {l.deviceType || '-'}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#0b1c30]">{l.pageViews}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#0b1c30]">{l.clicks}</td>
                    <td className="px-4 py-3 text-xs text-[#0b1c30]">{new Date(l.entryAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalLeadsPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-[#f1f1f1]">
              <span className="text-xs text-[#807568]">Page {leadsPage} of {totalLeadsPages} ({leadsTotal} total)</span>
              <div className="flex gap-2">
                <button onClick={() => setLeadsPage(p => Math.max(1, p - 1))} disabled={leadsPage === 1} className="p-1 rounded border border-[#d2c4b5]/40 disabled:opacity-30 hover:bg-gray-50">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button onClick={() => setLeadsPage(p => Math.min(totalLeadsPages, p + 1))} disabled={leadsPage === totalLeadsPages} className="p-1 rounded border border-[#d2c4b5]/40 disabled:opacity-30 hover:bg-gray-50">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Visitor Detail Modal */}
      {selectedVisitor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setSelectedVisitor(null)}>
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto m-4 card-shadow" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-[#d2c4b5]/20">
              <h3 className="text-sm font-bold text-[#0b1c30]">Visitor Session Detail</h3>
              <button onClick={() => setSelectedVisitor(null)} className="p-1 rounded-lg hover:bg-gray-100">
                <X className="w-4 h-4 text-[#807568]" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {/* Visitor Info */}
              <div className="grid grid-cols-2 gap-4">
                <InfoRow label="Site" value={selectedVisitor.siteId?.replace(/_/g, ' ')} />
                <InfoRow label="Device" value={`${selectedVisitor.deviceType || '-'} / ${selectedVisitor.browser || '-'} / ${selectedVisitor.os || '-'}`} />
                <InfoRow label="Landing Page" value={selectedVisitor.landingPage || '-'} />
                <InfoRow label="Referrer" value={selectedVisitor.referrer || '-'} />
                <InfoRow label="Page Views" value={String(selectedVisitor.pageViews)} />
                <InfoRow label="Clicks" value={String(selectedVisitor.clicks)} />
                <InfoRow label="Duration" value={formatDuration(selectedVisitor.duration || 0)} />
                <InfoRow label="Email" value={selectedVisitor.email || '-'} />
                <InfoRow label="Contact" value={selectedVisitor.contact || '-'} />
                <InfoRow label="Entry" value={new Date(selectedVisitor.entryAt).toLocaleString()} />
              </div>

              {/* Session Timeline */}
              <div>
                <h4 className="text-xs font-semibold text-[#0b1c30] uppercase mb-3">Session Timeline</h4>
                <div className="space-y-2">
                  {visitorEvents.length === 0 && <p className="text-xs text-[#807568]">No events recorded</p>}
                  {visitorEvents.map((ev: any) => (
                    <div key={ev.id} className="flex items-start gap-3 py-2 border-l-2 border-[#d2c4b5]/40 pl-3">
                      <div className="mt-0.5">
                        {ev.eventType === 'page_view' && <FileText className="w-3.5 h-3.5 text-[#B28B53]" />}
                        {ev.eventType === 'click' && <MousePointerClick className="w-3.5 h-3.5 text-[#795825]" />}
                        {ev.eventType === 'page_exit' && <X className="w-3.5 h-3.5 text-[#807568]" />}
                        {!['page_view', 'click', 'page_exit'].includes(ev.eventType) && <Activity className="w-3.5 h-3.5 text-[#807568]" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#0b1c30] capitalize">{ev.eventType?.replace('_', ' ')}</span>
                          <span className="text-[10px] text-[#807568]">{new Date(ev.createdAt).toLocaleTimeString()}</span>
                        </div>
                        {ev.pagePath && <p className="text-xs text-[#807568] font-mono truncate">{ev.pagePath}</p>}
                        {ev.elementText && <p className="text-xs text-[#B28B53]">&quot;{ev.elementText}&quot;</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Helper Components ──────────────────────────────────────────────

function StatCard({ icon, label, value, highlight }: { icon: React.ReactNode; label: string; value: string | number; highlight?: boolean }) {
  return (
    <div className="bg-white p-4 rounded-xl border border-[#d2c4b5]/30 card-shadow">
      <div className="flex items-center gap-2 mb-2">
        <div className={`${highlight ? 'bg-green-100' : 'bg-[#795825]/10'} p-1.5 rounded-lg`}>{icon}</div>
      </div>
      <p className="text-[10px] text-[#5f5e5e] uppercase font-semibold">{label}</p>
      <p className={`text-xl font-bold mt-0.5 ${highlight ? 'text-green-600' : 'text-[#0b1c30]'}`}>{value}</p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-[#807568] uppercase font-semibold">{label}</p>
      <p className="text-xs font-medium text-[#0b1c30] mt-0.5 truncate">{value}</p>
    </div>
  );
}

function getDeviceIcon(type?: string) {
  switch (type?.toLowerCase()) {
    case 'mobile': return <Smartphone className="w-3.5 h-3.5 text-[#807568]" />;
    case 'tablet': return <Laptop className="w-3.5 h-3.5 text-[#807568]" />;
    default: return <Monitor className="w-3.5 h-3.5 text-[#807568]" />;
  }
}

function isOnline(lastActiveAt?: string): boolean {
  if (!lastActiveAt) return false;
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  return lastActiveAt > fiveMinAgo;
}
