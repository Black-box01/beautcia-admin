'use client';

import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import {
  FileText, Search, Filter, Download, ChevronLeft, ChevronRight,
  RefreshCw, Shield, Activity, Users, Calendar, X, Eye,
  LogIn, Plus, Trash2, Edit, ChevronDown, ChevronUp, Clock,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface AuditLog {
  id: string;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  description: string;
  details: Record<string, any>;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Summary {
  total: number;
  today: number;
  thisWeek: number;
  uniqueUsers: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const actionIcons: Record<string, React.ElementType> = {
  CREATE: Plus,
  UPDATE: Edit,
  DELETE: Trash2,
  LOGIN: LogIn,
  LOGOUT: LogIn,
  EXPORT: Download,
};

const actionColors: Record<string, string> = {
  CREATE: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  UPDATE: 'bg-blue-50 text-blue-600 border-blue-200',
  DELETE: 'bg-red-50 text-red-600 border-red-200',
  LOGIN: 'bg-violet-50 text-violet-600 border-violet-200',
  LOGOUT: 'bg-gray-50 text-gray-600 border-gray-200',
  EXPORT: 'bg-amber-50 text-amber-600 border-amber-200',
};

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatFullDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AuditLogsPage() {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const limit = 25;

  // Fetch audit logs
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['audit-logs', search, actionFilter, entityFilter, startDate, endDate, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (actionFilter) params.set('action', actionFilter);
      if (entityFilter) params.set('entity', entityFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      params.set('page', String(page));
      params.set('limit', String(limit));
      const res = await apiClient.get(`/audit-log?${params.toString()}`);
      return res.data;
    },
  });

  // Fetch filter options
  const { data: filterData } = useQuery({
    queryKey: ['audit-log-filters'],
    queryFn: async () => {
      const res = await apiClient.get('/audit-log/filters');
      return res.data.data;
    },
  });

  const logs: AuditLog[] = data?.data || [];
  const pagination: PaginationInfo = data?.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 };
  const summary: Summary = data?.summary || { total: 0, today: 0, thisWeek: 0, uniqueUsers: 0 };

  const hasActiveFilters = search || actionFilter || entityFilter || startDate || endDate;

  const clearFilters = () => {
    setSearch('');
    setActionFilter('');
    setEntityFilter('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  // CSV export
  const handleExport = () => {
    const headers = ['Timestamp', 'User', 'Email', 'Action', 'Entity', 'Entity ID', 'Description', 'IP Address'];
    const rows = logs.map((log) => [
      formatFullDate(log.createdAt),
      log.userName || log.userEmail || 'System',
      log.userEmail || '',
      log.action,
      log.entity || '',
      log.entityId || '',
      log.description,
      log.ipAddress || '',
    ]);
    downloadCSV('audit-logs', headers, rows);
  };

  const kpiCards = [
    { title: 'Total Logs', value: summary.total, icon: FileText, color: '#B28B53' },
    { title: 'Today', value: summary.today, icon: Calendar, color: '#795825' },
    { title: 'This Week', value: summary.thisWeek, icon: Activity, color: '#9A7540' },
    { title: 'Unique Users', value: summary.uniqueUsers, icon: Users, color: '#5f410f' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0b1c30]">Audit Logs</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">
            Track every action performed across the admin dashboard.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => refetch()}
            className="flex items-center gap-2 px-4 py-2 border border-[#d2c4b5]/30 rounded-lg text-xs font-semibold text-[#5f5e5e] hover:border-[#795825] hover:text-[#795825] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            onClick={handleExport}
            disabled={logs.length === 0}
            className="flex items-center gap-2 bg-[#795825] text-white px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wide hover:bg-[#5f410f] transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 rounded-lg" style={{ backgroundColor: card.color + '15' }}>
                  <Icon className="w-4 h-4" style={{ color: card.color }} />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5f5e5e]">{card.title}</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">{card.value.toLocaleString()}</p>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#d2c4b5]/10 card-shadow">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e]" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by user, action, entity, description..."
              className="w-full pl-10 pr-4 py-2.5 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none transition-all"
            />
          </div>

          {/* Action Filter */}
          <div className="relative">
            <select
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
              className="appearance-none pl-3 pr-9 py-2.5 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none bg-white"
            >
              <option value="">All Actions</option>
              {(filterData?.actions || []).map((a: string) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#5f5e5e] pointer-events-none" />
          </div>

          {/* Entity Filter */}
          <div className="relative">
            <select
              value={entityFilter}
              onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}
              className="appearance-none pl-3 pr-9 py-2.5 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none bg-white"
            >
              <option value="">All Entities</option>
              {(filterData?.entities || []).map((e: string) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
            <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#5f5e5e] pointer-events-none" />
          </div>

          {/* Date Range */}
          <input
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
            className="py-2.5 px-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none"
            placeholder="From"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
            className="py-2.5 px-3 border border-[#d2c4b5]/30 rounded-lg text-sm text-[#0b1c30] focus:border-[#795825] outline-none"
            placeholder="To"
          />

          {/* Clear */}
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-[#795825] hover:text-[#5f410f] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="w-5 h-5 text-[#795825] animate-spin" />
            <span className="ml-3 text-sm text-[#5f5e5e]">Loading audit logs...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Shield className="w-10 h-10 text-[#d2c4b5] mb-3" />
            <p className="text-sm font-semibold text-[#0b1c30]">No audit logs found</p>
            <p className="text-xs text-[#5f5e5e] mt-1">
              {hasActiveFilters ? 'Try adjusting your filters.' : 'Actions will appear here as they are performed.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#f8f9ff] border-b border-[#d2c4b5]/20">
                  <tr>
                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e]">Timestamp</th>
                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e]">User</th>
                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e]">Action</th>
                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e]">Entity</th>
                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e]">Description</th>
                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e]">IP Address</th>
                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wide text-[#5f5e5e] w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d2c4b5]/10">
                  {logs.map((log) => {
                    const ActionIcon = actionIcons[log.action] || Activity;
                    const actionColorClass = actionColors[log.action] || 'bg-gray-50 text-gray-600 border-gray-200';
                    const isExpanded = expandedRow === log.id;

                    return (
                      <React.Fragment key={log.id}>
                        <tr
                          className="hover:bg-[#f8f9ff]/50 cursor-pointer transition-colors"
                          onClick={() => setExpandedRow(isExpanded ? null : log.id)}
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <Clock className="w-3.5 h-3.5 text-[#5f5e5e]" />
                              <div>
                                <p className="text-sm text-[#0b1c30]">{timeAgo(log.createdAt)}</p>
                                <p className="text-[10px] text-[#807568]">{formatFullDate(log.createdAt)}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div>
                              <p className="text-sm font-medium text-[#0b1c30]">{log.userName || 'System'}</p>
                              <p className="text-[10px] text-[#807568]">{log.userEmail || ''}</p>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border', actionColorClass)}>
                              <ActionIcon className="w-3 h-3" />
                              {log.action}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="text-sm text-[#0b1c30]">{log.entity || '—'}</span>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-sm text-[#0b1c30] max-w-xs truncate">{log.description}</p>
                          </td>
                          <td className="px-5 py-4">
                            <span className="text-xs text-[#5f5e5e] font-mono">{log.ipAddress || '—'}</span>
                          </td>
                          <td className="px-5 py-4">
                            {isExpanded ? <ChevronUp className="w-4 h-4 text-[#5f5e5e]" /> : <ChevronDown className="w-4 h-4 text-[#5f5e5e]" />}
                          </td>
                        </tr>

                        {/* Expanded Details */}
                        {isExpanded && (
                          <tr>
                            <td colSpan={7} className="px-5 py-4 bg-[#f8f9ff]/30">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase text-[#807568] mb-1">Log ID</p>
                                  <p className="text-xs text-[#0b1c30] font-mono">{log.id}</p>
                                </div>
                                {log.entityId && (
                                  <div>
                                    <p className="text-[10px] font-semibold uppercase text-[#807568] mb-1">Entity ID</p>
                                    <p className="text-xs text-[#0b1c30] font-mono">{log.entityId}</p>
                                  </div>
                                )}
                                {log.userAgent && (
                                  <div>
                                    <p className="text-[10px] font-semibold uppercase text-[#807568] mb-1">User Agent</p>
                                    <p className="text-xs text-[#0b1c30] truncate max-w-sm" title={log.userAgent}>{log.userAgent}</p>
                                  </div>
                                )}
                                {log.details && Object.keys(log.details).length > 0 && (
                                  <div className="md:col-span-3">
                                    <p className="text-[10px] font-semibold uppercase text-[#807568] mb-1">Details</p>
                                    <pre className="text-xs text-[#0b1c30] bg-white p-3 rounded-lg border border-[#d2c4b5]/20 overflow-x-auto max-h-40">
                                      {JSON.stringify(log.details, null, 2)}
                                    </pre>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-4 border-t border-[#d2c4b5]/20 bg-[#f8f9ff]/30">
                <p className="text-xs text-[#5f5e5e]">
                  Showing <span className="font-semibold text-[#0b1c30]">{((page - 1) * limit) + 1}</span> to{' '}
                  <span className="font-semibold text-[#0b1c30]">{Math.min(page * limit, pagination.total)}</span> of{' '}
                  <span className="font-semibold text-[#0b1c30]">{pagination.total.toLocaleString()}</span> entries
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#d2c4b5]/30 text-[#5f5e5e] hover:border-[#795825] hover:text-[#795825] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Previous
                  </button>
                  <span className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#795825] text-white">
                    {page} / {pagination.totalPages}
                  </span>
                  <button
                    onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
                    disabled={page === pagination.totalPages}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#d2c4b5]/30 text-[#5f5e5e] hover:border-[#795825] hover:text-[#795825] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
