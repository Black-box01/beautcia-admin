'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import {
  Sparkles, CheckCircle2, PauseCircle, LayoutGrid, Wallet, Search,
  ChevronLeft, ChevronRight, Edit, Trash2, TrendingUp,
  Scissors, Brush, Palette, Heart, Smile, Star, Download,
} from 'lucide-react';
import { useForm } from 'react-hook-form';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Service {
  id: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  duration?: number;
  onSitePrice?: number;
  homeServicePrice?: number;
  businessId: string;
  businessName?: string;
  createdAt: string;
  imageUrl?: string;
  business?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    ownerId?: string;
  };
}

// ─── Constants ───────────────────────────────────────────────────────────────

const CATEGORIES = [
  { value: 'haircut', label: 'Haircut & Styling' },
  { value: 'hair', label: 'Hair' },
  { value: 'nails', label: 'Nail Services' },
  { value: 'makeup', label: 'Makeup' },
  { value: 'spa', label: 'Spa & Wellness' },
  { value: 'skincare', label: 'Skincare' },
  { value: 'massage', label: 'Massage' },
  { value: 'other', label: 'Other' },
];

const categoryIcons: Record<string, React.ElementType> = {
  hair: Scissors,
  haircut: Scissors,
  makeup: Brush,
  nails: Palette,
  spa: Sparkles,
  massage: Heart,
  skincare: Smile,
  other: LayoutGrid,
};

const categoryLabels: Record<string, string> = {
  hair: 'Hair',
  haircut: 'Haircut & Styling',
  nails: 'Nails',
  makeup: 'Makeup',
  spa: 'Spa & Massage',
  massage: 'Spa & Massage',
  skincare: 'Skincare',
  other: 'Other',
};

const formatNaira = (amount: number): string => `₦${amount.toLocaleString()}`;

// ─── Component ───────────────────────────────────────────────────────────────

export default function ServicesPage() {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [deleteConfirm, setDeleteConfirm] = useState<Service | null>(null);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm<Partial<Service>>();

  const { data: services = [], isLoading } = useQuery<Service[]>({
    queryKey: ['services'],
    queryFn: async () => {
      const response = await apiClient.get('/services');
      return Array.isArray(response.data) ? response.data : response.data?.data || [];
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Service> }) => {
      const response = await apiClient.put(`/services/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      setIsEditModalOpen(false);
      setSelectedService(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/services/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
    },
  });

  // ─── Computed ──────────────────────────────────────────────────────────────

  const metrics = useMemo(() => {
    const total = services.length;
    const categories = new Set(services.map((s) => s.category)).size;
    const avgPrice = total > 0 ? services.reduce((sum, s) => sum + (s.price || 0), 0) / total : 0;
    const active = services.filter((s) => s.price > 0).length;
    const inactive = total - active;

    const categoryBreakdown: Record<string, number> = {};
    services.forEach((s) => {
      const label = categoryLabels[s.category] || s.category;
      categoryBreakdown[label] = (categoryBreakdown[label] || 0) + 1;
    });

    return { total, active, inactive, categories, avgPrice, categoryBreakdown };
  }, [services]);

  const { dateFrom, dateTo } = useDashboardStore();
  const filtered = useMemo(() => {
    let items = filterByDateRange([...services], dateFrom, dateTo, 'createdAt' as any);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.businessName?.toLowerCase().includes(q) ||
          s.business?.name?.toLowerCase().includes(q) ||
          s.category?.toLowerCase().includes(q)
      );
    }
    if (categoryFilter) items = items.filter((s) => s.category === categoryFilter);
    if (statusFilter === 'active') items = items.filter((s) => s.price > 0);
    if (statusFilter === 'inactive') items = items.filter((s) => s.price <= 0);
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [services, searchQuery, categoryFilter, statusFilter, dateFrom, dateTo]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => { setCurrentPage(1); }, [searchQuery, categoryFilter, statusFilter, itemsPerPage]);

  const topServices = useMemo(() => [...services].sort((a, b) => b.price - a.price).slice(0, 6), [services]);

  const kpiCards = [
    { title: 'Total Services', value: metrics.total, icon: Sparkles, color: '#795825', bg: '#B28B53' },
    { title: 'Active', value: metrics.active, icon: CheckCircle2, color: '#16a34a', bg: '#dcfce7' },
    { title: 'Inactive', value: metrics.inactive, icon: PauseCircle, color: '#dc2626', bg: '#fef2f2' },
    { title: 'Categories', value: metrics.categories, icon: LayoutGrid, color: '#2563eb', bg: '#eff6ff' },
    { title: 'Avg Price', value: formatNaira(Math.round(metrics.avgPrice)), icon: Wallet, color: '#f59e0b', bg: '#fffbeb' },
  ];

  const handleEdit = (service: Service) => {
    setSelectedService(service);
    setIsEditModalOpen(true);
  };

  const handleDelete = (service: Service) => {
    setDeleteConfirm(service);
  };

  const onSubmitEdit = (data: Partial<Service>) => {
    if (selectedService) {
      const formattedData = {
        ...data,
        price: data.price ? parseFloat(data.price as any) : 0,
        duration: data.duration ? parseInt(data.duration as any, 10) : 0,
        onSitePrice: data.onSitePrice ? parseFloat(data.onSitePrice as any) : 0,
        homeServicePrice: data.homeServicePrice ? parseFloat(data.homeServicePrice as any) : 0,
      };
      updateMutation.mutate({ id: selectedService.id, data: formattedData });
    }
  };

  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;
    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      if (start > 2) pages.push('...');
      for (let i = start; i <= end; i++) pages.push(i);
      if (end < totalPages - 1) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, currentPage]);

  const handleExportServices = () => {
    const headers = ['Name', 'Category', 'Price', 'Duration (min)', 'Business'];
    const rows = filtered.map((s: Service) => [
      s.name || '',
      categoryLabels[s.category] || s.category || '',
      s.price ? `\u20a6${s.price.toLocaleString()}` : '',
      s.duration || '',
      s.business?.name || s.businessName || '',
    ]);
    downloadCSV('services-report', headers, rows);
  };

  useRegisterExport('/dashboard/services', handleExportServices);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]">Services</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">Manage all services listed on the platform</p>
        </div>
        <button
          onClick={handleExportServices}
          className="flex items-center gap-2 bg-white border border-[#795825] text-[#795825] px-4 py-2 rounded-lg text-xs font-semibold hover:bg-[#795825]/5 transition-colors"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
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
                placeholder="Search by name, vendor, category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53]"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] max-w-[200px]"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] max-w-[150px]"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* Table Content */}
          {isLoading ? (
            <div className="p-8 text-center text-[#807568]">Loading services...</div>
          ) : paginated.length === 0 ? (
            <div className="p-8 text-center text-[#807568]">No services found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#f8f9ff]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Service</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Category</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Vendor</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Price</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d2c4b5]/10">
                  {paginated.map((service) => {
                    const CatIcon = categoryIcons[service.category] || Sparkles;
                    return (
                      <tr key={service.id} className="hover:bg-[#B28B53]/5 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[#B28B53]/10 flex items-center justify-center flex-shrink-0">
                              <CatIcon className="w-5 h-5 text-[#795825]" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#0b1c30]">{service.name}</p>
                              <p className="text-xs text-[#807568]">{service.duration ? `${service.duration} min` : '—'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-[#5f5e5e]">
                          {categoryLabels[service.category] || service.category}
                        </td>
                        <td className="px-6 py-4 text-sm text-[#0b1c30]">
                          {service.business?.name || service.businessName || '—'}
                        </td>
                        <td className="px-6 py-4 text-sm font-bold text-[#0b1c30]">
                          {formatNaira(service.price)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            'px-2.5 py-1 text-xs font-medium rounded-full',
                            service.price > 0 ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
                          )}>
                            {service.price > 0 ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => handleEdit(service)} className="p-1.5 rounded-lg hover:bg-[#B28B53]/10 text-[#795825]" title="Edit">
                              <Edit className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDelete(service)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Delete">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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
                <span className="text-sm text-[#807568]">of {filtered.length} services</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg hover:bg-[#B28B53]/5 disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4 text-[#795825]" />
                </button>
                {pageNumbers.map((p, i) =>
                  typeof p === 'number' ? (
                    <button
                      key={i}
                      onClick={() => setCurrentPage(p)}
                      className={cn(
                        'w-8 h-8 rounded-lg text-sm font-medium transition-colors',
                        currentPage === p ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#B28B53]/10'
                      )}
                    >
                      {p}
                    </button>
                  ) : (
                    <span key={i} className="w-8 h-8 flex items-center justify-center text-[#807568]">...</span>
                  )
                )}
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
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
          {/* Categories Breakdown */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Categories</h3>
            <div className="space-y-2">
              {Object.entries(metrics.categoryBreakdown)
                .sort(([, a], [, b]) => b - a)
                .map(([label, count]) => {
                  const catKey = Object.keys(categoryLabels).find((k) => categoryLabels[k] === label) || '';
                  const Icon = categoryIcons[catKey] || Sparkles;
                  return (
                    <button
                      key={label}
                      onClick={() => setCategoryFilter(categoryFilter === label ? '' : catKey)}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-colors',
                        categoryFilter === catKey ? 'bg-[#B28B53]/10 border border-[#B28B53]/20' : 'hover:bg-[#f8f9ff]'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[#795825]" />
                        <span className="text-sm text-[#0b1c30]">{label}</span>
                      </div>
                      <span className="text-xs font-semibold text-[#795825]">{count}</span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Top Priced Services */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Top Priced Services</h3>
            <div className="space-y-3">
              {topServices.map((service) => {
                const CatIcon = categoryIcons[service.category] || Sparkles;
                return (
                  <div key={service.id} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#B28B53]/10 flex items-center justify-center flex-shrink-0">
                      <CatIcon className="w-4 h-4 text-[#795825]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#0b1c30] truncate">{service.name}</p>
                      <p className="text-xs text-[#807568] truncate">{service.business?.name || service.businessName || ''}</p>
                    </div>
                    <span className="text-xs font-bold text-[#795825]">{formatNaira(service.price)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Service" size="lg">
        <form key={selectedService?.id} onSubmit={handleSubmit(onSubmitEdit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Service Name" {...register('name')} />
            <Select label="Category" {...register('category')} options={CATEGORIES} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Base Price" type="number" step="0.01" {...register('price')} />
            <Input label="Duration (minutes)" type="number" {...register('duration')} />
            <Input label="On-Site Price" type="number" step="0.01" {...register('onSitePrice')} />
            <Input label="Home Service Price" type="number" step="0.01" {...register('homeServicePrice')} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Business ID" {...register('businessId')} />
            <Input label="Image URL" {...register('imageUrl' as any)} />
          </div>
          <Textarea label="Description" {...register('description')} />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Updating...' : 'Update Service'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { if (deleteConfirm) { deleteMutation.mutate(deleteConfirm.id); setDeleteConfirm(null); } }}
        title="Delete Service"
        message={`Are you sure you want to delete "${deleteConfirm?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        isPending={deleteMutation.isPending}
        pendingLabel="Deleting..."
      />
    </div>
  );
}
