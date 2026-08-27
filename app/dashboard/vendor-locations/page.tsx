'use client';

import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { cn, formatDate } from '@/lib/utils';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import { useRegisterExport } from '@/hooks/use-register-export';
import { downloadCSV } from '@/lib/export-utils';
import {
  MapPin, Navigation, Clock, Building2, User, Search, ExternalLink,
  ChevronLeft, ChevronRight, CheckCircle2, AlertCircle, UserCircle,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface VendorLocation {
  id: string;
  date: string;
  status: string;
  vendorStartLat: number;
  vendorStartLng: number;
  vendorStartAddress: string;
  vendorStartCity: string;
  vendorStartState: string;
  vendorStartCountry: string;
  vendorStartPostalCode: string;
  vendorStartAccuracy: number;
  capturedAt: string;
  clientName: string;
  clientEmail: string;
  businessName: string;
  serviceName: string;
}

interface ClientLocation {
  id: string;
  date: string;
  status: string;
  clientStartLat: number;
  clientStartLng: number;
  clientStartAddress: string;
  clientStartCity: string;
  clientStartState: string;
  clientStartCountry: string;
  clientStartPostalCode: string;
  clientStartAccuracy: number;
  capturedAt: string;
  clientName: string;
  clientEmail: string;
  businessName: string;
  serviceName: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AppointmentLocationsPage() {
  const [activeTab, setActiveTab] = useState<'vendor' | 'client'>('vendor');
  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const { data: vendorLocations = [], isLoading: isLoadingVendors } = useQuery<VendorLocation[]>({
    queryKey: ['vendor-locations'],
    queryFn: () => apiClient.get('/bookings/admin/vendor-locations').then(res => res.data),
    staleTime: 5 * 60 * 1000,
    enabled: activeTab === 'vendor',
  });

  const { data: clientLocations = [], isLoading: isLoadingClients } = useQuery<ClientLocation[]>({
    queryKey: ['client-locations'],
    queryFn: () => apiClient.get('/bookings/admin/client-locations').then(res => res.data),
    staleTime: 5 * 60 * 1000,
    enabled: activeTab === 'client',
  });

  const allLocations = activeTab === 'vendor' ? vendorLocations : clientLocations;
  const isLoading = activeTab === 'vendor' ? isLoadingVendors : isLoadingClients;

  const { dateFrom, dateTo } = useDashboardStore();
  const locations = useMemo(
    () => filterByDateRange(allLocations as any[], dateFrom, dateTo, 'capturedAt' as any) as typeof allLocations,
    [allLocations, dateFrom, dateTo]
  );

  // ─── Computed ──────────────────────────────────────────────────────────────

  const businesses = useMemo(() => {
    const map = new Map<string, string>();
    locations.forEach((l) => {
      if (l.businessName) map.set(l.businessName, l.businessName);
    });
    return Array.from(map.values()).sort();
  }, [locations]);

  const filtered = useMemo(() => {
    let items = [...locations];
    if (search) {
      const q = search.toLowerCase();
      items = items.filter((l) => {
        const addr = activeTab === 'vendor'
          ? (l as VendorLocation).vendorStartAddress?.toLowerCase() || ''
          : (l as ClientLocation).clientStartAddress?.toLowerCase() || '';
        const city = activeTab === 'vendor'
          ? (l as VendorLocation).vendorStartCity?.toLowerCase() || ''
          : (l as ClientLocation).clientStartCity?.toLowerCase() || '';
        return (
          l.businessName?.toLowerCase().includes(q) ||
          l.clientName?.toLowerCase().includes(q) ||
          l.serviceName?.toLowerCase().includes(q) ||
          addr.includes(q) ||
          city.includes(q)
        );
      });
    }
    if (businessFilter) items = items.filter((l) => l.businessName === businessFilter);
    if (statusFilter) items = items.filter((l) => l.status === statusFilter);
    return items.sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime());
  }, [locations, search, businessFilter, statusFilter, activeTab]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginated = filtered.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  useEffect(() => { setPage(1); }, [search, businessFilter, statusFilter, itemsPerPage]);

  const stats = useMemo(() => {
    const total = locations.length;
    const today = locations.filter((l) => {
      const d = new Date(l.capturedAt);
      const now = new Date();
      return d.toDateString() === now.toDateString();
    }).length;
    const active = locations.filter((l) => l.status?.toLowerCase() === 'active' || l.status?.toLowerCase() === 'in_progress').length;
    const uniqueBusinesses = new Set(locations.map((l) => l.businessName).filter(Boolean)).size;
    const uniqueClients = new Set(locations.map((l) => l.clientEmail).filter(Boolean)).size;
    return { total, today, active, uniqueBusinesses, uniqueClients };
  }, [locations]);

  // Business breakdown for sidebar
  const businessBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    locations.forEach((l) => {
      const name = l.businessName || 'Unknown';
      map.set(name, (map.get(name) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [locations]);

  // Recent locations for sidebar
  const recentLocations = useMemo(() =>
    [...locations]
      .sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime())
      .slice(0, 5),
    [locations]
  );

  const kpiCards = [
    { title: 'Total Locations', value: stats.total, icon: MapPin, color: '#795825', bg: '#B28B53' },
    { title: 'Captured Today', value: stats.today, icon: Navigation, color: '#16a34a', bg: '#dcfce7' },
    { title: 'Active', value: stats.active, icon: CheckCircle2, color: '#2563eb', bg: '#eff6ff' },
    { title: 'Businesses', value: stats.uniqueBusinesses, icon: Building2, color: '#f59e0b', bg: '#fffbeb' },
    { title: 'Clients Tracked', value: stats.uniqueClients, icon: User, color: '#7c3aed', bg: '#f3e8ff' },
  ];

  const statusColors: Record<string, string> = {
    active: 'bg-green-50 text-green-700',
    in_progress: 'bg-blue-50 text-blue-700',
    completed: 'bg-gray-100 text-gray-600',
    cancelled: 'bg-red-50 text-red-700',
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

  const handleExportLocations = () => {
    const headers = activeTab === 'vendor'
      ? ['Business', 'Client', 'Service', 'Address', 'City', 'Status', 'Latitude', 'Longitude', 'Captured']
      : ['Business', 'Client', 'Service', 'Address', 'City', 'Status', 'Latitude', 'Longitude', 'Captured'];
    const rows = filtered.map((loc) => {
      const isVendor = activeTab === 'vendor';
      const addr = isVendor ? (loc as VendorLocation).vendorStartAddress : (loc as ClientLocation).clientStartAddress;
      const city = isVendor ? (loc as VendorLocation).vendorStartCity : (loc as ClientLocation).clientStartCity;
      const coords = getCoords(loc);
      return [
        loc.businessName || '', loc.clientName || '', loc.serviceName || '',
        addr || '', city || '', loc.status || '',
        coords.lat, coords.lng, loc.capturedAt ? new Date(loc.capturedAt).toLocaleString() : '',
      ];
    });
    downloadCSV(`${activeTab}-locations`, headers, rows);
  };

  useRegisterExport('/dashboard/vendor-locations', handleExportLocations);

  const formatAddress = (loc: VendorLocation | ClientLocation) => {
    const addr = activeTab === 'vendor'
      ? [(loc as VendorLocation).vendorStartAddress, (loc as VendorLocation).vendorStartCity]
      : [(loc as ClientLocation).clientStartAddress, (loc as ClientLocation).clientStartCity];
    const parts = addr.filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : 'N/A';
  };

  const getCoords = (loc: VendorLocation | ClientLocation) => {
    if (activeTab === 'vendor') {
      const v = loc as VendorLocation;
      return { lat: v.vendorStartLat, lng: v.vendorStartLng };
    }
    const c = loc as ClientLocation;
    return { lat: c.clientStartLat, lng: c.clientStartLng };
  };

  return (
    <div className="space-y-6">
      {/* Header with Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]">Appointment Locations</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">
            {activeTab === 'vendor' ? 'Vendor location tracking for home service appointments' : 'Client location tracking for dispute resolution'}
          </p>
        </div>
        <div className="flex bg-white border border-[#d2c4b5]/20 rounded-xl p-1 gap-1">
          <button
            onClick={() => setActiveTab('vendor')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              activeTab === 'vendor' ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#f8f9ff]'
            )}
          >
            <MapPin className="w-4 h-4" />
            Vendor
          </button>
          <button
            onClick={() => setActiveTab('client')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              activeTab === 'client' ? 'bg-[#795825] text-white' : 'text-[#5f5e5e] hover:bg-[#f8f9ff]'
            )}
          >
            <UserCircle className="w-4 h-4" />
            Client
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
                placeholder="Search by business, client, service, address..."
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
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] max-w-[160px]"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Table Content */}
          {isLoading ? (
            <div className="p-8 text-center text-[#807568]">Loading locations...</div>
          ) : paginated.length === 0 ? (
            <div className="p-8 text-center text-[#807568]">
              <MapPin className="mx-auto w-12 h-12 text-[#d2c4b5] mb-3" />
              <p className="text-lg font-medium text-[#0b1c30]">No locations found</p>
              <p className="text-sm text-[#807568] mt-1">
                {activeTab === 'vendor'
                  ? 'Vendor locations will appear when home service appointments start'
                  : 'Client locations will appear when clients share their location'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#f8f9ff]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Business</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Client</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Service</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Address</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Captured</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d2c4b5]/10">
                  {paginated.map((loc) => (
                    <tr key={loc.id} className="hover:bg-[#B28B53]/5 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-[#B28B53]/10 flex items-center justify-center flex-shrink-0">
                            <Building2 className="w-4 h-4 text-[#795825]" />
                          </div>
                          <span className="text-sm font-semibold text-[#0b1c30] truncate max-w-[140px]">{loc.businessName || '—'}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="text-sm font-medium text-[#0b1c30]">{loc.clientName || '—'}</p>
                          <p className="text-xs text-[#807568]">{loc.clientEmail || ''}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#5f5e5e] max-w-[140px] truncate">{loc.serviceName || '—'}</td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-[#5f5e5e] max-w-[200px] truncate">{formatAddress(loc)}</p>
                        <p className="text-[10px] text-[#807568] mt-0.5 font-mono">
                          {getCoords(loc).lat.toFixed(4)}, {getCoords(loc).lng.toFixed(4)}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          'px-2.5 py-1 text-xs font-medium rounded-full',
                          statusColors[loc.status?.toLowerCase()] || 'bg-gray-100 text-gray-600'
                        )}>
                          {loc.status || 'Unknown'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#807568]" />
                          <span className="text-sm text-[#807568]">{formatDate(loc.capturedAt)}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end">
                          <a
                            href={`https://www.google.com/maps?q=${getCoords(loc).lat},${getCoords(loc).lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#795825] text-white rounded-lg text-xs font-semibold hover:bg-[#6a4d20] transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Map
                          </a>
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
                <span className="text-sm text-[#807568]">of {filtered.length} locations</span>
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
          {/* Status Overview */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Status Overview</h3>
            <div className="space-y-3">
              {['active', 'in_progress', 'completed', 'cancelled'].map((status) => {
                const count = locations.filter((l) => l.status?.toLowerCase() === status).length;
                const pct = locations.length ? (count / locations.length) * 100 : 0;
                const colors: Record<string, string> = {
                  active: 'bg-green-500',
                  in_progress: 'bg-blue-500',
                  completed: 'bg-gray-400',
                  cancelled: 'bg-red-500',
                };
                const labels: Record<string, string> = {
                  active: 'Active',
                  in_progress: 'In Progress',
                  completed: 'Completed',
                  cancelled: 'Cancelled',
                };
                return (
                  <div key={status}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <div className={cn('w-2.5 h-2.5 rounded-full', colors[status])} />
                        <span className="text-sm text-[#5f5e5e]">{labels[status]}</span>
                      </div>
                      <span className="text-sm font-semibold text-[#0b1c30]">{count}</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full transition-all', colors[status])} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Locations by Business */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Locations by Business</h3>
            <div className="space-y-3">
              {businessBreakdown.map((b) => (
                <button
                  key={b.name}
                  onClick={() => setBusinessFilter(businessFilter === b.name ? '' : b.name)}
                  className={cn(
                    'w-full text-left px-3 py-2.5 rounded-lg transition-colors',
                    businessFilter === b.name ? 'bg-[#B28B53]/10 border border-[#B28B53]/20' : 'hover:bg-[#f8f9ff]'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#0b1c30] truncate">{b.name}</span>
                    <span className="text-xs font-semibold text-[#795825]">{b.count}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B28B53] rounded-full"
                      style={{ width: `${locations.length ? (b.count / locations.length) * 100 : 0}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Captures */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Recent Captures</h3>
            <div className="space-y-3">
              {recentLocations.map((loc) => (
                <div key={loc.id} className="px-3 py-2.5 rounded-lg hover:bg-[#f8f9ff] transition-colors">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-[#0b1c30] truncate">{loc.clientName}</span>
                    <span className="text-[10px] text-[#807568]">{formatDate(loc.capturedAt)}</span>
                  </div>
                  <p className="text-xs text-[#5f5e5e] truncate">{loc.businessName}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <MapPin className="w-3 h-3 text-[#807568]" />
                    <span className="text-[10px] text-[#807568] truncate">{formatAddress(loc)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
