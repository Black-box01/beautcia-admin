'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { apiClient } from '@/lib/api-client';
import { DataTable, Column } from '@/components/ui/data-table';
import { formatDate, formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';
import { CheckCircle, XCircle, RefreshCw, Edit } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store';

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

interface WithdrawalFormValues {
  id: string;
  businessId: string;
  amount: string;
  status: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
}

export default function WithdrawalsPage() {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<Withdrawal | null>(null);
  
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm<WithdrawalFormValues>();
  const { user } = useAuthStore();
  const role = user?.role?.toLowerCase() || '';
  const isSuperAdmin = role === 'super_admin';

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

  // Reserved for future use (e.g. allowing super admins to delete withdrawals)
  // const deleteMutation = useMutation({
  //   mutationFn: async (id: string) => {
  //     await apiClient.delete(`/withdrawals/${id}`);
  //   },
  //   onSuccess: () => {
  //     queryClient.invalidateQueries({ queryKey: ['withdrawals-admin'] });
  //   },
  // });

  const updateMutation = useMutation({
    mutationFn: async (data: WithdrawalFormValues) => {
      const { id, amount, ...rest } = data;
      const updateData = {
        ...rest,
        amount: parseFloat(amount),
      };
      const response = await apiClient.put(`/withdrawals/${id}`, updateData);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['withdrawals-admin'] });
      setIsEditModalOpen(false);
      setSelectedWithdrawal(null);
    },
  });

  useEffect(() => {
    if (isEditModalOpen && selectedWithdrawal) {
      reset({
        id: selectedWithdrawal.id,
        businessId: selectedWithdrawal.businessId,
        amount: String(selectedWithdrawal.amount),
        status: selectedWithdrawal.status,
        accountName: selectedWithdrawal.accountName,
        accountNumber: selectedWithdrawal.accountNumber,
        bankName: selectedWithdrawal.bankName,
      });
    }
  }, [isEditModalOpen, selectedWithdrawal, reset]);

  const handleEdit = (withdrawal: Withdrawal) => {
    if (!isSuperAdmin) return;
    setSelectedWithdrawal(withdrawal);
    setIsEditModalOpen(true);
  };

  const onUpdateSubmit = (data: WithdrawalFormValues) => {
    if (!isSuperAdmin) return;
    updateMutation.mutate(data);
  };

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
    ...(isSuperAdmin
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (w: Withdrawal) => (
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => handleEdit(w)}
                  className="text-blue-600 hover:text-blue-900"
                >
                  <Edit className="w-4 h-4" />
                </button>
              </div>
            ),
          } as Column<Withdrawal>,
        ]
      : []),
  ];

  const handleApprove = (withdrawal: Withdrawal) => {
    if (!isSuperAdmin) return;
    if (confirm(`Approve withdrawal of ${formatCurrency(withdrawal.amount)} to ${withdrawal.accountName}?`)) {
      approveMutation.mutate(withdrawal.id);
    }
  };

  const handleDecline = (withdrawal: Withdrawal) => {
    if (!isSuperAdmin) return;
    if (confirm(`Decline withdrawal of ${formatCurrency(withdrawal.amount)}?`)) {
      declineMutation.mutate(withdrawal.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Withdrawals Management</h1>
          <p className="text-gray-600 mt-1">
            {isSuperAdmin
              ? 'Approve or decline withdrawal requests'
              : 'View withdrawal requests (financial actions are restricted to super admins)'}
          </p>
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
              {isSuperAdmin && withdrawals.filter((w: Withdrawal) => w.status === 'pending').length > 0 && (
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

      {/* Edit Modal */}
      <Modal 
        isOpen={isEditModalOpen} 
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Withdrawal"
      >
        <form key={selectedWithdrawal?.id} onSubmit={handleSubmit(onUpdateSubmit)} className="space-y-4">
          <input type="hidden" {...register('id')} />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Amount"
              type="number"
              step="0.01"
              {...register('amount')}
            />
            <Input
              label="Business ID"
              {...register('businessId')}
            />
            <Select
              label="Status"
              {...register('status')}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'approved', label: 'Approved' },
                { value: 'declined', label: 'Declined' },
              ]}
            />
            <Input
              label="Account Name"
              {...register('accountName')}
            />
            <Input
              label="Account Number"
              {...register('accountNumber')}
            />
            <Input
              label="Bank Name"
              className="col-span-2"
              {...register('bankName')}
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button type="button" variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
