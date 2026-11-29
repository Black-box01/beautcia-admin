'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  formatCurrency,
  getBookingServicePrice,
  getBookingPaymentView,
  formatPaymentStatus,
} from '@/lib/utils';
import { cn } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import {
  Calendar, DollarSign, TrendingUp, Clock, Search, Download,
  RefreshCw, ChevronLeft, ChevronRight, Eye, XCircle, AlertTriangle, Plus
} from 'lucide-react';
import { useForm } from 'react-hook-form';

interface Booking {
  id: string;
  date: string;
  status: string;
  paymentStatus: string;
  notes?: string;
  servicePrice?: number | string | null;
  serviceHomeServicePrice?: number | string | null;
  serviceOnSitePrice?: number | string | null;
  platformFeeRate?: number | string | null;
  platformFeeAmount?: number | string | null;
  businessPaymentAmount?: number | string | null;
  cancellationFee?: number | string | null;
  checkoutId?: string | null;
  paymentPlanPercentage?: number | string | null;
  paymentChannel?: string | null;
  requiresDirectPayment?: boolean | null;
  upfrontAmount?: number | string | null;
  directPaymentAmount?: number | string | null;
  totalRecordedPayment?: number | string | null;
  outstandingAmount?: number | string | null;
  platformFeeShortfallAmount?: number | string | null;
  gatewayRefundAmount?: number | string | null;
  directRefundDueAmount?: number | string | null;
  directRefundRecordedAmount?: number | string | null;
  settledAt?: string | null;
  clientId: string;
  serviceId: string;
  businessId: string;
  staffId?: string;
  isRecurring?: boolean;
  recurrenceInterval?: string;
  recurrenceEndDate?: string;
  recurrencePattern?: string;
  businessName?: string;
  businessEmail?: string;
  businessPhone?: string;
  createdAt: string;
  updatedAt: string;
  client?: { id: string; name: string; email: string; role?: string; phoneNumber?: string };
  service?: { id: string; name: string; price?: number; category?: string };
  business?: { id: string; name: string; email?: string; phone?: string; address?: string };
  staff?: { id: string; name: string; title?: string };
}

const statusColors: Record<string, string> = {
  completed: 'bg-green-100 text-green-700',
  confirmed: 'bg-indigo-100 text-indigo-700',
  pending: 'bg-yellow-100 text-yellow-700',
  cancelled: 'bg-red-100 text-red-700',
  'in-progress': 'bg-purple-100 text-purple-700',
  disputed: 'bg-red-100 text-red-700',
};

const paymentColors: Record<string, string> = {
  awaiting_payment: 'bg-gray-100 text-gray-700',
  held_in_escrow: 'bg-indigo-100 text-indigo-700',
  installment_balance_pending: 'bg-amber-100 text-amber-700',
  refund_pending: 'bg-orange-100 text-orange-700',
  paid_to_business: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  pending: 'bg-orange-100 text-orange-700',
  refunded: 'bg-gray-100 text-gray-700',
};

interface DeclinedAppointment {
  id: string;
  bookingId: string;
  businessId: string;
  clientId: string;
  reason: string;
  createdAt: string;
  bookingDate: string;
  businessName: string;
  businessEmail?: string;
  businessPhone?: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
}

interface AddClient {
  id: string;
  name?: string;
  email?: string;
}

interface AddService {
  id: string;
  name: string;
  price?: number | string;
}

interface AddBusiness {
  id: string;
  name?: string;
  businessName?: string;
}

const ITEMS_PER_PAGE_OPTIONS = [10, 20, 50];

const formatBookingDate = (dateStr: string) => {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatBookingTime = (dateStr: string) => {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
};

function BookingsContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const statusFilter = searchParams.get('status');

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const router = useRouter();
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [businessFilter, setBusinessFilter] = useState('');
  const [statusDropdown, setStatusDropdown] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [deleteConfirm, setDeleteConfirm] = useState<Booking | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ clientId: '', serviceId: '', businessId: '', date: '', notes: '', paymentMethod: '' });
  const [addClients, setAddClients] = useState<AddClient[]>([]);
  const [addServices, setAddServices] = useState<AddService[]>([]);
  const [addBusinesses, setAddBusinesses] = useState<AddBusiness[]>([]);
  const [activeTab, setActiveTab] = useState<'bookings' | 'declined'>('bookings');
  const [declinedSearch, setDeclinedSearch] = useState('');
  const [declinedPage, setDeclinedPage] = useState(1);
  const { register, handleSubmit, reset } = useForm<Partial<Booking>>();

  useEffect(() => {
    if (isEditModalOpen && selectedBooking) {
      reset({
        ...selectedBooking,
        isRecurring: selectedBooking.isRecurring,
        date: selectedBooking.date ? selectedBooking.date.slice(0, 16) : '',
      });
    }
  }, [isEditModalOpen, selectedBooking, reset]);

  const { data: allBookings = [], isLoading, refetch } = useQuery<Booking[]>({
    queryKey: ['bookings-admin'],
    queryFn: async () => {
      const response = await apiClient.get('/bookings');
      return Array.isArray(response.data) ? response.data : response.data?.data || [];
    },
  });

  // Fetch declined appointments
  const { data: declinedAppointments = [], isLoading: declinedLoading, refetch: refetchDeclined } = useQuery<DeclinedAppointment[]>({
    queryKey: ['declined-appointments'],
    queryFn: async () => {
      const response = await apiClient.get('/bookings/declined');
      return Array.isArray(response.data) ? response.data : response.data?.data || [];
    },
  });

  // Apply filters
  const { dateFrom, dateTo } = useDashboardStore();
  const filteredBookings = useMemo(() => {
    let result = filterByDateRange(allBookings, dateFrom, dateTo, 'createdAt');

    // URL status filter
    if (statusFilter) {
      result = result.filter((b: Booking) => b.status === statusFilter);
    }
    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter((b: Booking) =>
        b.id?.toLowerCase().includes(q) ||
        b.client?.name?.toLowerCase().includes(q) ||
        b.business?.name?.toLowerCase().includes(q) ||
        b.businessName?.toLowerCase().includes(q) ||
        b.service?.name?.toLowerCase().includes(q)
      );
    }
    // Business filter
    if (businessFilter) {
      result = result.filter((b: Booking) =>
        (b.business?.name || b.businessName) === businessFilter
      );
    }
    // Status dropdown filter
    if (statusDropdown) {
      result = result.filter((b: Booking) => b.status === statusDropdown);
    }
    // Payment filter
    if (paymentFilter) {
      result = result.filter((b: Booking) =>
        (b.paymentStatus || 'pending') === paymentFilter
      );
    }
    return result;
  }, [allBookings, statusFilter, searchQuery, businessFilter, statusDropdown, paymentFilter, dateFrom, dateTo]);

  // Unique businesses for filter dropdown
  const uniqueBusinesses = useMemo(() => {
    const names = new Set(
      (Array.isArray(allBookings) ? allBookings : []).map(
        (b: Booking) => b.business?.name || b.businessName || 'Unknown'
      )
    );
    return Array.from(names).sort();
  }, [allBookings]);

  // Summary calculations
  const summaryData = useMemo(() => {
    const all = Array.isArray(allBookings) ? allBookings : [];
    const totalBookings = all.length;
    const totalValue = all.reduce((sum: number, b: Booking) => (
      sum + getBookingServicePrice(b)
    ), 0);
    const recordedPayments = all.reduce((sum: number, b: Booking) => (
      sum + getBookingPaymentView(b).totalRecordedPayment
    ), 0);
    const outstandingBalances = all.reduce((sum: number, b: Booking) => (
      sum + getBookingPaymentView(b).outstandingAmount
    ), 0);
    const earnings = all.reduce((sum: number, b: Booking) => (
      sum + (b.settledAt ? Number(b.platformFeeAmount || 0) : 0)
    ), 0);
    const payoutCandidates = all.filter((b: Booking) => (
      getBookingPaymentView(b).automaticPayoutEligible
    ));
    const pendingPayouts = payoutCandidates.reduce((sum: number, b: Booking) => {
      const payment = getBookingPaymentView(b);
      return sum + (payment.actualWalletCredit ?? payment.estimatedWalletCredit ?? 0);
    }, 0);
    return {
      totalBookings,
      totalValue,
      recordedPayments,
      outstandingBalances,
      earnings,
      pendingPayouts,
      pendingCount: payoutCandidates.length,
    };
  }, [allBookings]);

  // Pagination
  const totalPages = Math.ceil(filteredBookings.length / itemsPerPage);
  const paginatedBookings = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredBookings.slice(start, start + itemsPerPage);
  }, [filteredBookings, currentPage, itemsPerPage]);

  // Declined appointments filtering
  const filteredDeclined = useMemo(() => {
    let items = [...(declinedAppointments as DeclinedAppointment[])];
    if (declinedSearch) {
      const q = declinedSearch.toLowerCase();
      items = items.filter((a) =>
        a.businessName?.toLowerCase().includes(q) ||
        a.clientName?.toLowerCase().includes(q) ||
        a.reason?.toLowerCase().includes(q)
      );
    }
    return items;
  }, [declinedAppointments, declinedSearch]);

  const declinedTotalPages = Math.ceil(filteredDeclined.length / ITEMS_PER_PAGE_OPTIONS[0]);
  const paginatedDeclined = filteredDeclined.slice(
    (declinedPage - 1) * ITEMS_PER_PAGE_OPTIONS[0],
    declinedPage * ITEMS_PER_PAGE_OPTIONS[0]
  );

  const declinedCount = (declinedAppointments as DeclinedAppointment[]).length;

  // Mutations
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Booking> }) => {
      const response = await apiClient.put(`/bookings/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
      setIsEditModalOpen(false);
      setSelectedBooking(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/bookings/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
    },
  });

  const createBookingMutation = useMutation({
    mutationFn: async (data: { clientId: string; serviceId: string; date: string; notes?: string; paymentMethod?: string }) => {
      const res = await apiClient.post('/bookings/admin', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
      setIsAddModalOpen(false);
      setAddForm({ clientId: '', serviceId: '', businessId: '', date: '', notes: '', paymentMethod: '' });
    },
  });

  useEffect(() => {
    if (isAddModalOpen) {
      apiClient.get('/users?role=client').then(res => setAddClients(res.data || [])).catch(() => {});
      apiClient.get('/services').then(res => setAddServices(res.data || [])).catch(() => {});
      apiClient.get('/businesses').then(res => setAddBusinesses(res.data || [])).catch(() => {});
    }
  }, [isAddModalOpen]);

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing bookings:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleExportBookings = () => {
    const headers = [
      'Date', 'Client', 'Service', 'Business', 'Staff', 'Status', 'Payment Status',
      'Plan (%)', 'Booking Value', 'Upfront Paid', 'Direct Paid', 'Total Recorded Payment',
      'Outstanding Balance', 'Full Platform Fee', 'Actual Wallet Credit', 'Fee Shortfall',
      'Gateway Refund', 'Direct Refund Due', 'Direct Refund Recorded',
    ];
    const rows = filteredBookings.map((b: Booking) => {
      const payment = getBookingPaymentView(b);
      return [
        formatBookingDate(b.date),
        b.client?.name || '',
        b.service?.name || '',
        b.business?.name || b.businessName || '',
        b.staff?.name || '',
        b.status || '',
        formatPaymentStatus(payment.paymentStatus),
        payment.planPercentage,
        payment.bookingValue,
        payment.upfrontAmount,
        payment.directPaymentAmount,
        payment.totalRecordedPayment,
        payment.outstandingAmount,
        payment.platformFeeAmount,
        payment.actualWalletCredit ?? '',
        payment.feeShortfallAmount,
        payment.gatewayRefundAmount,
        payment.directRefundDueAmount,
        payment.directRefundRecordedAmount,
      ];
    });
    downloadCSV('bookings-report', headers, rows);
  };

  useRegisterExport('/dashboard/bookings', handleExportBookings);

  const handleEdit = (booking: Booking) => {
    setSelectedBooking(booking);
    setIsEditModalOpen(true);
  };

  const handleDelete = (booking: Booking) => {
    setDeleteConfirm(booking);
  };

  const onSubmitEdit = (data: Partial<Booking>) => {
    if (selectedBooking) {
      const formattedData = {
        ...data,
        isRecurring: String(data.isRecurring) === 'true',
      };
      updateMutation.mutate({ id: selectedBooking.id, data: formattedData });
    }
  };

  const getInitial = (name?: string) => name?.charAt(0)?.toUpperCase() || '?';

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Manage all bookings across the platform
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium hover:from-[#9A7540] hover:to-[#795825] transition-all shadow-md shadow-[#B28B53]/20"
          >
            <Plus className="w-4 h-4" />
            Add Booking
          </button>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            className="flex items-center gap-2 bg-white border border-[#795825] text-[#795825] px-3 py-2 rounded-lg text-xs font-semibold hover:bg-[#795825]/5 transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleExportBookings}
            className="flex items-center gap-2 bg-white border border-[#795825] text-[#795825] px-4 py-2 rounded-lg text-xs font-semibold hover:bg-[#795825]/5 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6">
        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Total Bookings</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {summaryData.totalBookings}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#eff4ff] flex items-center justify-center text-[#795825]">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-green-600">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>16.7% vs last 7 days</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Total Booking Value</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {formatCurrency(summaryData.totalValue)}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#eff4ff] flex items-center justify-center text-[#795825]">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-green-600">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>18.3% vs last 7 days</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Recorded Customer Payments</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {formatCurrency(summaryData.recordedPayments)}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#eff4ff] flex items-center justify-center text-[#795825]">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[12px] font-semibold text-[#5f5e5e]">Upfront plus recorded direct payments</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Outstanding Balances</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {formatCurrency(summaryData.outstandingBalances)}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#eff4ff] flex items-center justify-center text-[#795825]">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[12px] font-semibold text-orange-500">Active installment balances</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Recorded Platform Earnings</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {formatCurrency(summaryData.earnings)}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#eff4ff] flex items-center justify-center text-[#795825]">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-green-600">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>18.3% vs last 7 days</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Eligible Payouts (Est.)</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {formatCurrency(summaryData.pendingPayouts)}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#eff4ff] flex items-center justify-center text-[#795825]">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-orange-500">
            <Clock className="w-3.5 h-3.5" />
            <span>{summaryData.pendingCount} full-payment bookings · before debt offsets</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#d2c4b5]/20">
        <button
          onClick={() => setActiveTab('bookings')}
          className={cn(
            'px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors',
            activeTab === 'bookings'
              ? 'border-[#795825] text-[#795825]'
              : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]',
          )}
        >
          All Bookings ({summaryData.totalBookings})
        </button>
        <button
          onClick={() => setActiveTab('declined')}
          className={cn(
            'px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors',
            activeTab === 'declined'
              ? 'border-[#795825] text-[#795825]'
              : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]',
          )}
        >
          Declined ({declinedCount})
          {declinedCount > 0 && (
            <span className="ml-2 px-1.5 py-0.5 bg-red-100 text-red-600 rounded-full text-[9px] font-bold">
              {declinedCount}
            </span>
          )}
        </button>
      </div>

      {/* ─── BOOKINGS TAB ─────────────────────────────────────────────── */}
      {activeTab === 'bookings' && (
      <>
      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[300px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e]" />
          <input
            type="text"
            placeholder="Search by booking ID, client or business..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            className="w-full pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#795825] focus:ring-1 focus:ring-[#795825]/20"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={businessFilter}
            onChange={(e) => { setBusinessFilter(e.target.value); setCurrentPage(1); }}
            className="bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg px-4 py-2 text-sm text-[#0b1c30] focus:outline-none focus:border-[#795825]"
          >
            <option value="">All Businesses</option>
            {uniqueBusinesses.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <select
            value={statusDropdown}
            onChange={(e) => { setStatusDropdown(e.target.value); setCurrentPage(1); }}
            className="bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg px-4 py-2 text-sm text-[#0b1c30] focus:outline-none focus:border-[#795825]"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            value={paymentFilter}
            onChange={(e) => { setPaymentFilter(e.target.value); setCurrentPage(1); }}
            className="bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg px-4 py-2 text-sm text-[#0b1c30] focus:outline-none focus:border-[#795825]"
          >
            <option value="">All Payment Status</option>
            <option value="awaiting_payment">Awaiting Payment</option>
            <option value="pending">Pending (Legacy)</option>
            <option value="paid">Paid (Legacy)</option>
            <option value="held_in_escrow">Held in Escrow</option>
            <option value="installment_balance_pending">Installment Balance Pending</option>
            <option value="paid_to_business">Paid to Business</option>
            <option value="refund_pending">Refund Pending</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="text-center py-12 text-[#5f5e5e]">Loading bookings...</div>
          ) : paginatedBookings.length === 0 ? (
            <div className="text-center py-12 text-[#5f5e5e]">No bookings found</div>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr className="text-left border-b border-[#d2c4b5]/10">
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Booking ID</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Client</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Business</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Service</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Staff</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Date & Time</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider text-right">Booking Value / Recorded</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Payment</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d2c4b5]/5">
                {paginatedBookings.map((booking: Booking) => {
                  const payment = getBookingPaymentView(booking);
                  return (
                  <tr key={booking.id} className="hover:bg-[#B28B53]/5 transition-colors group">
                    {/* Booking ID */}
                    <td className="px-6 py-4 text-sm font-bold text-[#0b1c30]">{booking.id?.slice(0, 8) || 'N/A'}</td>

                    {/* Client */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#eff4ff] flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-[#795825]">{getInitial(booking.client?.name)}</span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[#0b1c30] leading-none">{booking.client?.name || 'N/A'}</p>
                          {booking.client?.phoneNumber && (
                            <p className="text-[11px] text-[#5f5e5e] mt-1">{booking.client.phoneNumber}</p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Business */}
                    <td className="px-6 py-4 text-sm text-[#5f5e5e]">{booking.business?.name || booking.businessName || 'N/A'}</td>

                    {/* Service */}
                    <td className="px-6 py-4 text-sm text-[#5f5e5e]">{booking.service?.name || 'N/A'}</td>

                    {/* Staff */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {booking.staff?.name ? (
                          <>
                            <div className="w-6 h-6 rounded-full bg-[#e5eeff] flex items-center justify-center flex-shrink-0">
                              <span className="text-[9px] font-bold text-[#795825]">{getInitial(booking.staff.name)}</span>
                            </div>
                            <div>
                              <p className="text-xs font-medium text-[#0b1c30] leading-none">{booking.staff.name}</p>
                              {booking.staff.title && (
                                <p className="text-[10px] text-[#5f5e5e] mt-0.5">{booking.staff.title}</p>
                              )}
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-[#807568]">Any Staff</span>
                        )}
                      </div>
                    </td>

                    {/* Date & Time */}
                    <td className="px-6 py-4 text-sm text-[#5f5e5e]">
                      <p>{formatBookingDate(booking.date)}</p>
                      <p className="text-[11px] text-[#807568]">{formatBookingTime(booking.date)}</p>
                    </td>

                    {/* Booking value is separate from money actually recorded. */}
                    <td className="px-6 py-4 text-right">
                      <p className="text-sm font-bold text-[#0b1c30]">{formatCurrency(payment.bookingValue)}</p>
                      <p className="text-[11px] text-[#5f5e5e]">Recorded: {formatCurrency(payment.totalRecordedPayment)}</p>
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <span className={cn(
                          'px-3 py-1 rounded-lg text-[11px] font-bold w-fit',
                          statusColors[booking.status?.toLowerCase()] || 'bg-gray-100 text-gray-700'
                        )}>
                          {booking.status?.toUpperCase()}
                        </span>
                        {booking.isRecurring && (
                          <span className="px-2 py-0.5 text-[9px] font-bold bg-purple-100 text-purple-700 rounded-lg w-fit">
                            {booking.recurrenceInterval || 'Recurring'}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Payment */}
                    <td className="px-6 py-4">
                      <span className={cn(
                        'px-3 py-1 rounded-lg text-[11px] font-bold',
                        paymentColors[booking.paymentStatus || 'pending'] || 'bg-orange-100 text-orange-700'
                      )}>
                        {formatPaymentStatus(payment.paymentStatus)}
                      </span>
                      <p className="text-[10px] text-[#5f5e5e] mt-1">
                        {payment.planPercentage}% plan · Upfront {formatCurrency(payment.upfrontAmount)}
                      </p>
                      <p className="text-[10px] text-[#5f5e5e]">
                        Direct {formatCurrency(payment.directPaymentAmount)} · Due {formatCurrency(payment.outstandingAmount)}
                      </p>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => router.push(`/dashboard/bookings/${booking.id}`)}
                          className="w-7 h-7 rounded flex items-center justify-center text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(booking)}
                          className="w-7 h-7 rounded flex items-center justify-center text-[#795825] hover:bg-[#795825]/10 transition-colors"
                          title="Edit"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDelete(booking)}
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
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 flex items-center justify-between border-t border-[#d2c4b5]/10">
          <p className="text-sm text-[#5f5e5e]">
            Showing {filteredBookings.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredBookings.length)} of {filteredBookings.length} bookings
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="w-8 h-8 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] transition-colors disabled:opacity-40"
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
                    'w-8 h-8 flex items-center justify-center rounded text-xs font-bold transition-colors',
                    currentPage === page
                      ? 'bg-[#795825] text-white'
                      : 'border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff]'
                  )}
                >
                  {page}
                </button>
              );
            })}
            {totalPages > 5 && (
              <>
                <span className="text-[#5f5e5e]">...</span>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  className={cn(
                    'w-8 h-8 flex items-center justify-center rounded text-xs font-bold transition-colors',
                    currentPage === totalPages
                      ? 'bg-[#795825] text-white'
                      : 'border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff]'
                  )}
                >
                  {totalPages}
                </button>
              </>
            )}
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="w-8 h-8 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] transition-colors disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-[#5f5e5e]">Items per page:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded px-2 py-1 text-xs focus:outline-none"
            >
              {ITEMS_PER_PAGE_OPTIONS.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Booking" size="lg">
        <form key={selectedBooking?.id} onSubmit={handleSubmit(onSubmitEdit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Status"
              {...register('status')}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
            <Input label="Booking Date" type="datetime-local" {...register('date')} />
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" {...register('isRecurring')} className="w-4 h-4 rounded text-blue-600" />
                <span className="text-sm font-medium text-gray-700">Recurring Appointment</span>
              </label>
            </div>
            <Select
              label="Recurrence Interval"
              {...register('recurrenceInterval')}
              options={[
                { value: '', label: 'None' },
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'biweekly', label: 'Bi-weekly' },
                { value: 'monthly', label: 'Monthly' },
              ]}
            />
            <Input label="Recurrence End Date" type="date" {...register('recurrenceEndDate')} />
            <Input label="Recurrence Pattern" {...register('recurrencePattern')} placeholder="e.g. every 2 days" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input label="Client ID" {...register('clientId')} />
            <Input label="Service ID" {...register('serviceId')} />
            <Input label="Business ID" {...register('businessId')} />
            <Input label="Staff ID" {...register('staffId')} />
          </div>

          <Textarea label="Notes" {...register('notes')} placeholder="Add any notes..." />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Updating...' : 'Update Booking'}
            </Button>
          </div>
        </form>
      </Modal>
      </>
      )}

      {/* ─── DECLINED TAB ─────────────────────────────────────────────── */}
      {activeTab === 'declined' && (
        <>
          {/* Declined Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-red-50 p-2 rounded-lg"><XCircle className="w-5 h-5 text-red-500" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Total Declined</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">{declinedCount}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-amber-50 p-2 rounded-lg"><AlertTriangle className="w-5 h-5 text-amber-500" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Unique Businesses</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">
                {new Set((declinedAppointments as DeclinedAppointment[]).map((a) => a.businessId)).size}
              </p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-[#795825]/10 p-2 rounded-lg"><Clock className="w-5 h-5 text-[#795825]" /></div>
                <p className="text-xs text-[#5f5e5e] uppercase font-semibold">Unique Clients</p>
              </div>
              <p className="text-2xl font-bold text-[#0b1c30]">
                {new Set((declinedAppointments as DeclinedAppointment[]).map((a) => a.clientId)).size}
              </p>
            </div>
          </div>

          {/* Declined Search */}
          <div className="bg-white p-4 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[250px] relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e]" />
              <input
                type="text"
                placeholder="Search by business, client or reason..."
                value={declinedSearch}
                onChange={(e) => { setDeclinedSearch(e.target.value); setDeclinedPage(1); }}
                className="w-full pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#795825] focus:ring-1 focus:ring-[#795825]/20"
              />
            </div>
            <button
              onClick={() => refetchDeclined()}
              className="flex items-center gap-1.5 text-xs text-[#795825] font-semibold hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {/* Declined Table */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow overflow-hidden">
            <div className="overflow-x-auto">
              {declinedLoading ? (
                <div className="text-center py-12 text-[#5f5e5e]">Loading declined appointments...</div>
              ) : paginatedDeclined.length === 0 ? (
                <div className="text-center py-12 text-[#5f5e5e]">
                  <XCircle className="mx-auto h-8 w-8 text-[#d2c4b5] mb-3" />
                  No declined appointments found
                </div>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="text-left border-b border-[#d2c4b5]/10">
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Date Declined</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Business</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Client</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Original Date</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2c4b5]/5">
                    {paginatedDeclined.map((appt: DeclinedAppointment) => (
                      <tr key={appt.id} className="hover:bg-[#B28B53]/5 transition-colors">
                        <td className="px-6 py-4 text-sm text-[#5f5e5e]">{formatBookingDate(appt.createdAt)}</td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-[#0b1c30]">{appt.businessName}</div>
                          <div className="text-[11px] text-[#5f5e5e]">{appt.businessEmail}</div>
                          {appt.businessPhone && (
                            <div className="text-[11px] text-[#5f5e5e]">{appt.businessPhone}</div>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-[#0b1c30]">{appt.clientName}</div>
                          <div className="text-[11px] text-[#5f5e5e]">{appt.clientEmail}</div>
                          {appt.clientPhone && (
                            <div className="text-[11px] text-[#5f5e5e]">{appt.clientPhone}</div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-[#5f5e5e]">{formatBookingDate(appt.bookingDate)}</td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-[#0b1c30] max-w-xs break-words">{appt.reason}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination */}
            {filteredDeclined.length > 0 && (
              <div className="px-6 py-3 flex justify-between items-center border-t border-[#d2c4b5]/10">
                <p className="text-xs text-[#5f5e5e]">
                  Showing {(declinedPage - 1) * ITEMS_PER_PAGE_OPTIONS[0] + 1} to {Math.min(declinedPage * ITEMS_PER_PAGE_OPTIONS[0], filteredDeclined.length)} of {filteredDeclined.length}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setDeclinedPage((p) => Math.max(1, p - 1))}
                    disabled={declinedPage === 1}
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#d2c4b5]/30 text-[#5f5e5e] hover:bg-[#eff4ff] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  {Array.from({ length: Math.min(declinedTotalPages, 5) }, (_, i) => {
                    let page: number;
                    if (declinedTotalPages <= 5) page = i + 1;
                    else if (declinedPage <= 3) page = i + 1;
                    else if (declinedPage >= declinedTotalPages - 2) page = declinedTotalPages - 4 + i;
                    else page = declinedPage - 2 + i;
                    return (
                      <button
                        key={page}
                        onClick={() => setDeclinedPage(page)}
                        className={cn(
                          'w-7 h-7 flex items-center justify-center rounded text-xs font-semibold transition-colors',
                          declinedPage === page ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#eff4ff]',
                        )}
                      >
                        {page}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setDeclinedPage((p) => Math.min(declinedTotalPages, p + 1))}
                    disabled={declinedPage === declinedTotalPages}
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

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { if (deleteConfirm) { deleteMutation.mutate(deleteConfirm.id); setDeleteConfirm(null); } }}
        title="Delete Booking"
        message="Are you sure you want to delete this booking? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        isPending={deleteMutation.isPending}
        pendingLabel="Deleting..."
      />

      {/* Add Booking Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add New Booking">
        <form onSubmit={(e) => { e.preventDefault(); createBookingMutation.mutate({ clientId: addForm.clientId, serviceId: addForm.serviceId, date: addForm.date, notes: addForm.notes, paymentMethod: addForm.paymentMethod }); }} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Client *</label>
            <select
              value={addForm.clientId}
              onChange={(e) => setAddForm({ ...addForm, clientId: e.target.value })}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="">Select a client</option>
              {addClients.map((c) => (
                <option key={c.id} value={c.id}>{c.name || c.email}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Business *</label>
            <select
              value={addForm.businessId}
              onChange={(e) => setAddForm({ ...addForm, businessId: e.target.value })}
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="">Select a business (optional)</option>
              {addBusinesses.map((b) => (
                <option key={b.id} value={b.id}>{b.name || b.businessName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Service *</label>
            <select
              value={addForm.serviceId}
              onChange={(e) => setAddForm({ ...addForm, serviceId: e.target.value })}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="">Select a service</option>
              {addServices.map((s) => (
                <option key={s.id} value={s.id}>{s.name}{s.price ? ` - ₦${s.price.toLocaleString()}` : ''}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Date & Time *</label>
            <input
              type="datetime-local"
              value={addForm.date}
              onChange={(e) => setAddForm({ ...addForm, date: e.target.value })}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Payment Method</label>
            <select
              value={addForm.paymentMethod}
              onChange={(e) => setAddForm({ ...addForm, paymentMethod: e.target.value })}
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 bg-white"
            >
              <option value="">Select payment method</option>
              <option value="card">Card</option>
              <option value="cash">Cash</option>
              <option value="transfer">Transfer</option>
              <option value="wallet">Wallet</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Notes</label>
            <textarea
              value={addForm.notes}
              onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-[#d2c4b5]/30 rounded-lg text-sm outline-none focus:border-[#B28B53] focus:ring-1 focus:ring-[#B28B53]/20 resize-none"
              placeholder="Optional booking notes..."
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createBookingMutation.isPending}>
              {createBookingMutation.isPending ? 'Creating...' : 'Create Booking'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function BookingsPage() {
  return (
    <Suspense fallback={<div className="text-center py-8 text-[#5f5e5e]">Loading bookings...</div>}>
      <BookingsContent />
    </Suspense>
  );
}
