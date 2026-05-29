'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { AlertTriangle, Check, Filter, Search } from 'lucide-react';

export default function ReportsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const queryClient = useQueryClient();

  const { data: reports = [], isLoading, error } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      console.log('[Reports] Fetching reports from API...');
      try {
        const response = await apiClient.get('/reports');
        console.log('[Reports] API Response:', response.data);
        return response.data;
      } catch (err: any) {
        console.error('[Reports] API Error:', err);
        console.error('[Reports] Error Response:', err.response?.data);
        console.error('[Reports] Error Status:', err.response?.status);
        throw err;
      }
    },
  });

  // Debug: Log reports when they change
  React.useEffect(() => {
    console.log('[Reports] Reports data:', reports);
    console.log('[Reports] Reports count:', reports.length);
    console.log('[Reports] Loading:', isLoading);
    console.log('[Reports] Error:', error);
  }, [reports, isLoading, error]);

  const resolveMutation = useMutation({
    mutationFn: async (reportId: string) => {
      await apiClient.put(`/reports/${reportId}/resolve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });

  const filteredReports = reports.filter((report: any) => {
    const matchesSearch = 
      report.reason?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (report.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.reporterName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.businessName?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || report.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-red-500 mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Reports</h2>
          <p className="text-gray-500 mb-4">{(error as Error).message}</p>
          <button
            onClick={() => queryClient.invalidateQueries({ queryKey: ['reports'] })}
            className="px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reported Appointments</h1>
          <p className="text-gray-500">Manage user complaints and disputes</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search reports..."
            className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <select
            className="pl-10 pr-8 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500 appearance-none bg-white"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 font-semibold text-gray-600">Report Details</th>
                <th className="px-6 py-4 font-semibold text-gray-600">Reporter</th>
                <th className="px-6 py-4 font-semibold text-gray-600">Booking</th>
                <th className="px-6 py-4 font-semibold text-gray-600">Status</th>
                <th className="px-6 py-4 font-semibold text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredReports.map((report: any) => (
                <tr key={report.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900">{report.reason}</div>
                    <div className="text-sm text-gray-500 mt-1">{report.description}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-gray-900">{report.reporterName}</div>
                    <div className="text-sm text-gray-500">{report.reporterEmail}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-gray-900">{report.businessName}</div>
                    <div className="text-sm text-gray-500">
                      {new Date(report.bookingDate).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                      ${report.status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 
                        report.status === 'resolved' ? 'bg-green-100 text-green-800' : 
                        'bg-gray-100 text-gray-800'}`}>
                      {report.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {report.status === 'pending' && (
                      <button
                        onClick={() => {
                          if (confirm('Are you sure you want to resolve this report? This will allow the business to complete the appointment.')) {
                            resolveMutation.mutate(report.id);
                          }
                        }}
                        disabled={resolveMutation.isPending}
                        className="flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-colors text-sm font-medium"
                      >
                        <Check /> Resolve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              
              {filteredReports.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    <AlertTriangle className="mx-auto h-8 w-8 text-gray-300 mb-3" />
                    No reports found matching your criteria
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
