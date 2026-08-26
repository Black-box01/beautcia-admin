'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatDate, formatCurrency, cn } from '@/lib/utils';
import { downloadCSV } from '@/lib/export-utils';
import { useRegisterExport } from '@/hooks/use-register-export';
import { useDashboardStore, filterByDateRange } from '@/lib/dashboard-store';
import {
  Users, UserCheck, Building2, Shield, ShieldCheck, Megaphone,
  Search, RefreshCw, Plus, ChevronLeft, ChevronRight,
  Copy, Eye, Edit, Trash2, CheckCircle2, XCircle, Download,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '@/lib/store';

// ─── Types ───────────────────────────────────────────────────────────────────

interface User {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  role: string;
  balance: number;
  isEmailVerified: boolean;
  createdAt: string;
  profileImageUrl?: string;
  pushToken?: string;
  referralCode?: string;
  referredBy?: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const roleColors: Record<string, string> = {
  client: 'bg-slate-100 text-slate-700',
  business: 'bg-blue-100 text-blue-700',
  admin: 'bg-purple-100 text-purple-700',
  super_admin: 'bg-red-100 text-red-700',
  support: 'bg-amber-100 text-amber-700',
  marketer: 'bg-cyan-100 text-cyan-700',
};

const roleLabels: Record<string, string> = {
  client: 'Client',
  business: 'Vendor',
  admin: 'Admin',
  super_admin: 'Super Admin',
  support: 'Support',
  marketer: 'Marketer',
};

const roleIcons: Record<string, React.ElementType> = {
  client: Users,
  business: Building2,
  admin: Shield,
  super_admin: ShieldCheck,
  support: UserCheck,
  marketer: Megaphone,
};

const getInitial = (name?: string) => name?.charAt(0)?.toUpperCase() || '?';

const formatUserDate = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function UsersPage() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isReferralsModalOpen, setIsReferralsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userReferrals, setUserReferrals] = useState<any[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const {
    register: registerCreate,
    handleSubmit: handleSubmitCreate,
    reset: resetCreate,
    formState: { errors: errorsCreate },
  } = useForm<Partial<User> & { password?: string }>({ mode: 'onChange' });

  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    reset: resetEdit,
  } = useForm<Partial<User> & { password?: string }>({ mode: 'onChange' });

  useEffect(() => {
    if (isEditModalOpen && selectedUser) {
      resetEdit(undefined, { keepValues: false });
      resetEdit({
        ...selectedUser,
        phoneNumber: selectedUser.phoneNumber || '',
        isEmailVerified: String(selectedUser.isEmailVerified) as any,
      });
    }
  }, [isEditModalOpen, selectedUser, resetEdit]);

  const { data: users = [], isLoading, refetch } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      return response.data;
    },
  });

  const { data: businesses = [] } = useQuery({
    queryKey: ['businesses'],
    queryFn: async () => {
      const response = await apiClient.get('/businesses');
      return response.data;
    },
  });

  const { dateFrom, dateTo } = useDashboardStore();
  const filteredUsers = useMemo(() => {
    let result = filterByDateRange(users.filter((u: User) => u.email !== 'onyevid@gmail.com'), dateFrom, dateTo, 'createdAt' as any);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter((u: User) =>
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.phoneNumber?.toLowerCase().includes(q) ||
        u.referralCode?.toLowerCase().includes(q)
      );
    }
    if (roleFilter) result = result.filter((u: User) => u.role?.toLowerCase() === roleFilter);
    if (verifiedFilter === 'verified') result = result.filter((u: User) => u.isEmailVerified);
    else if (verifiedFilter === 'pending') result = result.filter((u: User) => !u.isEmailVerified);
    return result;
  }, [users, searchQuery, roleFilter, verifiedFilter, dateFrom, dateTo]);

  const stats = useMemo(() => {
    const all = users.filter((u: User) => u.email !== 'onyevid@gmail.com');
    const businessRoleUsers = all.filter((u: User) => u.role?.toLowerCase() === 'business');
    const businessOwnerIds = new Set(businesses.map((b: any) => b.ownerId));
    return {
      total: all.length,
      clients: all.filter((u: User) => u.role?.toLowerCase() === 'client').length,
      vendors: businesses.length,
      vendorsIncomplete: businessRoleUsers.filter((u: User) => !businessOwnerIds.has(u.id)).length,
      admins: all.filter((u: User) => u.role?.toLowerCase() === 'admin' || u.role?.toLowerCase() === 'super_admin').length,
      verified: all.filter((u: User) => u.isEmailVerified).length,
      verificationRate: all.length > 0 ? Math.round((all.filter((u: User) => u.isEmailVerified).length / all.length) * 100) : 0,
    };
  }, [users, businesses]);

  const roleBreakdown = useMemo(() => {
    const all = users.filter((u: User) => u.email !== 'onyevid@gmail.com');
    return ['client', 'business', 'admin', 'super_admin', 'support']
      .map((role) => ({ role, count: all.filter((u: User) => u.role?.toLowerCase() === role).length }))
      .filter((r) => r.count > 0);
  }, [users]);

  const recentSignups = useMemo(() => {
    const all = users.filter((u: User) => u.email !== 'onyevid@gmail.com');
    return [...all].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);
  }, [users]);

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredUsers.slice(start, start + itemsPerPage);
  }, [filteredUsers, currentPage, itemsPerPage]);

  const handleExportUsers = () => {
    const headers = ['Name', 'Email', 'Phone', 'Role', 'Balance', 'Verified', 'Created Date'];
    const rows = filteredUsers.map((u: User) => [
      u.name || '',
      u.email || '',
      u.phoneNumber || '',
      roleLabels[u.role?.toLowerCase()] || u.role || '',
      u.balance ? `\u20a6${u.balance.toLocaleString()}` : '\u20a60',
      u.isEmailVerified ? 'Yes' : 'No',
      formatUserDate(u.createdAt),
    ]);
    downloadCSV('users-report', headers, rows);
  };

  useRegisterExport('/dashboard/users', handleExportUsers);

  useEffect(() => { setCurrentPage(1); }, [searchQuery, roleFilter, verifiedFilter, itemsPerPage]);

  const { refetch: fetchReferrals } = useQuery({
    queryKey: ['userReferrals', selectedUser?.id],
    queryFn: async () => {
      if (!selectedUser?.id) return [];
      const response = await apiClient.get(`/users/${selectedUser.id}/referrals`);
      return response.data || [];
    },
    enabled: false,
  });

  const roleOptions = [
    { value: 'client', label: 'Client' },
    { value: 'business', label: 'Business' },
    { value: 'admin', label: 'Admin' },
    { value: 'support', label: 'Support' },
    { value: 'marketer', label: 'Marketer' },
    ...(currentUser?.role === 'super_admin' ? [{ value: 'super_admin', label: 'Super Admin' }] : []),
  ];

  const createMutation = useMutation({
    mutationFn: async (data: Partial<User>) => {
      const response = await apiClient.post('/auth/register', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setIsCreateModalOpen(false);
      resetCreate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<User> }) => {
      const response = await apiClient.put(`/users/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setIsEditModalOpen(false);
      setSelectedUser(null);
      resetEdit();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing users:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    resetEdit({ ...user, phoneNumber: user.phoneNumber || '', isEmailVerified: String(user.isEmailVerified) as any });
    setIsEditModalOpen(true);
  };

  const handleViewReferrals = async (user: User) => {
    setSelectedUser(user);
    try {
      const referrals = await fetchReferrals();
      setUserReferrals(referrals.data || []);
      setIsReferralsModalOpen(true);
    } catch (error) {
      console.error('Error fetching referrals:', error);
    }
  };

  const copyReferralCode = (code: string) => navigator.clipboard.writeText(code);

  const handleDelete = (user: User) => {
    setDeleteConfirm(user);
  };

  const onSubmitCreate = (data: Partial<User>) => {
    createMutation.mutate({ ...data, balance: data.balance ? parseFloat(data.balance as any) : 0 });
  };

  const onSubmitEdit = (data: Partial<User>) => {
    if (selectedUser) {
      updateMutation.mutate({
        id: selectedUser.id,
        data: { ...data, isEmailVerified: String(data.isEmailVerified) === 'true', balance: data.balance ? parseFloat(data.balance as any) : 0 },
      });
    }
  };

  const kpiCards = [
    { title: 'Total Users', value: stats.total, icon: Users, color: '#795825', bg: '#B28B53' },
    { title: 'Clients', value: stats.clients, icon: Users, color: '#16a34a', bg: '#dcfce7' },
    { title: 'Vendors', value: stats.vendors, icon: Building2, color: '#2563eb', bg: '#eff6ff' },
    { title: 'Admins', value: stats.admins, icon: Shield, color: '#9333ea', bg: '#f3e8ff' },
    { title: 'Verified', value: `${stats.verificationRate}%`, icon: UserCheck, color: '#10b981', bg: '#ecfdf5' },
  ];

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]">Users</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">
            Manage all platform users — {stats.total} total users
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportUsers}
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
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-2 bg-[#795825] text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-[#6a4d20] transition-all"
          >
            <Plus className="w-4 h-4" />
            Add User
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
                placeholder="Search by name, email, phone, or referral code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53]"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] max-w-[160px]"
            >
              <option value="">All Roles</option>
              <option value="client">Clients</option>
              <option value="business">Vendors</option>
              <option value="admin">Admins</option>
              <option value="super_admin">Super Admins</option>
              <option value="support">Support</option>
            </select>
            <select
              value={verifiedFilter}
              onChange={(e) => setVerifiedFilter(e.target.value)}
              className="px-3 py-2 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded-lg text-sm focus:outline-none focus:border-[#B28B53] max-w-[150px]"
            >
              <option value="">All Status</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          {/* Table Content */}
          {isLoading ? (
            <div className="p-8 text-center text-[#807568]">Loading users...</div>
          ) : paginatedUsers.length === 0 ? (
            <div className="p-8 text-center text-[#807568]">No users found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#f8f9ff]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">User</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Phone</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Referral</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Balance</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Verified</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Joined</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-[#5f5e5e] uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d2c4b5]/10">
                  {paginatedUsers.map((user: User) => (
                    <tr key={user.id} className="hover:bg-[#B28B53]/5 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {user.profileImageUrl ? (
                            <img src={user.profileImageUrl} alt={user.name} className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#B28B53]/10 flex items-center justify-center flex-shrink-0">
                              <span className="text-xs font-bold text-[#795825]">{getInitial(user.name)}</span>
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-semibold text-[#0b1c30]">{user.name}</p>
                            <p className="text-xs text-[#807568]">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn('px-2.5 py-1 text-xs font-medium rounded-full', roleColors[user.role?.toLowerCase()] || 'bg-gray-100 text-gray-700')}>
                          {roleLabels[user.role?.toLowerCase()] || user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#5f5e5e]">{user.phoneNumber || '—'}</td>
                      <td className="px-6 py-4">
                        {user.referralCode ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs bg-purple-50 text-purple-700 px-2 py-1 rounded">{user.referralCode}</span>
                            <button
                              onClick={() => copyReferralCode(user.referralCode!)}
                              className="w-5 h-5 rounded flex items-center justify-center text-purple-500 hover:bg-purple-50 transition-colors"
                              title="Copy"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#807568]">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm font-bold text-[#0b1c30]">{formatCurrency(user.balance || 0)}</td>
                      <td className="px-6 py-4">
                        {user.isEmailVerified ? (
                          <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-green-600" />
                            <span className="text-xs font-semibold text-green-700">Yes</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <XCircle className="w-4 h-4 text-amber-500" />
                            <span className="text-xs font-semibold text-amber-600">Pending</span>
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-[#807568]">{formatUserDate(user.createdAt)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => handleViewReferrals(user)} className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600" title="View Referrals">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleEdit(user)} className="p-1.5 rounded-lg hover:bg-[#B28B53]/10 text-[#795825]" title="Edit">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(user)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Delete">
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
          {!isLoading && filteredUsers.length > 0 && (
            <div className="px-6 py-4 border-t border-[#d2c4b5]/10 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-[#807568]">Show</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  className="px-2 py-1 bg-[#f8f9ff] border border-[#d2c4b5]/30 rounded text-sm"
                >
                  {[10, 20, 50].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <span className="text-sm text-[#807568]">of {filteredUsers.length} users</span>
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
          {/* Role Breakdown */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Role Breakdown</h3>
            <div className="space-y-3">
              {roleBreakdown.map(({ role, count }) => {
                const Icon = roleIcons[role] || Users;
                const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={role} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', roleColors[role] || 'bg-gray-100')}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-sm text-[#0b1c30] font-medium">{roleLabels[role] || role}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#0b1c30]">{count}</span>
                      <span className="text-[10px] text-[#5f5e5e]">({pct}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 h-2 bg-gray-100 rounded-full overflow-hidden flex">
              {roleBreakdown.map(({ role, count }) => {
                const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
                const colors: Record<string, string> = { client: 'bg-slate-400', business: 'bg-blue-500', admin: 'bg-purple-500', super_admin: 'bg-red-500', support: 'bg-amber-500' };
                return <div key={role} className={cn('h-full', colors[role] || 'bg-gray-400')} style={{ width: `${pct}%` }} />;
              })}
            </div>
          </div>

          {/* Recent Signups */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Recent Signups</h3>
            <div className="space-y-3">
              {recentSignups.map((user: User) => (
                <div key={user.id} className="flex items-center gap-3">
                  {user.profileImageUrl ? (
                    <img src={user.profileImageUrl} alt={user.name} className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#B28B53]/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-[10px] font-bold text-[#795825]">{getInitial(user.name)}</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0b1c30] truncate">{user.name}</p>
                    <p className="text-[10px] text-[#807568]">{formatUserDate(user.createdAt)}</p>
                  </div>
                  <span className={cn('px-2 py-0.5 rounded text-[9px] font-bold flex-shrink-0', roleColors[user.role?.toLowerCase()] || 'bg-gray-100 text-gray-700')}>
                    {roleLabels[user.role?.toLowerCase()] || user.role}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Verification Status */}
          <div className="bg-white border border-[#d2c4b5]/10 card-shadow rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0b1c30] mb-4">Verification Status</h3>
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
                <span className="text-sm font-bold text-amber-600">{stats.total - stats.verified}</span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${stats.verificationRate}%` }} />
              </div>
              <p className="text-[11px] text-[#807568] text-center">{stats.verificationRate}% verification rate</p>
            </div>
          </div>
        </div>
      </div>

      {/* Create Modal */}
      <Modal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} title="Add New User" size="md">
        <form onSubmit={handleSubmitCreate(onSubmitCreate)} className="space-y-4">
          <Input label="Name" {...registerCreate('name', { required: true })} placeholder="Enter name" error={errorsCreate.name?.message || (errorsCreate.name ? 'Name is required' : '')} />
          <Input label="Email" type="email" {...registerCreate('email', { required: true })} placeholder="Enter email" error={errorsCreate.email?.message || (errorsCreate.email ? 'Email is required' : '')} />
          <Input label="Password" type="password" {...registerCreate('password', { required: true })} placeholder="Enter password" error={errorsCreate.password?.message || (errorsCreate.password ? 'Password is required' : '')} />
          <Select label="Role" {...registerCreate('role', { required: true })} options={roleOptions} error={errorsCreate.role?.message || (errorsCreate.role ? 'Role is required' : '')} />
          <Input label="Balance" type="number" step="0.01" {...registerCreate('balance')} placeholder="0.00" />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>{createMutation.isPending ? 'Creating...' : 'Create User'}</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit User" size="md">
        <form key={selectedUser?.id} onSubmit={handleSubmitEdit(onSubmitEdit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Name" {...registerEdit('name')} placeholder="Enter name" />
            <Input label="Email" type="email" {...registerEdit('email')} placeholder="Enter email" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Phone Number" {...registerEdit('phoneNumber')} placeholder="Enter phone number" />
            <Input label="Profile Image URL" {...registerEdit('profileImageUrl')} placeholder="URL to profile image" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Role" {...registerEdit('role')} options={roleOptions} />
            <Select label="Email Verified" {...registerEdit('isEmailVerified')} options={[{ value: 'true', label: 'Verified' }, { value: 'false', label: 'Pending' }]} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Balance" type="number" step="0.01" {...registerEdit('balance')} placeholder="0.00" />
            <Input label="Push Token" {...registerEdit('pushToken')} placeholder="Expo push token" />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={updateMutation.isPending}>{updateMutation.isPending ? 'Updating...' : 'Update User'}</Button>
          </div>
        </form>
      </Modal>

      {/* Referrals Modal */}
      <Modal isOpen={isReferralsModalOpen} onClose={() => setIsReferralsModalOpen(false)} title={`Referrals for ${selectedUser?.name}`} size="lg">
        <div className="space-y-4">
          <div className="bg-[#B28B53]/10 p-4 rounded-lg border border-[#B28B53]/20">
            <p className="text-sm text-[#795825] font-semibold">
              <strong>Referral Code:</strong> {selectedUser?.referralCode || 'N/A'}
            </p>
          </div>
          {userReferrals.length === 0 ? (
            <div className="text-center py-8 text-[#807568]">
              <Users className="w-12 h-12 mx-auto mb-2 text-[#d2c4b5]" />
              <p>No referrals yet</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {userReferrals.map((referral: any) => (
                <div key={referral.id} className="flex items-center justify-between p-3 bg-[#f8f9ff] rounded-lg hover:bg-[#B28B53]/5 transition">
                  <div className="flex items-center gap-3">
                    {referral.profileImageUrl ? (
                      <img src={referral.profileImageUrl} alt={referral.name} className="w-10 h-10 rounded-full" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#B28B53]/10 flex items-center justify-center">
                        <span className="text-xs font-bold text-[#795825]">{referral.name?.charAt(0).toUpperCase()}</span>
                      </div>
                    )}
                    <div>
                      <p className="font-medium text-sm text-[#0b1c30]">{referral.name}</p>
                      <p className="text-xs text-[#807568]">{referral.email}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={cn('px-2 py-1 rounded-lg text-[10px] font-bold', roleColors[referral.role?.toLowerCase()] || 'bg-gray-100 text-gray-700')}>
                      {roleLabels[referral.role?.toLowerCase()] || referral.role}
                    </span>
                    <p className="text-[10px] text-[#807568] mt-1">Joined {formatDate(referral.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end pt-4">
            <Button onClick={() => setIsReferralsModalOpen(false)}>Close</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { if (deleteConfirm) { deleteMutation.mutate(deleteConfirm.id); setDeleteConfirm(null); } }}
        title="Delete User"
        message={`Are you sure you want to delete ${deleteConfirm?.name}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        isPending={deleteMutation.isPending}
        pendingLabel="Deleting..."
      />
    </div>
  );
}
