'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { DataTable, Column } from '@/components/ui/data-table';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { formatDate, formatCurrency } from '@/lib/utils';
import { Plus, RefreshCw } from 'lucide-react';
import { useForm } from 'react-hook-form';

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
  business?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    ownerId?: string;
  };
}

interface GroupedServices {
  businessId: string;
  businessName: string;
  businessEmail?: string;
  businessPhone?: string;
  services: Service[];
}

const CATEGORIES = [
  { value: 'haircut', label: 'Haircut & Styling' },
  { value: 'nails', label: 'Nail Services' },
  { value: 'makeup', label: 'Makeup' },
  { value: 'spa', label: 'Spa & Wellness' },
  { value: 'skincare', label: 'Skincare' },
  { value: 'massage', label: 'Massage' },
  { value: 'other', label: 'Other' },
];

export default function ServicesPage() {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedBusinesses, setExpandedBusinesses] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm<Partial<Service>>();

  const { data: services = [], isLoading, refetch } = useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      const response = await apiClient.get('/services');
      return response.data;
    },
  });

  // Group services by business
  const groupedServices: GroupedServices[] = services.reduce((acc: GroupedServices[], service: Service) => {
    const existingBusiness = acc.find(g => g.businessId === service.businessId);
    if (existingBusiness) {
      existingBusiness.services.push(service);
    } else {
      acc.push({
        businessId: service.businessId,
        businessName: service.business?.name || service.businessName || 'Unknown Business',
        businessEmail: service.business?.email,
        businessPhone: service.business?.phone,
        services: [service],
      });
    }
    return acc;
  }, []);

  const toggleBusiness = (businessId: string) => {
    setExpandedBusinesses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(businessId)) {
        newSet.delete(businessId);
      } else {
        newSet.add(businessId);
      }
      return newSet;
    });
  };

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

  const columns: Column<Service>[] = [
    { key: 'name', label: 'Service Name', sortable: true },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      render: (s) => CATEGORIES.find(c => c.value === s.category)?.label || s.category,
    },
    { key: 'price', label: 'Base Price', sortable: true, render: (s) => formatCurrency(s.price) },
    { key: 'onSitePrice', label: 'On-Site', render: (s) => formatCurrency(s.onSitePrice || 0) },
    { key: 'homeServicePrice', label: 'Home Service', render: (s) => formatCurrency(s.homeServicePrice || 0) },
    { key: 'duration', label: 'Duration (min)', sortable: true },
    { key: 'createdAt', label: 'Created', sortable: true, render: (s) => formatDate(s.createdAt) },
  ];

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['services'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing services:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleEdit = (service: Service) => {
    setSelectedService(service);
    Object.keys(service).forEach((key) => {
      setValue(key as any, (service as any)[key]);
    });
    setIsEditModalOpen(true);
  };

  const handleDelete = async (service: Service) => {
    if (confirm(`Are you sure you want to delete ${service.name}?`)) {
      deleteMutation.mutate(service.id);
    }
  };

  const onSubmitEdit = (data: Partial<Service>) => {
    if (selectedService) {
      // Cast numbers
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Services Management</h1>
          <p className="text-gray-600 mt-1">
            Manage all beauty services - {services.length} services across {groupedServices.length} businesses
          </p>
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

      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center py-8 text-gray-500">Loading...</div>
        ) : groupedServices.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No services found</div>
        ) : (
          groupedServices.map((group) => (
            <div key={group.businessId} className="bg-white rounded-lg shadow overflow-hidden">
              {/* Business Header */}
              <div 
                className="bg-blue-50 px-6 py-4 cursor-pointer hover:bg-blue-100 transition-colors flex items-center justify-between"
                onClick={() => toggleBusiness(group.businessId)}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-semibold text-gray-900">{group.businessName}</h3>
                    <span className="px-3 py-1 text-sm font-medium bg-blue-200 text-blue-800 rounded-full">
                      {group.services.length} service{group.services.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  {(group.businessEmail || group.businessPhone) && (
                    <div className="flex gap-4 mt-1 text-sm text-gray-600">
                      {group.businessEmail && <span>📧 {group.businessEmail}</span>}
                      {group.businessPhone && <span>📞 {group.businessPhone}</span>}
                    </div>
                  )}
                </div>
                <div className="text-gray-500">
                  {expandedBusinesses.has(group.businessId) ? (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  ) : (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  )}
                </div>
              </div>

              {/* Services Table */}
              {expandedBusinesses.has(group.businessId) && (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Service Name</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Base Price</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">On-Site</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Home Service</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Duration</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {group.services.map((service) => (
                        <tr key={service.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {service.name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {CATEGORIES.find(c => c.value === service.category)?.label || service.category}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {formatCurrency(service.price)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatCurrency(service.onSitePrice || 0)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatCurrency(service.homeServicePrice || 0)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {service.duration ? `${service.duration} min` : '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleEdit(service)}
                                className="text-blue-600 hover:text-blue-900"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDelete(service)}
                                className="text-red-600 hover:text-red-900"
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
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Service" size="lg">
        <form onSubmit={handleSubmit(onSubmitEdit)} className="space-y-4">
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
    </div>
  );
}
