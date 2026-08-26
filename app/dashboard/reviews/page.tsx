'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { apiClient } from '@/lib/api-client';
import { cn, formatDate } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RefreshCw } from 'lucide-react';
import {
  Star, MessageSquare, TrendingUp, Building2, Search, Edit, Trash2,
  ChevronLeft, ChevronRight, Download, Plus,
} from 'lucide-react';

interface Review {
  id: string;
  rating: number;
  comment?: string;
  timestamp: string;
  clientId: string;
  businessId: string;
  serviceId?: string;
  clientName?: string;
  clientEmail?: string;
  businessName?: string;
  businessEmail?: string;
  businessPhone?: string;
  serviceName?: string;
  client?: { name: string; email?: string };
  business?: { name: string; email?: string; phone?: string };
  service?: { name: string };
}

export default function ReviewsPage() {
  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Review | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ clientId: '', businessId: '', rating: '5', comment: '' });
  const [allClients, setAllClients] = useState<any[]>([]);
  const [allBusinesses, setAllBusinesses] = useState<any[]>([]);

  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();

  useEffect(() => {
    if (isEditModalOpen && selectedReview) {
      reset({ ...selectedReview, rating: String(selectedReview.rating) });
    }
  }, [isEditModalOpen, selectedReview, reset]);

  const { data: reviews = [], isLoading, refetch } = useQuery({
    queryKey: ['reviews-admin'],
    queryFn: async () => {
      const response = await apiClient.get('/reviews');
      return response.data;
    },
  });

  const businesses = useMemo(() => {
    const map = new Map<string, string>();
    reviews.forEach((r: Review) => {
      const name = r.business?.name || r.businessName || 'Unknown';
      map.set(r.businessId, name);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [reviews]);

  const { dateFrom, dateTo } = useDashboardStore();
  const filtered = useMemo(() => {
    let result = filterByDateRange([...(reviews as Review[])], dateFrom, dateTo, 'createdAt' as any);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (r) =>
          (r.client?.name || r.clientName || '').toLowerCase().includes(q) ||
          (r.business?.name || r.businessName || '').toLowerCase().includes(q) ||
          (r.service?.name || r.serviceName || '').toLowerCase().includes(q) ||
          (r.comment || '').toLowerCase().includes(q)
      );
    }
    if (businessFilter) result = result.filter((r) => r.businessId === businessFilter);
    if (ratingFilter) result = result.filter((r) => r.rating === Number(ratingFilter));
    return result;
  }, [reviews, search, businessFilter, ratingFilter, dateFrom, dateTo]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginated = filtered.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  useEffect(() => { setPage(1); }, [search, businessFilter, ratingFilter, itemsPerPage]);

  const stats = useMemo(() => {
    const all = reviews as Review[];
    const avgRating = all.length > 0 ? all.reduce((sum: number, r: Review) => sum + r.rating, 0) / all.length : 0;
    const fiveStar = all.filter((r: Review) => r.rating === 5).length;
    const uniqueBusinesses = new Set(all.map((r: Review) => r.businessId)).size;
    return { total: all.length, avgRating, fiveStar, uniqueBusinesses };
  }, [reviews]);

  const kpiCards = [
    { title: 'Total Reviews', value: stats.total, icon: MessageSquare, color: '#795825', bg: '#B28B53' },
    { title: 'Avg Rating', value: stats.avgRating.toFixed(1), icon: Star, color: '#f59e0b', bg: '#fffbeb' },
    { title: '5-Star Reviews', value: stats.fiveStar, icon: TrendingUp, color: '#10b981', bg: '#ecfdf5' },
    { title: 'Businesses', value: stats.uniqueBusinesses, icon: Building2, color: '#2563eb', bg: '#eff6ff' },
  ];

  // Rating distribution for sidebar
  const ratingDistribution = useMemo(() => {
    const dist = [0, 0, 0, 0, 0];
    (reviews as Review[]).forEach((r: Review) => {
      if (r.rating >= 1 && r.rating <= 5) dist[r.rating - 1]++;
    });
    return [5, 4, 3, 2, 1].map((star) => ({ star, count: dist[star - 1] }));
  }, [reviews]);

  // Top reviewed businesses for sidebar
  const topBusinesses = useMemo(() => {
    const map = new Map<string, { name: string; count: number; avgRating: number; totalRating: number }>();
    (reviews as Review[]).forEach((r: Review) => {
      const name = r.business?.name || r.businessName || 'Unknown';
      if (!map.has(r.businessId)) map.set(r.businessId, { name, count: 0, avgRating: 0, totalRating: 0 });
      const entry = map.get(r.businessId)!;
      entry.count++;
      entry.totalRating += r.rating;
      entry.avgRating = entry.totalRating / entry.count;
    });
    return Array.from(map.entries())
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [reviews]);

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['reviews-admin'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing reviews:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/reviews/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews-admin'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const { id, ...updateData } = data;
      const response = await apiClient.put(`/reviews/${id}`, updateData);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews-admin'] });
      setIsEditModalOpen(false);
      setSelectedReview(null);
    },
  });

  const createReviewMutation = useMutation({
    mutationFn: async (data: { clientId: string; businessId: string; rating: number; comment?: string }) => {
      const res = await apiClient.post(`/reviews/admin/business/${data.businessId}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews-admin'] });
      setIsAddModalOpen(false);
      setAddForm({ clientId: '', businessId: '', rating: '5', comment: '' });
    },
  });

  // Fetch clients and businesses for add modal
  useEffect(() => {
    if (isAddModalOpen) {
      apiClient.get('/users?role=client').then(res => setAllClients(res.data || [])).catch(() => {});
      apiClient.get('/businesses').then(res => setAllBusinesses(res.data || [])).catch(() => {});
    }
  }, [isAddModalOpen]);

  const handleEdit = (review: Review) => {
    setSelectedReview(review);
    setIsEditModalOpen(true);
  };

  const handleDelete = (review: Review) => {
    setDeleteConfirm(review);
  };

  const onUpdateSubmit = (data: any) => {
    const formattedData = { ...data, rating: parseInt(data.rating, 10) };
    updateMutation.mutate(formattedData);
  };

  const renderStars = (rating: number, size: 'sm' | 'md' = 'md') => {
    const s = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';
    return (
      <div className="flex items-center gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className={cn(s, i < rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200')} />
        ))}
      </div>
    );
  };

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

  const handleExportReviews = () => {
    const headers = ['Business', 'Client', 'Service', 'Rating', 'Comment', 'Date'];
    const rows = filtered.map((r: Review) => [
      r.business?.name || r.businessName || '',
      r.client?.name || r.clientName || '',
      r.service?.name || r.serviceName || '',
      r.rating || '',
      r.comment || '',
      r.timestamp ? formatDate(r.timestamp) : '',
    ]);
    downloadCSV('reviews-report', headers, rows);
  };

  useRegisterExport('/dashboard/reviews', handleExportReviews);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]">Reviews</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">
            Monitor all customer reviews — {stats.total} reviews across {stats.uniqueBusinesses} businesses
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium hover:from-[#9A7540] hover:to-[#795825] transition-all shadow-md shadow-[#B28B53]/20"
          >
            <Plus className="w-4 h-4" />
            Add Review
          </button>
          <button
            onClick={handleExportReviews}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#795825] text-sm font-medium text-[#795825] hover:bg-[#B28B53]/5 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                placeholder="Search by client, business, service, comment..."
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
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] max-w-[140px]"
            >
              <option value="">All Ratings</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>{r} Star{r !== 1 ? 's' : ''}</option>
              ))}
            </select>
          </div>

          {/* Table Content */}
          {isLoading ? (
            <div className="p-8 text-center text-[#807568]">Loading reviews...</div>
          ) : paginated.length === 0 ? (
            <div className="p-8 text-center text-[#807568]">No reviews found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#f8f9ff]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Client</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Business</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Service</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Rating</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Comment</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d2c4b5]/10">
                  {paginated.map((review: Review) => (
                    <tr key={review.id} className="hover:bg-[#B28B53]/5 transition-colors">
                      <td className="px-6 py-4">
                        <div>
                          <p className="text-sm font-semibold text-[#0b1c30]">{review.client?.name || review.clientName || 'Anonymous'}</p>
                          <p className="text-xs text-[#807568]">{review.client?.email || review.clientEmail || ''}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#0b1c30]">{review.business?.name || review.businessName || '—'}</td>
                      <td className="px-6 py-4 text-sm text-[#5f5e5e]">{review.service?.name || review.serviceName || 'General'}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {renderStars(review.rating, 'sm')}
                          <span className="text-xs font-semibold text-[#0b1c30]">{review.rating}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-[#5f5e5e] max-w-[220px] truncate">
                          {review.comment || <span className="italic text-[#807568]">No comment</span>}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#807568]">{formatDate(review.timestamp)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => handleEdit(review)} className="p-1.5 rounded-lg hover:bg-[#B28B53]/10 text-[#795825]" title="Edit">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(review)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Delete">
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
                <span className="text-sm text-[#807568]">of {filtered.length} reviews</span>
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
          {/* Rating Distribution */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Rating Distribution</h3>
            <div className="space-y-3">
              {ratingDistribution.map((item) => (
                <div key={item.star} className="flex items-center gap-3">
                  <div className="flex items-center gap-1 w-14">
                    <span className="text-xs font-semibold text-[#0b1c30]">{item.star}</span>
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  </div>
                  <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full transition-all"
                      style={{ width: `${stats.total ? (item.count / stats.total) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-[#5f5e5e] w-8 text-right">{item.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top Reviewed Businesses */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Top Reviewed Businesses</h3>
            <div className="space-y-3">
              {topBusinesses.map((b) => (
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
                    <span className="text-xs font-semibold text-[#795825]">{b.count}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {renderStars(Math.round(b.avgRating), 'sm')}
                    <span className="text-xs text-[#807568]">{b.avgRating.toFixed(1)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Reviews */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Recent Reviews</h3>
            <div className="space-y-3">
              {[...(reviews as Review[])]
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                .slice(0, 5)
                .map((review) => (
                  <div key={review.id} className="px-3 py-2.5 rounded-lg hover:bg-[#f8f9ff] transition-colors">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-[#0b1c30] truncate">
                        {review.client?.name || review.clientName || 'Anonymous'}
                      </span>
                      {renderStars(review.rating, 'sm')}
                    </div>
                    <p className="text-xs text-[#5f5e5e] truncate">
                      {review.comment || 'No comment'}
                    </p>
                    <p className="text-[10px] text-[#807568] mt-1">
                      {review.business?.name || review.businessName || ''} · {formatDate(review.timestamp)}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Review">
        <form key={selectedReview?.id} onSubmit={handleSubmit(onUpdateSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <Select
              label="Rating"
              {...register('rating')}
              options={[
                { value: '1', label: '1 Star' },
                { value: '2', label: '2 Stars' },
                { value: '3', label: '3 Stars' },
                { value: '4', label: '4 Stars' },
                { value: '5', label: '5 Stars' },
              ]}
            />
            <Input label="Client ID" {...register('clientId')} />
            <Input label="Business ID" {...register('businessId')} />
            <Input label="Service ID" {...register('serviceId')} />
            <div className="space-y-2">
              <label className="text-sm font-medium">Comment</label>
              <textarea
                {...register('comment')}
                className="w-full min-h-[100px] px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-[#B28B53] text-sm"
                placeholder="Review comment..."
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Review Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add Review" size="md">
        <form onSubmit={(e) => {
          e.preventDefault();
          createReviewMutation.mutate({
            clientId: addForm.clientId,
            businessId: addForm.businessId,
            rating: parseInt(addForm.rating, 10),
            comment: addForm.comment || undefined,
          });
        }} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Client</label>
            <select
              value={addForm.clientId}
              onChange={(e) => setAddForm(f => ({ ...f, clientId: e.target.value }))}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/50 rounded-xl text-sm focus:outline-none focus:border-[#B28B53] focus:ring-2 focus:ring-[#B28B53]/20"
            >
              <option value="">Select a client...</option>
              {allClients.map((c: any) => (
                <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Business</label>
            <select
              value={addForm.businessId}
              onChange={(e) => setAddForm(f => ({ ...f, businessId: e.target.value }))}
              required
              className="w-full px-3 py-2 border border-[#d2c4b5]/50 rounded-xl text-sm focus:outline-none focus:border-[#B28B53] focus:ring-2 focus:ring-[#B28B53]/20"
            >
              <option value="">Select a business...</option>
              {allBusinesses.map((b: any) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Rating</label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setAddForm(f => ({ ...f, rating: String(star) }))}
                  className="p-1"
                >
                  <Star className={`w-7 h-7 ${star <= parseInt(addForm.rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Comment</label>
            <textarea
              value={addForm.comment}
              onChange={(e) => setAddForm(f => ({ ...f, comment: e.target.value }))}
              className="w-full min-h-[100px] px-3 py-2 border border-[#d2c4b5]/50 rounded-xl text-sm focus:outline-none focus:border-[#B28B53] focus:ring-2 focus:ring-[#B28B53]/20"
              placeholder="Review comment..."
            />
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
            <button
              type="submit"
              disabled={createReviewMutation.isPending || !addForm.clientId || !addForm.businessId}
              className="px-6 py-2 rounded-xl bg-gradient-to-r from-[#B28B53] to-[#9A7540] text-white text-sm font-medium shadow-lg shadow-[#B28B53]/20 disabled:opacity-50"
            >
              {createReviewMutation.isPending ? 'Saving...' : 'Save Review'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { if (deleteConfirm) { deleteMutation.mutate(deleteConfirm.id); setDeleteConfirm(null); } }}
        title="Delete Review"
        message="Are you sure you want to delete this review? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        isPending={deleteMutation.isPending}
        pendingLabel="Deleting..."
      />
    </div>
  );
}
