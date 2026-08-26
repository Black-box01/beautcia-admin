'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatDate, formatCurrency } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import {
  Building2, CheckCircle2, XCircle, Star, Wallet,
  Search, RefreshCw, ChevronLeft, ChevronRight,
  Eye, Copy, MapPin, Phone, Mail, Globe, TrendingUp,
  AlertTriangle, Users, ShieldCheck, Clock, Download, Plus,
} from 'lucide-react';
import { useForm } from 'react-hook-form';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Business {
  id: string;
  name: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  website?: string;
  location?: string;
  serviceLocation?: string;
  serviceArea?: number;
  serviceAreas?: string;
  openingHours?: string;
  idType?: string;
  workDays?: string;
  workHours?: string;
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  balance: number;
  rating: number;
  reviewCount: number;
  confirmed: boolean;
  createdAt: string;
  updatedAt?: string;
  ownerId?: string;
  profileImageUrl?: string;
  idFrontUrl?: string;
  idBackUrl?: string;
  facialVerificationUrl?: string;
  galleryImages?: string;
  _isIncompleteProfile?: boolean;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ITEMS_PER_PAGE_OPTIONS = [10, 20, 50];

const getInitial = (name?: string) => name?.charAt(0)?.toUpperCase() || '?';

const formatBizDate = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
};

const cleanUrl = (url?: string) => url ? url.replace(/["`]/g, '').trim() : '';

// ─── Component ───────────────────────────────────────────────────────────────

export default function BusinessesPage() {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileFilter, setProfileFilter] = useState<'all' | 'complete' | 'incomplete'>('all');
  const [verifiedFilter, setVerifiedFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedBusinesses, setSelectedBusinesses] = useState<string[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<Business | null>(null);
  const [isAddServiceModalOpen, setIsAddServiceModalOpen] = useState(false);
  const [addServiceForm, setAddServiceForm] = useState({ businessId: '', name: '', category: '', price: '', duration: '', description: '' });
  const [allBusinessesList, setAllBusinessesList] = useState<Business[]>([]);
  const [ownerRole, setOwnerRole] = useState('business');

  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm<Partial<Business>>();

  // Fetch businesses
  const { data: businesses = [], isLoading, refetch } = useQuery({
    queryKey: ['businesses'],
    queryFn: async () => {
      const response = await apiClient.get('/businesses');
      return response.data;
    },
  });

  // Fetch all users for owner role lookup
  const { data: allUsers = [] } = useQuery({
    queryKey: ['allUsersForRoleLookup'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data;
    },
  });

  // Fetch business users for incomplete profiles
  const { data: businessUsers = [] } = useQuery({
    queryKey: ['businessUsers'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data.filter((user: any) => user.role?.toLowerCase() === 'business');
    },
  });

  // Merge businesses with incomplete profiles
  const mergedBusinesses = useMemo(() => {
    const businessIds = new Set(businesses.map((b: Business) => b.ownerId));
    const incompleteProfiles = businessUsers
      .filter((user: any) => !businessIds.has(user.id))
      .map((user: any) => ({
        id: `user_${user.id}`,
        name: user.name || 'Unnamed Business',
        email: user.email || 'No email',
        phone: user.phoneNumber || 'No phone',
        address: '', city: '', state: '', zipCode: '', website: '',
        location: '', serviceLocation: '', serviceArea: 0, serviceAreas: '',
        openingHours: '', idType: '', workDays: '', workHours: '',
        accountName: '', accountNumber: '', bankName: '',
        balance: 0, rating: 0, reviewCount: 0, confirmed: false,
        createdAt: user.createdAt, updatedAt: user.createdAt,
        ownerId: user.id, profileImageUrl: user.profileImageUrl,
        idFrontUrl: '', idBackUrl: '', facialVerificationUrl: '', galleryImages: '',
        description: '', _isIncompleteProfile: true,
      }));
    return [...businesses, ...incompleteProfiles];
  }, [businesses, businessUsers]);

  // Stats
  const stats = useMemo(() => {
    const all = mergedBusinesses;
    const complete = all.filter((b: Business) => !b._isIncompleteProfile);
    const incomplete = all.filter((b: Business) => b._isIncompleteProfile);
    const verified = all.filter((b: Business) => b.confirmed).length;
    const totalBalance = all.reduce((sum: number, b: Business) => sum + (b.balance || 0), 0);
    const avgRating = complete.length > 0
      ? complete.reduce((sum: number, b: Business) => sum + (b.rating || 0), 0) / complete.length
      : 0;
    return {
      total: all.length,
      complete: complete.length,
      incomplete: incomplete.length,
      verified,
      pending: all.length - verified,
      totalBalance,
      avgRating: Math.round(avgRating * 10) / 10,
    };
  }, [mergedBusinesses]);

  // Top rated vendors for sidebar
  const topRated = useMemo(() => {
    return [...mergedBusinesses]
      .filter((b: Business) => b.rating > 0)
      .sort((a: Business, b: Business) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 5);
  }, [mergedBusinesses]);

  // Recent vendors for sidebar
  const recentVendors = useMemo(() => {
    return [...mergedBusinesses]
      .sort((a: Business, b: Business) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [mergedBusinesses]);

  // Filter
  const isProfileComplete = (b: Business) => !b._isIncompleteProfile && !b.id.startsWith('user_');

  const { dateFrom, dateTo } = useDashboardStore();
  const filteredBusinesses = useMemo(() => {
    let result = filterByDateRange([...mergedBusinesses], dateFrom, dateTo, 'createdAt' as any);
    if (profileFilter === 'complete') result = result.filter((b: Business) => isProfileComplete(b));
    if (profileFilter === 'incomplete') result = result.filter((b: Business) => !isProfileComplete(b));
    if (verifiedFilter === 'verified') result = result.filter((b: Business) => b.confirmed);
    if (verifiedFilter === 'pending') result = result.filter((b: Business) => !b.confirmed);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter((b: Business) =>
        b.name?.toLowerCase().includes(q) ||
        b.email?.toLowerCase().includes(q) ||
        b.phone?.toLowerCase().includes(q) ||
        b.city?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [mergedBusinesses, profileFilter, verifiedFilter, searchQuery, dateFrom, dateTo]);

  // Pagination
  const totalPages = Math.ceil(filteredBusinesses.length / itemsPerPage);
  const paginatedBusinesses = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredBusinesses.slice(start, start + itemsPerPage);
  }, [filteredBusinesses, currentPage, itemsPerPage]);

  // Reset page on filter change
  const handleProfileFilterChange = (filter: 'all' | 'complete' | 'incomplete') => {
    setProfileFilter(filter);
    setSelectedBusinesses([]);
    setCurrentPage(1);
  };

  // Mutations
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Business> }) => {
      const response = await apiClient.put(`/businesses/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      setIsEditModalOpen(false);
      setSelectedBusiness(null);
      reset();
    },
  });

  const updateUserRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      const response = await apiClient.put(`/users/${userId}`, { role });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      queryClient.invalidateQueries({ queryKey: ['allUsersForRoleLookup'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/businesses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
    },
  });

  const createServiceMutation = useMutation({
    mutationFn: async (data: { businessId: string; name: string; category: string; price: number; duration?: number; description?: string }) => {
      const res = await apiClient.post(`/services/business/${data.businessId}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      setIsAddServiceModalOpen(false);
      setAddServiceForm({ businessId: '', name: '', category: '', price: '', duration: '', description: '' });
    },
  });

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing businesses:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleEdit = (business: Business) => {
    setSelectedBusiness(business);
    reset({ ...business, confirmed: String(business.confirmed) as any });
    // Look up the owner's current role
    const owner = allUsers.find((u: any) => u.id === business.ownerId);
    setOwnerRole(owner?.role || 'business');
    setIsEditModalOpen(true);
  };

  const handleView = (business: Business) => {
    setSelectedBusiness(business);
    setIsViewModalOpen(true);
  };

  const handleDelete = (business: Business) => {
    setDeleteConfirm(business);
  };

  const toggleSelection = (id: string) => {
    setSelectedBusinesses((prev) =>
      prev.includes(id) ? prev.filter((bId) => bId !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    if (selectedBusinesses.length === paginatedBusinesses.length) {
      setSelectedBusinesses([]);
    } else {
      setSelectedBusinesses(paginatedBusinesses.map((b: Business) => b.id));
    }
  };

  const copySelectedInfo = () => {
    const selected = filteredBusinesses.filter((b: Business) => selectedBusinesses.includes(b.id));
    const text = selected.map((b: Business) => `${b.name} - ${b.email || 'No email'}`).join('\n');
    navigator.clipboard.writeText(text);
  };

  const onSubmitEdit = (data: Partial<Business>) => {
    if (selectedBusiness) {
      const formattedData = {
        ...data,
        confirmed: String(data.confirmed) === 'true',
        balance: data.balance ? parseFloat(data.balance as any) : 0,
        rating: data.rating ? parseFloat(data.rating as any) : 0,
        reviewCount: data.reviewCount ? parseInt(data.reviewCount as any, 10) : 0,
        serviceArea: data.serviceArea ? parseInt(data.serviceArea as any, 10) : 15,
      };
      updateMutation.mutate({ id: selectedBusiness.id, data: formattedData });
      // Update owner role if changed
      if (selectedBusiness.ownerId && ownerRole !== (allUsers.find((u: any) => u.id === selectedBusiness.ownerId)?.role || 'business')) {
        updateUserRoleMutation.mutate({ userId: selectedBusiness.ownerId, role: ownerRole });
      }
    }
  };

  const handleExportBusinesses = () => {
    const headers = ['Name', 'Email', 'Phone', 'City', 'State', 'Rating', 'Status', 'Balance', 'Created Date'];
    const rows = filteredBusinesses.map((b: Business) => [
      b.name || '',
      b.email || '',
      b.phone || '',
      b.city || '',
      b.state || '',
      b.rating || 0,
      b.confirmed ? 'Verified' : 'Pending',
      b.balance ? `\u20a6${b.balance.toLocaleString()}` : '\u20a60',
      formatBizDate(b.createdAt),
    ]);
    downloadCSV('vendors-report', headers, rows);
  };

  useRegisterExport('/dashboard/businesses', handleExportBusinesses);

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Manage all vendors on the platform
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setIsAddServiceModalOpen(true); setAllBusinessesList(businesses || []); }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium hover:from-[#9A7540] hover:to-[#795825] transition-all shadow-md shadow-[#B28B53]/20"
          >
            <Plus className="w-4 h-4" />
            Add Service
          </button>
          <button
            onClick={handleExportBusinesses}
            className="flex items-center gap-2 bg-white border border-[#795825] text-[#795825] px-4 py-2 rounded-lg text-xs font-semibold hover:bg-[#795825]/5 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            className="flex items-center gap-2 bg-white border border-[#795825] text-[#795825] px-4 py-2 rounded-lg text-xs font-semibold hover:bg-[#795825]/5 transition-colors"
          >
            <RefreshCw className={cn('w-4 h-4', isRefreshing && 'animate-spin')} />
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Total Vendors</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {stats.total}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#eff4ff] flex items-center justify-center text-[#795825]">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-[#795825]">
            <Building2 className="w-3.5 h-3.5" />
            <span>All registered vendors</span>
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
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Awaiting verification</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#d2c4b5]/10 card-shadow flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs text-[#5f5e5e] font-semibold uppercase tracking-wider">Avg. Rating</p>
              <h4 className="text-2xl font-bold text-[#0b1c30] mt-1" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
                {stats.avgRating}
              </h4>
            </div>
            <div className="w-10 h-10 rounded-lg bg-yellow-50 flex items-center justify-center text-yellow-600">
              <Star className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[12px] font-semibold text-yellow-600">
            <Star className="w-3.5 h-3.5" />
            <span>Across all vendors</span>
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
            <span>Combined vendor balance</span>
          </div>
        </div>
      </div>

      {/* 12-Column Grid: Table + Sidebar */}
      <div className="grid grid-cols-12 gap-6">
        {/* Left: Table Area (9 cols) */}
        <div className="col-span-12 lg:col-span-9 space-y-4">
          {/* Tabs + Filter Bar */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow">
            {/* Tabs */}
            <div className="flex items-center gap-1 px-4 pt-4 border-b border-[#d2c4b5]/10">
              {(['all', 'complete', 'incomplete'] as const).map((tab) => {
                const count = tab === 'all' ? stats.total : tab === 'complete' ? stats.complete : stats.incomplete;
                return (
                  <button
                    key={tab}
                    onClick={() => handleProfileFilterChange(tab)}
                    className={cn(
                      'px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors',
                      profileFilter === tab
                        ? 'border-[#795825] text-[#795825]'
                        : 'border-transparent text-[#5f5e5e] hover:text-[#0b1c30]'
                    )}
                  >
                    {tab === 'all' ? 'All' : tab === 'complete' ? 'Complete' : 'Incomplete'} ({count})
                  </button>
                );
              })}
            </div>

            {/* Filters */}
            <div className="p-4 flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[250px] relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e]" />
                <input
                  type="text"
                  placeholder="Search by name, email, phone, or city..."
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
                {selectedBusinesses.length > 0 && (
                  <button
                    onClick={copySelectedInfo}
                    className="flex items-center gap-1.5 text-xs text-[#795825] font-semibold bg-[#795825]/10 px-3 py-1.5 rounded-lg"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy {selectedBusinesses.length} selected
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow overflow-hidden">
            <div className="overflow-x-auto">
              {isLoading ? (
                <div className="text-center py-12 text-[#5f5e5e]">Loading vendors...</div>
              ) : paginatedBusinesses.length === 0 ? (
                <div className="text-center py-12 text-[#5f5e5e]">No vendors found</div>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="text-left border-b border-[#d2c4b5]/10">
                      <th className="px-4 py-4 w-10">
                        <input
                          type="checkbox"
                          checked={selectedBusinesses.length === paginatedBusinesses.length && paginatedBusinesses.length > 0}
                          onChange={selectAll}
                          className="w-4 h-4 rounded accent-[#795825]"
                        />
                      </th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Vendor</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Contact</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Location</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Rating</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider text-right">Balance</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider">Joined</th>
                      <th className="px-6 py-4 text-[11px] font-bold text-[#5f5e5e] uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2c4b5]/5">
                    {paginatedBusinesses.map((biz: Business) => (
                      <tr key={biz.id} className="hover:bg-[#B28B53]/5 transition-colors group">
                        {/* Checkbox */}
                        <td className="px-4 py-4">
                          <input
                            type="checkbox"
                            checked={selectedBusinesses.includes(biz.id)}
                            onChange={() => toggleSelection(biz.id)}
                            className="w-4 h-4 rounded accent-[#795825]"
                          />
                        </td>

                        {/* Vendor */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {biz.profileImageUrl ? (
                              <img src={cleanUrl(biz.profileImageUrl)} alt={biz.name} className="w-9 h-9 rounded-lg object-cover flex-shrink-0" />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-[#eff4ff] flex items-center justify-center flex-shrink-0">
                                <span className="text-xs font-bold text-[#795825]">{getInitial(biz.name)}</span>
                              </div>
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-semibold text-[#0b1c30] leading-none">{biz.name}</p>
                                {biz._isIncompleteProfile && (
                                  <span className="px-1.5 py-0.5 bg-red-50 text-red-600 text-[9px] font-bold rounded">INCOMPLETE</span>
                                )}
                              </div>
                              {biz.description && (
                                <p className="text-[11px] text-[#5f5e5e] mt-1 truncate max-w-[200px]">{biz.description}</p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Contact */}
                        <td className="px-6 py-4">
                          <p className="text-xs text-[#0b1c30]">{biz.email}</p>
                          <p className="text-[11px] text-[#5f5e5e] mt-0.5">{biz.phone || '—'}</p>
                        </td>

                        {/* Location */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#807568]" />
                            <span className="text-xs text-[#5f5e5e]">{biz.city || biz.serviceLocation || '—'}</span>
                          </div>
                        </td>

                        {/* Rating */}
                        <td className="px-6 py-4">
                          {biz.rating > 0 ? (
                            <div className="flex items-center gap-1.5">
                              <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                              <span className="text-sm font-semibold text-[#0b1c30]">{biz.rating.toFixed(1)}</span>
                              <span className="text-[10px] text-[#5f5e5e]">({biz.reviewCount || 0})</span>
                            </div>
                          ) : (
                            <span className="text-xs text-[#807568]">No ratings</span>
                          )}
                        </td>

                        {/* Balance */}
                        <td className="px-6 py-4 text-sm font-bold text-[#0b1c30] text-right">
                          {formatCurrency(biz.balance || 0)}
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          {biz.confirmed ? (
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
                          {formatBizDate(biz.createdAt)}
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleView(biz)}
                              className="w-7 h-7 rounded flex items-center justify-center text-blue-600 hover:bg-blue-50 transition-colors"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleEdit(biz)}
                              className="w-7 h-7 rounded flex items-center justify-center text-[#795825] hover:bg-[#795825]/10 transition-colors"
                              title="Edit"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDelete(biz)}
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
                Showing {filteredBusinesses.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredBusinesses.length)} of {filteredBusinesses.length} vendors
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
                  disabled={currentPage === totalPages}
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

          {/* Profile Completeness */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow p-5">
            <h4 className="text-sm font-bold text-[#0b1c30] mb-4" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
              Profile Status
            </h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-[#0b1c30]">Complete</span>
                </div>
                <span className="text-sm font-bold text-[#0b1c30]">{stats.complete}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  <span className="text-sm text-[#0b1c30]">Incomplete</span>
                </div>
                <span className="text-sm font-bold text-red-600">{stats.incomplete}</span>
              </div>
              <div className="mt-2 h-2 bg-[#f0f0f0] rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full transition-all duration-500" style={{ width: `${stats.total > 0 ? (stats.complete / stats.total) * 100 : 0}%` }} />
              </div>
              <p className="text-[11px] text-[#5f5e5e] text-center">
                {stats.total > 0 ? Math.round((stats.complete / stats.total) * 100) : 0}% complete
              </p>
            </div>
          </div>

          {/* Top Rated Vendors */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow p-5">
            <h4 className="text-sm font-bold text-[#0b1c30] mb-4" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
              Top Rated Vendors
            </h4>
            <div className="space-y-3">
              {topRated.length === 0 ? (
                <p className="text-xs text-[#5f5e5e]">No ratings yet</p>
              ) : (
                topRated.map((biz: Business, i: number) => (
                  <div key={biz.id} className="flex items-center gap-3">
                    <span className="text-xs font-bold text-[#807568] w-4">#{i + 1}</span>
                    <div className="w-8 h-8 rounded-lg bg-[#eff4ff] flex items-center justify-center flex-shrink-0">
                      <span className="text-[10px] font-bold text-[#795825]">{getInitial(biz.name)}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#0b1c30] truncate">{biz.name}</p>
                      <div className="flex items-center gap-1">
                        <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
                        <span className="text-[11px] font-semibold text-[#0b1c30]">{biz.rating.toFixed(1)}</span>
                        <span className="text-[10px] text-[#5f5e5e]">({biz.reviewCount})</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Vendors */}
          <div className="bg-white rounded-xl border border-[#d2c4b5]/10 card-shadow p-5">
            <h4 className="text-sm font-bold text-[#0b1c30] mb-4" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
              Recent Vendors
            </h4>
            <div className="space-y-3">
              {recentVendors.map((biz: Business) => (
                <div key={biz.id} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#eff4ff] flex items-center justify-center flex-shrink-0">
                    <span className="text-[10px] font-bold text-[#795825]">{getInitial(biz.name)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0b1c30] truncate">{biz.name}</p>
                    <p className="text-[10px] text-[#5f5e5e]">{formatBizDate(biz.createdAt)}</p>
                  </div>
                  {biz.confirmed ? (
                    <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Business" size="lg">
        <form key={selectedBusiness?.id} onSubmit={handleSubmit(onSubmitEdit)} className="space-y-4 overflow-y-auto max-h-[80vh] p-1">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Business Name" {...register('name')} />
            <Input label="Email" type="email" {...register('email')} />
            <Input label="Phone" {...register('phone')} />
            <Input label="Website" {...register('website')} />
            <Input label="City" {...register('city')} />
            <Input label="State" {...register('state')} />
            <Input label="Zip Code" {...register('zipCode')} />
            <Input label="Location (Coordinates)" {...register('location')} />
            <Input label="Service Location" {...register('serviceLocation')} />
            <Input label="Service Area (km)" type="number" {...register('serviceArea')} />
            <Input label="Balance" type="number" step="0.01" {...register('balance')} />
            <Input label="Rating" type="number" step="0.1" max="5" min="0" {...register('rating')} />
            <Input label="Review Count" type="number" {...register('reviewCount')} />
            <Select
              label="Verification Status"
              {...register('confirmed')}
              options={[
                { value: 'true', label: 'Verified' },
                { value: 'false', label: 'Pending' },
              ]}
            />
            {selectedBusiness?.ownerId && (
              <div>
                <label className="block text-sm font-medium text-[#0b1c30] mb-1">Owner Role</label>
                <select
                  value={ownerRole}
                  onChange={(e) => setOwnerRole(e.target.value)}
                  className="w-full px-3 py-2 border border-[#d2c4b5] rounded-lg bg-white text-sm text-[#0b1c30] focus:outline-none focus:ring-2 focus:ring-[#B28B53]"
                >
                  <option value="client">Client</option>
                  <option value="business">Business</option>
                  <option value="admin">Admin</option>
                  <option value="support">Support</option>
                  <option value="marketer">Marketer</option>
                </select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="ID Type" {...register('idType')} />
            <Input label="Work Days" {...register('workDays')} placeholder="Mon,Tue,Wed..." />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Input label="Bank Name" {...register('bankName')} />
            <Input label="Account Name" {...register('accountName')} />
            <Input label="Account Number" {...register('accountNumber')} />
          </div>
          <Input label="Service Areas" {...register('serviceAreas')} placeholder="List of areas" />
          <Input label="Opening Hours" {...register('openingHours')} />
          <Input label="Address" {...register('address')} />
          <Textarea label="Description" {...register('description')} />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Updating...' : 'Update Business'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Details Modal */}
      <Modal isOpen={isViewModalOpen} onClose={() => setIsViewModalOpen(false)} title="Vendor Details" size="xl">
        {selectedBusiness && (
          <div className="space-y-6 overflow-y-auto max-h-[80vh] p-4">
            {/* Header */}
            <div className="flex items-start gap-6">
              <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#eff4ff] flex-shrink-0">
                {selectedBusiness.profileImageUrl ? (
                  <img src={cleanUrl(selectedBusiness.profileImageUrl)} alt={selectedBusiness.name} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/150?text=No+Image'; }} />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-2xl font-bold text-[#795825]">{getInitial(selectedBusiness.name)}</span>
                  </div>
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>{selectedBusiness.name}</h2>
                  {selectedBusiness._isIncompleteProfile && (
                    <span className="px-2 py-0.5 bg-red-50 text-red-600 text-[10px] font-bold rounded">INCOMPLETE PROFILE</span>
                  )}
                </div>
                <p className="text-sm text-[#5f5e5e] mt-1">{selectedBusiness.description || 'No description provided'}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <span className={cn('px-3 py-1 rounded-lg text-[11px] font-bold', selectedBusiness.confirmed ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700')}>
                    {selectedBusiness.confirmed ? 'Verified' : 'Pending Verification'}
                  </span>
                  {selectedBusiness.serviceLocation && (
                    <span className="px-3 py-1 rounded-lg text-[11px] font-bold bg-blue-100 text-blue-700">{selectedBusiness.serviceLocation}</span>
                  )}
                  {selectedBusiness.rating > 0 && (
                    <span className="px-3 py-1 rounded-lg text-[11px] font-bold bg-yellow-100 text-yellow-700 flex items-center gap-1">
                      <Star className="w-3 h-3 fill-yellow-600 text-yellow-600" /> {selectedBusiness.rating.toFixed(1)} ({selectedBusiness.reviewCount} reviews)
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700">{formatCurrency(selectedBusiness.balance)}</span>
                </div>
              </div>
            </div>

            {/* Contact & Location */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#f8f9ff] p-4 rounded-xl">
                <h3 className="font-bold text-[#0b1c30] mb-3 text-sm">Contact Information</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#807568]" /><span className="text-[#5f5e5e]">{selectedBusiness.email || 'N/A'}</span></div>
                  <div className="flex items-center gap-2"><Phone className="w-4 h-4 text-[#807568]" /><span className="text-[#5f5e5e]">{selectedBusiness.phone || 'N/A'}</span></div>
                  {selectedBusiness.website && (
                    <div className="flex items-center gap-2"><Globe className="w-4 h-4 text-[#807568]" /><a href={cleanUrl(selectedBusiness.website)} target="_blank" rel="noopener noreferrer" className="text-[#795825] hover:underline">{cleanUrl(selectedBusiness.website)}</a></div>
                  )}
                  <p className="text-[11px] text-[#807568] mt-2">Owner ID: {selectedBusiness.ownerId || 'N/A'}</p>
                  <p className="text-[11px] text-[#807568]">Created: {formatDate(selectedBusiness.createdAt)}</p>
                </div>
              </div>
              <div className="bg-[#f8f9ff] p-4 rounded-xl">
                <h3 className="font-bold text-[#0b1c30] mb-3 text-sm">Location Details</h3>
                <div className="space-y-2 text-sm">
                  <p><span className="text-[#807568]">Address:</span> <span className="text-[#5f5e5e]">{selectedBusiness.address || 'N/A'}</span></p>
                  <p><span className="text-[#807568]">City/State:</span> <span className="text-[#5f5e5e]">{selectedBusiness.city || '—'}, {selectedBusiness.state || '—'}</span></p>
                  <p><span className="text-[#807568]">Service Area:</span> <span className="text-[#5f5e5e]">{selectedBusiness.serviceArea || 0} km</span></p>
                  <p><span className="text-[#807568]">Areas:</span> <span className="text-[#5f5e5e]">{selectedBusiness.serviceAreas || 'N/A'}</span></p>
                </div>
              </div>
            </div>

            {/* Banking */}
            <div className="bg-[#f8f9ff] p-4 rounded-xl">
              <h3 className="font-bold text-[#0b1c30] mb-3 text-sm">Banking Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div><span className="text-[#807568] block text-xs">Bank</span><span className="font-medium text-[#0b1c30]">{selectedBusiness.bankName || 'N/A'}</span></div>
                <div><span className="text-[#807568] block text-xs">Account Name</span><span className="font-medium text-[#0b1c30]">{selectedBusiness.accountName || 'N/A'}</span></div>
                <div><span className="text-[#807568] block text-xs">Account Number</span><span className="font-medium text-[#0b1c30]">{selectedBusiness.accountNumber || 'N/A'}</span></div>
              </div>
            </div>

            {/* Verification Documents */}
            <div>
              <h3 className="font-bold text-[#0b1c30] mb-3 text-sm">Verification Documents</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(['idFrontUrl', 'idBackUrl', 'facialVerificationUrl'] as const).map((field) => {
                  const labels = { idFrontUrl: 'ID Front', idBackUrl: 'ID Back', facialVerificationUrl: 'Facial Verification' };
                  const url = cleanUrl(selectedBusiness[field]);
                  return (
                    <div key={field} className="border border-[#d2c4b5]/20 rounded-xl p-2">
                      <p className="text-xs text-[#807568] mb-2">{labels[field]}</p>
                      <div className="aspect-video bg-[#f8f9ff] rounded-lg overflow-hidden">
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer">
                            <img src={url} alt={labels[field]} className="w-full h-full object-cover hover:scale-105 transition-transform" onError={(e) => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/300x200?text=Error'; }} />
                          </a>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#807568] text-xs">No Image</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Work Schedule */}
            <div className="bg-[#f8f9ff] p-4 rounded-xl">
              <h3 className="font-bold text-[#0b1c30] mb-3 text-sm">Work Schedule</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <span className="text-[#807568] block text-xs mb-1">Opening Days</span>
                  <p className="text-sm text-[#5f5e5e]">
                    {(() => {
                      try {
                        if (!selectedBusiness.openingHours) return 'N/A';
                        let days = selectedBusiness.openingHours;
                        if (days.startsWith('[') || days.startsWith('"[')) {
                          const clean = days.replace(/^"|"$/g, '').replace(/\\"/g, '"');
                          const parsed = JSON.parse(clean);
                          return Array.isArray(parsed) ? parsed.join(', ') : days;
                        }
                        return days;
                      } catch { return selectedBusiness.openingHours || 'N/A'; }
                    })()}
                  </p>
                </div>
                <div>
                  <span className="text-[#807568] block text-xs mb-1">Work Hours</span>
                  <div className="text-sm space-y-1">
                    {(() => {
                      try {
                        if (!selectedBusiness.workHours) return <p className="text-[#5f5e5e]">N/A</p>;
                        let hoursStr = selectedBusiness.workHours;
                        if (hoursStr.startsWith('"') && hoursStr.endsWith('"')) hoursStr = hoursStr.slice(1, -1).replace(/\\"/g, '"');
                        const hours = JSON.parse(hoursStr);
                        if (typeof hours === 'object' && hours !== null) {
                          return Object.entries(hours).map(([day, time]: [string, any]) => (
                            <div key={day} className="flex justify-between max-w-xs">
                              <span className="font-medium text-[#0b1c30]">{day}:</span>
                              <span className="text-[#5f5e5e]">{time.open} - {time.close}</span>
                            </div>
                          ));
                        }
                        return <p className="text-[#5f5e5e]">{String(selectedBusiness.workHours)}</p>;
                      } catch { return <p className="text-[#5f5e5e]">{String(selectedBusiness.workHours || 'N/A')}</p>; }
                    })()}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <Button type="button" onClick={() => setIsViewModalOpen(false)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { if (deleteConfirm) { deleteMutation.mutate(deleteConfirm.id); setDeleteConfirm(null); } }}
        title="Delete Business"
        message={`Are you sure you want to delete ${deleteConfirm?.name}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        isPending={deleteMutation.isPending}
        pendingLabel="Deleting..."
      />

      {/* Add Service Modal */}
      <Modal isOpen={isAddServiceModalOpen} onClose={() => setIsAddServiceModalOpen(false)} title="Add Service to Vendor" size="md">
        <form onSubmit={(e) => {
          e.preventDefault();
          createServiceMutation.mutate({
            businessId: addServiceForm.businessId,
            name: addServiceForm.name,
            category: addServiceForm.category,
            price: parseFloat(addServiceForm.price),
            duration: addServiceForm.duration ? parseInt(addServiceForm.duration, 10) : undefined,
            description: addServiceForm.description || undefined,
          });
        }} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Vendor</label>
            <select
              value={addServiceForm.businessId}
              onChange={(e) => setAddServiceForm(f => ({ ...f, businessId: e.target.value }))}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/50 rounded-xl text-sm focus:outline-none focus:border-[#B28B53] focus:ring-2 focus:ring-[#B28B53]/20"
            >
              <option value="">Select a vendor...</option>
              {allBusinessesList.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Service Name" value={addServiceForm.name} onChange={(e) => setAddServiceForm(f => ({ ...f, name: e.target.value }))} required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
            <Input label="Category" value={addServiceForm.category} onChange={(e) => setAddServiceForm(f => ({ ...f, category: e.target.value }))} required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Price (₦)" type="number" value={addServiceForm.price} onChange={(e) => setAddServiceForm(f => ({ ...f, price: e.target.value }))} required className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
            <Input label="Duration (mins)" type="number" value={addServiceForm.duration} onChange={(e) => setAddServiceForm(f => ({ ...f, duration: e.target.value }))} className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
          </div>
          <Textarea label="Description" value={addServiceForm.description} onChange={(e) => setAddServiceForm(f => ({ ...f, description: e.target.value }))} className="border-[#d2c4b5]/50 focus:border-[#B28B53] focus:ring-[#B28B53]/20" />
          <div className="flex gap-3 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAddServiceModalOpen(false)}>Cancel</Button>
            <button
              type="submit"
              disabled={createServiceMutation.isPending || !addServiceForm.businessId || !addServiceForm.name || !addServiceForm.category || !addServiceForm.price}
              className="px-6 py-2 rounded-xl bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium shadow-lg shadow-[#B28B53]/20 disabled:opacity-50"
            >
              {createServiceMutation.isPending ? 'Saving...' : 'Save Service'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
