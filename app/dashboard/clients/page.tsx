'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { apiClient } from '@/lib/api-client';
import { Plus, Edit, Trash2, Eye, User } from 'lucide-react';
import { format } from 'date-fns';

interface Client {
  id: string;
  email: string;
  name: string;
  role: string;
  balance: number;
  isEmailVerified: boolean;
  profileImageUrl: string | null;
  phoneNumber: string | null;
  referralCode: string | null;
  createdAt: string;
}

export default function ClientsPage() {
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phoneNumber: '',
  });
  const queryClient = useQueryClient();

  // Fetch only clients (role = 'client')
  const { data: clients, isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: async () => {
      const response = await apiClient.get('/users');
      const allUsers = response.data;
      // Filter only clients
      return allUsers.filter((user: any) => user.role?.toLowerCase() === 'client');
    },
  });

  // Create client mutation
  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post('/users', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setShowModal(false);
      resetForm();
    },
  });

  // Update client mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiClient.put(`/users/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setShowModal(false);
      setEditingClient(null);
      resetForm();
    },
  });

  // Delete client mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });

  const resetForm = () => {
    setFormData({ name: '', email: '', password: '', phoneNumber: '' });
  };

  const handleOpenModal = (client?: Client) => {
    if (client) {
      setEditingClient(client);
      setFormData({
        name: client.name || '',
        email: client.email || '',
        password: '',
        phoneNumber: client.phoneNumber || '',
      });
    } else {
      setEditingClient(null);
      resetForm();
    }
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingClient) {
      updateMutation.mutate({
        id: editingClient.id,
        data: {
          name: formData.name,
          email: formData.email,
          phoneNumber: formData.phoneNumber,
          role: 'client',
        },
      });
    } else {
      createMutation.mutate({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        phoneNumber: formData.phoneNumber,
        role: 'client',
      });
    }
  };

  const handleDelete = (client: Client) => {
    if (confirm(`Are you sure you want to delete ${client.name}?`)) {
      deleteMutation.mutate(client.id);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Client',
      render: (client: Client) => (
        <div className="flex items-center gap-3">
          {client.profileImageUrl ? (
            <img
              src={client.profileImageUrl}
              alt={client.name}
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#B28B53] flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
          )}
          <div>
            <p className="font-medium text-gray-900">{client.name || 'N/A'}</p>
            <p className="text-sm text-gray-500">{client.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'phoneNumber',
      label: 'Phone',
      render: (client: Client) => (
        <span className="text-gray-600">{client.phoneNumber || 'N/A'}</span>
      ),
    },
    {
      key: 'balance',
      label: 'Balance',
      render: (client: Client) => (
        <span className="font-medium text-gray-900">
          ₦{client.balance?.toLocaleString() || '0.00'}
        </span>
      ),
    },
    {
      key: 'isEmailVerified',
      label: 'Status',
      render: (client: Client) => (
        <span
          className={`px-3 py-1 rounded-full text-xs font-medium ${
            client.isEmailVerified
              ? 'bg-green-100 text-green-800'
              : 'bg-yellow-100 text-yellow-800'
          }`}
        >
          {client.isEmailVerified ? 'Verified' : 'Pending'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Joined',
      render: (client: Client) => (
        <span className="text-gray-600">
          {format(new Date(client.createdAt), 'MMM dd, yyyy')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (client: Client) => (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleOpenModal(client)}
            className="border-[#B28B53] text-[#B28B53] hover:bg-[#B28B53] hover:text-white"
          >
            <Edit className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDelete(client)}
            className="border-red-500 text-red-500 hover:bg-red-500 hover:text-white"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-gray-900">Clients Management</h1>
            <span className="px-3 py-1 bg-[#B28B53]/10 text-[#B28B53] rounded-full text-sm font-semibold">
              {clients?.length || 0} total
            </span>
          </div>
          <p className="text-gray-600 mt-1">
            Manage all client accounts in the platform
          </p>
        </div>
        <Button
          onClick={() => handleOpenModal()}
          className="bg-[#B28B53] hover:bg-[#9A7540] text-white"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Client
        </Button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6">
          {/* Pagination at top */}
          <div className="mb-4 flex items-center justify-between">
            <div className="text-sm text-gray-700">
              Showing {Math.min(1, clients?.length || 0)} to {Math.min(10, clients?.length || 0)} of {clients?.length || 0} results
            </div>
          </div>

          <DataTable
            columns={columns}
            data={clients || []}
            isLoading={isLoading}
            emptyMessage="No clients found"
            itemsPerPage={10}
            searchPlaceholder="Search clients by name, email, or phone..."
          />
        </div>
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingClient(null);
          resetForm();
        }}
        title={editingClient ? 'Edit Client' : 'Add New Client'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Full Name
            </label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter client name"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="Enter email address"
              required
            />
          </div>

          {!editingClient && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <Input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Enter password (min 6 characters)"
                required={!editingClient}
                minLength={6}
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Phone Number
            </label>
            <Input
              value={formData.phoneNumber}
              onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
              placeholder="Enter phone number"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              onClick={() => {
                setShowModal(false);
                setEditingClient(null);
                resetForm();
              }}
              variant="outline"
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="flex-1 bg-[#B28B53] hover:bg-[#9A7540] text-white"
            >
              {createMutation.isPending || updateMutation.isPending
                ? 'Saving...'
                : editingClient
                ? 'Update Client'
                : 'Create Client'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
