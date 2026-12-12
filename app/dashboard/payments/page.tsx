'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownLeft,
  Calendar,
  CheckCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Landmark,
  Percent,
  PiggyBank,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/lib/store';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn, formatCurrency, formatDate, formatPaymentStatus } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { filterByDateRange, useDashboardStore } from '@/lib/dashboard-store';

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

interface PaymentUser {
  id: string;
  name?: string;
  email?: string;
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
  business?: {
    id?: string;
    name?: string;
    email?: string;
    balance?: number;
    feeDebtBalance?: number;
    availableWithdrawalBalance?: number;
  };
}

interface BusinessWallet {
  id: string;
  name: string;
  email?: string;
  balance: number;
  feeDebtBalance: number;
  availableWithdrawalBalance: number;
}

interface BookingPaymentRecord {
  id: string;
  bookingId: string;
  checkoutId?: string | null;
  businessId?: string | null;
  clientId?: string | null;
  serviceId?: string | null;
  kind: string;
  amount: number;
  currency: string;
  method: string;
  status: string;
  providerReference?: string | null;
  recordedByUserId?: string | null;
  recordedByName?: string | null;
  clientName?: string | null;
  clientEmail?: string | null;
  businessName?: string | null;
  serviceName?: string | null;
  outstandingAmount?: number | null;
  feeDebtBalance?: number | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

interface AnalyticsSummary {
  totalRevenue?: number;
  grossBookingValue?: number;
  totalRecordedPayment?: number;
  platformCollectedCash?: number;
  directCollectedCash?: number;
  outstandingBalance?: number;
  platformFees?: number;
  feeShortfalls?: number;
  businessWalletPayouts?: number;
  feeDebtBalance?: number;
  pendingGatewayRefunds?: number;
  totalRefunds?: number;
}

interface PaymentRecordsResponse {
  records: BookingPaymentRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const tabs = ['Booking Payments', 'Wallet Ledger', 'Withdrawals', 'Wallets'] as const;
type PaymentTab = (typeof tabs)[number];

const statusColors: Record<string, string> = {
  completed: 'bg-emerald-50 text-emerald-700',
  approved: 'bg-emerald-50 text-emerald-700',
  paid: 'bg-emerald-50 text-emerald-700',
  pending: 'bg-amber-50 text-amber-700',
  awaiting_payment: 'bg-gray-50 text-gray-700',
  processing: 'bg-blue-50 text-blue-700',
  failed: 'bg-red-50 text-red-700',
  declined: 'bg-red-50 text-red-700',
  refunded: 'bg-gray-50 text-gray-700',
};

const kindLabels: Record<string, string> = {
  gateway_payment: 'Gateway payment',
  wallet_payment: 'Wallet payment',
  direct_payment: 'Direct payment',
  gateway_refund: 'Gateway refund',
  direct_refund: 'Direct refund',
  wallet_payout: 'Wallet credit',
  wallet_payout_reversal: 'Wallet reversal',
  fee_debt_accrued: 'Fee debt accrued',
  fee_debt_offset: 'Fee debt offset',
  refund_debt_accrued: 'Refund funding debt',
};

const transactionLabels: Record<string, string> = {
  appointment_payment: 'Booking wallet credit',
  appointment_payment_reversal: 'Booking wallet reversal',
  withdrawal: 'Withdrawal',
  cancellation_refund: 'Cancellation refund',
  booking_payment: 'Booking payment (wallet)',
  payment: 'Wallet payment',
  payout: 'Wallet payout',
  earning: 'Platform earnings',
  refund: 'Refund',
};

const paymentKinds = [
  'gateway_payment',
  'wallet_payment',
  'direct_payment',
  'gateway_refund',
  'direct_refund',
  'wallet_payout',
  'wallet_payout_reversal',
  'fee_debt_accrued',
  'fee_debt_offset',
  'refund_debt_accrued',
];

const formatTime = (value: string) => new Date(value).toLocaleTimeString('en-US', {
  hour: '2-digit',
  minute: '2-digit',
});

function MetricCard({
  title,
  value,
  hint,
  icon: Icon,
  tone = 'gold',
}: {
  title: string;
  value: string;
  hint: string;
  icon: React.ElementType;
  tone?: 'gold' | 'green' | 'amber' | 'red' | 'slate';
}) {
  const tones = {
    gold: 'bg-[#B28B53]/10 text-[#795825]',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-500',
    slate: 'bg-slate-100 text-slate-600',
  };
  return (
    <div className="bg-white p-5 border border-slate-200 rounded-xl shadow-sm">
      <div className="flex items-center gap-3 mb-4">
        <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', tones[tone])}>
          <Icon className="w-5 h-5" />
        </div>
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{title}</span>
      </div>
      <h3 className="text-xl font-bold text-slate-900">{value}</h3>
      <p className="text-[11px] text-slate-400 mt-1">{hint}</p>
    </div>
  );
}

function PaymentsContent() {
  const searchParams = useSearchParams();
  const linkedBookingId = searchParams.get('bookingId') || '';
  return <PaymentsDashboard key={linkedBookingId} linkedBookingId={linkedBookingId} />;
}

function PaymentsDashboard({ linkedBookingId }: { linkedBookingId: string }) {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isSuperAdmin = user?.role?.toLowerCase() === 'super_admin';
  const { dateFrom, dateTo } = useDashboardStore();

  const [activeTab, setActiveTab] = useState<PaymentTab>('Booking Payments');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 10;

  const [bookingIdFilter, setBookingIdFilter] = useState(linkedBookingId);
  const [kindFilter, setKindFilter] = useState('');
  const [recordStatusFilter, setRecordStatusFilter] = useState('');
  const [pendingRefunds, setPendingRefunds] = useState(false);
  const [outstandingBalances, setOutstandingBalances] = useState(false);
  const [feeDebt, setFeeDebt] = useState(false);
  const [paymentPage, setPaymentPage] = useState(1);
  const paymentPerPage = 20;

  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutStatusFilter, setPayoutStatusFilter] = useState('');
  const [payoutPage, setPayoutPage] = useState(1);
  const [walletSearch, setWalletSearch] = useState('');
  const [actionConfirm, setActionConfirm] = useState<{ type: 'approve' | 'decline'; withdrawal: Withdrawal } | null>(null);

  const [isAddPaymentOpen, setIsAddPaymentOpen] = useState(false);
  const [addPaymentForm, setAddPaymentForm] = useState({ userId: '', amount: '', type: 'credit', description: '' });
  const [addPaymentUsers, setAddPaymentUsers] = useState<PaymentUser[]>([]);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<Withdrawal | null>(null);
  const [editForm, setEditForm] = useState({ accountName: '', accountNumber: '', bankName: '' });

  useEffect(() => {
    if (!isAddPaymentOpen) return;
    apiClient.get('/users?role=client')
      .then((response) => setAddPaymentUsers(response.data || []))
      .catch(() => setAddPaymentUsers([]));
  }, [isAddPaymentOpen]);

  const { data: transactions = [], isLoading: transactionsLoading } = useQuery<Transaction[]>({
    queryKey: ['admin-transactions'],
    queryFn: async () => {
      const response = await apiClient.get('/transactions');
      return Array.isArray(response.data) ? response.data : response.data?.data || [];
    },
  });

  const { data: analyticsData } = useQuery<{ summary?: AnalyticsSummary } | null>({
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

  const { data: withdrawals = [], isLoading: withdrawalsLoading, refetch: refetchWithdrawals } = useQuery<Withdrawal[]>({
    queryKey: ['admin-withdrawals'],
    queryFn: async () => {
      const response = await apiClient.get('/withdrawals');
      return Array.isArray(response.data) ? response.data : response.data?.data || [];
    },
  });

  const { data: businesses = [], isLoading: walletsLoading, refetch: refetchBusinesses } = useQuery<BusinessWallet[]>({
    queryKey: ['admin-business-wallets'],
    queryFn: async () => {
      const response = await apiClient.get('/businesses');
      return Array.isArray(response.data) ? response.data : response.data?.data || [];
    },
  });

  const paymentQueryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (bookingIdFilter.trim()) params.set('bookingId', bookingIdFilter.trim());
    if (kindFilter) params.set('kind', kindFilter);
    if (recordStatusFilter) params.set('status', recordStatusFilter);
    if (pendingRefunds) params.set('pendingRefunds', 'true');
    if (outstandingBalances) params.set('outstandingBalances', 'true');
    if (feeDebt) params.set('feeDebt', 'true');
    if (dateFrom) params.set('from', `${dateFrom}T00:00:00.000Z`);
    if (dateTo) params.set('to', `${dateTo}T23:59:59.999Z`);
    params.set('page', String(paymentPage));
    params.set('limit', String(paymentPerPage));
    return params;
  }, [bookingIdFilter, kindFilter, recordStatusFilter, pendingRefunds, outstandingBalances, feeDebt, dateFrom, dateTo, paymentPage]);

  const {
    data: paymentRecordsData,
    isLoading: paymentRecordsLoading,
    refetch: refetchPaymentRecords,
  } = useQuery<PaymentRecordsResponse>({
    queryKey: ['admin-booking-payments', paymentQueryParams.toString()],
    queryFn: async () => {
      const response = await apiClient.get(`/booking-payments/records?${paymentQueryParams.toString()}`);
      return response.data;
    },
  });

  const invalidateFinancialQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] });
    queryClient.invalidateQueries({ queryKey: ['admin-business-wallets'] });
    queryClient.invalidateQueries({ queryKey: ['analytics-page'] });
    queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
  };

  const approveMutation = useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`/withdrawals/approve/${id}`)).data,
    onSuccess: invalidateFinancialQueries,
  });
  const declineMutation = useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`/withdrawals/decline/${id}`)).data,
    onSuccess: invalidateFinancialQueries,
  });
  const updateWithdrawalMutation = useMutation({
    mutationFn: async (data: { id: string; accountName: string; accountNumber: string; bankName: string }) => {
      const { id, ...details } = data;
      return (await apiClient.put(`/withdrawals/${id}`, details)).data;
    },
    onSuccess: () => {
      invalidateFinancialQueries();
      setIsEditModalOpen(false);
      setSelectedWithdrawal(null);
    },
  });
  const createPaymentMutation = useMutation({
    mutationFn: async (data: { userId: string; amount: number; type: string; description?: string }) => (
      await apiClient.post('/transactions/admin', data)
    ).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-business-wallets'] });
      setIsAddPaymentOpen(false);
      setAddPaymentForm({ userId: '', amount: '', type: 'credit', description: '' });
    },
  });

  const summary = analyticsData?.summary || {};
  const walletTotals = useMemo(() => businesses.reduce((totals, business) => {
    totals.balance += Number(business.balance || 0);
    totals.debt += Number(business.feeDebtBalance || 0);
    totals.available += Number(business.availableWithdrawalBalance || 0);
    return totals;
  }, { balance: 0, debt: 0, available: 0 }), [businesses]);

  const filteredTransactions = useMemo(() => {
    let items = filterByDateRange([...transactions], dateFrom, dateTo, 'createdAt');
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      items = items.filter((transaction) => (
        transaction.id.toLowerCase().includes(query)
        || transaction.userName?.toLowerCase().includes(query)
        || transaction.userEmail?.toLowerCase().includes(query)
        || transaction.type?.toLowerCase().includes(query)
        || transaction.description?.toLowerCase().includes(query)
      ));
    }
    if (typeFilter) items = items.filter((transaction) => transaction.type === typeFilter);
    if (statusFilter) items = items.filter((transaction) => transaction.status === statusFilter);
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [transactions, dateFrom, dateTo, searchQuery, typeFilter, statusFilter]);

  const filteredWithdrawals = useMemo(() => {
    let items = filterByDateRange([...withdrawals], dateFrom, dateTo, 'createdAt');
    if (payoutStatusFilter) items = items.filter((withdrawal) => withdrawal.status === payoutStatusFilter);
    if (payoutSearch) {
      const query = payoutSearch.toLowerCase();
      items = items.filter((withdrawal) => (
        withdrawal.id.toLowerCase().includes(query)
        || withdrawal.business?.name?.toLowerCase().includes(query)
        || withdrawal.accountName?.toLowerCase().includes(query)
        || withdrawal.bankName?.toLowerCase().includes(query)
        || withdrawal.accountNumber?.toLowerCase().includes(query)
      ));
    }
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [withdrawals, dateFrom, dateTo, payoutStatusFilter, payoutSearch]);

  const filteredBusinesses = useMemo(() => {
    const query = walletSearch.trim().toLowerCase();
    if (!query) return businesses;
    return businesses.filter((business) => (
      business.name.toLowerCase().includes(query) || business.email?.toLowerCase().includes(query)
    ));
  }, [businesses, walletSearch]);

  const records = paymentRecordsData?.records || [];
  const pagination = paymentRecordsData?.pagination || { page: 1, limit: paymentPerPage, total: 0, totalPages: 0 };
  const totalPages = Math.ceil(filteredTransactions.length / perPage) || 1;
  const paginatedTransactions = filteredTransactions.slice((currentPage - 1) * perPage, currentPage * perPage);
  const payoutTotalPages = Math.ceil(filteredWithdrawals.length / perPage) || 1;
  const paginatedWithdrawals = filteredWithdrawals.slice((payoutPage - 1) * perPage, payoutPage * perPage);
  const pendingWithdrawals = withdrawals.filter((withdrawal) => withdrawal.status === 'pending');
  const pendingWithdrawalTotal = pendingWithdrawals.reduce((sum, withdrawal) => sum + Number(withdrawal.amount || 0), 0);

  const openWithdrawalEditor = (withdrawal: Withdrawal) => {
    setSelectedWithdrawal(withdrawal);
    setEditForm({
      accountName: withdrawal.accountName || '',
      accountNumber: withdrawal.accountNumber || '',
      bankName: withdrawal.bankName || '',
    });
    setIsEditModalOpen(true);
  };

  const clearRecordFilters = () => {
    setBookingIdFilter('');
    setKindFilter('');
    setRecordStatusFilter('');
    setPendingRefunds(false);
    setOutstandingBalances(false);
    setFeeDebt(false);
    setPaymentPage(1);
  };

  const handleExport = () => {
    if (activeTab === 'Booking Payments') {
      downloadCSV('booking-payment-records', [
        'Date', 'Record ID', 'Kind', 'Booking ID', 'Client', 'Business', 'Service',
        'Amount', 'Currency', 'Method', 'Status', 'Provider Reference', 'Recorded By',
        'Outstanding Balance', 'Business Fee Debt',
      ], records.map((record) => [
        formatDate(record.createdAt), record.id, kindLabels[record.kind] || record.kind,
        record.bookingId, record.clientName || '', record.businessName || '', record.serviceName || '',
        record.amount, record.currency, record.method, record.status, record.providerReference || '',
        record.recordedByName || 'System', record.outstandingAmount ?? '', record.feeDebtBalance ?? '',
      ]));
      return;
    }
    if (activeTab === 'Withdrawals') {
      downloadCSV('withdrawal-requests', [
        'Date', 'Business', 'Amount', 'Wallet Balance', 'Fee Debt', 'Available', 'Account', 'Bank', 'Status',
      ], filteredWithdrawals.map((withdrawal) => [
        formatDate(withdrawal.createdAt), withdrawal.business?.name || '', withdrawal.amount,
        withdrawal.business?.balance ?? '', withdrawal.business?.feeDebtBalance ?? '',
        withdrawal.business?.availableWithdrawalBalance ?? '', withdrawal.accountName,
        withdrawal.bankName, withdrawal.status,
      ]));
      return;
    }
    if (activeTab === 'Wallets') {
      downloadCSV('business-wallets', ['Business', 'Email', 'Wallet Balance', 'Fee Debt', 'Available to Withdraw'],
        filteredBusinesses.map((business) => [
          business.name, business.email || '', business.balance, business.feeDebtBalance, business.availableWithdrawalBalance,
        ]));
      return;
    }
    downloadCSV('wallet-ledger', ['Date', 'Transaction ID', 'User', 'Type', 'Amount', 'Status', 'Description'],
      filteredTransactions.map((transaction) => [
        formatDate(transaction.createdAt), transaction.id, transaction.userName || transaction.userEmail || '',
        transactionLabels[transaction.type] || transaction.type, transaction.amount, transaction.status,
        transaction.description || '',
      ]));
  };

  useRegisterExport('/dashboard/payments', handleExport);

  const switchTab = (tab: PaymentTab) => {
    setActiveTab(tab);
    setCurrentPage(1);
    setPayoutPage(1);
  };

  const refreshAll = () => {
    void refetchPaymentRecords();
    void refetchWithdrawals();
    void refetchBusinesses();
    queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
    queryClient.invalidateQueries({ queryKey: ['analytics-page'] });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#795825]">Payments</h2>
          <p className="text-slate-500 text-sm mt-1">Booking cash, wallet credits, withdrawals, and fee debt</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={refreshAll} className="flex items-center gap-2 border border-slate-200 bg-white px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:border-[#B28B53]">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <button onClick={() => setIsAddPaymentOpen(true)} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium hover:from-[#9A7540] hover:to-[#795825]">
            <Plus className="w-4 h-4" /> Add Wallet Adjustment
          </button>
          <div className="flex items-center gap-2 bg-white rounded-full px-4 py-2 border border-slate-200">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-medium text-slate-700">
              {dateFrom || 'All dates'} – {dateTo || 'Today'}
            </span>
          </div>
          <button onClick={handleExport} className="bg-[#795825] hover:bg-[#B28B53] text-white text-xs font-medium px-5 py-2.5 rounded-lg flex items-center gap-2">
            <Download className="w-4 h-4" /> Export Current View
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricCard title="Recorded Customer Payment" value={formatCurrency(Number(summary.totalRecordedPayment || 0))} hint="Gateway upfront plus direct collections" icon={ReceiptText} />
        <MetricCard title="Gateway Cash" value={formatCurrency(Number(summary.platformCollectedCash || 0))} hint="Completed gateway payments minus refunds" icon={Landmark} tone="green" />
        <MetricCard title="Direct Cash" value={formatCurrency(Number(summary.directCollectedCash || 0))} hint="Collected by businesses, not wallet payouts" icon={ArrowDownLeft} tone="green" />
        <MetricCard title="Outstanding Balance" value={formatCurrency(Number(summary.outstandingBalance || 0))} hint="Active installment balances still due" icon={Clock} tone="amber" />
        <MetricCard title="Settled Platform Fees" value={formatCurrency(Number(summary.platformFees || 0))} hint="Full-booking fees on settled bookings" icon={Percent} />
        <MetricCard title="Business Fee Debt" value={formatCurrency(Number(summary.feeDebtBalance || 0))} hint={`${formatCurrency(Number(summary.pendingGatewayRefunds || 0))} pending gateway refunds`} icon={AlertTriangle} tone="red" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard title="Gross Booking Value" value={formatCurrency(Number(summary.grossBookingValue || 0))} hint="Stored booking prices; not collected cash" icon={TrendingUp} tone="slate" />
        <MetricCard title="Net Wallet Credits" value={formatCurrency(Number(summary.businessWalletPayouts || 0))} hint="Actual wallet credits minus reversals" icon={Wallet} tone="slate" />
        <MetricCard title="Available to Withdraw" value={formatCurrency(walletTotals.available)} hint={`${formatCurrency(walletTotals.balance)} wallet balance less ${formatCurrency(walletTotals.debt)} fee debt`} icon={PiggyBank} tone="slate" />
      </div>

      <div className="flex items-center gap-8 border-b border-slate-200 overflow-x-auto">
        {tabs.map((tab) => (
          <button key={tab} onClick={() => switchTab(tab)} className={cn(
            'pb-3 text-xs font-semibold whitespace-nowrap border-b-2',
            activeTab === tab ? 'text-[#795825] border-[#795825]' : 'text-slate-500 border-transparent hover:text-slate-700',
          )}>
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Booking Payments' && (
        <section>
          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-wrap items-center gap-3 mb-6">
            <div className="min-w-[220px] flex-1">
              <Input label="Booking ID" value={bookingIdFilter} onChange={(event) => { setBookingIdFilter(event.target.value); setPaymentPage(1); }} placeholder="Filter by exact booking ID" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Record Type</label>
              <select value={kindFilter} onChange={(event) => { setKindFilter(event.target.value); setPaymentPage(1); }} className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white">
                <option value="">All types</option>
                {paymentKinds.map((kind) => <option key={kind} value={kind}>{kindLabels[kind]}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Status</label>
              <select value={recordStatusFilter} onChange={(event) => { setRecordStatusFilter(event.target.value); setPaymentPage(1); }} className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white">
                <option value="">All statuses</option>
                <option value="completed">Completed</option>
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 mt-5">
              <input type="checkbox" checked={pendingRefunds} onChange={(event) => { setPendingRefunds(event.target.checked); setPaymentPage(1); }} className="accent-[#795825]" /> Pending refunds
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 mt-5">
              <input type="checkbox" checked={outstandingBalances} onChange={(event) => { setOutstandingBalances(event.target.checked); setPaymentPage(1); }} className="accent-[#795825]" /> Outstanding balances
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 mt-5">
              <input type="checkbox" checked={feeDebt} onChange={(event) => { setFeeDebt(event.target.checked); setPaymentPage(1); }} className="accent-[#795825]" /> Business fee debt
            </label>
            <button onClick={clearRecordFilters} className="text-[#795825] text-xs font-semibold hover:underline mt-5">Clear</button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            {paymentRecordsLoading ? (
              <div className="py-16 text-center text-sm text-slate-400">Loading booking payment records...</div>
            ) : records.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-400">No booking payment records match these filters.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[1100px]">
                  <thead className="bg-slate-50/50 border-b border-slate-200">
                    <tr>
                      {['Record', 'Booking', 'Client / Business', 'Amount', 'Method / Status', 'Provider Reference', 'Recorded By', 'Date'].map((heading) => (
                        <th key={heading} className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((record) => (
                      <tr key={record.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <p className="text-sm font-medium text-slate-900">{kindLabels[record.kind] || formatPaymentStatus(record.kind)}</p>
                          <p className="font-mono text-[10px] text-slate-400">{record.id.slice(0, 14)}</p>
                        </td>
                        <td className="px-5 py-3">
                          <Link href={`/dashboard/bookings/${record.bookingId}`} className="text-xs font-semibold text-[#795825] hover:underline">
                            {record.bookingId.slice(0, 14)}
                          </Link>
                          <p className="text-[10px] text-slate-500 mt-1">{record.serviceName || 'Service unavailable'}</p>
                          {Number(record.outstandingAmount || 0) > 0 && <p className="text-[10px] text-amber-600 mt-1">Due {formatCurrency(Number(record.outstandingAmount))}</p>}
                        </td>
                        <td className="px-5 py-3">
                          <p className="text-xs font-medium text-slate-800">{record.clientName || 'Unknown client'}</p>
                          <p className="text-[10px] text-slate-500">{record.clientEmail || ''}</p>
                          <p className="text-xs text-slate-600 mt-1">{record.businessName || 'Unknown business'}</p>
                          {Number(record.feeDebtBalance || 0) > 0 && <p className="text-[10px] text-red-500 mt-1">Fee debt {formatCurrency(Number(record.feeDebtBalance))}</p>}
                        </td>
                        <td className="px-5 py-3 text-sm font-bold text-slate-900">{formatCurrency(Number(record.amount))}<p className="text-[10px] font-normal text-slate-400">{record.currency}</p></td>
                        <td className="px-5 py-3">
                          <p className="text-xs text-slate-600">{formatPaymentStatus(record.method)}</p>
                          <span className={cn('inline-block px-2 py-1 rounded-full text-[10px] font-bold uppercase mt-1', statusColors[record.status] || 'bg-gray-50 text-gray-700')}>{record.status}</span>
                        </td>
                        <td className="px-5 py-3 max-w-[220px] break-all font-mono text-[11px] text-slate-600">{record.providerReference || '—'}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{record.recordedByName || 'System'}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{formatDate(record.createdAt)}<p className="text-[10px] text-slate-400">{formatTime(record.createdAt)}</p></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {pagination.total > 0 && (
              <div className="px-5 py-3 flex justify-between items-center border-t border-slate-100">
                <p className="text-xs text-slate-500">Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}</p>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPaymentPage((page) => Math.max(1, page - 1))} disabled={pagination.page <= 1} className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /></button>
                  <span className="text-xs font-semibold text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
                  <button onClick={() => setPaymentPage((page) => Math.min(pagination.totalPages, page + 1))} disabled={pagination.page >= pagination.totalPages} className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 disabled:opacity-40"><ChevronRight className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'Wallet Ledger' && (
        <section>
          <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-wrap items-center gap-4 mb-6">
            <div className="flex-1 min-w-[240px] relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input value={searchQuery} onChange={(event) => { setSearchQuery(event.target.value); setCurrentPage(1); }} placeholder="Search wallet ledger..." className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <select value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setCurrentPage(1); }} className="border border-slate-200 rounded-lg px-3 py-2 text-xs">
              <option value="">All types</option>
              <option value="appointment_payment">Booking wallet credit</option>
              <option value="appointment_payment_reversal">Booking wallet reversal</option>
              <option value="withdrawal">Withdrawal</option>
              <option value="cancellation_refund">Cancellation refund</option>
              <option value="earning">Platform earnings</option>
            </select>
            <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setCurrentPage(1); }} className="border border-slate-200 rounded-lg px-3 py-2 text-xs">
              <option value="">All statuses</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {transactionsLoading ? <div className="py-16 text-center text-sm text-slate-400">Loading wallet ledger...</div> : (
              <table className="w-full text-left">
                <thead className="bg-slate-50/50 border-b border-slate-200"><tr>
                  {['Transaction', 'Type', 'User', 'Amount', 'Status', 'Date'].map((heading) => <th key={heading} className="px-6 py-4 text-[11px] font-semibold uppercase text-slate-500">{heading}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedTransactions.length === 0 ? <tr><td colSpan={6} className="py-16 text-center text-sm text-slate-400">No wallet ledger entries found.</td></tr> : paginatedTransactions.map((transaction) => (
                    <tr key={transaction.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4"><p className="text-sm font-medium text-slate-800">{transactionLabels[transaction.type] || transaction.type}</p><p className="font-mono text-[10px] text-slate-400">{transaction.id.slice(0, 16)}</p><p className="text-[11px] text-slate-500 mt-1">{transaction.description || '—'}</p></td>
                      <td className="px-6 py-4 text-sm text-slate-600">{transaction.type.replace(/_/g, ' ')}</td>
                      <td className="px-6 py-4 text-sm text-slate-700">{transaction.userName || transaction.userEmail || '—'}</td>
                      <td className="px-6 py-4 text-sm font-bold text-slate-900">{formatCurrency(Number(transaction.amount))}</td>
                      <td className="px-6 py-4"><span className={cn('px-2.5 py-1 rounded text-[11px] font-bold uppercase', statusColors[transaction.status] || statusColors.pending)}>{transaction.status}</span></td>
                      <td className="px-6 py-4 text-sm text-slate-600">{formatDate(transaction.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {filteredTransactions.length > perPage && <div className="px-6 py-4 flex justify-between items-center border-t border-slate-100"><p className="text-xs text-slate-500">{filteredTransactions.length} entries</p><div className="flex gap-2"><button disabled={currentPage <= 1} onClick={() => setCurrentPage((page) => page - 1)} className="p-2 border border-slate-200 rounded-lg disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button><span className="text-xs py-2">Page {currentPage} of {totalPages}</span><button disabled={currentPage >= totalPages} onClick={() => setCurrentPage((page) => page + 1)} className="p-2 border border-slate-200 rounded-lg disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button></div></div>}
          </div>
        </section>
      )}

      {activeTab === 'Withdrawals' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <MetricCard title="Pending Withdrawals" value={formatCurrency(pendingWithdrawalTotal)} hint={`${pendingWithdrawals.length} requests awaiting review`} icon={Clock} tone="amber" />
            <MetricCard title="Wallet Balance" value={formatCurrency(walletTotals.balance)} hint="Actual business wallet balances" icon={Wallet} />
            <MetricCard title="Fee Debt" value={formatCurrency(walletTotals.debt)} hint="Offsets future wallet credits and withdrawals" icon={AlertTriangle} tone="red" />
          </div>
          {pendingWithdrawals.length > 0 && isSuperAdmin && (
            <div className="bg-white rounded-xl border border-amber-200 p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Pending Withdrawal Requests</h3>
              <div className="space-y-3">
                {pendingWithdrawals.map((withdrawal) => (
                  <div key={withdrawal.id} className="flex flex-wrap items-center justify-between gap-3 p-4 bg-amber-50/50 rounded-lg border border-amber-100">
                    <div><p className="font-semibold text-sm text-slate-900">{withdrawal.business?.name || 'Unknown Business'}</p><p className="text-xs text-slate-500">{formatCurrency(Number(withdrawal.amount))} to {withdrawal.accountName} · {withdrawal.bankName} · {withdrawal.accountNumber}</p><p className="text-[10px] text-slate-400 mt-1">Available {formatCurrency(Number(withdrawal.business?.availableWithdrawalBalance || 0))} · Fee debt {formatCurrency(Number(withdrawal.business?.feeDebtBalance || 0))}</p></div>
                    <div className="flex gap-2"><button disabled={approveMutation.isPending} onClick={() => setActionConfirm({ type: 'approve', withdrawal })} className="flex items-center gap-1.5 bg-emerald-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"><CheckCircle className="w-3.5 h-3.5" /> Approve</button><button disabled={declineMutation.isPending} onClick={() => setActionConfirm({ type: 'decline', withdrawal })} className="flex items-center gap-1.5 bg-red-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"><XCircle className="w-3.5 h-3.5" /> Decline</button></div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap gap-3">
              <div className="flex-1 min-w-[220px] relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><input value={payoutSearch} onChange={(event) => { setPayoutSearch(event.target.value); setPayoutPage(1); }} placeholder="Search withdrawals..." className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm" /></div>
              <select value={payoutStatusFilter} onChange={(event) => { setPayoutStatusFilter(event.target.value); setPayoutPage(1); }} className="border border-slate-200 rounded-lg px-3 py-2 text-xs"><option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="declined">Declined</option></select>
            </div>
            {withdrawalsLoading ? <div className="py-12 text-center text-sm text-slate-400">Loading withdrawals...</div> : (
              <div className="overflow-x-auto"><table className="w-full text-left min-w-[950px]"><thead className="bg-slate-50/50 border-b border-slate-200"><tr>
                {['Business', 'Amount', 'Wallet / Debt / Available', 'Account', 'Bank', 'Status', 'Date', ...(isSuperAdmin ? ['Actions'] : [])].map((heading) => <th key={heading} className="px-5 py-3 text-[11px] font-semibold uppercase text-slate-500">{heading}</th>)}
              </tr></thead><tbody className="divide-y divide-slate-100">
                {paginatedWithdrawals.length === 0 ? <tr><td colSpan={isSuperAdmin ? 8 : 7} className="py-12 text-center text-sm text-slate-400">No withdrawal requests found.</td></tr> : paginatedWithdrawals.map((withdrawal) => (
                  <tr key={withdrawal.id} className="hover:bg-slate-50"><td className="px-5 py-3 text-sm font-medium text-slate-900">{withdrawal.business?.name || 'N/A'}</td><td className="px-5 py-3 text-sm font-bold">{formatCurrency(Number(withdrawal.amount))}</td><td className="px-5 py-3 text-xs text-slate-600"><p>Wallet {formatCurrency(Number(withdrawal.business?.balance || 0))}</p><p className="text-red-500">Debt {formatCurrency(Number(withdrawal.business?.feeDebtBalance || 0))}</p><p className="font-semibold text-emerald-600">Available {formatCurrency(Number(withdrawal.business?.availableWithdrawalBalance || 0))}</p></td><td className="px-5 py-3 text-xs text-slate-700">{withdrawal.accountName}<p className="font-mono text-[10px] text-slate-400">{withdrawal.accountNumber}</p></td><td className="px-5 py-3 text-sm text-slate-600">{withdrawal.bankName}</td><td className="px-5 py-3"><span className={cn('px-2.5 py-1 rounded text-[11px] font-bold uppercase', statusColors[withdrawal.status] || statusColors.pending)}>{withdrawal.status}</span></td><td className="px-5 py-3 text-xs text-slate-600">{formatDate(withdrawal.createdAt)}</td>{isSuperAdmin && <td className="px-5 py-3"><div className="flex gap-1">{withdrawal.status === 'pending' && <><button title="Approve" disabled={approveMutation.isPending} onClick={() => setActionConfirm({ type: 'approve', withdrawal })} className="w-7 h-7 rounded text-emerald-600 hover:bg-emerald-50 disabled:opacity-50"><CheckCircle2 className="w-4 h-4" /></button><button title="Decline" disabled={declineMutation.isPending} onClick={() => setActionConfirm({ type: 'decline', withdrawal })} className="w-7 h-7 rounded text-red-500 hover:bg-red-50 disabled:opacity-50"><XCircle className="w-4 h-4" /></button></>}<button title="Edit payout details" onClick={() => openWithdrawalEditor(withdrawal)} className="w-7 h-7 rounded text-blue-500 hover:bg-blue-50"><ReceiptText className="w-4 h-4" /></button></div></td>}</tr>
                ))}
              </tbody></table></div>
            )}
            {filteredWithdrawals.length > perPage && <div className="px-5 py-3 flex justify-between items-center border-t border-slate-100"><p className="text-xs text-slate-500">{filteredWithdrawals.length} requests</p><div className="flex gap-2"><button disabled={payoutPage <= 1} onClick={() => setPayoutPage((page) => page - 1)} className="p-2 border border-slate-200 rounded-lg disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button><span className="text-xs py-2">Page {payoutPage} of {payoutTotalPages}</span><button disabled={payoutPage >= payoutTotalPages} onClick={() => setPayoutPage((page) => page + 1)} className="p-2 border border-slate-200 rounded-lg disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button></div></div>}
          </div>
        </section>
      )}

      {activeTab === 'Wallets' && (
        <section>
          <div className="bg-white rounded-xl p-4 border border-slate-200 mb-6 flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[240px] relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><input value={walletSearch} onChange={(event) => setWalletSearch(event.target.value)} placeholder="Search businesses..." className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm" /></div>
            <p className="text-xs text-slate-500">Wallet {formatCurrency(walletTotals.balance)} · Fee debt {formatCurrency(walletTotals.debt)} · Available {formatCurrency(walletTotals.available)}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {walletsLoading ? <div className="py-16 text-center text-sm text-slate-400">Loading business wallets...</div> : (
              <div className="overflow-x-auto"><table className="w-full text-left min-w-[700px]"><thead className="bg-slate-50/50 border-b border-slate-200"><tr>{['Business', 'Wallet Balance', 'Fee Debt', 'Available to Withdraw'].map((heading) => <th key={heading} className="px-6 py-4 text-[11px] font-semibold uppercase text-slate-500">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
                {filteredBusinesses.length === 0 ? <tr><td colSpan={4} className="py-16 text-center text-sm text-slate-400">No businesses found.</td></tr> : filteredBusinesses.map((business) => <tr key={business.id} className="hover:bg-slate-50"><td className="px-6 py-4"><p className="text-sm font-medium text-slate-900">{business.name}</p><p className="text-[11px] text-slate-400">{business.email || ''}</p></td><td className="px-6 py-4 text-sm font-semibold">{formatCurrency(Number(business.balance || 0))}</td><td className="px-6 py-4 text-sm font-semibold text-red-500">{formatCurrency(Number(business.feeDebtBalance || 0))}</td><td className="px-6 py-4 text-sm font-bold text-emerald-600">{formatCurrency(Number(business.availableWithdrawalBalance || 0))}</td></tr>)}
              </tbody></table></div>
            )}
          </div>
        </section>
      )}

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Withdrawal Payout Details">
        <form onSubmit={(event) => { event.preventDefault(); if (selectedWithdrawal) updateWithdrawalMutation.mutate({ id: selectedWithdrawal.id, ...editForm }); }} className="space-y-4">
          <p className="text-xs text-slate-500">Amount, business, and status are controlled by the dedicated withdrawal request and review actions.</p>
          <Input label="Account Name" value={editForm.accountName} onChange={(event) => setEditForm({ ...editForm, accountName: event.target.value })} required />
          <Input label="Account Number" value={editForm.accountNumber} onChange={(event) => setEditForm({ ...editForm, accountNumber: event.target.value })} required />
          <Input label="Bank Name" value={editForm.bankName} onChange={(event) => setEditForm({ ...editForm, bankName: event.target.value })} required />
          <div className="flex justify-end gap-3 pt-4"><Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>Cancel</Button><Button type="submit" disabled={updateWithdrawalMutation.isPending}>{updateWithdrawalMutation.isPending ? 'Saving...' : 'Save Changes'}</Button></div>
        </form>
      </Modal>

      <Modal isOpen={isAddPaymentOpen} onClose={() => setIsAddPaymentOpen(false)} title="Add Wallet Adjustment">
        <form onSubmit={(event) => { event.preventDefault(); createPaymentMutation.mutate({ userId: addPaymentForm.userId, amount: Number(addPaymentForm.amount), type: addPaymentForm.type, description: addPaymentForm.description }); }} className="space-y-4">
          <div><label className="block text-sm font-medium text-[#5f5e5e] mb-1">User *</label><select value={addPaymentForm.userId} onChange={(event) => setAddPaymentForm({ ...addPaymentForm, userId: event.target.value })} required className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm"><option value="">Select a user</option>{addPaymentUsers.map((account) => <option key={account.id} value={account.id}>{account.name || account.email}</option>)}</select></div>
          <Input label="Amount" type="number" step="0.01" min="0" value={addPaymentForm.amount} onChange={(event) => setAddPaymentForm({ ...addPaymentForm, amount: event.target.value })} required />
          <div><label className="block text-sm font-medium text-[#5f5e5e] mb-1">Type *</label><select value={addPaymentForm.type} onChange={(event) => setAddPaymentForm({ ...addPaymentForm, type: event.target.value })} className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm"><option value="credit">Credit</option><option value="debit">Debit</option><option value="payment">Payment</option><option value="refund">Refund</option></select></div>
          <div><label className="block text-sm font-medium text-[#5f5e5e] mb-1">Description</label><textarea value={addPaymentForm.description} onChange={(event) => setAddPaymentForm({ ...addPaymentForm, description: event.target.value })} rows={3} className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm" placeholder="Reason for this wallet adjustment" /></div>
          <div className="flex justify-end gap-3 pt-4"><Button type="button" variant="secondary" onClick={() => setIsAddPaymentOpen(false)}>Cancel</Button><Button type="submit" disabled={createPaymentMutation.isPending}>{createPaymentMutation.isPending ? 'Creating...' : 'Create Adjustment'}</Button></div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!actionConfirm}
        onClose={() => setActionConfirm(null)}
        onConfirm={() => {
          if (!actionConfirm) return;
          if (actionConfirm.type === 'approve') approveMutation.mutate(actionConfirm.withdrawal.id);
          else declineMutation.mutate(actionConfirm.withdrawal.id);
          setActionConfirm(null);
        }}
        title={actionConfirm?.type === 'approve' ? 'Approve Withdrawal' : 'Decline Withdrawal'}
        message={actionConfirm ? `${actionConfirm.type === 'approve' ? 'Approve' : 'Decline'} withdrawal of ${formatCurrency(Number(actionConfirm.withdrawal.amount))} to ${actionConfirm.withdrawal.accountName}?` : ''}
        confirmLabel={actionConfirm?.type === 'approve' ? 'Approve' : 'Decline'}
        variant={actionConfirm?.type === 'approve' ? 'success' : 'danger'}
        isPending={approveMutation.isPending || declineMutation.isPending}
        pendingLabel="Processing..."
      />
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<div className="text-center py-8 text-[#5f5e5e]">Loading payments...</div>}>
      <PaymentsContent />
    </Suspense>
  );
}
