'use client';

import { useState, useEffect, Suspense } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/utils';
import { RefreshCw } from 'lucide-react';
import { useForm } from 'react-hook-form';

interface Booking {
  id: string;
  date: string;
  status: string;
  paymentStatus: string;
  notes?: string;
  clientId: string;
  serviceId: string;
  businessId: string;
  staffId?: string;
  isRecurring?: boolean;
  recurrenceInterval?: string;
  recurrenceEndDate?: string;
  recurrencePattern?: string;
  businessName?: string;
  businessEmail?: string;
  businessPhone?: string;
  createdAt: string;
  updatedAt: string;
  client?: { id: string; name: string; email: string; role?: string };
  service?: { id: string; name: string; price?: number; category?: string };
  business?: { id: string; name: string; email?: string; phone?: string; address?: string };
  staff?: { id: string; name: string; title?: string };
}

interface GroupedBookings {
  businessId: string;
  businessName: string;
  businessEmail?: string;
  businessPhone?: string;
  bookings: Booking[];
}

function BookingsContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const statusFilter = searchParams.get('status');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [expandedBusinesses, setExpandedBusinesses] = useState<Set<string>>(new Set());
  const { register, handleSubmit, reset, setValue } = useForm<Partial<Booking>>();

  useEffect(() => {
    if (isEditModalOpen && selectedBooking) {
      reset({
        ...selectedBooking,
        isRecurring: selectedBooking.isRecurring,
        date: selectedBooking.date ? selectedBooking.date.slice(0, 16) : '',
      });
    }
  }, [isEditModalOpen, selectedBooking, reset]);

  const { data: allBookings = [], isLoading, refetch } = useQuery({
    queryKey: ['bookings-admin'],
    queryFn: async () => {
      const response = await apiClient.get('/bookings');
      return response.data;
    },
  });

  // Filter bookings based on status query parameter
  const bookings = statusFilter 
    ? allBookings.filter((b: Booking) => b.status === statusFilter)
    : allBookings;

  // Group bookings by business
  const groupedBookings: GroupedBookings[] = bookings.reduce((acc: GroupedBookings[], booking: Booking) => {
    const existingBusiness = acc.find(g => g.businessId === booking.businessId);
    if (existingBusiness) {
      existingBusiness.bookings.push(booking);
    } else {
      acc.push({
        businessId: booking.businessId,
        businessName: booking.business?.name || booking.businessName || 'Unknown Business',
        businessEmail: booking.business?.email || booking.businessEmail,
        businessPhone: booking.business?.phone || booking.businessPhone,
        bookings: [booking],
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

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await apiClient.put(`/bookings/${id}/status`, { status });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Booking> }) => {
      const response = await apiClient.put(`/bookings/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
      setIsEditModalOpen(false);
      setSelectedBooking(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/bookings/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
    },
  });

  const handleRefresh = async () => {
    try {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ queryKey: ['bookings-admin'] });
      await refetch();
    } catch (error) {
      console.error('Error refreshing bookings:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleEdit = (booking: Booking) => {
    setSelectedBooking(booking);
    setIsEditModalOpen(true);
  };

  const handleDelete = async (booking: Booking) => {
    if (confirm('Are you sure you want to delete this booking?')) {
      deleteMutation.mutate(booking.id);
    }
  };

  const onSubmitEdit = (data: Partial<Booking>) => {
    if (selectedBooking) {
      // Cast fields
      const formattedData = {
        ...data,
        isRecurring: String(data.isRecurring) === 'true',
      };
      updateMutation.mutate({ id: selectedBooking.id, data: formattedData });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Bookings Management
            {statusFilter && (
              <span className="text-xl font-normal text-gray-600 ml-2">
                - {statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)}
              </span>
            )}
          </h1>
          <p className="text-gray-600 mt-1">
            {statusFilter 
              ? `Showing ${bookings.length} ${statusFilter} booking(s) across ${groupedBookings.length} businesses`
              : `${bookings.length} bookings across ${groupedBookings.length} businesses`
            }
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
        ) : groupedBookings.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No bookings found</div>
        ) : (
          groupedBookings.map((group) => (
            <div key={group.businessId} className="bg-white rounded-lg shadow overflow-hidden">
              {/* Business Header */}
              <div 
                className="bg-orange-50 px-6 py-4 cursor-pointer hover:bg-orange-100 transition-colors flex items-center justify-between"
                onClick={() => toggleBusiness(group.businessId)}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-semibold text-gray-900">{group.businessName}</h3>
                    <span className="px-3 py-1 text-sm font-medium bg-orange-200 text-orange-800 rounded-full">
                      {group.bookings.length} booking{group.bookings.length !== 1 ? 's' : ''}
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

              {/* Bookings Table */}
              {expandedBusinesses.has(group.businessId) && (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Client</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Service</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Staff</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {group.bookings.map((booking) => (
                        <tr key={booking.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <p className="text-sm font-medium text-gray-900">
                                {booking.client?.name || 'N/A'}
                              </p>
                              {booking.client?.email && (
                                <p className="text-xs text-gray-500">{booking.client.email}</p>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {booking.service?.name || 'N/A'}
                            {booking.service?.price && (
                              <p className="text-xs text-gray-400">₦{booking.service.price}</p>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900">
                              {booking.staff?.name || 'Any Staff'}
                            </div>
                            {booking.staff?.title && (
                              <div className="text-xs text-gray-500">{booking.staff.title}</div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(booking.date)}
                            {booking.notes && (
                              <div className="mt-1 flex items-center gap-1 group relative">
                                <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                                </svg>
                                <span className="text-[10px] text-gray-400 italic truncate max-w-[120px]">
                                  {booking.notes}
                                </span>
                                <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block z-10 w-48 p-2 bg-gray-900 text-white text-[10px] rounded shadow-lg whitespace-normal">
                                  {booking.notes}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              <span className={`px-2 py-1 text-xs font-medium rounded-full w-fit ${
                                booking.status === 'completed' ? 'bg-green-100 text-green-800' :
                                booking.status === 'confirmed' ? 'bg-blue-100 text-blue-800' :
                                booking.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                                {booking.status}
                              </span>
                              {booking.isRecurring && (
                                <span className="px-2 py-0.5 text-[10px] font-bold bg-purple-100 text-purple-700 rounded-full w-fit flex items-center gap-1">
                                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                  </svg>
                                  {booking.recurrenceInterval || 'Recurring'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                              booking.paymentStatus === 'paid_to_business' ? 'bg-green-100 text-green-800' :
                              'bg-yellow-100 text-yellow-800'
                            }`}>
                              {booking.paymentStatus || 'pending'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleEdit(booking)}
                                className="text-blue-600 hover:text-blue-900"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDelete(booking)}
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

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Booking" size="lg">
        <form key={selectedBooking?.id} onSubmit={handleSubmit(onSubmitEdit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Status"
              {...register('status')}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
            <Select
              label="Payment Status"
              {...register('paymentStatus')}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'paid', label: 'Paid' },
                { value: 'paid_to_business', label: 'Paid to Business' },
                { value: 'refunded', label: 'Refunded' },
              ]}
            />
            <Input label="Booking Date" type="datetime-local" {...register('date')} />
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" {...register('isRecurring')} className="w-4 h-4 rounded text-blue-600" />
                <span className="text-sm font-medium text-gray-700">Recurring Appointment</span>
              </label>
            </div>
            <Select
              label="Recurrence Interval"
              {...register('recurrenceInterval')}
              options={[
                { value: '', label: 'None' },
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'biweekly', label: 'Bi-weekly' },
                { value: 'monthly', label: 'Monthly' },
              ]}
            />
            <Input label="Recurrence End Date" type="date" {...register('recurrenceEndDate')} />
            <Input label="Recurrence Pattern" {...register('recurrencePattern')} placeholder="e.g. every 2 days" />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <Input label="Client ID" {...register('clientId')} />
            <Input label="Service ID" {...register('serviceId')} />
            <Input label="Business ID" {...register('businessId')} />
            <Input label="Staff ID" {...register('staffId')} />
          </div>

          <Textarea label="Notes" {...register('notes')} placeholder="Add any notes..." />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Updating...' : 'Update Booking'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function BookingsPage() {
  return (
    <Suspense fallback={<div className="text-center py-8 text-gray-500">Loading bookings...</div>}>
      <BookingsContent />
    </Suspense>
  );
}
