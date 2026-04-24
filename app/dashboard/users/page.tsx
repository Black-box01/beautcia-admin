'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { DataTable, Column } from '@/components/ui/data-table';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { formatDate, formatCurrency } from '@/lib/utils';
import { Plus, RefreshCw, Users, Copy } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '@/lib/store';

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

export default function UsersPage() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isReferralsModalOpen, setIsReferralsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userReferrals, setUserReferrals] = useState<any[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const { 
    register: registerCreate, 
    handleSubmit: handleSubmitCreate, 
    reset: resetCreate,
    formState: { errors: errorsCreate } 
  } = useForm<Partial<User> & { password?: string }>({
    mode: 'onChange'
  });

  const { 
    register: registerEdit, 
    handleSubmit: handleSubmitEdit, 
    reset: resetEdit,
    formState: { errors: errorsEdit } 
  } = useForm<Partial<User> & { password?: string }>({
    mode: 'onChange'
  });

  // Reset form when edit modal opens
  useEffect(() => {
    if (isEditModalOpen && selectedUser) {
      // Clear any previous errors
      resetEdit(undefined, { keepValues: false });
      
      // Set new values
      resetEdit({
        ...selectedUser,
        phoneNumber: selectedUser.phoneNumber || '',
        isEmailVerified: String(selectedUser.isEmailVerified) as any,
      });
    }
  }, [isEditModalOpen, selectedUser, resetEdit]);

  const { data: users = [], isLoading, refetch } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      console.log('Fetching users from database...');
      const response = await apiClient.get('/users');
      console.log('Users fetched:', response.data?.length || 0);
      return response.data;
    },
  });

  // Fetch businesses to get actual count
  const { data: businesses = [] } = useQuery({
    queryKey: ['businesses'],
    queryFn: async () => {
      const response = await apiClient.get('/businesses');
      return response.data;
    },
  });

  // Calculate stats
  const businessRoleUsers = users.filter((u: any) => u.role?.toLowerCase() === 'business');
  const businessOwnerIds = new Set(businesses.map((b: any) => b.ownerId));
  
  const stats = {
    total: Math.max(0, users.length - 1), // Subtract 1 (current admin user)
    clients: users.filter((u: any) => u.role?.toLowerCase() === 'client').length,
    businessesComplete: businesses.length, // Users with complete business profiles
    businessesIncomplete: businessRoleUsers.filter((u: any) => !businessOwnerIds.has(u.id)).length, // Business users without profiles
    admins: users.filter((u: any) => u.role?.toLowerCase() === 'admin').length,
    superAdmins: Math.max(0, users.filter((u: any) => u.role?.toLowerCase() === 'super_admin').length - 1), // Subtract 1
  };

  // Fetch user referrals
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
    ...(currentUser?.role === 'super_admin' ? [{ value: 'super_admin', label: 'Super Admin' }] : [])
  ];

  // Filter out the specific user from the list
  const filteredUsers = users.filter((u: User) => u.email !== 'onyevid@gmail.com');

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
    onError: (error) => {
      console.error('Failed to update user:', error);
      alert('Failed to update user. Please check the console for details.');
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

  const columns: Column<User>[] = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (user) => (
        <div className="flex items-center gap-3">
          {user.profileImageUrl ? (
            <img src={user.profileImageUrl} alt={user.name} className="w-8 h-8 rounded-full" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
              <span className="text-blue-600 font-semibold text-sm">
                {user.name?.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          <span className="font-medium">{user.name}</span>
        </div>
      ),
    },
    { key: 'email', label: 'Email', sortable: true },
    {
      key: 'referralCode',
      label: 'Referral Code',
      render: (user) => user.referralCode ? (
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm bg-purple-100 text-purple-800 px-2 py-1 rounded">
            {user.referralCode}
          </span>
          <button
            onClick={() => copyReferralCode(user.referralCode!)}
            className="text-gray-500 hover:text-gray-700"
            title="Copy referral code"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <span className="text-gray-400">-</span>
      ),
    },
    {
      key: 'referrals',
      label: 'Referrals',
      render: (user) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleViewReferrals(user)}
          className="flex items-center gap-2"
        >
          <Users className="w-4 h-4" />
          <span>View Referrals</span>
        </Button>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      sortable: true,
      render: (user) => (
        <span
          className={`px-2 py-1 text-xs font-medium rounded-full ${
            user.role === 'super_admin'
              ? 'bg-red-100 text-red-800'
              : user.role === 'admin'
              ? 'bg-purple-100 text-purple-800'
              : user.role === 'business'
              ? 'bg-blue-100 text-blue-800'
              : 'bg-gray-100 text-gray-800'
          }`}
        >
          {user.role === 'super_admin' ? 'Super Admin' : user.role}
        </span>
      ),
    },
    {
      key: 'balance',
      label: 'Balance',
      sortable: true,
      render: (user) => formatCurrency(user.balance || 0),
    },
    {
      key: 'isEmailVerified',
      label: 'Email Verified',
      render: (user) => (
        <span
          className={`px-2 py-1 text-xs font-medium rounded-full ${
            user.isEmailVerified ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
          }`}
        >
          {user.isEmailVerified ? 'Verified' : 'Pending'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Created',
      sortable: true,
      render: (user) => formatDate(user.createdAt),
    },
  ];

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      console.log('Refreshing users data...');
      // Invalidate the cache to force a fresh fetch from the database
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      await refetch();
      console.log('Users data refreshed successfully');
    } catch (error) {
      console.error('Error refreshing users:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    resetEdit({
      ...user,
      phoneNumber: user.phoneNumber || '',
      isEmailVerified: String(user.isEmailVerified) as any,
    });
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
      alert('Failed to load referrals');
    }
  };

  const copyReferralCode = (code: string) => {
    navigator.clipboard.writeText(code);
    alert('Referral code copied to clipboard!');
  };

  const handleDelete = async (user: User) => {
    if (confirm(`Are you sure you want to delete ${user.name}?`)) {
      deleteMutation.mutate(user.id);
    }
  };

  const onSubmitCreate = (data: Partial<User>) => {
    // Cast boolean fields
    const formattedData = {
      ...data,
      balance: data.balance ? parseFloat(data.balance as any) : 0,
    };
    createMutation.mutate(formattedData);
  };

  const onSubmitEdit = (data: Partial<User>) => {
    console.log('Edit form submitted with data:', data);
    if (selectedUser) {
      // Cast boolean fields and numbers
      const formattedData = {
        ...data,
        isEmailVerified: String(data.isEmailVerified) === 'true',
        balance: data.balance ? parseFloat(data.balance as any) : 0,
      };
      console.log('Formatted data for update:', formattedData);
      updateMutation.mutate({ id: selectedUser.id, data: formattedData });
    } else {
      console.error('No user selected for edit');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-gray-900">Users Management</h1>
            <span className="px-3 py-1 bg-[#B28B53]/10 text-[#B28B53] rounded-full text-sm font-semibold">
              {stats.total} total
            </span>
          </div>
          <p className="text-gray-600 mt-1">Manage all platform users</p>
        </div>
        <div className="flex gap-3">
          <Button 
            variant="secondary" 
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add User
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Users</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <div className="bg-gradient-to-br from-[#B28B53] to-[#9A7540] rounded-xl p-3 shadow-md">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Clients</p>
              <p className="mt-2 text-3xl font-bold text-[#10B981]">{stats.clients}</p>
            </div>
            <div className="bg-gradient-to-br from-[#10B981] to-[#059669] rounded-xl p-3 shadow-md">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Businesses (Complete)</p>
              <p className="mt-2 text-3xl font-bold text-[#10B981]">{stats.businessesComplete}</p>
            </div>
            <div className="bg-gradient-to-br from-[#10B981] to-[#059669] rounded-xl p-3 shadow-md">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Businesses (Incomplete)</p>
              <p className="mt-2 text-3xl font-bold text-[#EF4444]">{stats.businessesIncomplete}</p>
            </div>
            <div className="bg-gradient-to-br from-[#EF4444] to-[#DC2626] rounded-xl p-3 shadow-md">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Admins</p>
              <p className="mt-2 text-3xl font-bold text-[#8B5CF6]">{stats.admins}</p>
            </div>
            <div className="bg-gradient-to-br from-[#8B5CF6] to-[#7C3AED] rounded-xl p-3 shadow-md">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Super Admins</p>
              <p className="mt-2 text-3xl font-bold text-[#EC4899]">{stats.superAdmins}</p>
            </div>
            <div className="bg-gradient-to-br from-[#EC4899] to-[#DB2777] rounded-xl p-3 shadow-md">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : (
            <>
              {/* Pagination at top */}
              <div className="mb-4 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing {Math.min(1, filteredUsers.length)} to {Math.min(10, filteredUsers.length)} of {filteredUsers.length} results
                </div>
              </div>
              <DataTable
                data={filteredUsers}
                columns={columns}
                onEdit={handleEdit}
                onDelete={handleDelete}
                searchPlaceholder="Search users..."
                itemsPerPage={10}
              />
            </>
          )}
        </div>
      </div>

      <Modal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} title="Add New User" size="md">
        <form onSubmit={handleSubmitCreate(onSubmitCreate)} className="space-y-4">
          <Input label="Name" {...registerCreate('name', { required: true })} placeholder="Enter name" error={errorsCreate.name?.message || (errorsCreate.name ? 'Name is required' : '')} />
          <Input label="Email" type="email" {...registerCreate('email', { required: true })} placeholder="Enter email" error={errorsCreate.email?.message || (errorsCreate.email ? 'Email is required' : '')} />
          <Input label="Password" type="password" {...registerCreate('password', { required: true })} placeholder="Enter password" error={errorsCreate.password?.message || (errorsCreate.password ? 'Password is required' : '')} />
          <Select
            label="Role"
            {...registerCreate('role', { required: true })}
            options={roleOptions}
            error={errorsCreate.role?.message || (errorsCreate.role ? 'Role is required' : '')}
          />
          <Input label="Balance" type="number" step="0.01" {...registerCreate('balance')} placeholder="0.00" />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit User" size="md">
        <form 
          key={selectedUser?.id} 
          onSubmit={(e) => {
            console.log('Form submit triggered');
            handleSubmitEdit(onSubmitEdit, (errors) => console.log('Form errors:', errors))(e);
          }} 
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <Input label="Name" {...registerEdit('name')} placeholder="Enter name" />
            <Input label="Email" type="email" {...registerEdit('email')} placeholder="Enter email" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Phone Number" {...registerEdit('phoneNumber')} placeholder="Enter phone number" />
            <Input label="Profile Image URL" {...registerEdit('profileImageUrl')} placeholder="URL to profile image" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Role"
              {...registerEdit('role')}
              options={roleOptions}
            />
            <Select
              label="Email Verified"
              {...registerEdit('isEmailVerified')}
              options={[
                { value: 'true', label: 'Verified' },
                { value: 'false', label: 'Pending' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Balance" type="number" step="0.01" {...registerEdit('balance')} placeholder="0.00" />
            <Input label="Push Token" {...registerEdit('pushToken')} placeholder="Expo push token" />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Updating...' : 'Update User'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Referrals Modal */}
      <Modal 
        isOpen={isReferralsModalOpen} 
        onClose={() => setIsReferralsModalOpen(false)} 
        title={`Referrals for ${selectedUser?.name}`} 
        size="lg"
      >
        <div className="space-y-4">
          <div className="bg-purple-50 p-4 rounded-lg">
            <p className="text-sm text-purple-800">
              <strong>Referral Code:</strong> {selectedUser?.referralCode || 'N/A'}
            </p>
          </div>
          
          {userReferrals.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-2 text-gray-300" />
              <p>No referrals yet</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {userReferrals.map((referral: any) => (
                <div key={referral.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition">
                  <div className="flex items-center gap-3">
                    {referral.profileImageUrl ? (
                      <img src={referral.profileImageUrl} alt={referral.name} className="w-10 h-10 rounded-full" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                        <span className="text-blue-600 font-semibold text-sm">
                          {referral.name?.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div>
                      <p className="font-medium">{referral.name}</p>
                      <p className="text-sm text-gray-500">{referral.email}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-200 text-gray-700">
                      {referral.role}
                    </span>
                    <p className="text-xs text-gray-500 mt-1">
                      Joined {formatDate(referral.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          <div className="flex justify-end pt-4">
            <Button onClick={() => setIsReferralsModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
