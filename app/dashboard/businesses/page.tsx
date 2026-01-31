'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { DataTable, Column } from '@/components/ui/data-table';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { formatDate, formatCurrency } from '@/lib/utils';
import { Plus, RefreshCw, CheckCircle, XCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';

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
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  balance: number;
  rating: number;
  reviewCount: number;
  confirmed: boolean;
  createdAt: string;
}

export default function BusinessesPage() {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm<Partial<Business>>();

  const { data: businesses = [], isLoading, refetch } = useQuery({
    queryKey: ['businesses'],
    queryFn: async () => {
      const response = await apiClient.get('/businesses');
      return response.data;
    },
  });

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

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/businesses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
    },
  });

  const columns: Column<Business>[] = [
    { key: 'name', label: 'Business Name', sortable: true },
    { key: 'email', label: 'Email', sortable: true },
    { key: 'phone', label: 'Phone' },
    { key: 'city', label: 'City', sortable: true },
    {
      key: 'balance',
      label: 'Balance',
      sortable: true,
      render: (business) => formatCurrency(business.balance || 0),
    },
    {
      key: 'rating',
      label: 'Rating',
      sortable: true,
      render: (business) => `⭐ ${business.rating?.toFixed(1) || 0} (${business.reviewCount || 0})`,
    },
    {
      key: 'confirmed',
      label: 'Status',
      render: (business) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          business.confirmed ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
        }`}>
          {business.confirmed ? 'Verified' : 'Pending'}
        </span>
      ),
    },
    { key: 'createdAt', label: 'Created', sortable: true, render: (b) => formatDate(b.createdAt) },
  ];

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
    reset({
      ...business,
      confirmed: String(business.confirmed) as any,
    });
    setIsEditModalOpen(true);
  };

  const handleDelete = async (business: Business) => {
    if (confirm(`Are you sure you want to delete ${business.name}?`)) {
      deleteMutation.mutate(business.id);
    }
  };

  const onSubmitEdit = (data: Partial<Business>) => {
    if (selectedBusiness) {
      // Cast fields
      const formattedData = {
        ...data,
        confirmed: String(data.confirmed) === 'true',
        balance: data.balance ? parseFloat(data.balance as any) : 0,
        rating: data.rating ? parseFloat(data.rating as any) : 0,
        reviewCount: data.reviewCount ? parseInt(data.reviewCount as any, 10) : 0,
        serviceArea: data.serviceArea ? parseInt(data.serviceArea as any, 10) : 15,
      };
      updateMutation.mutate({ id: selectedBusiness.id, data: formattedData });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Businesses Management</h1>
          <p className="text-gray-600 mt-1">Manage all registered businesses</p>
        </div>
        <Button 
          variant="secondary" 
          onClick={handleRefresh}
          disabled={isRefreshing || isLoading}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
          {isRefreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : (
            <DataTable
              data={businesses}
              columns={columns}
              onEdit={handleEdit}
              onDelete={handleDelete}
              searchPlaceholder="Search businesses..."
              itemsPerPage={100}
            />
          )}
        </div>
      </div>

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
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Updating...' : 'Update Business'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
