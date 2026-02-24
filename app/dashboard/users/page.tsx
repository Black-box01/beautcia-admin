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
import { Plus, RefreshCw } from 'lucide-react';
import { useForm } from 'react-hook-form';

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
}

export default function UsersPage() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();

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
          <h1 className="text-3xl font-bold text-gray-900">Users Management</h1>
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

      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : (
            <DataTable
              data={users}
              columns={columns}
              onEdit={handleEdit}
              onDelete={handleDelete}
              searchPlaceholder="Search users..."
              itemsPerPage={100}
            />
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
            options={[
              { value: 'client', label: 'Client' },
              { value: 'business', label: 'Business' },
              { value: 'admin', label: 'Admin' },
              { value: 'super_admin', label: 'Super Admin' },
              { value: 'support', label: 'Support' },
            ]}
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
              options={[
                { value: 'client', label: 'Client' },
                { value: 'business', label: 'Business' },
                { value: 'admin', label: 'Admin' },
                { value: 'super_admin', label: 'Super Admin' },
                { value: 'support', label: 'Support' },
              ]}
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
    </div>
  );
}
