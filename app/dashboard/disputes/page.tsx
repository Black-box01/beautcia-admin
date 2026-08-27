'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import {
  Gavel, Clock, CheckCircle, CheckCircle2, AlertTriangle, Filter, Search,
  XCircle, ChevronLeft, ChevronRight, RefreshCw, Download, Plus,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Dispute {
  id: string;
  title: string;
  client: string;
  vendor: string;
  status: string;
  priority: string;
  time: string;
  amount: string;
}

interface Report {
  id: string;
  reason: string;
  description?: string;
  reporterName: string;
  reporterEmail: string;
  businessName: string;
  bookingDate: string;
  status: string;
  attachments?: string[];
  paymentAmount?: number;
  paymentDescription?: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const mockDisputes: Dispute[] = [
  { id: '#DSP-4921', title: 'Service not as described - Bridal Makeup Package', client: 'Amaka Okafor', vendor: 'Glam Touch Studio', status: 'open', priority: 'high', time: '14 mins ago', amount: '₦50,000' },
  { id: '#DSP-4910', title: 'Late arrival by vendor - Hair braiding session', client: 'Chioma Eze', vendor: 'Style Masters', status: 'escalated', priority: 'high', time: '2 hours ago', amount: '₦25,000' },
  { id: '#DSP-4895', title: 'Refund request - Nail art quality issue', client: 'Blessing Nwosu', vendor: 'Nail Artistry', status: 'open', priority: 'medium', time: '5 hours ago', amount: '₦15,000' },
  { id: '#DSP-4882', title: 'Service cancellation dispute', client: 'Funke Adeyemi', vendor: 'Beauty Hub', status: 'resolved', priority: 'low', time: '1 day ago', amount: '₦35,000' },
  { id: '#DSP-4870', title: 'Overcharged for add-on services', client: 'Ngozi Kalu', vendor: 'Glow Studio', status: 'resolved', priority: 'medium', time: '2 days ago', amount: '₦18,000' },
];

const statusColors: Record<string, string> = {
  open: 'bg-[#f59e0b]/10 text-[#f59e0b]',
  escalated: 'bg-[#ba1a1a]/10 text-[#ba1a1a]',
  resolved: 'bg-[#10b981]/10 text-[#10b981]',
  pending: 'bg-amber-50 text-amber-700',
  approved: 'bg-emerald-50 text-emerald-700',
  declined: 'bg-red-50 text-red-700',
};

const priorityColors: Record<string, string> = {
  high: 'bg-[#ba1a1a]',
  medium: 'bg-[#f59e0b]',
  low: 'bg-[#10b981]',
};

const ITEMS_PER_PAGE = 10;

// ─── Component ───────────────────────────────────────────────────────────────

export default function DisputesPage() {
  const [activeTab, setActiveTab] = useState<'disputes' | 'reports'>('disputes');
  const [filter, setFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState('all');
  const [disputePage, setDisputePage] = useState(1);
  const [reportPage, setReportPage] = useState(1);
  const [resolveConfirm, setResolveConfirm] = useState<string | null>(null);
  const [expandedReport, setExpandedReport] = useState<string | null>(null);

  // Add Dispute state
  const [isAddDisputeOpen, setIsAddDisputeOpen] = useState(false);
  const [addDisputeForm, setAddDisputeForm] = useState({ userId: '', bookingId: '', reason: '', description: '', priority: 'medium' });
  const [addDisputeUsers, setAddDisputeUsers] = useState<any[]>([]);
  const [addDisputeBookings, setAddDisputeBookings] = useState<any[]>([]);

  const queryClient = useQueryClient();

  // Fetch reports
  const { data: reports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      const response = await apiClient.get('/reports');
      return response.data;
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async (reportId: string) => {
      await apiClient.put(`/reports/${reportId}/resolve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });

  const createDisputeMutation = useMutation({
    mutationFn: async (data: { userId: string; bookingId: string; reason: string; description?: string; priority?: string }) => {
      const res = await apiClient.post('/reports/admin', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setIsAddDisputeOpen(false);
      setAddDisputeForm({ userId: '', bookingId: '', reason: '', description: '', priority: 'medium' });
    },
  });

  useEffect(() => {
    if (isAddDisputeOpen) {
      apiClient.get('/users?role=client').then(res => setAddDisputeUsers(res.data || [])).catch(() => {});
      apiClient.get('/bookings').then(res => setAddDisputeBookings(Array.isArray(res.data) ? res.data : [])).catch(() => {});
    }
  }, [isAddDisputeOpen]);

  // ─── Disputes Filtering ─────────────────────────────────────────────────

  const { dateFrom, dateTo } = useDashboardStore();

  const filteredDisputes = useMemo(() => {
    let items = [...mockDisputes];
    if (filter !== 'all') items = items.filter((d) => d.status === filter);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        (d) =>
          d.id.toLowerCase().includes(q) ||
          d.title.toLowerCase().includes(q) ||
          d.client.toLowerCase().includes(q) ||
          d.vendor.toLowerCase().includes(q),
      );
    }
    return items;
  }, [filter, searchQuery]);

  const disputeTotalPages = Math.ceil(filteredDisputes.length / ITEMS_PER_PAGE);
  const paginatedDisputes = filteredDisputes.slice(
    (disputePage - 1) * ITEMS_PER_PAGE,
    disputePage * ITEMS_PER_PAGE,
  );

  // ─── Reports Filtering ──────────────────────────────────────────────────

  const filteredReports = useMemo(() => {
    let items = filterByDateRange([...(reports as Report[])], dateFrom, dateTo, 'createdAt' as any);
    if (reportStatusFilter !== 'all') items = items.filter((r) => r.status === reportStatusFilter);
    if (reportSearch) {
      const q = reportSearch.toLowerCase();
      items = items.filter(
        (r) =>
          r.reason?.toLowerCase().includes(q) ||
          (r.description || '').toLowerCase().includes(q) ||
          r.reporterName?.toLowerCase().includes(q) ||
          r.businessName?.toLowerCase().includes(q),
      );
    }
    return items;
  }, [reports, reportStatusFilter, reportSearch, dateFrom, dateTo]);

  const reportTotalPages = Math.ceil(filteredReports.length / ITEMS_PER_PAGE);
  const paginatedReports = filteredReports.slice(
    (reportPage - 1) * ITEMS_PER_PAGE,
    reportPage * ITEMS_PER_PAGE,
  );

  // ─── Stats ──────────────────────────────────────────────────────────────

  const disputeStats = useMemo(() => {
    const open = mockDisputes.filter((d) => d.status === 'open').length;
    const escalated = mockDisputes.filter((d) => d.status === 'escalated').length;
    const resolved = mockDisputes.filter((d) => d.status === 'resolved').length;
    return { open, escalated, resolved, total: mockDisputes.length };
  }, []);

  const reportStats = useMemo(() => {
    const all = reports as Report[];
    const pending = all.filter((r) => r.status === 'pending').length;
    const resolved = all.filter((r) => r.status === 'resolved').length;
    return { total: all.length, pending, resolved };
  }, [reports]);

  const handleExportDisputes = () => {
    const headers = ['ID', 'Title', 'Client', 'Vendor', 'Status', 'Priority', 'Amount', 'Time'];
    const rows = filteredDisputes.map((d: Dispute) => [
      d.id || '',
      d.title || '',
      d.client || '',
      d.vendor || '',
      d.status || '',
      d.priority || '',
      d.amount || '',
      d.time || '',
    ]);
    downloadCSV('disputes-report', headers, rows);
  };

  const handleExportReports = () => {
    const headers = ['Reason', 'Reporter', 'Reporter Email', 'Business', 'Booking Date', 'Status', 'Payment Amount', 'Payment Description', 'Attachments'];
    const rows = filteredReports.map((r: Report) => [
      r.reason || '',
      r.reporterName || '',
      r.reporterEmail || '',
      r.businessName || '',
      r.bookingDate || '',
      r.status || '',
      r.paymentAmount != null ? `₦${Number(r.paymentAmount).toLocaleString()}` : '',
      r.paymentDescription || '',
      r.attachments?.length ? `${r.attachments.length} file(s)` : '',
    ]);
    downloadCSV('reports-export', headers, rows);
  };

  const handleExportCurrent = () => {
    if (activeTab === 'disputes') handleExportDisputes();
    else handleExportReports();
  };

  useRegisterExport('/dashboard/disputes', handleExportCurrent);

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Page Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Disputes & Reports
          </h1>
          <p className="text-sm text-[#5f5e5e] mt-1">Manage disputes and resolve reported issues</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAddDisputeOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium hover:from-[#9A7540] hover:to-[#795825] transition-all shadow-md shadow-[#B28B53]/20"
          >
            <Plus className="w-4 h-4" />
            Add Dispute
          </button>
          <button
            onClick={activeTab === 'disputes' ? handleExportDisputes : handleExportReports}
          className="flex items-center gap-2 bg-white border border-[#795825] text-[#795825] px-4 py-2 rounded-lg text-xs font-semibold hover:bg-[#795825]/5 transition-colors"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#d2c4b5]/20">
        <button
          onClick={() => setActiveTab('disputes')}
          className={cn(
            'px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors',
            activeTab === 'disputes'
              ? 'border-[#795825] text-[#795825]'
              : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]',
          )}
        >
          Disputes ({disputeStats.total})
        </button>
        <button
          onClick={() => setActiveTab('reports')}
          className={cn(
            'px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors',
            activeTab === 'reports'
              ? 'border-[#795825] text-[#795825]'
              : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]',
          )}
        >
          Reports ({reportStats.total})
          {reportStats.pending > 0 && (
            <span className="ml-2 px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full text-[9px] font-bold">
              {reportStats.pending} pending
            </span>
          )}
        </button>
      </div>

      {/* ─── DISPUTES TAB ──────────────────────────────────────────────────── */}
      {activeTab === 'disputes' && (
        <>
          {/* Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-[#f59e0b]/10 p-2 rounded-lg"><Gavel className="w-5 h-5 text-[#f59e0b]" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Open</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">{disputeStats.open}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-[#ba1a1a]/10 p-2 rounded-lg"><AlertTriangle className="w-5 h-5 text-[#ba1a1a]" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Escalated</p>
              </div>
              <p className="text-2xl font-bold text-[#ba1a1a]">{disputeStats.escalated}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-[#10b981]/10 p-2 rounded-lg"><CheckCircle className="w-5 h-5 text-[#10b981]" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Resolved</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">{disputeStats.resolved}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-[#795825]/10 p-2 rounded-lg"><Clock className="w-5 h-5 text-[#795825]" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Avg. Resolution</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">1.2h</p>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#d2c4b5]/30 shadow-sm text-xs text-[#5f5e5e] min-w-[250px]">
              <Search className="w-4 h-4 flex-shrink-0" />
              <input
                type="text"
                placeholder="Search disputes..."
                className="outline-none bg-transparent text-sm flex-1"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setDisputePage(1); }}
              />
            </div>
            <div className="flex gap-2">
              {['all', 'open', 'escalated', 'resolved'].map((status) => (
                <button
                  key={status}
                  onClick={() => { setFilter(status); setDisputePage(1); }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                    filter === status
                      ? 'bg-[#795825] text-white'
                      : 'bg-white text-[#5f5e5e] border border-[#d2c4b5]/30 hover:bg-[#eff4ff]',
                  )}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Disputes Table */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow overflow-hidden">
            <div className="overflow-x-auto">
              {paginatedDisputes.length === 0 ? (
                <div className="text-center py-12 text-[#5f5e5e]">No disputes found</div>
              ) : (
                <table className="w-full">
                  <thead className="bg-[#eff4ff]">
                    <tr>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">ID</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Issue</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Client</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Vendor</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Amount</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Priority</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Status</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Time</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2c4b5]/10">
                    {paginatedDisputes.map((dispute) => (
                      <tr key={dispute.id} className="hover:bg-[#B28B53]/5 transition-colors cursor-pointer">
                        <td className="px-6 py-4 text-sm font-bold text-[#0b1c30]">{dispute.id}</td>
                        <td className="px-6 py-4 text-xs text-[#0b1c30] max-w-[200px] truncate">{dispute.title}</td>
                        <td className="px-6 py-4 text-xs text-[#5f5e5e]">{dispute.client}</td>
                        <td className="px-6 py-4 text-xs text-[#5f5e5e]">{dispute.vendor}</td>
                        <td className="px-6 py-4 text-sm font-bold text-[#0b1c30]">{dispute.amount}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5">
                            <div className={cn('w-2 h-2 rounded-full', priorityColors[dispute.priority])} />
                            <span className="text-[10px] font-semibold uppercase text-[#5f5e5e]">{dispute.priority}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn('px-2 py-1 rounded text-[10px] font-bold uppercase', statusColors[dispute.status])}>
                            {dispute.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-[10px] text-[#807568]">{dispute.time}</td>
                        <td className="px-6 py-4">
                          <button className="text-xs font-bold text-[#795825] hover:underline">View</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination */}
            {filteredDisputes.length > 0 && (
              <div className="px-6 py-3 flex justify-between items-center border-t border-[#d2c4b5]/10">
                <p className="text-xs text-[#5f5e5e]">
                  Showing {(disputePage - 1) * ITEMS_PER_PAGE + 1} to {Math.min(disputePage * ITEMS_PER_PAGE, filteredDisputes.length)} of {filteredDisputes.length}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setDisputePage((p) => Math.max(1, p - 1))}
                    disabled={disputePage === 1}
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  {Array.from({ length: Math.min(disputeTotalPages, 5) }, (_, i) => {
                    let page: number;
                    if (disputeTotalPages <= 5) page = i + 1;
                    else if (disputePage <= 3) page = i + 1;
                    else if (disputePage >= disputeTotalPages - 2) page = disputeTotalPages - 4 + i;
                    else page = disputePage - 2 + i;
                    return (
                      <button
                        key={page}
                        onClick={() => setDisputePage(page)}
                        className={cn(
                          'w-7 h-7 flex items-center justify-center rounded text-xs font-semibold transition-colors',
                          disputePage === page ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#eff4ff]',
                        )}
                      >
                        {page}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setDisputePage((p) => Math.min(disputeTotalPages, p + 1))}
                    disabled={disputePage === disputeTotalPages}
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] disabled:opacity-40"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* ─── REPORTS TAB ───────────────────────────────────────────────────── */}
      {activeTab === 'reports' && (
        <>
          {/* Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-[#795825]/10 p-2 rounded-lg"><AlertTriangle className="w-5 h-5 text-[#795825]" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Total Reports</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">{reportStats.total}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-amber-50 p-2 rounded-lg"><Clock className="w-5 h-5 text-amber-500" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Pending</p>
              </div>
              <p className="text-2xl font-bold text-amber-600">{reportStats.pending}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-[#10b981]/10 p-2 rounded-lg"><CheckCircle2 className="w-5 h-5 text-[#10b981]" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Resolved</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">{reportStats.resolved}</p>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-lg border border-[#d2c4b5]/30 shadow-sm min-w-[250px]">
              <Search className="w-4 h-4 text-[#807568] flex-shrink-0" />
              <input
                type="text"
                placeholder="Search by reason, reporter, business..."
                className="outline-none bg-transparent text-sm flex-1 text-[#0b1c30]"
                value={reportSearch}
                onChange={(e) => { setReportSearch(e.target.value); setReportPage(1); }}
              />
            </div>
            <div className="flex gap-2">
              {['all', 'pending', 'resolved'].map((status) => (
                <button
                  key={status}
                  onClick={() => { setReportStatusFilter(status); setReportPage(1); }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                    reportStatusFilter === status
                      ? 'bg-[#795825] text-white'
                      : 'bg-white text-[#5f5e5e] border border-[#d2c4b5]/30 hover:bg-[#eff4ff]',
                  )}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>
            <button
              onClick={() => queryClient.invalidateQueries({ queryKey: ['reports'] })}
              className="flex items-center gap-1.5 text-xs text-[#795825] font-semibold hover:underline ml-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {/* Reports Table */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow overflow-hidden">
            <div className="overflow-x-auto">
              {reportsLoading ? (
                <div className="text-center py-12 text-[#5f5e5e]">Loading reports...</div>
              ) : paginatedReports.length === 0 ? (
                <div className="text-center py-12 text-[#5f5e5e]">
                  <AlertTriangle className="mx-auto h-8 w-8 text-[#d2c4b5] mb-3" />
                  No reports found matching your criteria
                </div>
              ) : (
                <table className="w-full">
                  <thead className="bg-[#eff4ff]">
                    <tr>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Report Details</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Reporter</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Business</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Booking Date</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Payment</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Status</th>
                      <th className="text-left text-[10px] font-bold text-[#807568] uppercase px-6 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2c4b5]/10">
                    {paginatedReports.map((report: any) => (
                      <React.Fragment key={report.id}>
                        <tr className="hover:bg-[#B28B53]/5 transition-colors">
                          <td className="px-6 py-4">
                            <div className="font-semibold text-sm text-[#0b1c30]">{report.reason}</div>
                            <div className="text-xs text-[#5f5e5e] mt-1 max-w-[250px] truncate">{report.description}</div>
                            {report.attachments && report.attachments.length > 0 && (
                              <div className="flex items-center gap-1 mt-1">
                                <span className="text-[10px] text-[#807568]">📎 {report.attachments.length}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-[#0b1c30]">{report.reporterName}</div>
                            <div className="text-xs text-[#5f5e5e]">{report.reporterEmail}</div>
                          </td>
                          <td className="px-6 py-4 text-sm text-[#0b1c30]">{report.businessName}</td>
                          <td className="px-6 py-4 text-xs text-[#5f5e5e]">
                            {new Date(report.bookingDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </td>
                          <td className="px-6 py-4">
                            {report.paymentAmount != null ? (
                              <div>
                                <div className="text-sm font-semibold text-[#0b1c30]">₦{Number(report.paymentAmount).toLocaleString()}</div>
                                {report.paymentDescription && (
                                  <div className="text-[10px] text-[#5f5e5e] max-w-[120px] truncate">{report.paymentDescription}</div>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-[#807568]">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <span className={cn('px-2.5 py-1 rounded text-[10px] font-bold uppercase', statusColors[report.status] || 'bg-gray-100 text-gray-700')}>
                              {report.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setExpandedReport(expandedReport === report.id ? null : report.id)}
                                className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-[#795825] hover:bg-[#795825]/10 rounded transition-colors"
                              >
                                {expandedReport === report.id ? 'Hide' : 'Details'}
                              </button>
                              {report.status === 'pending' && (
                                <button
                                  onClick={() => setResolveConfirm(report.id)}
                                  disabled={resolveMutation.isPending}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors text-xs font-bold disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Expanded Detail Row */}
                        {expandedReport === report.id && (
                          <tr>
                            <td colSpan={7} className="px-6 py-4 bg-[#faf8f5]">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                {/* Report Info */}
                                <div>
                                  <h4 className="text-xs font-bold text-[#807568] uppercase mb-2">Report Details</h4>
                                  <div className="space-y-2">
                                    <div>
                                      <span className="text-[10px] text-[#807568]">Reason</span>
                                      <p className="text-sm text-[#0b1c30]">{report.reason}</p>
                                    </div>
                                    {report.description && (
                                      <div>
                                        <span className="text-[10px] text-[#807568]">Description</span>
                                        <p className="text-sm text-[#0b1c30]">{report.description}</p>
                                      </div>
                                    )}
                                    <div>
                                      <span className="text-[10px] text-[#807568]">Reporter</span>
                                      <p className="text-sm text-[#0b1c30]">{report.reporterName} ({report.reporterEmail})</p>
                                    </div>
                                    <div>
                                      <span className="text-[10px] text-[#807568]">Business</span>
                                      <p className="text-sm text-[#0b1c30]">{report.businessName}</p>
                                    </div>
                                  </div>
                                </div>

                                {/* Payment Info */}
                                <div>
                                  <h4 className="text-xs font-bold text-[#807568] uppercase mb-2">Payment / Deposit</h4>
                                  {report.paymentAmount != null ? (
                                    <div className="space-y-2">
                                      <div>
                                        <span className="text-[10px] text-[#807568]">Amount</span>
                                        <p className="text-lg font-bold text-[#0b1c30]">₦{Number(report.paymentAmount).toLocaleString()}</p>
                                      </div>
                                      {report.paymentDescription && (
                                        <div>
                                          <span className="text-[10px] text-[#807568]">Description</span>
                                          <p className="text-sm text-[#0b1c30]">{report.paymentDescription}</p>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <p className="text-sm text-[#807568] italic">No payment details provided</p>
                                  )}
                                </div>

                                {/* Attachments */}
                                <div>
                                  <h4 className="text-xs font-bold text-[#807568] uppercase mb-2">Attachments</h4>
                                  {report.attachments && report.attachments.length > 0 ? (
                                    <div className="grid grid-cols-3 gap-2">
                                      {report.attachments.map((url: string, idx: number) => (
                                        <a
                                          key={idx}
                                          href={url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="block rounded-lg overflow-hidden border border-[#d2c4b5]/20 hover:border-[#795825]/40 transition-colors"
                                        >
                                          <img
                                            src={url}
                                            alt={`Attachment ${idx + 1}`}
                                            className="w-full h-20 object-cover"
                                          />
                                        </a>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-sm text-[#807568] italic">No attachments</p>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination */}
            {filteredReports.length > 0 && (
              <div className="px-6 py-3 flex justify-between items-center border-t border-[#d2c4b5]/10">
                <p className="text-xs text-[#5f5e5e]">
                  Showing {(reportPage - 1) * ITEMS_PER_PAGE + 1} to {Math.min(reportPage * ITEMS_PER_PAGE, filteredReports.length)} of {filteredReports.length}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setReportPage((p) => Math.max(1, p - 1))}
                    disabled={reportPage === 1}
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  {Array.from({ length: Math.min(reportTotalPages, 5) }, (_, i) => {
                    let page: number;
                    if (reportTotalPages <= 5) page = i + 1;
                    else if (reportPage <= 3) page = i + 1;
                    else if (reportPage >= reportTotalPages - 2) page = reportTotalPages - 4 + i;
                    else page = reportPage - 2 + i;
                    return (
                      <button
                        key={page}
                        onClick={() => setReportPage(page)}
                        className={cn(
                          'w-7 h-7 flex items-center justify-center rounded text-xs font-semibold transition-colors',
                          reportPage === page ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#eff4ff]',
                        )}
                      >
                        {page}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setReportPage((p) => Math.min(reportTotalPages, p + 1))}
                    disabled={reportPage === reportTotalPages}
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] disabled:opacity-40"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Resolve Confirmation */}
      <ConfirmDialog
        isOpen={!!resolveConfirm}
        onClose={() => setResolveConfirm(null)}
        onConfirm={() => { if (resolveConfirm) { resolveMutation.mutate(resolveConfirm); setResolveConfirm(null); } }}
        title="Resolve Report"
        message="Are you sure you want to resolve this report?"
        confirmLabel="Resolve"
        variant="success"
        isPending={resolveMutation.isPending}
        pendingLabel="Resolving..."
      />

      {/* Add Dispute Modal */}
      <Modal isOpen={isAddDisputeOpen} onClose={() => setIsAddDisputeOpen(false)} title="Add New Dispute / Report">
        <form onSubmit={(e) => { e.preventDefault(); createDisputeMutation.mutate({ userId: addDisputeForm.userId, bookingId: addDisputeForm.bookingId, reason: addDisputeForm.reason, description: addDisputeForm.description, priority: addDisputeForm.priority }); }} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Client *</label>
            <select
              value={addDisputeForm.userId}
              onChange={(e) => setAddDisputeForm({ ...addDisputeForm, userId: e.target.value })}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="">Select a client</option>
              {addDisputeUsers.map((u: any) => (
                <option key={u.id} value={u.id}>{u.name || u.email}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Booking *</label>
            <select
              value={addDisputeForm.bookingId}
              onChange={(e) => setAddDisputeForm({ ...addDisputeForm, bookingId: e.target.value })}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="">Select a booking</option>
              {addDisputeBookings.map((b: any) => (
                <option key={b.id} value={b.id}>
                  {b.client?.name || 'Client'} - {b.service?.name || 'Service'} ({new Date(b.date).toLocaleDateString()})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Reason *</label>
            <input
              type="text"
              value={addDisputeForm.reason}
              onChange={(e) => setAddDisputeForm({ ...addDisputeForm, reason: e.target.value })}
              required
              placeholder="e.g. Service not as described"
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Priority</label>
            <select
              value={addDisputeForm.priority}
              onChange={(e) => setAddDisputeForm({ ...addDisputeForm, priority: e.target.value })}
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Description</label>
            <textarea
              value={addDisputeForm.description}
              onChange={(e) => setAddDisputeForm({ ...addDisputeForm, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 resize-none"
              placeholder="Detailed description of the dispute..."
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsAddDisputeOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createDisputeMutation.isPending}>
              {createDisputeMutation.isPending ? 'Creating...' : 'Create Dispute'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
