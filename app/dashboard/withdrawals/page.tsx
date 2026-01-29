'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { DataTable, Column } from '@/components/ui/data-table';
import { formatDate, formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { CheckCircle, XCircle, RefreshCw } from 'lucide-react';

interface Withdrawal {
  id: string;
  businessId: string;
  amount: number;
  status: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
  createdAt: string;
  business?: { name: string };
}

export default function WithdrawalsPage() {
  const queryClient = useQueryClient();

  const { data: withdrawals = [], isLoading, refetch } = useQuery({
    queryKey: ['withdrawals-admin'],
    queryFn: async () => {
      const response = await apiClient.get('/withdrawals');
      return response.data;
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.post(`/withdrawals/approve/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['withdrawals-admin'] });
    },
  });

  const declineMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.post(`/withdrawals/decline/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['withdrawals-admin'] });
    },
  });

  const columns: Column<Withdrawal>[] = [
    { key: 'id', label: 'ID', render: (w) => w.id.slice(0, 12) + '...' },
    { key: 'business', label: 'Business', render: (w) => w.business?.name || 'N/A' },
    { key: 'amount', label: 'Amount', sortable: true, render: (w) => formatCurrency(w.amount) },
    { key: 'accountName', label: 'Account Name' },
    { key: 'bankName', label: 'Bank' },
    { key: 'accountNumber', label: 'Account Number' },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (w) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          w.status === 'approved' ? 'bg-green-100 text-green-800' :
          w.status === 'declined' ? 'bg-red-100 text-red-800' :
          'bg-yellow-100 text-yellow-800'
        }`}>
          {w.status}
        </span>
      ),
    },
    { key: 'createdAt', label: 'Requested', sortable: true, render: (w) => formatDate(w.createdAt) },
  ];

  const handleApprove = (withdrawal: Withdrawal) => {
    if (confirm(`Approve withdrawal of ${formatCurrency(withdrawal.amount)} to ${withdrawal.accountName}?`)) {
      approveMutation.mutate(withdrawal.id);
    }
  };

  const handleDecline = (withdrawal: Withdrawal) => {
    if (confirm(`Decline withdrawal of ${formatCurrency(withdrawal.amount)}?`)) {
      declineMutation.mutate(withdrawal.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Withdrawals Management</h1>
          <p className="text-gray-600 mt-1">Approve or decline withdrawal requests</p>
        </div>
        <Button variant="secondary" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : (
            <div className="space-y-4">
              <DataTable
                data={withdrawals}
                columns={columns}
                searchPlaceholder="Search withdrawals..."
              />
              {withdrawals.filter((w: Withdrawal) => w.status === 'pending').length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Pending Withdrawals</h3>
                  <div className="space-y-3">
                    {withdrawals.filter((w: Withdrawal) => w.status === 'pending').map((w: Withdrawal) => (
                      <div key={w.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div>
                          <p className="font-medium">{w.business?.name}</p>
                          <p className="text-sm text-gray-600">{formatCurrency(w.amount)} to {w.accountName}</p>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleApprove(w)} disabled={approveMutation.isPending}>
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Approve
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => handleDecline(w)} disabled={declineMutation.isPending}>
                            <XCircle className="w-4 h-4 mr-1" />
                            Decline
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
