'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import {
  Wallet,
  TrendingUp,
  Clock,
  CheckCircle2,
  PiggyBank,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Percent,
  X,
  Calendar,
  Download,
  RefreshCw,
  CheckCircle,
  XCircle,
  Edit,
  Plus,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Transaction {
  id: string;
  userId: string;
  amount: number;
  type: string;
  status: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  userName?: string;
  userEmail?: string;
}

interface Withdrawal {
  id: string;
  businessId: string;
  amount: number;
  status: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
  createdAt: string;
  business?: { name: string; email?: string; phone?: string; balance?: number; id?: string };
}

interface WithdrawalFormValues {
  id: string;
  businessId: string;
  amount: string;
  status: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatNaira = (amount: number): string => `₦${amount.toLocaleString()}`;
const formatDate = (d: string) =>
  new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const formatTime = (d: string) =>
  new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

const statusColors: Record<string, string> = {
  completed: 'bg-emerald-50 text-emerald-700',
  approved: 'bg-emerald-50 text-emerald-700',
  pending: 'bg-amber-50 text-amber-700',
  failed: 'bg-red-50 text-red-700',
  declined: 'bg-red-50 text-red-700',
  processing: 'bg-blue-50 text-blue-700',
};

const typeLabels: Record<string, string> = {
  payment: 'Booking Payment',
  payout: 'Vendor Payout',
  earning: 'Platform Earnings',
  refund: 'Refund',
  withdrawal: 'Withdrawal',
};

const typeIcons: Record<string, React.ElementType> = {
  payment: ArrowDownLeft,
  payout: ArrowUpRight,
  earning: Percent,
  refund: ArrowDownLeft,
  withdrawal: ArrowUpRight,
};

const typeIconBg: Record<string, string> = {
  payment: 'bg-[#B28B53]/10 text-[#795825]',
  payout: 'bg-amber-50 text-[#B28B53]',
  earning: 'bg-slate-100 text-slate-500',
  refund: 'bg-red-50 text-red-500',
  withdrawal: 'bg-amber-50 text-[#B28B53]',
};

const tabs = ['All Transactions', 'Payouts', 'Platform Earnings', 'Wallets', 'Payment Methods'];

// ─── Component ───────────────────────────────────────────────────────────────

export default function PaymentsPage() {
  const [activeTab, setActiveTab] = useState('All Transactions');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 10;

  // Withdrawals state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<Withdrawal | null>(null);
  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutStatusFilter, setPayoutStatusFilter] = useState('');
  const [payoutPage, setPayoutPage] = useState(1);
  const [actionConfirm, setActionConfirm] = useState<{ type: 'approve' | 'decline'; withdrawal: Withdrawal } | null>(null);

  // Add Payment state
  const [isAddPaymentOpen, setIsAddPaymentOpen] = useState(false);
  const [addPaymentForm, setAddPaymentForm] = useState({ userId: '', amount: '', type: 'credit', description: '' });
  const [addPaymentUsers, setAddPaymentUsers] = useState<any[]>([]);

  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm<WithdrawalFormValues>();
  const { user } = useAuthStore();
  const role = user?.role?.toLowerCase() || '';
  const isSuperAdmin = role === 'super_admin';

  const createPaymentMutation = useMutation({
    mutationFn: async (data: { userId: string; amount: number; type: string; description?: string }) => {
      const res = await apiClient.post('/transactions/admin', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      setIsAddPaymentOpen(false);
      setAddPaymentForm({ userId: '', amount: '', type: 'credit', description: '' });
    },
  });

  useEffect(() => {
    if (isAddPaymentOpen) {
      apiClient.get('/users?role=client').then(res => setAddPaymentUsers(res.data || [])).catch(() => {});
    }
  }, [isAddPaymentOpen]);

  // Fetch transactions
  const { data: transactions = [] } = useQuery<Transaction[]>({
    queryKey: ['admin-transactions'],
    queryFn: async () => {
      const res = await apiClient.get('/transactions');
      return Array.isArray(res.data) ? res.data : res.data?.data || [];
    },
  });

  // Fetch withdrawals
  const { data: withdrawals = [], isLoading: withdrawalsLoading, refetch: refetchWithdrawals } = useQuery<Withdrawal[]>({
    queryKey: ['admin-withdrawals'],
    queryFn: async () => {
      const res = await apiClient.get('/withdrawals');
      return Array.isArray(res.data) ? res.data : res.data?.data || [];
    },
  });

  // Withdrawal mutations
  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.post(`/withdrawals/approve/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] });
    },
  });

  const declineMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.post(`/withdrawals/decline/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: WithdrawalFormValues) => {
      const { id, amount, ...rest } = data;
      const updateData = { ...rest, amount: parseFloat(amount) };
      const response = await apiClient.put(`/withdrawals/${id}`, updateData);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] });
      setIsEditModalOpen(false);
      setSelectedWithdrawal(null);
    },
  });

  useEffect(() => {
    if (isEditModalOpen && selectedWithdrawal) {
      reset({
        id: selectedWithdrawal.id,
        businessId: selectedWithdrawal.businessId,
        amount: String(selectedWithdrawal.amount),
        status: selectedWithdrawal.status,
        accountName: selectedWithdrawal.accountName,
        accountNumber: selectedWithdrawal.accountNumber,
        bankName: selectedWithdrawal.bankName,
      });
    }
  }, [isEditModalOpen, selectedWithdrawal, reset]);

  const handleEditWithdrawal = (w: Withdrawal) => {
    if (!isSuperAdmin) return;
    setSelectedWithdrawal(w);
    setIsEditModalOpen(true);
  };

  const onUpdateSubmit = (data: WithdrawalFormValues) => {
    if (!isSuperAdmin) return;
    updateMutation.mutate(data);
  };

  const handleApprove = (w: Withdrawal) => {
    if (!isSuperAdmin) return;
    setActionConfirm({ type: 'approve', withdrawal: w });
  };

  const handleDecline = (w: Withdrawal) => {
    if (!isSuperAdmin) return;
    setActionConfirm({ type: 'decline', withdrawal: w });
  };

  // ─── Computed Metrics ───────────────────────────────────────────────────

  const metrics = useMemo(() => {
    const completed = transactions.filter((t) => t.status === 'completed');
    const totalVolume = completed.reduce((s, t) => s + (t.amount || 0), 0);
    const earnings = totalVolume * 0.1;
    const pendingPayouts = withdrawals.filter((w) => w.status === 'pending').reduce((s, w) => s + w.amount, 0);
    const completedPayouts = withdrawals.filter((w) => w.status === 'completed' || w.status === 'approved').reduce((s, w) => s + w.amount, 0);
    const pendingCount = withdrawals.filter((w) => w.status === 'pending').length;
    return {
      totalVolume,
      earnings,
      pendingPayouts,
      completedPayouts,
      pendingCount,
      totalTransactions: transactions.length,
    };
  }, [transactions, withdrawals]);

  // Total vendor wallet balance from withdrawal data (sum of unique businesses' balances)
  const totalVendorBalance = useMemo(() => {
    const seen = new Set<string>();
    return withdrawals.reduce((sum, w) => {
      const bizId = w.business?.id || w.businessId;
      if (seen.has(bizId)) return sum;
      seen.add(bizId);
      return sum + (w.business?.balance ?? 0);
    }, 0);
  }, [withdrawals]);

  // ─── Filtered Transactions ──────────────────────────────────────────────

  const { dateFrom, dateTo } = useDashboardStore();
  const filtered = useMemo(() => {
    let items = filterByDateRange([...transactions], dateFrom, dateTo, 'createdAt' as any);
    if (activeTab === 'Payouts') items = items.filter((t) => t.type === 'payout' || t.type === 'withdrawal');
    else if (activeTab === 'Platform Earnings') items = items.filter((t) => t.type === 'earning');
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.userName?.toLowerCase().includes(q) ||
          t.type?.toLowerCase().includes(q) ||
          t.description?.toLowerCase().includes(q),
      );
    }
    if (typeFilter) items = items.filter((t) => t.type === typeFilter);
    if (statusFilter) items = items.filter((t) => t.status === statusFilter);
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [transactions, activeTab, searchQuery, typeFilter, statusFilter, dateFrom, dateTo]);

  const totalPages = Math.ceil(filtered.length / perPage);
  const paginated = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

  const handleExportTransactions = () => {
    const headers = ['Date', 'User', 'Type', 'Amount', 'Status', 'Description'];
    const rows = filtered.map((t: Transaction) => [
      formatDate(t.createdAt),
      t.userName || t.userEmail || '',
      typeLabels[t.type] || t.type || '',
      t.amount ? `\u20a6${t.amount.toLocaleString()}` : '',
      t.status || '',
      t.description || '',
    ]);
    downloadCSV('payments-report', headers, rows);
  };

  useRegisterExport('/dashboard/payments', handleExportTransactions);

  // ─── Filtered Withdrawals (for Payouts tab) ─────────────────────────────

  const filteredWithdrawals = useMemo(() => {
    let items = [...withdrawals];
    if (payoutStatusFilter) items = items.filter((w) => w.status === payoutStatusFilter);
    if (payoutSearch) {
      const q = payoutSearch.toLowerCase();
      items = items.filter(
        (w) =>
          w.id.toLowerCase().includes(q) ||
          w.business?.name?.toLowerCase().includes(q) ||
          w.accountName?.toLowerCase().includes(q) ||
          w.bankName?.toLowerCase().includes(q) ||
          w.accountNumber?.toLowerCase().includes(q),
      );
    }
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [withdrawals, payoutStatusFilter, payoutSearch]);

  const payoutTotalPages = Math.ceil(filteredWithdrawals.length / perPage);
  const paginatedWithdrawals = filteredWithdrawals.slice((payoutPage - 1) * perPage, payoutPage * perPage);

  return (
    <div className="space-y-8">
      {/* ── Page Header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#795825]">Payments</h2>
          <p className="text-slate-500 text-sm mt-1">Monitor transactions, payouts and platform earnings</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAddPaymentOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium hover:from-[#9A7540] hover:to-[#795825] transition-all shadow-md shadow-[#B28B53]/20"
          >
            <Plus className="w-4 h-4" />
            Add Payment
          </button>
          <div className="flex items-center gap-2 bg-white rounded-full px-4 py-2 border border-slate-200 shadow-sm">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-medium text-slate-700">
              {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          </div>
          <button
            onClick={handleExportTransactions}
            className="bg-[#795825] hover:bg-[#B28B53] text-white text-xs font-medium px-5 py-2.5 rounded-lg flex items-center gap-2 shadow-sm transition-all"
          >
            <Download className="w-4 h-4" /> Export Report
          </button>
        </div>
      </div>

      {/* ── Summary KPI Cards ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6">
        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm hover:border-[#B28B53]/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-[#B28B53]/15 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-[#795825]" />
            </div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Volume</span>
          </div>
          <h3 className="text-xl font-bold text-slate-900">{formatNaira(metrics.totalVolume)}</h3>
          <div className="flex items-center gap-1 text-emerald-600 mt-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span className="text-[11px] font-bold">18.3%</span>
            <span className="text-slate-400 text-[11px] ml-1">vs last week</span>
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm hover:border-[#B28B53]/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-[#B28B53]/10 flex items-center justify-center">
              <PiggyBank className="w-5 h-5 text-[#B28B53]" />
            </div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Earnings (10%)</span>
          </div>
          <h3 className="text-xl font-bold text-slate-900">{formatNaira(metrics.earnings)}</h3>
          <div className="flex items-center gap-1 text-emerald-600 mt-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span className="text-[11px] font-bold">18.3%</span>
            <span className="text-slate-400 text-[11px] ml-1">vs last week</span>
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm hover:border-[#B28B53]/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center">
              <Clock className="w-5 h-5 text-red-500" />
            </div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Payouts</span>
          </div>
          <h3 className="text-xl font-bold text-slate-900">{formatNaira(metrics.pendingPayouts)}</h3>
          <p className="text-[11px] text-slate-400 mt-1">Across {metrics.pendingCount} vendors</p>
        </div>

        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm hover:border-[#B28B53]/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Completed Payouts</span>
          </div>
          <h3 className="text-xl font-bold text-slate-900">{formatNaira(metrics.completedPayouts)}</h3>
          <div className="flex items-center gap-1 text-emerald-600 mt-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span className="text-[11px] font-bold">22.5%</span>
            <span className="text-slate-400 text-[11px] ml-1">vs last week</span>
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm hover:border-[#B28B53]/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-slate-600" />
            </div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Available Balance</span>
          </div>
          <h3 className="text-xl font-bold text-slate-900">{formatNaira(totalVendorBalance)}</h3>
          <p className="text-[11px] text-slate-400 mt-1">Across vendor wallets</p>
        </div>
      </div>

      {/* ── Main Content Area ────────────────────────────────────────────── */}
      <div className="flex gap-6 items-start">
        {/* Left: Table Area */}
        <div className="flex-1 min-w-0">
          {/* Tabs */}
          <div className="flex items-center gap-8 border-b border-slate-200 mb-6 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => { setActiveTab(tab); setCurrentPage(1); }}
                className={cn(
                  'pb-3 text-xs font-semibold whitespace-nowrap transition-colors border-b-2',
                  activeTab === tab
                    ? 'text-[#795825] border-[#795825]'
                    : 'text-slate-500 border-transparent hover:text-slate-700',
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* ── Payouts Tab: Withdrawal Requests ─────────────────────────── */}
          {activeTab === 'Payouts' && (
            <div className="mb-8">
              {/* Pending Withdrawal Requests */}
              {withdrawals.filter((w) => w.status === 'pending').length > 0 && isSuperAdmin && (
                <div className="bg-white rounded-xl border border-amber-200 p-5 mb-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Clock className="w-5 h-5 text-amber-500" />
                      <h4 className="text-sm font-bold text-slate-900">Pending Withdrawal Requests</h4>
                      <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        {withdrawals.filter((w) => w.status === 'pending').length}
                      </span>
                    </div>
                    <button
                      onClick={() => refetchWithdrawals()}
                      className="flex items-center gap-1.5 text-xs text-[#795825] font-semibold hover:underline"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Refresh
                    </button>
                  </div>
                  <div className="space-y-3">
                    {withdrawals
                      .filter((w) => w.status === 'pending')
                      .map((w) => (
                        <div key={w.id} className="flex items-center justify-between p-4 bg-amber-50/50 rounded-lg border border-amber-100">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-900 text-sm">{w.business?.name || 'Unknown Business'}</p>
                              <button
                                onClick={() => handleEditWithdrawal(w)}
                                className="text-blue-500 hover:text-blue-700 transition-colors"
                                title="Edit"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {formatNaira(w.amount)} to {w.accountName} • {w.bankName} • {w.accountNumber}
                            </p>
                            <p className="text-[10px] text-slate-400 mt-0.5">{formatDate(w.createdAt)}</p>
                            <div className="flex items-center gap-3 mt-1.5">
                              <span className="text-[10px] font-semibold text-slate-500">
                                Wallet: {formatNaira(w.business?.balance ?? 0)}
                              </span>
                              <span className={cn(
                                'text-[10px] font-bold px-1.5 py-0.5 rounded',
                                (w.business?.balance ?? 0) >= 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-red-50 text-red-700'
                              )}>
                                {(w.business?.balance ?? 0) >= 0 ? 'Eligible' : 'Insufficient'}
                              </span>
                            </div>
                          </div>
                          <div className="flex gap-2 ml-4">
                            <button
                              onClick={() => handleApprove(w)}
                              disabled={approveMutation.isPending}
                              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <CheckCircle className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button
                              onClick={() => handleDecline(w)}
                              disabled={declineMutation.isPending}
                              className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Decline
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* All Withdrawals Table */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-4">
                  <h4 className="text-sm font-bold text-slate-900">All Withdrawal Requests</h4>
                  <div className="flex-1 min-w-[200px] relative ml-auto">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search withdrawals..."
                      value={payoutSearch}
                      onChange={(e) => { setPayoutSearch(e.target.value); setPayoutPage(1); }}
                      className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20"
                    />
                  </div>
                  <select
                    value={payoutStatusFilter}
                    onChange={(e) => { setPayoutStatusFilter(e.target.value); setPayoutPage(1); }}
                    className="border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#B28B53]"
                  >
                    <option value="">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="declined">Declined</option>
                  </select>
                </div>

                {withdrawalsLoading ? (
                  <div className="text-center py-12 text-slate-400 text-sm">Loading withdrawals...</div>
                ) : (
                  <>
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/50">
                          {['Business', 'Amount', 'Wallet Balance', 'Account', 'Bank', 'Status', 'Date', ...(isSuperAdmin ? ['Actions'] : [])].map((h) => (
                            <th key={h} className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedWithdrawals.length === 0 ? (
                          <tr>
                            <td colSpan={isSuperAdmin ? 8 : 7} className="px-6 py-12 text-center text-slate-400 text-sm">
                              No withdrawal requests found
                            </td>
                          </tr>
                        ) : (
                          paginatedWithdrawals.map((w) => (
                            <tr key={w.id} className="hover:bg-slate-50 transition-colors">
                              <td className="px-5 py-3">
                                <p className="text-sm font-medium text-slate-900">{w.business?.name || 'N/A'}</p>
                              </td>
                              <td className="px-5 py-3 text-sm font-bold text-slate-900">{formatNaira(w.amount)}</td>
                              <td className="px-5 py-3">
                                <p className="text-sm font-semibold text-slate-900">{formatNaira(w.business?.balance ?? 0)}</p>
                              </td>
                              <td className="px-5 py-3">
                                <p className="text-xs text-slate-700">{w.accountName}</p>
                                <p className="text-[10px] text-slate-400 font-mono">{w.accountNumber}</p>
                              </td>
                              <td className="px-5 py-3 text-sm text-slate-600">{w.bankName}</td>
                              <td className="px-5 py-3">
                                <span className={cn(
                                  'px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider',
                                  statusColors[w.status] || statusColors.pending,
                                )}>
                                  {w.status}
                                </span>
                              </td>
                              <td className="px-5 py-3">
                                <p className="text-xs text-slate-700">{formatDate(w.createdAt)}</p>
                              </td>
                              {isSuperAdmin && (
                                <td className="px-5 py-3">
                                  <div className="flex items-center gap-1">
                                    {w.status === 'pending' && (
                                      <>
                                        <button
                                          onClick={() => handleApprove(w)}
                                          disabled={approveMutation.isPending}
                                          className="w-7 h-7 rounded flex items-center justify-center text-emerald-600 hover:bg-emerald-50 transition-colors disabled:opacity-50"
                                          title="Approve"
                                        >
                                          <CheckCircle2 className="w-4 h-4" />
                                        </button>
                                        <button
                                          onClick={() => handleDecline(w)}
                                          disabled={declineMutation.isPending}
                                          className="w-7 h-7 rounded flex items-center justify-center text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50"
                                          title="Decline"
                                        >
                                          <XCircle className="w-4 h-4" />
                                        </button>
                                      </>
                                    )}
                                    <button
                                      onClick={() => handleEditWithdrawal(w)}
                                      className="w-7 h-7 rounded flex items-center justify-center text-blue-500 hover:bg-blue-50 transition-colors"
                                      title="Edit"
                                    >
                                      <Edit className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>

                    {/* Pagination */}
                    {filteredWithdrawals.length > 0 && (
                      <div className="px-5 py-3 flex justify-between items-center border-t border-slate-100">
                        <p className="text-xs text-slate-500">
                          Showing {(payoutPage - 1) * perPage + 1} to {Math.min(payoutPage * perPage, filteredWithdrawals.length)} of {filteredWithdrawals.length}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPayoutPage((p) => Math.max(1, p - 1))}
                            disabled={payoutPage === 1}
                            className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          {Array.from({ length: Math.min(payoutTotalPages, 5) }, (_, i) => {
                            let page: number;
                            if (payoutTotalPages <= 5) page = i + 1;
                            else if (payoutPage <= 3) page = i + 1;
                            else if (payoutPage >= payoutTotalPages - 2) page = payoutTotalPages - 4 + i;
                            else page = payoutPage - 2 + i;
                            return (
                              <button
                                key={page}
                                onClick={() => setPayoutPage(page)}
                                className={cn(
                                  'w-7 h-7 flex items-center justify-center rounded text-xs font-semibold transition-colors',
                                  payoutPage === page ? 'bg-[#795825] text-white' : 'text-slate-500 hover:bg-slate-50',
                                )}
                              >
                                {page}
                              </button>
                            );
                          })}
                          <button
                            onClick={() => setPayoutPage((p) => Math.min(payoutTotalPages, p + 1))}
                            disabled={payoutPage === payoutTotalPages}
                            className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── Transactions Table (for non-Payouts tabs) ────────────────── */}
          {activeTab !== 'Payouts' && (
            <>
              {/* Filters */}
              <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-wrap items-center gap-4 mb-6 shadow-sm">
                <div className="flex-1 min-w-[240px] relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by transaction ID, vendor or client..."
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                    className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53] transition-all"
                  />
                </div>
                <select
                  value={typeFilter}
                  onChange={(e) => { setTypeFilter(e.target.value); setCurrentPage(1); }}
                  className="border border-slate-200 rounded-lg px-4 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#B28B53]"
                >
                  <option value="">All Types</option>
                  <option value="payment">Booking Payment</option>
                  <option value="payout">Vendor Payout</option>
                  <option value="earning">Platform Earnings</option>
                  <option value="refund">Refund</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                  className="border border-slate-200 rounded-lg px-4 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#B28B53]"
                >
                  <option value="">All Statuses</option>
                  <option value="completed">Completed</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="processing">Processing</option>
                </select>
                {(searchQuery || typeFilter || statusFilter) && (
                  <button
                    onClick={() => { setSearchQuery(''); setTypeFilter(''); setStatusFilter(''); }}
                    className="text-[#795825] text-xs font-medium hover:underline px-2"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Table */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/50">
                      {['Transaction ID', 'Type', 'From / To', 'Amount', 'Status', 'Date & Time'].map((h) => (
                        <th key={h} className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-16 text-center text-slate-400 text-sm">
                          No transactions found
                        </td>
                      </tr>
                    ) : (
                      paginated.map((tx) => {
                        const Icon = typeIcons[tx.type] || ArrowDownLeft;
                        const iconBg = typeIconBg[tx.type] || 'bg-slate-100 text-slate-500';
                        const isSelected = selectedTx?.id === tx.id;
                        return (
                          <tr
                            key={tx.id}
                            onClick={() => setSelectedTx(isSelected ? null : tx)}
                            className={cn(
                              'cursor-pointer transition-colors',
                              isSelected
                                ? 'bg-[#795825]/5 border-l-4 border-[#795825]'
                                : 'hover:bg-slate-50 border-l-4 border-transparent',
                            )}
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <div className={cn('w-8 h-8 rounded-full flex items-center justify-center', iconBg)}>
                                  <Icon className="w-4 h-4" />
                                </div>
                                <span className={cn('text-sm', isSelected ? 'font-semibold text-slate-900' : 'text-slate-700')}>
                                  {tx.id.slice(0, 14).toUpperCase()}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-500">
                              {typeLabels[tx.type] || tx.type}
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-700">
                              {tx.userName || '—'}
                            </td>
                            <td className="px-6 py-4 text-sm font-bold text-slate-900">
                              {formatNaira(tx.amount)}
                            </td>
                            <td className="px-6 py-4">
                              <span className={cn(
                                'px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider',
                                statusColors[tx.status] || statusColors.pending,
                              )}>
                                {tx.status}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-sm text-slate-700">{formatDate(tx.createdAt)}</div>
                              <div className="text-[11px] text-slate-400">{formatTime(tx.createdAt)}</div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>

                {/* Pagination */}
                {filtered.length > 0 && (
                  <div className="px-6 py-4 flex justify-between items-center border-t border-slate-100">
                    <p className="text-sm text-slate-500">
                      Showing {(currentPage - 1) * perPage + 1} to {Math.min(currentPage * perPage, filtered.length)} of {filtered.length} transactions
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                        const page = i + 1;
                        return (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={cn(
                              'w-8 h-8 rounded-lg text-xs font-bold transition-colors',
                              currentPage === page
                                ? 'bg-[#795825] text-white'
                                : 'text-slate-500 hover:bg-slate-50',
                            )}
                          >
                            {page}
                          </button>
                        );
                      })}
                      {totalPages > 5 && <span className="px-1 text-slate-400">...</span>}
                      <button
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* ── Right Sidebar: Transaction Details ─────────────────────────── */}
        {selectedTx && activeTab !== 'Payouts' && (
          <aside className="w-[380px] shrink-0 sticky top-4 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center">
              <h4 className="text-base font-semibold text-slate-900">Transaction Details</h4>
              <button onClick={() => setSelectedTx(null)} className="p-1 hover:bg-slate-100 rounded-full transition-colors">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="p-6 space-y-8 max-h-[calc(100vh-200px)] overflow-y-auto">
              <div className="flex justify-between items-center">
                <span className="bg-[#B28B53]/10 text-[#795825] px-3 py-1 rounded-full text-xs font-bold">
                  {selectedTx.id.slice(0, 14).toUpperCase()}
                </span>
                <span className={cn('px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider', statusColors[selectedTx.status] || statusColors.pending)}>
                  {selectedTx.status}
                </span>
              </div>
              <section>
                <h5 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Transaction Overview</h5>
                <div className="space-y-4">
                  {[
                    { label: 'Type', value: typeLabels[selectedTx.type] || selectedTx.type },
                    { label: 'Amount', value: formatNaira(selectedTx.amount), bold: true },
                    { label: 'Description', value: selectedTx.description || '—' },
                    { label: 'Paid On', value: `${formatDate(selectedTx.createdAt)} • ${formatTime(selectedTx.createdAt)}` },
                  ].map((row) => (
                    <div key={row.label} className="flex justify-between">
                      <span className="text-sm text-slate-500">{row.label}</span>
                      <span className={cn('text-sm', row.bold ? 'font-bold text-slate-900' : 'font-medium text-slate-700')}>{row.value}</span>
                    </div>
                  ))}
                </div>
              </section>
              <section className="bg-slate-50 p-4 rounded-xl">
                <h5 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Payment Breakdown</h5>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Service Price</span>
                    <span className="text-sm text-slate-700">{formatNaira(selectedTx.amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Beautcia Fee (10%)</span>
                    <span className="text-sm text-red-600">- {formatNaira(selectedTx.amount * 0.1)}</span>
                  </div>
                  <div className="flex justify-between pt-3 border-t border-slate-200">
                    <span className="text-xs font-bold text-slate-700 uppercase">Vendor Payout</span>
                    <span className="text-base font-semibold text-[#795825]">{formatNaira(selectedTx.amount * 0.9)}</span>
                  </div>
                </div>
              </section>
              <section>
                <h5 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Related Information</h5>
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#B28B53] to-[#795825] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                      {selectedTx.userName ? selectedTx.userName.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400 uppercase font-medium">Client</p>
                      <p className="text-xs font-medium text-slate-900">{selectedTx.userName || 'Unknown'}</p>
                      <p className="text-sm text-slate-500">{selectedTx.userEmail || '—'}</p>
                    </div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <p className="text-[11px] text-slate-400 uppercase mb-1">Transaction</p>
                    <p className="text-xs font-medium text-slate-900">{typeLabels[selectedTx.type] || selectedTx.type}</p>
                    {selectedTx.description && <p className="text-sm text-slate-500 mt-1">{selectedTx.description}</p>}
                  </div>
                </div>
              </section>
            </div>
          </aside>
        )}
      </div>

      {/* ── Edit Withdrawal Modal ──────────────────────────────────────────── */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Withdrawal"
      >
        <form key={selectedWithdrawal?.id} onSubmit={handleSubmit(onUpdateSubmit)} className="space-y-4">
          <input type="hidden" {...register('id')} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Amount" type="number" step="0.01" {...register('amount')} />
            <Input label="Business ID" {...register('businessId')} />
            <Select
              label="Status"
              {...register('status')}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'approved', label: 'Approved' },
                { value: 'declined', label: 'Declined' },
              ]}
            />
            <Input label="Account Name" {...register('accountName')} />
            <Input label="Account Number" {...register('accountNumber')} />
            <Input label="Bank Name" className="col-span-2" {...register('bankName')} />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Payment Modal */}
      <Modal isOpen={isAddPaymentOpen} onClose={() => setIsAddPaymentOpen(false)} title="Add New Payment">
        <form onSubmit={(e) => { e.preventDefault(); createPaymentMutation.mutate({ userId: addPaymentForm.userId, amount: parseFloat(addPaymentForm.amount), type: addPaymentForm.type, description: addPaymentForm.description }); }} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">User *</label>
            <select
              value={addPaymentForm.userId}
              onChange={(e) => setAddPaymentForm({ ...addPaymentForm, userId: e.target.value })}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="">Select a user</option>
              {addPaymentUsers.map((u: any) => (
                <option key={u.id} value={u.id}>{u.name || u.email}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Amount *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={addPaymentForm.amount}
              onChange={(e) => setAddPaymentForm({ ...addPaymentForm, amount: e.target.value })}
              required
              placeholder="0.00"
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Type *</label>
            <select
              value={addPaymentForm.type}
              onChange={(e) => setAddPaymentForm({ ...addPaymentForm, type: e.target.value })}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="credit">Credit</option>
              <option value="debit">Debit</option>
              <option value="payment">Payment</option>
              <option value="refund">Refund</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Description</label>
            <textarea
              value={addPaymentForm.description}
              onChange={(e) => setAddPaymentForm({ ...addPaymentForm, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 resize-none"
              placeholder="Optional payment description..."
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsAddPaymentOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createPaymentMutation.isPending}>
              {createPaymentMutation.isPending ? 'Creating...' : 'Create Payment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Action Confirmation */}
      <ConfirmDialog
        isOpen={!!actionConfirm}
        onClose={() => setActionConfirm(null)}
        onConfirm={() => {
          if (actionConfirm) {
            if (actionConfirm.type === 'approve') approveMutation.mutate(actionConfirm.withdrawal.id);
            else declineMutation.mutate(actionConfirm.withdrawal.id);
            setActionConfirm(null);
          }
        }}
        title={actionConfirm?.type === 'approve' ? 'Approve Withdrawal' : 'Decline Withdrawal'}
        message={
          actionConfirm?.type === 'approve'
            ? `Approve withdrawal of ${formatNaira(actionConfirm.withdrawal.amount)} to ${actionConfirm.withdrawal.accountName}?`
            : `Decline withdrawal of ${formatNaira(actionConfirm?.withdrawal.amount || 0)}?`
        }
        confirmLabel={actionConfirm?.type === 'approve' ? 'Approve' : 'Decline'}
        variant={actionConfirm?.type === 'approve' ? 'success' : 'danger'}
        isPending={approveMutation.isPending || declineMutation.isPending}
        pendingLabel="Processing..."
      />
    </div>
  );
}
