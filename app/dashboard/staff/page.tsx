'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn, formatDate } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import { RefreshCw } from 'lucide-react';
import { useForm } from 'react-hook-form';
import {
  Users, UserCheck, UserX, Star, Building2, Search, Edit, Trash2, ChevronLeft, ChevronRight, Plus, Download,
} from 'lucide-react';

interface Staff {
  id: string;
  name: string;
  title?: string;
  specialization?: string;
  experience?: string;
  rating: number;
  reviewCount: number;
  isAvailable: boolean;
  businessId: string;
  userId?: string;
  businessName?: string;
  businessEmail?: string;
  businessPhone?: string;
  profileImageUrl?: string;
  createdAt: string;
  business?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
  };
}

export default function StaffPage() {
  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<Staff | null>(null);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm<Partial<Staff>>();

  useEffect(() => {
    if (isEditModalOpen) {
      if (selectedStaff) {
        reset({
          ...selectedStaff,
          isAvailable: String(selectedStaff.isAvailable) as any,
        });
      } else {
        reset({ name: '', title: '', specialization: '', experience: '', rating: 0, reviewCount: 0, isAvailable: 'true' as any, businessId: '', profileImageUrl: '' });
      }
    }
  }, [isEditModalOpen, selectedStaff, reset]);

  const { data: staff = [], isLoading, refetch } = useQuery({
    queryKey: ['staff-admin'],
    queryFn: async () => {
      const response = await apiClient.get('/staff');
      return response.data;
    },
  });

  const { data: allBusinesses = [] } = useQuery({
    queryKey: ['businesses-for-staff'],
    queryFn: async () => {
      const response = await apiClient.get('/businesses');
      return response.data;
    },
  });

  const businesses = useMemo(() => {
    return (allBusinesses || [])
      .map((b: any) => ({ id: b.id, name: b.name }))
      .sort((a: any, b: any) => a.name.localeCompare(b.name));
  }, [allBusinesses]);

  const { dateFrom, dateTo } = useDashboardStore();
  const filtered = useMemo(() => {
    let result = filterByDateRange([...staff], dateFrom, dateTo, 'createdAt' as any);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.title?.toLowerCase().includes(q) ||
          s.specialization?.toLowerCase().includes(q) ||
          (s.business?.name || s.businessName || '').toLowerCase().includes(q)
      );
    }
    if (businessFilter) result = result.filter((s) => s.businessId === businessFilter);
    if (statusFilter === 'available') result = result.filter((s) => s.isAvailable);
    if (statusFilter === 'unavailable') result = result.filter((s) => !s.isAvailable);
    return result;
  }, [staff, search, businessFilter, statusFilter, dateFrom, dateTo]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginated = filtered.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  useEffect(() => { setPage(1); }, [search, businessFilter, statusFilter, itemsPerPage]);

  const stats = useMemo(() => {
    const available = staff.filter((s: Staff) => s.isAvailable).length;
    const uniqueBusinesses = new Set(staff.map((s: Staff) => s.businessId)).size;
    const avgRating = staff.length > 0 ? staff.reduce((sum: number, s: Staff) => sum + (s.rating || 0), 0) / staff.length : 0;
    return { total: staff.length, available, unavailable: staff.length - available, uniqueBusinesses, avgRating };
  }, [staff]);

  const kpiCards = [
    { title: 'Total Staff', value: stats.total, icon: Users, color: '#795825', bg: '#B28B53' },
    { title: 'Available', value: stats.available, icon: UserCheck, color: '#16a34a', bg: '#dcfce7' },
    { title: 'Unavailable', value: stats.unavailable, icon: UserX, color: '#dc2626', bg: '#fef2f2' },
    { title: 'Businesses', value: stats.uniqueBusinesses, icon: Building2, color: '#2563eb', bg: '#eff6ff' },
    { title: 'Avg Rating', value: stats.avgRating.toFixed(1), icon: Star, color: '#f59e0b', bg: '#fffbeb' },
  ];

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['staff-admin'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing staff:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Staff> }) => {
      const response = await apiClient.put(`/staff/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-admin'] });
      setIsEditModalOpen(false);
      setIsCreating(false);
      setSelectedStaff(null);
      reset();
    },
  });

  const createMutation = useMutation({
    mutationFn: async ({ businessId, data }: { businessId: string; data: Partial<Staff> }) => {
      const response = await apiClient.post(`/staff/business/${businessId}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-admin'] });
      setIsEditModalOpen(false);
      setIsCreating(false);
      setSelectedStaff(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/staff/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-admin'] });
    },
  });

  const handleEdit = (staffMember: Staff) => {
    setSelectedStaff(staffMember);
    setIsCreating(false);
    setIsEditModalOpen(true);
  };

  const handleCreate = () => {
    setSelectedStaff(null);
    setIsCreating(true);
    setIsEditModalOpen(true);
  };

  const handleDelete = (staffMember: Staff) => {
    setDeleteConfirm(staffMember);
  };

  const handleExportStaff = () => {
    const headers = ['Name', 'Title', 'Business', 'Rating', 'Available', 'Created'];
    const rows = filtered.map((s: Staff) => [
      s.name || '',
      s.title || '',
      s.business?.name || s.businessName || '',
      s.rating || 0,
      s.isAvailable ? 'Yes' : 'No',
      s.createdAt ? formatDate(s.createdAt) : '',
    ]);
    downloadCSV('staff-report', headers, rows);
  };

  useRegisterExport('/dashboard/staff', handleExportStaff);

  const onSubmitForm = (data: Partial<Staff>) => {
    const formattedData = {
      ...data,
      isAvailable: String(data.isAvailable) === 'true',
      rating: data.rating ? parseFloat(data.rating as any) : 0,
      reviewCount: data.reviewCount ? parseInt(data.reviewCount as any, 10) : 0,
    };

    if (isCreating) {
      const businessId = data.businessId;
      if (!businessId) return;
      createMutation.mutate({ businessId, data: formattedData });
    } else if (selectedStaff) {
      updateMutation.mutate({ id: selectedStaff.id, data: formattedData });
    }
  };

  const getInitial = (name: string) => (name ? name.charAt(0).toUpperCase() : '?');

  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;
    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      const start = Math.max(2, page - 1);
      const end = Math.min(totalPages - 1, page + 1);
      if (start > 2) pages.push('...');
      for (let i = start; i <= end; i++) pages.push(i);
      if (end < totalPages - 1) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, page]);

  // Business breakdown for sidebar
  const businessBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; total: number; available: number }>();
    staff.forEach((s: Staff) => {
      const bName = s.business?.name || s.businessName || 'Unknown';
      if (!map.has(s.businessId)) map.set(s.businessId, { name: bName, total: 0, available: 0 });
      const entry = map.get(s.businessId)!;
      entry.total++;
      if (s.isAvailable) entry.available++;
    });
    return Array.from(map.entries())
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [staff]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]">Staff Members</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">
            Manage staff across all vendors — {stats.total} staff across {stats.uniqueBusinesses} businesses
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportStaff}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#795825] text-sm font-medium text-[#795825] hover:bg-[#B28B53]/5 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={handleCreate}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium hover:from-[#9A7540] hover:to-[#795825] transition-colors shadow-md"
          >
            <Plus className="w-4 h-4" />
            Add Staff Member
          </button>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#d2c4b5]/30 text-sm font-medium text-[#795825] hover:bg-[#B28B53]/5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={cn('w-4 h-4', isRefreshing && 'animate-spin')} />
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((kpi) => (
          <div key={kpi.title} className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-4 h-32 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#807568] uppercase tracking-wider">{kpi.title}</span>
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: kpi.bg }}>
                <kpi.icon className="w-5 h-5" style={{ color: kpi.color }} />
              </div>
            </div>
            <div className="text-2xl font-bold text-[#0b1c30]">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Main Grid: Table + Sidebar */}
      <div className="grid grid-cols-12 gap-6">
        {/* Table */}
        <div className="col-span-12 lg:col-span-9 bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl overflow-hidden">
          {/* Filter Bar */}
          <div className="px-6 py-4 border-b border-[#d2c4b5]/10 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#807568]" />
              <input
                type="text"
                placeholder="Search by name, title, specialization..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53]"
              />
            </div>
            <select
              value={businessFilter}
              onChange={(e) => setBusinessFilter(e.target.value)}
              className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] max-w-[200px]"
            >
              <option value="">All Businesses</option>
              {businesses.map((b: any) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] max-w-[160px]"
            >
              <option value="">All Status</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>

          {/* Table Content */}
          {isLoading ? (
            <div className="p-8 text-center text-[#807568]">Loading staff members...</div>
          ) : paginated.length === 0 ? (
            <div className="p-8 text-center text-[#807568]">No staff members found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#f8f9ff]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Staff</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Business</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Rating</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Joined</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d2c4b5]/10">
                  {paginated.map((member: Staff) => (
                    <tr key={member.id} className="hover:bg-[#B28B53]/5 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {member.profileImageUrl ? (
                            <img src={member.profileImageUrl} alt={member.name} className="w-9 h-9 rounded-full object-cover" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#B28B53]/10 flex items-center justify-center">
                              <span className="text-sm font-semibold text-[#795825]">{getInitial(member.name)}</span>
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-semibold text-[#0b1c30]">{member.name}</p>
                            <p className="text-xs text-[#807568]">{member.specialization || member.title || '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#0b1c30]">{member.business?.name || member.businessName || '—'}</td>
                      <td className="px-6 py-4 text-sm text-[#5f5e5e]">{member.title || '—'}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span className="text-sm font-medium text-[#0b1c30]">{member.rating?.toFixed(1) || '0.0'}</span>
                          <span className="text-xs text-[#807568]">({member.reviewCount || 0})</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          'px-2.5 py-1 text-xs font-medium rounded-full',
                          member.isAvailable ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
                        )}>
                          {member.isAvailable ? 'Available' : 'Unavailable'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#807568]">{formatDate(member.createdAt)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => handleEdit(member)} className="p-1.5 rounded-lg hover:bg-[#B28B53]/10 text-[#795825]" title="Edit">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(member)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Delete">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!isLoading && filtered.length > 0 && (
            <div className="px-6 py-4 border-t border-[#d2c4b5]/10 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-[#807568]">Show</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  className="px-2 py-1 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded text-sm"
                >
                  {[10, 25, 50].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <span className="text-sm text-[#807568]">of {filtered.length} staff</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg hover:bg-[#B28B53]/5 disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4 text-[#795825]" />
                </button>
                {pageNumbers.map((p, i) =>
                  typeof p === 'number' ? (
                    <button
                      key={i}
                      onClick={() => setPage(p)}
                      className={cn(
                        'w-8 h-8 rounded-lg text-sm font-medium transition-colors',
                        page === p ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#B28B53]/10'
                      )}
                    >
                      {p}
                    </button>
                  ) : (
                    <span key={i} className="w-8 h-8 flex items-center justify-center text-[#807568]">...</span>
                  )
                )}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded-lg hover:bg-[#B28B53]/5 disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4 text-[#795825]" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="col-span-12 lg:col-span-3 space-y-6">
          {/* Availability */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Availability</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                  <span className="text-sm text-[#5f5e5e]">Available</span>
                </div>
                <span className="text-sm font-semibold text-[#0b1c30]">{stats.available}</span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full" style={{ width: `${stats.total ? (stats.available / stats.total) * 100 : 0}%` }} />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-gray-400" />
                  <span className="text-sm text-[#5f5e5e]">Unavailable</span>
                </div>
                <span className="text-sm font-semibold text-[#0b1c30]">{stats.unavailable}</span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-gray-400 rounded-full" style={{ width: `${stats.total ? (stats.unavailable / stats.total) * 100 : 0}%` }} />
              </div>
            </div>
          </div>

          {/* Staff by Business */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Staff by Business</h3>
            <div className="space-y-3">
              {businessBreakdown.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setBusinessFilter(businessFilter === b.id ? '' : b.id)}
                  className={cn(
                    'w-full text-left px-3 py-2.5 rounded-lg transition-colors',
                    businessFilter === b.id ? 'bg-[#B28B53]/10 border border-[#B28B53]/20' : 'hover:bg-[#f8f9ff]'
                  )}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-[#0b1c30] truncate">{b.name}</span>
                    <span className="text-xs font-semibold text-[#795825]">{b.total}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#B28B53] rounded-full"
                        style={{ width: `${b.total ? (b.available / b.total) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-xs text-[#807568]">{b.available}/{b.total}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Top Rated Staff */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Top Rated Staff</h3>
            <div className="space-y-3">
              {[...staff]
                .sort((a: Staff, b: Staff) => (b.rating || 0) - (a.rating || 0))
                .slice(0, 5)
                .map((member: Staff) => (
                  <div key={member.id} className="flex items-center gap-3">
                    {member.profileImageUrl ? (
                      <img src={member.profileImageUrl} alt={member.name} className="w-8 h-8 rounded-full object-cover" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#B28B53]/10 flex items-center justify-center">
                        <span className="text-xs font-semibold text-[#795825]">{getInitial(member.name)}</span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#0b1c30] truncate">{member.name}</p>
                      <p className="text-xs text-[#807568] truncate">{member.business?.name || member.businessName || ''}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span className="text-xs font-semibold text-[#0b1c30]">{member.rating?.toFixed(1) || '0.0'}</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => { setIsEditModalOpen(false); setIsCreating(false); setSelectedStaff(null); }}
        title={isCreating ? 'Add New Staff Member' : 'Edit Staff Member'}
        size="lg"
      >
        <form key={isCreating ? 'create' : selectedStaff?.id} onSubmit={handleSubmit(onSubmitForm)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Name" {...register('name')} placeholder="Enter name" />
            <Input label="Title" {...register('title')} placeholder="Enter title" />
            <Input label="Specialization" {...register('specialization')} placeholder="Enter specialization" />
            {isCreating ? (
              <Select
                label="Business"
                {...register('businessId')}
                options={[
                  { value: '', label: 'Select a business' },
                  ...businesses.map((b: any) => ({ value: b.id, label: b.name })),
                ]}
              />
            ) : (
              <Select
                label="Business"
                {...register('businessId')}
                disabled
                options={businesses.map((b: any) => ({ value: b.id, label: b.name }))}
              />
            )}
            <Select
              label="Availability"
              {...register('isAvailable')}
              options={[
                { value: 'true', label: 'Available' },
                { value: 'false', label: 'Unavailable' },
              ]}
            />
            <Input label="Rating" type="number" step="0.1" max="5" min="0" {...register('rating')} />
            <Input label="Review Count" type="number" {...register('reviewCount')} />
            <Input label="Profile Image URL" {...register('profileImageUrl')} />
          </div>
          <Textarea label="Experience" {...register('experience')} placeholder="Enter experience details" />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => { setIsEditModalOpen(false); setIsCreating(false); setSelectedStaff(null); }}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {isCreating
                ? (createMutation.isPending ? 'Adding...' : 'Add Staff')
                : (updateMutation.isPending ? 'Updating...' : 'Update Staff')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { if (deleteConfirm) { deleteMutation.mutate(deleteConfirm.id); setDeleteConfirm(null); } }}
        title="Delete Staff Member"
        message={`Are you sure you want to delete ${deleteConfirm?.name}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        isPending={deleteMutation.isPending}
        pendingLabel="Deleting..."
      />
    </div>
  );
}
