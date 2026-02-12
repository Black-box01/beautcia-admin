'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils';
import { RefreshCw, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

interface DeclinedAppointment {
  id: string;
  bookingId: string;
  businessId: string;
  clientId: string;
  reason: string;
  createdAt: string;
  bookingDate: string;
  businessName: string;
  businessEmail?: string;
  businessPhone?: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
}

export default function DeclinedAppointmentsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data: declinedAppointments = [], isLoading, refetch } = useQuery({
    queryKey: ['declined-appointments'],
    queryFn: async () => {
      const response = await apiClient.get('/bookings/declined');
      return response.data;
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  };

  const filteredAppointments = declinedAppointments.filter((appointment: DeclinedAppointment) => 
    appointment.businessName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    appointment.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    appointment.reason.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Declined Appointments</h1>
          <p className="text-gray-500 mt-1">
            Track appointments declined by businesses and their reasons
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search by business, client or reason..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 max-w-md"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3 font-medium">Date Declined</th>
                <th className="px-6 py-3 font-medium">Business</th>
                <th className="px-6 py-3 font-medium">Client</th>
                <th className="px-6 py-3 font-medium">Original Date</th>
                <th className="px-6 py-3 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                    No declined appointments found.
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((appointment: DeclinedAppointment) => (
                  <tr key={appointment.id} className="bg-white hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                      {formatDate(appointment.createdAt)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{appointment.businessName}</div>
                      <div className="text-xs text-gray-500">{appointment.businessEmail}</div>
                      {appointment.businessPhone && (
                        <div className="text-xs text-gray-500">{appointment.businessPhone}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{appointment.clientName}</div>
                      <div className="text-xs text-gray-500">{appointment.clientEmail}</div>
                      {appointment.clientPhone && (
                        <div className="text-xs text-gray-500">{appointment.clientPhone}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                      {formatDate(appointment.bookingDate)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-gray-900 max-w-xs break-words">{appointment.reason}</div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-4 text-xs text-gray-500 text-center">
          Showing {filteredAppointments.length} records
        </div>
      </div>
    </div>
  );
}
