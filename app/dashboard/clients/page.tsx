'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Users, CheckCircle2, XCircle, Wallet, UserPlus,
  Search, ChevronLeft, ChevronRight, Copy,
  Phone, Mail, ShieldCheck, Clock, Download,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Client {
  id: string;
  email: string;
  name: string;
  role: string;
  balance: number;
  isEmailVerified: boolean;
  profileImageUrl: string | null;
  phoneNumber: string | null;
  referralCode: string | null;
  createdAt: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ITEMS_PER_PAGE_OPTIONS = [10, 20, 50];

const getInitial = (name?: string) => name?.charAt(0)?.toUpperCase() || '?';

const formatClientDate = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
};

const formatCurrency = (amount: number) => {
  return `₦${(amount || 0).toLocaleString()}`;
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function ClientsPage() {
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState({ name: '', email: '', password: '', phoneNumber: '', role: 'client' });
  const [searchQuery, setSearchQuery] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [deleteConfirm, setDeleteConfirm] = useState<Client | null>(null);

  const queryClient = useQueryClient();

  // Fetch clients
  const { data: clients = [], isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data.filter((user: any) => user.role?.toLowerCase() === 'client');
    },
  });

  // Stats
  const stats = useMemo(() => {
    const all = clients as Client[];
    const verified = all.filter((c) => c.isEmailVerified).length;
    const totalBalance = all.reduce((sum, c) => sum + (c.balance || 0), 0);
    const avgBalance = all.length > 0 ? totalBalance / all.length : 0;
    return {
      total: all.length,
      verified,
      pending: all.length - verified,
      totalBalance,
      avgBalance: Math.round(avgBalance),
    };
  }, [clients]);

  // Recent clients for sidebar
  const recentClients = useMemo(() => {
    return [...(clients as Client[])]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [clients]);

  // Filter
  const { dateFrom, dateTo } = useDashboardStore();
  const filteredClients = useMemo(() => {
    let result = filterByDateRange([...(clients as Client[])], dateFrom, dateTo, 'createdAt' as any);
    if (verifiedFilter === 'verified') result = result.filter((c) => c.isEmailVerified);
    if (verifiedFilter === 'pending') result = result.filter((c) => !c.isEmailVerified);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter((c) =>
        c.name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.phoneNumber?.toLowerCase().includes(q) ||
        c.referralCode?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [clients, verifiedFilter, searchQuery, dateFrom, dateTo]);

  // Pagination
  const totalPages = Math.ceil(filteredClients.length / itemsPerPage);
  const paginatedClients = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredClients.slice(start, start + itemsPerPage);
  }, [filteredClients, currentPage, itemsPerPage]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post('/users', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setShowModal(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiClient.put(`/users/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setShowModal(false);
      setEditingClient(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });

  const resetForm = () => setFormData({ name: '', email: '', password: '', phoneNumber: '', role: 'client' });

  const handleOpenModal = (client?: Client) => {
    if (client) {
      setEditingClient(client);
      setFormData({
        name: client.name || '',
        email: client.email || '',
        password: '',
        phoneNumber: client.phoneNumber || '',
        role: client.role || 'client',
      });
    } else {
      setEditingClient(null);
      resetForm();
    }
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingClient) {
      updateMutation.mutate({
        id: editingClient.id,
        data: { name: formData.name, email: formData.email, phoneNumber: formData.phoneNumber, role: formData.role },
      });
    } else {
      createMutation.mutate({
        name: formData.name, email: formData.email, password: formData.password, phoneNumber: formData.phoneNumber, role: 'client',
      });
    }
  };

  const handleDelete = (client: Client) => {
    setDeleteConfirm(client);
  };

  const handleExportClients = () => {
    const headers = ['Name', 'Email', 'Phone', 'Verified', 'Balance', 'Created Date'];
    const rows = filteredClients.map((c: Client) => [
      c.name || '',
      c.email || '',
      c.phoneNumber || '',
      c.isEmailVerified ? 'Yes' : 'No',
      c.balance ? `\u20a6${c.balance.toLocaleString()}` : '\u20a60',
      formatClientDate(c.createdAt),
    ]);
    downloadCSV('clients-report', headers, rows);
  };

  useRegisterExport('/dashboard/clients', handleExportClients);

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Manage all client accounts on the platform
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportClients}
            className="flex items-center gap-2 bg-white border border-[#795825] text-[#795825] px-4 py-2 rounded-lg text-xs font-semibold hover:bg-[#795825]/5 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-2 bg-[#795825] hover:bg-[#5f4620] text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add Client
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Total Clients</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {stats.total}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#eff4ff] flex items-center justify-center text-[#795825]">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-[#795825]">
            <Users className="w-3.5 h-3.5" />
            <span>All registered clients</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Verified</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {stats.verified}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center text-green-600">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-green-600">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{stats.total > 0 ? Math.round((stats.verified / stats.total) * 100) : 0}% verification rate</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Pending</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {stats.pending}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-amber-600">
            <XCircle className="w-3.5 h-3.5" />
            <span>Awaiting verification</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Total Balance</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {formatCurrency(stats.totalBalance)}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-blue-600">
            <Wallet className="w-3.5 h-3.5" />
            <span>Combined client balance</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Avg. Balance</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {formatCurrency(stats.avgBalance)}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center text-purple-600">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-purple-600">
            <Wallet className="w-3.5 h-3.5" />
            <span>Per client average</span>
          </div>
        </div>
      </div>

      {/* 12-Column Grid: Table + Sidebar */}
      <div className="grid grid-cols-12 gap-6">
        {/* Left: Table Area (9 cols) */}
        <div className="col-span-12 lg:col-span-9 space-y-4">
          {/* Filter Bar */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow">
            <div className="p-4 flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[250px] relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e]" />
                <input
                  type="text"
                  placeholder="Search by name, email, phone, or referral code..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  className="w-full pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#795825] focus:ring-1 focus:ring-[#795825]/20"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={verifiedFilter}
                  onChange={(e) => { setVerifiedFilter(e.target.value); setCurrentPage(1); }}
                  className="bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg px-4 py-2 text-sm text-[#0b1c30] focus:outline-none focus:border-[#795825]"
                >
                  <option value="">All Status</option>
                  <option value="verified">Verified</option>
                  <option value="pending">Pending</option>
                </select>
                {(searchQuery || verifiedFilter) && (
                  <button
                    onClick={() => { setSearchQuery(''); setVerifiedFilter(''); }}
                    className="text-xs text-[#795825] font-semibold hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow overflow-hidden">
            <div className="overflow-x-auto">
              {isLoading ? (
                <div className="text-center py-12 text-[#5f5e5e]">Loading clients...</div>
              ) : paginatedClients.length === 0 ? (
                <div className="text-center py-12 text-[#5f5e5e]">No clients found</div>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="text-left border-b border-[#d2c4b5]/10">
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Client</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Phone</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Referral Code</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider text-right">Balance</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Joined</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2c4b5]/5">
                    {paginatedClients.map((client: Client) => (
                      <tr key={client.id} className="hover:bg-[#B28B53]/5 transition-colors group">
                        {/* Client */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {client.profileImageUrl ? (
                              <img src={client.profileImageUrl} alt={client.name} className="w-9 h-9 rounded-lg object-cover flex-shrink-0" />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-[#eff4ff] flex items-center justify-center flex-shrink-0">
                                <span className="text-xs font-bold text-[#795825]">{getInitial(client.name)}</span>
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-semibold text-[#0b1c30] leading-none">{client.name || 'N/A'}</p>
                              <p className="text-[11px] text-[#5f5e5e] mt-1">{client.email}</p>
                            </div>
                          </div>
                        </td>

                        {/* Phone */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-[#807568]" />
                            <span className="text-xs text-[#5f5e5e]">{client.phoneNumber || '—'}</span>
                          </div>
                        </td>

                        {/* Referral Code */}
                        <td className="px-6 py-4">
                          {client.referralCode ? (
                            <div className="flex items-center gap-1.5">
                              <code className="text-xs font-mono font-semibold text-[#795825] bg-[#795825]/10 px-2 py-0.5 rounded">
                                {client.referralCode}
                              </code>
                              <button
                                onClick={() => navigator.clipboard.writeText(client.referralCode || '')}
                                className="w-5 h-5 rounded flex items-center justify-center text-[#807568] hover:text-[#795825] hover:bg-[#795825]/10 transition-colors"
                                title="Copy referral code"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-[#807568]">—</span>
                          )}
                        </td>

                        {/* Balance */}
                        <td className="px-6 py-4 text-sm font-bold text-[#0b1c30] text-right">
                          {formatCurrency(client.balance || 0)}
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          {client.isEmailVerified ? (
                            <div className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-green-600" />
                              <span className="text-xs font-bold text-green-700">Verified</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <XCircle className="w-4 h-4 text-amber-500" />
                              <span className="text-xs font-bold text-amber-600">Pending</span>
                            </div>
                          )}
                        </td>

                        {/* Joined */}
                        <td className="px-6 py-4 text-sm text-[#5f5e5e]">
                          {formatClientDate(client.createdAt)}
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleOpenModal(client)}
                              className="w-7 h-7 rounded flex items-center justify-center text-[#795825] hover:bg-[#795825]/10 transition-colors"
                              title="Edit"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDelete(client)}
                              className="w-7 h-7 rounded flex items-center justify-center text-[#ba1a1a] hover:bg-[#ba1a1a]/10 transition-colors"
                              title="Delete"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination Footer */}
            <div className="px-6 py-4 flex items-center justify-between border-t border-[#d2c4b5]/10">
              <p className="text-sm text-[#5f5e5e]">
                Showing {filteredClients.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredClients.length)} of {filteredClients.length} clients
              </p>
              <div className="flex items-center gap-2">
                <select
                  value={itemsPerPage}
                  onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                  className="bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg px-3 py-1.5 text-xs text-[#0b1c30] focus:outline-none focus:border-[#795825]"
                >
                  {ITEMS_PER_PAGE_OPTIONS.map((n) => (
                    <option key={n} value={n}>{n} / page</option>
                  ))}
                </select>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="w-8 h-8 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] transition-colors disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                  let page: number;
                  if (totalPages <= 5) page = i + 1;
                  else if (currentPage <= 3) page = i + 1;
                  else if (currentPage >= totalPages - 2) page = totalPages - 4 + i;
                  else page = currentPage - 2 + i;
                  return (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={cn(
                        'w-8 h-8 flex items-center justify-center rounded text-xs font-semibold transition-colors',
                        currentPage === page ? 'bg-[#795825] text-white' : 'border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff]'
                      )}
                    >
                      {page}
                    </button>
                  );
                })}
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="w-8 h-8 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] transition-colors disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar (3 cols) */}
        <div className="col-span-12 lg:col-span-3 space-y-6">
          {/* Verification Status */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow p-5">
            <h4 className="text-sm font-bold text-[#0b1c30] mb-4" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
              Verification Status
            </h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-[#0b1c30]">Verified</span>
                </div>
                <span className="text-sm font-bold text-green-600">{stats.verified}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-amber-500" />
                  <span className="text-sm text-[#0b1c30]">Pending</span>
                </div>
                <span className="text-sm font-bold text-amber-600">{stats.pending}</span>
              </div>
              <div className="mt-2 h-2 bg-[#f0f0f0] rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full transition-all duration-500" style={{ width: `${stats.total > 0 ? (stats.verified / stats.total) * 100 : 0}%` }} />
              </div>
              <p className="text-[11px] text-[#5f5e5e] text-center">
                {stats.total > 0 ? Math.round((stats.verified / stats.total) * 100) : 0}% verified
              </p>
            </div>
          </div>

          {/* Recent Signups */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow p-5">
            <h4 className="text-sm font-bold text-[#0b1c30] mb-4" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
              Recent Signups
            </h4>
            <div className="space-y-3">
              {recentClients.length === 0 ? (
                <p className="text-xs text-[#5f5e5e]">No clients yet</p>
              ) : (
                recentClients.map((client: Client) => (
                  <div key={client.id} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#eff4ff] flex items-center justify-center flex-shrink-0">
                      <span className="text-[10px] font-bold text-[#795825]">{getInitial(client.name)}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#0b1c30] truncate">{client.name || 'N/A'}</p>
                      <p className="text-[10px] text-[#5f5e5e]">{formatClientDate(client.createdAt)}</p>
                    </div>
                    {client.isEmailVerified ? (
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Balance Overview */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow p-5">
            <h4 className="text-sm font-bold text-[#0b1c30] mb-4" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
              Balance Overview
            </h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#5f5e5e]">Total Balance</span>
                <span className="text-sm font-bold text-[#0b1c30]">{formatCurrency(stats.totalBalance)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#5f5e5e]">Avg. Balance</span>
                <span className="text-sm font-bold text-[#0b1c30]">{formatCurrency(stats.avgBalance)}</span>
              </div>
              <div className="pt-2 border-t border-[#d2c4b5]/10">
                <p className="text-[11px] text-[#807568] text-center">
                  Combined wallet balance across all clients
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => { setShowModal(false); setEditingClient(null); resetForm(); }}
        title={editingClient ? 'Edit Client' : 'Add New Client'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#0b1c30] mb-1">Full Name</label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter client name"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0b1c30] mb-1">Email Address</label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="Enter email address"
              required
            />
          </div>
          {!editingClient && (
            <div>
              <label className="block text-sm font-medium text-[#0b1c30] mb-1">Password</label>
              <Input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Enter password (min 6 characters)"
                required={!editingClient}
                minLength={6}
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-[#0b1c30] mb-1">Phone Number</label>
            <Input
              value={formData.phoneNumber}
              onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
              placeholder="Enter phone number"
            />
          </div>
          {editingClient && (
            <div>
              <label className="block text-sm font-medium text-[#0b1c30] mb-1">Role</label>
              <Select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                options={[
                  { value: 'client', label: 'Client' },
                  { value: 'business', label: 'Business' },
                  { value: 'admin', label: 'Admin' },
                  { value: 'support', label: 'Support' },
                  { value: 'marketer', label: 'Marketer' },
                ]}
              />
            </div>
          )}
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              onClick={() => { setShowModal(false); setEditingClient(null); resetForm(); }}
              variant="outline"
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="flex-1 bg-[#795825] hover:bg-[#5f4620] text-white"
            >
              {createMutation.isPending || updateMutation.isPending
                ? 'Saving...'
                : editingClient ? 'Update Client' : 'Create Client'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { if (deleteConfirm) { deleteMutation.mutate(deleteConfirm.id); setDeleteConfirm(null); } }}
        title="Delete Client"
        message={`Are you sure you want to delete ${deleteConfirm?.name}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        isPending={deleteMutation.isPending}
        pendingLabel="Deleting..."
      />
    </div>
  );
}
