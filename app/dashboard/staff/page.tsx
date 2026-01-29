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
import { formatDate } from '@/lib/utils';
import { RefreshCw } from 'lucide-react';
import { useForm } from 'react-hook-form';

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

interface GroupedStaff {
  businessId: string;
  businessName: string;
  businessEmail?: string;
  businessPhone?: string;
  staff: Staff[];
}

export default function StaffPage() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedBusinesses, setExpandedBusinesses] = useState<Set<string>>(new Set());
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, setValue } = useForm<Partial<Staff>>();

  const { data: staff = [], isLoading, refetch } = useQuery({
    queryKey: ['staff-admin'],
    queryFn: async () => {
      const response = await apiClient.get('/staff');
      return response.data;
    },
  });

  // Group staff by business
  const groupedStaff: GroupedStaff[] = staff.reduce((acc: GroupedStaff[], member: Staff) => {
    const existingBusiness = acc.find(g => g.businessId === member.businessId);
    if (existingBusiness) {
      existingBusiness.staff.push(member);
    } else {
      acc.push({
        businessId: member.businessId,
        businessName: member.business?.name || member.businessName || 'Unknown Business',
        businessEmail: member.business?.email || member.businessEmail,
        businessPhone: member.business?.phone || member.businessPhone,
        staff: [member],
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
    setValue('name', staffMember.name);
    setValue('title', staffMember.title || '');
    setValue('specialization', staffMember.specialization || '');
    setValue('experience', staffMember.experience || '');
    setValue('isAvailable', staffMember.isAvailable);
    setIsEditModalOpen(true);
  };

  const handleDelete = async (staffMember: Staff) => {
    if (confirm(`Are you sure you want to delete ${staffMember.name}?`)) {
      deleteMutation.mutate(staffMember.id);
    }
  };

  const onSubmitEdit = (data: Partial<Staff>) => {
    if (selectedStaff) {
      // Cast fields
      const formattedData = {
        ...data,
        isAvailable: String(data.isAvailable) === 'true',
        rating: data.rating ? parseFloat(data.rating as any) : 0,
        reviewCount: data.reviewCount ? parseInt(data.reviewCount as any, 10) : 0,
      };
      updateMutation.mutate({ id: selectedStaff.id, data: formattedData });
    }
  };

  const columns: Column<Staff>[] = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'title', label: 'Title' },
    { key: 'specialization', label: 'Specialization' },
    { key: 'business', label: 'Business', render: (s) => s.business?.name || 'N/A' },
    {
      key: 'rating',
      label: 'Rating',
      sortable: true,
      render: (s) => `⭐ ${s.rating?.toFixed(1) || 0} (${s.reviewCount || 0})`,
    },
    {
      key: 'isAvailable',
      label: 'Status',
      render: (s) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          s.isAvailable ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
        }`}>
          {s.isAvailable ? 'Available' : 'Unavailable'}
        </span>
      ),
    },
    { key: 'createdAt', label: 'Created', sortable: true, render: (s) => formatDate(s.createdAt) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Staff Management</h1>
          <p className="text-gray-600 mt-1">
            View all staff members - {staff.length} staff across {groupedStaff.length} businesses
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
        ) : groupedStaff.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No staff members found</div>
        ) : (
          groupedStaff.map((group) => (
            <div key={group.businessId} className="bg-white rounded-lg shadow overflow-hidden">
              {/* Business Header */}
              <div 
                className="bg-green-50 px-6 py-4 cursor-pointer hover:bg-green-100 transition-colors flex items-center justify-between"
                onClick={() => toggleBusiness(group.businessId)}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-semibold text-gray-900">{group.businessName}</h3>
                    <span className="px-3 py-1 text-sm font-medium bg-green-200 text-green-800 rounded-full">
                      {group.staff.length} staff member{group.staff.length !== 1 ? 's' : ''}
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

              {/* Staff Table */}
              {expandedBusinesses.has(group.businessId) && (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Staff Member</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Specialization</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rating</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Joined</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {group.staff.map((member) => (
                        <tr key={member.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              {member.profileImageUrl ? (
                                <img 
                                  src={member.profileImageUrl} 
                                  alt={member.name} 
                                  className="w-10 h-10 rounded-full object-cover"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                                  <span className="text-green-600 font-semibold text-sm">
                                    {member.name?.charAt(0).toUpperCase()}
                                  </span>
                                </div>
                              )}
                              <div className="ml-3">
                                <p className="text-sm font-medium text-gray-900">{member.name}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {member.title || '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {member.specialization || '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            ⭐ {member.rating?.toFixed(1) || '0.0'} ({member.reviewCount || 0})
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                              member.isAvailable ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                            }`}>
                              {member.isAvailable ? 'Available' : 'Unavailable'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(member.createdAt)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleEdit(member)}
                                className="text-blue-600 hover:text-blue-900"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDelete(member)}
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

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Staff Member" size="lg">
        <form onSubmit={handleSubmit(onSubmitEdit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Name" {...register('name')} placeholder="Enter name" />
            <Input label="Title" {...register('title')} placeholder="Enter title" />
            <Input label="Specialization" {...register('specialization')} placeholder="Enter specialization" />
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
            <Input label="Business ID" {...register('businessId')} />
            <Input label="User ID" {...register('userId')} />
            <Input label="Profile Image URL" {...register('profileImageUrl')} />
          </div>
          <Textarea label="Experience" {...register('experience')} placeholder="Enter experience details" />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Updating...' : 'Update Staff'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
